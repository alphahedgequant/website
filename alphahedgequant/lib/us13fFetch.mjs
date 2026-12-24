// Server-only: read 13F-HR filings from EDGAR and keep the built view in ipo_store.
//   13f-raw:<accession> parsed positions of one filing (never changes)   13f-view the page   13f-stock ticker -> holders   13f-lock
import {getValue,putValue} from "./ipoStore.mjs";
import {splitsOf} from "./companyData.mjs";
import {yahooSymbol} from "./secInsiders.mjs";
import {MANAGERS,parseInfoTable,coverTotal,nameKey,tickerIndex,comparePositions,splitSuspects,consensus,mergeClasses} from "./us13f.mjs";

const UA="AlphaHedgeQuant research hello@alphahedgequant.com"; // EDGAR fair access: declared contact, under 10 requests a second
export const VIEW_V=2,TTL=12*3600000;
let next=0;
async function sec(url,json=true){
 const now=Date.now(),t=Math.max(now,next);next=t+140;if(t>now)await new Promise(r=>setTimeout(r,t-now));
 const r=await fetch(url,{cache:"no-store",signal:AbortSignal.timeout(20000),headers:{"User-Agent":UA,Accept:json?"application/json":"application/xml,text/xml,*/*"}});
 if(!r.ok)throw new Error("SEC HTTP "+r.status);
 return json?r.json():r.text();
}
async function filing(sql,cik,acc){
 const key="13f-raw:"+acc,c=(await getValue(sql,key))?.value;if(c?.positions)return c;
 const dir=`https://www.sec.gov/Archives/edgar/data/${cik}/${acc.replace(/-/g,"")}/`;
 const files=((await sec(dir+"index.json"))?.directory?.item||[]).map(x=>x.name).filter(x=>/\.xml$/i.test(x));
 const table=files.find(x=>!/^primary_doc/i.test(x));if(!table)throw new Error("no information table");
 const doc=parseInfoTable(await sec(dir+table,false)),cover=coverTotal(await sec(dir+"primary_doc.xml",false));
 if(!doc)throw new Error("empty information table");
 // The rows must add up to the total on the cover page, or the filing was not read completely.
 if(cover>0&&Math.min(Math.abs(doc.total/cover-1),Math.abs(doc.total/(cover*1000)-1))>.01)throw new Error("rows do not add up to the cover total");
 await putValue(sql,key,doc);return doc;
}
async function latestTwo(m){
 const j=await sec(`https://data.sec.gov/submissions/CIK${String(m.cik).padStart(10,"0")}.json`);
 if(!m.check.test(j?.name||""))throw new Error("filer name does not match");
 const r=j.filings.recent,seen=new Map();
 r.form.forEach((f,i)=>{if(f==="13F-HR"&&!seen.has(r.reportDate[i]))seen.set(r.reportDate[i],{acc:r.accessionNumber[i],period:r.reportDate[i],filed:r.filingDate[i]});});
 return [...seen.values()].sort((a,b)=>b.period.localeCompare(a.period)).slice(0,2);
}
async function splitRatio(symbol,from,to){
 const r=await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=2y&interval=1d&events=splits`,{cache:"no-store",signal:AbortSignal.timeout(9000),headers:{"User-Agent":"Mozilla/5.0 (compatible; AlphaHedgeQuant/1.0; +https://alphahedgequant.com)"}});
 if(!r.ok)throw new Error("HTTP "+r.status);
 return splitsOf(await r.json()).filter(s=>s.ratio>0&&s.date>Date.parse(from)&&s.date<=Date.parse(to)+86400000).reduce((a,s)=>a*s.ratio,1);
}

export async function refresh13f(sql){
 const raw=[];
 const [tick]=await Promise.all([sec("https://www.sec.gov/files/company_tickers.json").then(j=>tickerIndex(Object.values(j))).catch(()=>()=>null)]);
 for(const m of MANAGERS){
  try{const [a,b]=await latestTwo(m);if(!a)continue;raw.push({m,a,b:b||null,cur:await filing(sql,m.cik,a.acc),prev:b?await filing(sql,m.cik,b.acc):null});}
  catch(e){console.error("[13f]",m.id,e instanceof Error?e.message:e);}
 }
 if(raw.length<10)throw new Error("only "+raw.length+" managers read");
 const period=raw.map(x=>x.a.period).sort().at(-1),before=d=>{const t=new Date(d+"T00:00:00Z");return new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth()-2,0)).toISOString().slice(0,10);};
 // Until most managers have reported a new quarter, the page stays on the last full one for those that have not.
 const named=p=>{const k=nameKey(p.name),t=tick(k);return {...p,ticker:t?yahooSymbol(t):null};};
 const splits=new Map(),managers=[];
 for(const x of raw){
  if(x.a.period!==period&&x.a.period!==before(period))continue; // stopped reporting
  const prev=x.b&&x.b.period===before(x.a.period)?x.prev:null,cur={...x.cur,positions:x.cur.positions.map(named)};
  for(const p of splitSuspects(cur,prev)){
   const key=p.cusip+x.a.period;if(splits.has(key))continue;
   let r=null;if(p.ticker)try{r=await splitRatio(p.ticker,x.b.period,x.a.period);}catch{}
   splits.set(key,r);
  }
  const mine=new Map(cur.positions.filter(p=>splits.has(p.cusip+x.a.period)).map(p=>[p.cusip,splits.get(p.cusip+x.a.period)]));
  const c=comparePositions(cur,prev,mine);
  managers.push({id:x.m.id,cik:x.m.cik,name:x.m.name,person:x.m.person,period:x.a.period,filed:x.a.filed,acc:x.a.acc,total:c.total,count:c.held.length,options:cur.options,compared:!!prev,held:c.held,sold:c.sold.map(named)});
 }
 const latest=managers.filter(m=>m.period===period),basis=latest.length>=managers.length/2?period:before(period);
 const slim=({cusip,cls,before,...p})=>({...p,cls:/^(COM|COMMON|SHS|COMMON STOCK|COM NEW)$/i.test(cls)?"":cls,value:Math.round(p.value),weight:p.weight===undefined?undefined:Math.round(p.weight*100)/100});
 const board=consensus(managers.filter(m=>m.period===basis)),lists=Object.fromEntries(Object.entries(board).map(([k,l])=>[k,l.map(({cusip,cls,...x})=>({...x,cls:/^CL|CLASS|CAP STK/i.test(cls)?cls:"",value:Math.round(x.value)}))]));
 const stock={};
 for(const m of managers){
  const by={};for(const p of m.held)if(p.ticker)(by[p.ticker]||=[]).push(p);
  for(const [t,l] of Object.entries(by)){const p=mergeClasses(l);if(p.weight>=.01)(stock[t]||=[]).push([m.id,Math.round(p.value),Math.round(p.weight*100)/100,p.kind,p.change]);}
 }
 const view={v:VIEW_V,at:new Date().toISOString(),period:basis,inQuarter:managers.filter(m=>m.period===basis).length,board:lists,
  managers:managers.map(m=>({...m,news:m.held.filter(p=>p.kind==="new").length,exits:m.sold.length,top10:Math.round(m.held.slice(0,10).reduce((a,p)=>a+p.weight,0)*10)/10,held:m.held.slice(0,50).map(slim),sold:m.sold.slice(0,25).map(slim)})).sort((a,b)=>b.total-a.total)};
 await putValue(sql,"13f-stock",{period:basis,stock});await putValue(sql,"13f-view",view);
 return view;
}
export async function ensure13f(sql){
 const v=(await getValue(sql,"13f-view"))?.value;
 if(v?.v===VIEW_V&&Date.now()-Date.parse(v.at)<TTL)return v;
 const lock=await getValue(sql,"13f-lock");
 if(lock&&Date.now()-Date.parse(lock.value.at)<280000)return v||null;
 await putValue(sql,"13f-lock",{at:new Date().toISOString()});
 try{return await refresh13f(sql);}catch(e){const why=e instanceof Error?e.message:String(e);console.error("[13f]",why);await putValue(sql,"13f-error",{at:new Date().toISOString(),why}).catch(()=>{});return v||null;}
}
export async function view13f(sql){return (await getValue(sql,"13f-view"))?.value||null;}
export async function holdersOf(sql,symbol){
 const s=(await getValue(sql,"13f-stock"))?.value;if(!s)return null;
 const rows=(Object.hasOwn(s.stock,symbol)?s.stock[symbol]:[]).map(([id,value,weight,kind,change])=>{const m=MANAGERS.find(x=>x.id===id);return m&&{id,name:m.name,person:m.person,value,weight,kind,change};}).filter(Boolean).sort((a,b)=>b.value-a.value);
 return {period:s.period,rows};
}
