// Server-only: SEC Form 4 insider trades -> Neon.
//   table sec_form4 (adsh PK, filed, kind 'trade'|'none', sym, value, data jsonb)  every processed filing (so it is read once)
//   ipo_store keys: sec4-list:<date> EDGAR search hits for a filing day; sec4-meta; sec4-view:<days>; sec4-lock
// EDGAR fair access: declared User-Agent with a contact address, well under 10 requests per second.
import {getValue,putValue} from "./ipoStore.mjs";
import {parseForm4,summarizeForm4,eftsHit,form4XmlUrl,insiderBoard,attachReturns,returnStats,yahooSymbol,normalizeTicker} from "./secInsiders.mjs";

const UA="AlphaHedgeQuant research hello@alphahedgequant.com";
const EFTS="https://efts.sec.gov/LATEST/search-index";
const DAYS_BACK=8,KEEP_DAYS=45,TTL_MS=30*60000,LOCK_MS=280000,GAP_MS=140;

const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let nextSlot=0;
async function slot(){const now=Date.now();const t=Math.max(now,nextSlot);nextSlot=t+GAP_MS;if(t>now)await sleep(t-now);}
async function sec(url,{json=false,timeout=15000}={}){
 await slot();
 const r=await fetch(url,{cache:"no-store",signal:AbortSignal.timeout(timeout),headers:{"User-Agent":UA,Accept:json?"application/json":"application/xml,text/xml,*/*"}});
 if(!r.ok){const e=new Error(`SEC HTTP ${r.status}`);e.status=r.status;throw e;}
 return json?r.json():r.text();
}
export function usToday(now=new Date()){return new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);}
const addDays=(iso,n)=>{const d=new Date(iso+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
export function filingDays(today,n=DAYS_BACK){const out=[];let d=today;while(out.length<n){const w=new Date(d+"T00:00:00Z").getUTCDay();if(w>0&&w<6)out.push(d);d=addDays(d,-1);}return out;}

export async function ensureSecTables(sql){
 await sql`CREATE TABLE IF NOT EXISTS sec_form4 (adsh TEXT PRIMARY KEY, filed DATE NOT NULL, kind TEXT NOT NULL, sym TEXT, value DOUBLE PRECISION, data JSONB)`;
 await sql`CREATE INDEX IF NOT EXISTS sec_form4_filed_idx ON sec_form4 (filed, kind)`;
 await sql`CREATE INDEX IF NOT EXISTS sec_form4_sym_idx ON sec_form4 (sym, filed)`;
}

/** Every Form 4 filed on `date`, from EDGAR full-text search (100 per page). Cached; today's list is re-read after 20 minutes. */
async function listDay(sql,date,today){
 const key="sec4-list:"+date;
 const c=(await getValue(sql,key))?.value;
 const maxAge=date===today?20*60000:date===addDays(today,-1)||date>=addDays(today,-4)?3*3600000:Infinity;
 if(c&&Date.now()-Date.parse(c.at)<maxAge)return c.hits;
 const hits=[];let from=0,total=Infinity;
 while(from<total&&from<5000){
  const j=await sec(`${EFTS}?forms=4&dateRange=custom&startdt=${date}&enddt=${date}&from=${from}`,{json:true});
  total=j?.hits?.total?.value??0;
  const page=(j?.hits?.hits||[]).map(eftsHit).filter(Boolean);
  if(!page.length)break;
  hits.push(...page.map(h=>[h.adsh,h.file,h.cik]));
  from+=100;
 }
 const uniq=[...new Map(hits.map(h=>[h[0],h])).values()];
 await putValue(sql,key,{at:new Date().toISOString(),hits:uniq});
 return uniq;
}

async function processHit(sql,[adsh,file,cik],date){
 const xml=await sec(form4XmlUrl({adsh,file,cik}));
 const doc=parseForm4(xml);
 const t=summarizeForm4(doc,{adsh,filed:date});
 if(t)await sql`INSERT INTO sec_form4 (adsh,filed,kind,sym,value,data) VALUES (${adsh},${date}::date,'trade',${t.symbol},${t.value},${JSON.stringify(t)}::jsonb) ON CONFLICT (adsh) DO NOTHING`;
 else await sql`INSERT INTO sec_form4 (adsh,filed,kind) VALUES (${adsh},${date}::date,'none') ON CONFLICT (adsh) DO NOTHING`;
 return !!t;
}

async function refresh(sql,{budget=200,seconds=45}={}){
 await ensureSecTables(sql);
 const deadline=Date.now()+seconds*1000,today=usToday();
 const meta={at:new Date().toISOString(),processed:0,trades:0,backlog:0,errors:{}};
 for(const date of filingDays(today)){
  if(Date.now()>deadline)break;
  let hits;
  try{hits=await listDay(sql,date,today);}catch(e){meta.errors["list "+date]=String(e.message||e).slice(0,120);continue;}
  if(!hits.length)continue;
  const known=new Set((await sql`SELECT adsh FROM sec_form4 WHERE filed=${date}::date`).map(r=>r.adsh));
  const todo=hits.filter(h=>!known.has(h[0]));
  meta.backlog+=todo.length;
  let i=0,failures=0;
  const worker=async()=>{
   while(i<todo.length&&meta.processed<budget&&Date.now()<deadline&&failures<8){
    const h=todo[i++];
    try{if(await processHit(sql,h,date))meta.trades++;meta.processed++;meta.backlog--;}
    catch(e){failures++;if(e.status===403||e.status===429){meta.errors.rate=String(e.message);failures=99;}
     else if(/Not a Form 4/.test(e.message)){await sql`INSERT INTO sec_form4 (adsh,filed,kind) VALUES (${h[0]},${date}::date,'none') ON CONFLICT (adsh) DO NOTHING`;meta.backlog--;}
     else meta.errors[h[0]]=String(e.message||e).slice(0,120);}
   }
  };
  await Promise.all([worker(),worker(),worker(),worker()]);
  if(meta.processed>=budget||failures>=8)break;
 }
 await sql`DELETE FROM sec_form4 WHERE filed < ${addDays(today,-KEEP_DAYS)}::date`;
 for(const k of Object.keys(meta.errors).slice(12))delete meta.errors[k];
 await putValue(sql,"sec4-meta",meta);
 // Prices for the trades on the boards (30-day window covers the 7-day one), biggest first.
 const syms=(await sql`SELECT sym FROM sec_form4 WHERE kind='trade' AND filed>=${addDays(today,-30)}::date AND value>=10000 AND sym IS NOT NULL GROUP BY sym ORDER BY max(value) DESC LIMIT 400`).map(r=>normalizeTicker(r.sym)).filter(Boolean);
 let px={};try{px=await refreshPrices(sql,syms,Math.max(deadline,Date.now()+12000));}catch(e){meta.errors.prices=String(e.message||e).slice(0,100);}
 for(const days of [7,30])await putValue(sql,"sec4-view:"+days,await buildView(sql,days,meta,px));
 return meta;
}

const YUA="Mozilla/5.0 (compatible; AlphaHedgeQuant/1.0; +https://alphahedgequant.com)",PX_TTL=4*3600000;
/** Daily closes for the last ~60 days per symbol, cached (sec4-px). Biggest trades first, within the time left. */
async function refreshPrices(sql,symbols,deadline){
 const store=(await getValue(sql,"sec4-px"))?.value||{};
 const now=Date.now();let changed=0;
 const todo=[...new Set(symbols.map(yahooSymbol).filter(Boolean))].filter(s=>!store[s]||now-Date.parse(store[s].at)>PX_TTL).slice(0,120);
 let i=0;
 await Promise.all(Array.from({length:5},async()=>{
  while(i<todo.length&&Date.now()<deadline){
   const s=todo[i++];
   try{
    const r=await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?range=2mo&interval=1d`,{cache:"no-store",signal:AbortSignal.timeout(8000),headers:{"User-Agent":YUA,Accept:"application/json"}});
    if(!r.ok)throw new Error("HTTP "+r.status);
    const c=(await r.json())?.chart?.result?.[0];
    const off=(c?.meta?.gmtoffset||0)*1000,q=c?.indicators?.quote?.[0]?.close||[];
    const series=(c?.timestamp||[]).map((t,k)=>[new Date(t*1000+off).toISOString().slice(0,10),q[k]]).filter(x=>x[1]>0).map(([d,v])=>[d,Math.round(v*10000)/10000]);
    store[s]={at:new Date().toISOString(),c:series};changed++;
   }catch{store[s]={at:new Date().toISOString(),c:store[s]?.c||[]};changed++;}
  }
 }));
 // Drop symbols not needed any more so the cache stays small.
 const keep=new Set(symbols.map(yahooSymbol));
 for(const k of Object.keys(store))if(!keep.has(k))delete store[k];
 if(changed)await putValue(sql,"sec4-px",store);
 return Object.fromEntries(Object.entries(store).map(([k,v])=>[k,v.c]));
}

async function buildView(sql,days,meta,px){
 const since=addDays(usToday(),-days);
 const rows=attachReturns((await sql`SELECT data FROM sec_form4 WHERE kind='trade' AND filed>=${since}::date AND value>=10000`).map(r=>({...r.data,symbol:normalizeTicker(r.data.symbol)})).filter(r=>r.symbol),px||{});
 const span=await sql`SELECT min(filed)::text AS a, max(filed)::text AS b, count(*)::int AS n FROM sec_form4 WHERE filed>=${since}::date`;
 const board=insiderBoard(rows);
 return {days,since,builtAt:new Date().toISOString(),updated:meta?.at||null,backlog:meta?.backlog??null,
  filingsRead:span[0]?.n||0,firstDay:span[0]?.a||null,lastDay:span[0]?.b||null,...board,
  returns:{buys:returnStats(rows.filter(r=>r.side==="BUY")),sells:returnStats(rows.filter(r=>r.side==="SELL"))}};
}

export async function ensureInsidersFresh(sql,opts){
 const meta=(await getValue(sql,"sec4-meta"))?.value;
 if(meta&&Date.now()-Date.parse(meta.at)<(meta.backlog>0?5*60000:TTL_MS))return meta;
 const lock=await getValue(sql,"sec4-lock");
 if(lock&&Date.now()-Date.parse(lock.value.at)<LOCK_MS)return meta||null;
 await putValue(sql,"sec4-lock",{at:new Date().toISOString()});
 try{return await refresh(sql,opts);}catch(e){console.error("[us-insiders]",e instanceof Error?e.message:e);return meta||null;}
}
export async function forceInsidersRefresh(sql,opts){await putValue(sql,"sec4-lock",{at:new Date().toISOString()});return refresh(sql,opts);}
export async function insidersView(sql,days){return (await getValue(sql,"sec4-view:"+days))?.value||null;}
export async function insidersForSymbol(sql,sym){
 await ensureSecTables(sql);
 const rows=(await sql`SELECT data FROM sec_form4 WHERE kind='trade' AND sym=${sym} ORDER BY filed DESC, value DESC LIMIT 100`).map(r=>r.data);
 const px=(await getValue(sql,"sec4-px"))?.value||{};
 return attachReturns(rows,Object.fromEntries(Object.entries(px).map(([k,v])=>[k,v.c])));
}
