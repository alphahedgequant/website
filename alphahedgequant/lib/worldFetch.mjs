// Server-only: official filings from other countries, read at most twice a day and kept in ipo_store.
//   world-shorts  named short positions (France, Netherlands, Norway, Sweden)   world-shorts-hist  earlier values, for changes
//   world-se      Swedish managers' share trades, last 30 days           world-tw  Taiwan monthly sales and listings
//   world-tw-hist code -> [[month, sales], ...]                          world-lock:<job>  world-error:<job>
import {getValue,putValue} from "./ipoStore.mjs";
import {SCREENER_MARKETS} from "./intlScreener.mjs";
import {fxTable} from "./intlFundamentalsFetch.mjs";
import {decodeText,unzipEntry} from "./csv.mjs";
import {SHORT_COUNTRIES,parseAfm,parseAmf,parseFi,parseNo,openPositions,shortBoards,issuerKey} from "./shorts.mjs";
import {parsePdmr,pdmrTrades,pdmrBoard} from "./seInsiders.mjs";
import {twNames,twSales,twSalesBoard,twListings} from "./taiwan.mjs";

const UA="AlphaHedgeQuant research (+https://www.alphahedgequant.com; hello@alphahedgequant.com)";
const V=3,TTL=11*3600000; // raise V to read everything again after a change
async function get(url,ms=60000){
 const r=await fetch(url,{cache:"no-store",signal:AbortSignal.timeout(ms),headers:{"User-Agent":UA,Accept:"*/*"}});
 if(!r.ok)throw new Error(`HTTP ${r.status} from ${new URL(url).host}`);
 return r;
}
const today=()=>new Date().toISOString().slice(0,10);
const back=n=>new Date(Date.now()-n*86400000).toISOString().slice(0,10);

/** Company name -> the listing we have a page for. Home market first; a name shared by two listings of one market is left out. */
async function companyIndex(sql,first){
 const order=[first,...["FR","NL","SE","DE","UK","IT","ES","CH"].filter(m=>m!==first)],out=new Map();
 for(const m of order){
  const rows=(await getValue(sql,"scr:"+m))?.value?.rows||[],mine=new Map();
  for(const r of rows){const k=issuerKey(r.name);if(k)mine.set(k,mine.has(k)?null:{symbol:r.symbol,market:m});}
  for(const [k,v] of mine)if(v&&!out.has(k))out.set(k,v);
 }
 return name=>out.get(issuerKey(name))||null;
}
const READ={
 FR:async()=>parseAmf(decodeText(await (await get("https://www.data.gouv.fr/api/1/datasets/r/c2539d1c-8531-4937-9cba-3bd8e9786cc5",90000)).arrayBuffer())),
 NL:async()=>parseAfm(decodeText(await (await get("https://www.afm.nl/export.aspx?type=8a46a4ef-f196-4467-a7ab-1ae1cb58f0e7&format=csv")).arrayBuffer())),
 NO:async()=>parseNo(await (await get("https://ssr.finanstilsynet.no/api/v2/instruments")).json()),
 SE:async()=>{const x=unzipEntry(await (await get("https://www.fi.se/BlankningsRegister/GetAktuellFile")).arrayBuffer(),n=>n==="content.xml");if(!x)throw new Error("no sheet in the file");return parseFi(x.toString("utf8"));},
};
async function shorts(sql){
 const before=(await getValue(sql,"world-shorts"))?.value||null,hist=(await getValue(sql,"world-shorts-hist"))?.value||{},countries={},errors={};
 for(const cc of Object.keys(SHORT_COUNTRIES)){
  try{
   const {open,history}=openPositions(await READ[cc](),hist[cc]||{});
   if(open.length<20)throw new Error("only "+open.length+" positions");
   const find=await companyIndex(sql,cc);
   countries[cc]={at:new Date().toISOString(),newest:open[0].date,rows:open.map(p=>{const t=find(p.issuer);return t?{...p,ticker:t.symbol,market:t.market}:p;})};hist[cc]=history;
  }catch(e){errors[cc]=String(e?.message||e).slice(0,320);if(before?.countries?.[cc])countries[cc]=before.countries[cc];}
 }
 if(!Object.keys(countries).length)throw new Error(JSON.stringify(errors));
 await putValue(sql,"world-shorts-hist",hist);
 const all=Object.entries(countries).flatMap(([cc,c])=>c.rows.map(r=>({...r,cc})));
 return {countries,boards:shortBoards(all),errors:Object.keys(errors).length?errors:null};
}
async function sweden(sql){
 const rows=parsePdmr(decodeText(await (await get(`https://marknadssok.fi.se/publiceringsklient/en-GB/Search/Search?SearchFunctionType=Insyn&Publiceringsdatum.From=${back(30)}&Publiceringsdatum.To=${today()}&button=export&Page=1`,90000)).arrayBuffer()));
 if(rows.length<10)throw new Error("only "+rows.length+" trades");
 const cc=[...new Set(rows.map(r=>r.ccy))].filter(c=>/^[A-Z]{3}$/.test(c)&&c!=="SEK"),t=await fxTable(sql,cc.map(c=>c+">SEK")),find=await companyIndex(sql,"SE");
 const trades=pdmrTrades(rows,c=>c==="SEK"?1:t[c+">SEK"]?.rate??null).map(x=>{const f=find(x.issuer);return f?{...x,ticker:f.symbol,market:f.market}:x;});
 return {from:back(30),to:today(),trades:trades.sort((a,b)=>b.filed.localeCompare(a.filed)||b.value-a.value).slice(0,600),board:pdmrBoard(trades)};
}
async function taiwan(sql){
 const tw=async p=>(await get("https://openapi.twse.com.tw/v1"+p)).json(),maybe=p=>tw(p).catch(()=>[]);
 const [sales,reg,pub,listed,local,foreign,day]=await Promise.all([tw("/opendata/t187ap05_L"),tw("/opendata/t187ap03_L"),maybe("/opendata/t187ap03_P"),maybe("/company/newlisting"),maybe("/company/applylistingLocal"),maybe("/company/applylistingForeign"),maybe("/exchangeReport/STOCK_DAY_ALL")]);
 const names=twNames(reg,pub),s=twSales(sales,names);if(s.rows.length<500)throw new Error("only "+s.rows.length+" companies");
 const closes={};for(const x of day){const c=Number(String(x.ClosingPrice||"").replace(/,/g,""));if(x.Code&&c>0)closes[x.Code]=c;}
 const hist=(await getValue(sql,"world-tw-hist"))?.value||{};
 for(const r of s.rows){const h=(hist[r.code]||[]).filter(x=>x[0]!==s.month);h.push([s.month,r.sales]);hist[r.code]=h.sort((a,b)=>a[0].localeCompare(b[0])).slice(-24);}
 await putValue(sql,"world-tw-hist",hist);
 return {month:s.month,board:twSalesBoard(s.rows),rows:s.rows,listings:twListings({listed,local,foreign,names,closes,today:today()}),closeDate:day[0]?.Date||null};
}
const JOBS={shorts,se:sweden,tw:taiwan};
export async function runJob(sql,job){
 try{const v={v:V,at:new Date().toISOString(),...(await JOBS[job](sql))};await putValue(sql,"world-"+job,v);await putValue(sql,"world-error:"+job,{at:v.at,why:null});return v;}
 catch(e){const why=e instanceof Error?e.message:String(e);console.error("[world]",job,why);await putValue(sql,"world-error:"+job,{at:new Date().toISOString(),why}).catch(()=>{});throw e;}
}
/** Runs whatever is out of date. Safe to call often: one run at a time, and a failed job waits an hour. */
export async function ensureWorld(sql){
 for(const job of Object.keys(JOBS)){
  const v=(await getValue(sql,"world-"+job))?.value;if(v?.v===V&&Date.now()-Date.parse(v.at)<(v.errors?3600000:TTL))continue; // a register that failed is tried again within the hour
  const lock=await getValue(sql,"world-lock:"+V+job);if(lock&&Date.now()-Date.parse(lock.value.at)<3600000)continue;
  await putValue(sql,"world-lock:"+V+job,{at:new Date().toISOString()});
  try{await runJob(sql,job);}catch{}
 }
}
export const worldView=async(sql,job)=>(await getValue(sql,"world-"+job))?.value||null;
/** The parts of these filings that concern one company page. */
export async function worldFor(sql,market,symbol){
 const out={};
 if(["FR","NL","SE"].includes(market)){const e=(await worldView(sql,"shorts"))?.errors;if(e?.[market])out.status=e[market];}
 if(SCREENER_MARKETS[market]&&["FR","NL","SE","DE","UK","IT","ES","CH"].includes(market)){
  const v=await worldView(sql,"shorts");
  const rows=v?Object.entries(v.countries).flatMap(([cc,c])=>c.rows.filter(r=>r.ticker===symbol).map(({holder,pct,date,prev})=>({holder,pct,date,prev,cc}))):[];
  if(rows.length)out.shorts=rows.sort((a,b)=>b.pct-a.pct);
 }
 if(market==="SE"){const v=await worldView(sql,"se"),rows=(v?.trades||[]).filter(t=>t.ticker===symbol);if(rows.length)out.insiders={from:v.from,rows:rows.slice(0,12)};}
 if(market==="TW"){const code=symbol.replace(/\.TW$/,""),v=await worldView(sql,"tw"),r=v?.rows.find(x=>x.code===code);if(r)out.sales={month:v.month,...r,history:((await getValue(sql,"world-tw-hist"))?.value||{})[code]||[]};}
 return out;
}
