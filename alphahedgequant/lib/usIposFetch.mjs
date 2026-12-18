// Server-only: US IPOs from EDGAR 424B4 prospectuses + Yahoo daily bars for debut and since-IPO returns.
//   ipo_store: usipo-items {items:{adsh: record}} (non-IPO 424B4s kept as {ipo:false} so they are read once)
//              usipo-meta, usipo-lock
import {getValue,putValue} from "./ipoStore.mjs";
import {htmlText,parseIpoProspectus,ipoPerformance,yahooDaily,usIpoBoard} from "./usIpos.mjs";

const SEC_UA="AlphaHedgeQuant research hello@alphahedgequant.com";
const YUA="Mozilla/5.0 (compatible; AlphaHedgeQuant/1.0; +https://alphahedgequant.com)";
const EFTS="https://efts.sec.gov/LATEST/search-index";
const WINDOW_DAYS=183,TTL_MS=3*3600000,PRICE_TTL=4*3600000,LOCK_MS=200000;
const addDays=(iso,n)=>{const d=new Date(iso+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
const today=()=>new Date().toISOString().slice(0,10);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

async function secJson(url){
 const r=await fetch(url,{cache:"no-store",signal:AbortSignal.timeout(15000),headers:{"User-Agent":SEC_UA,Accept:"application/json"}});
 if(!r.ok)throw new Error("SEC HTTP "+r.status);
 return r.json();
}
/** First ~700 KB of a prospectus as text (the facts are on the cover and in the first pages). */
async function secDocText(url){
 const r=await fetch(url,{cache:"no-store",signal:AbortSignal.timeout(25000),headers:{"User-Agent":SEC_UA,Accept:"text/html,*/*"}});
 if(!r.ok)throw new Error("SEC HTTP "+r.status);
 const reader=r.body.getReader(),dec=new TextDecoder();let html="";
 while(html.length<700000){const {done,value}=await reader.read();if(done)break;html+=dec.decode(value,{stream:true});}
 try{await reader.cancel();}catch{}
 return htmlText(html);
}
async function listCandidates(){
 const start=addDays(today(),-WINDOW_DAYS),end=today(),hits=[];
 for(let from=0;from<1000;from+=100){
  const j=await secJson(`${EFTS}?q=%22no%20public%20market%22&forms=424B4&dateRange=custom&startdt=${start}&enddt=${end}&from=${from}`);
  const page=j?.hits?.hits||[];
  for(const h of page){
   const [adsh,file]=String(h._id||"").split(":");const s=h._source||{};
   if(!/^\d{10}-\d{2}-\d{6}$/.test(adsh)||!/\.html?$/i.test(file||""))continue;
   hits.push({adsh,file,cik:(s.ciks||[])[0],filed:s.file_date,sic:(s.sics||[])[0]||null,displayName:(s.display_names||[])[0]||""});
  }
  if(page.length<100||hits.length>=(j?.hits?.total?.value??0))break;
  await sleep(150);
 }
 return [...new Map(hits.map(h=>[h.adsh,h])).values()];
}
async function yahoo(symbol,since){
 const p1=Math.floor(Date.parse(addDays(since,-3)+"T00:00:00Z")/1000),p2=Math.floor(Date.now()/1000)+86400;
 const r=await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?period1=${p1}&period2=${p2}&interval=1d`,
  {cache:"no-store",signal:AbortSignal.timeout(9000),headers:{"User-Agent":YUA,Accept:"application/json"}});
 if(!r.ok)throw new Error("Yahoo HTTP "+r.status);
 return yahooDaily(await r.json());
}

async function refresh(sql,{docBudget=8,seconds=45}={}){
 const deadline=Date.now()+seconds*1000;
 const store=(await getValue(sql,"usipo-items"))?.value?.items||{};
 const meta={at:new Date().toISOString(),errors:{},read:0,priced:0};
 const cands=await listCandidates();
 meta.candidates=cands.length;
 const todo=cands.filter(c=>!store[c.adsh]).sort((a,b)=>(b.filed||"").localeCompare(a.filed||""));
 for(const c of todo.slice(0,docBudget)){
  if(Date.now()>deadline)break;
  const url=`https://www.sec.gov/Archives/edgar/data/${Number(c.cik)}/${c.adsh.replace(/-/g,"")}/${c.file}`;
  try{
   const x=parseIpoProspectus(await secDocText(url),{sic:c.sic,displayName:c.displayName});
   store[c.adsh]=x.ipo?{...x,adsh:c.adsh,cik:c.cik,filed:c.filed,sic:c.sic,doc:url}:{ipo:false,filed:c.filed};
   meta.read++;
  }catch(e){meta.errors[c.adsh]=String(e.message||e).slice(0,120);}
  await sleep(150);
 }
 meta.backlog=todo.length-meta.read;
 // Prices: refresh every few hours for IPOs with a symbol.
 const ipos=Object.values(store).filter(r=>r.ipo&&r.symbol&&r.price);
 for(const r of ipos){
  if(Date.now()>deadline)break;
  if(r.pricedAt&&Date.now()-Date.parse(r.pricedAt)<PRICE_TTL)continue;
  try{Object.assign(r,ipoPerformance(await yahoo(r.symbol,r.filed),r.price,addDays(r.filed,-2)),{pricedAt:new Date().toISOString()});meta.priced++;}
  catch(e){r.pricedAt=new Date().toISOString();meta.errors["px "+r.symbol]=String(e.message||e).slice(0,80);}
 }
 const cutoff=addDays(today(),-WINDOW_DAYS-10);
 for(const [k,v] of Object.entries(store))if((v.filed||"")<cutoff)delete store[k];
 for(const k of Object.keys(meta.errors).slice(10))delete meta.errors[k];
 await putValue(sql,"usipo-items",{items:store});
 await putValue(sql,"usipo-meta",meta);
 return meta;
}

export async function ensureUsIposFresh(sql,opts){
 const meta=(await getValue(sql,"usipo-meta"))?.value;
 if(meta&&Date.now()-Date.parse(meta.at)<(meta.backlog>0?5*60000:TTL_MS))return meta;
 const lock=await getValue(sql,"usipo-lock");
 if(lock&&Date.now()-Date.parse(lock.value.at)<LOCK_MS)return meta||null;
 await putValue(sql,"usipo-lock",{at:new Date().toISOString()});
 try{return await refresh(sql,opts);}catch(e){console.error("[us-ipos]",e instanceof Error?e.message:e);return meta||null;}
}
export async function forceUsIposRefresh(sql,opts){await putValue(sql,"usipo-lock",{at:new Date().toISOString()});return refresh(sql,opts);}
export async function usIposView(sql){
 const items=(await getValue(sql,"usipo-items"))?.value?.items;
 if(!items)return null;
 const meta=(await getValue(sql,"usipo-meta"))?.value||null;
 return {updated:meta?.at||null,backlog:meta?.backlog??null,windowDays:WINDOW_DAYS,...usIpoBoard(Object.values(items))};
}
