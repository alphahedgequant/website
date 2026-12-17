// Server-only: refresh big-player filings from NSE into Neon (ipo_store key-value table).
//   bp-deals:<YYYY-MM-DD>  daily bulk/block/short deals (NSE serves only the latest day, so we keep history)
//   bp-deals-days          list of stored deal days (newest first, max 90)
//   bp-sast                last 45 days of SAST Reg 29 disclosures
//   bp-pit                 parsed insider trades (newest first, max 3000) + ids of parsed filings
//   bp-meets               last 21 days of analyst / institutional-investor meet notices
//   bp-meta                last refresh time, counts, errors
import {getValue,putValue} from "./ipoStore.mjs";
import {parseLargeDeals,parseSast,parsePitList,parsePitXml,parseMeets,parseDealsCsv,parseShpList,parseShpXml} from "./bigPlayers.mjs";

const SITE="https://www.nseindia.com";
const PAGE=SITE+"/companies-listing/corporate-filings-insider-trading";
// NSE now redirects nseindia.com to nseindia.in; API calls go to the host that served the session page (see nseIpoFetch).
let BASE=SITE;
const ref=u=>String(u||PAGE).replace(SITE,BASE);
const UA="Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const TTL_MS=30*60000,LOCK_MS=290000;

export async function nseSession(page=PAGE){
 const r=await fetch(page,{cache:"no-store",redirect:"follow",signal:AbortSignal.timeout(9000),
  headers:{"User-Agent":UA,Accept:"text/html,application/xhtml+xml","Accept-Language":"en-IN,en;q=0.9"}});
 try{const o=new URL(r.url).origin;if(/^https:\/\/(www\.)?nseindia\.(com|in)$/.test(o))BASE=o;}catch{}
 const set=typeof r.headers.getSetCookie==="function"?r.headers.getSetCookie():[];
 const cookie=set.map(c=>c.split(";")[0]).filter(Boolean).join("; ");
 if(!r.ok&&!cookie)throw Error("NSE page HTTP "+r.status);
 return cookie;
}
export async function nseApi(path,cookie,referer=PAGE){
 const r=await fetch(BASE+path,{cache:"no-store",signal:AbortSignal.timeout(12000),
  headers:{"User-Agent":UA,Accept:"application/json, text/plain, */*","Accept-Language":"en-IN,en;q=0.9",Referer:ref(referer),...(cookie?{Cookie:cookie}:{})}});
 if(!r.ok)throw Error("NSE "+path.split("?")[0]+" HTTP "+r.status);
 return r.json();
}
export async function nseText(path,cookie,referer=PAGE){
 const r=await fetch(BASE+path,{cache:"no-store",signal:AbortSignal.timeout(20000),
  headers:{"User-Agent":UA,Accept:"text/csv,*/*","Accept-Language":"en-IN,en;q=0.9",Referer:ref(referer),...(cookie?{Cookie:cookie}:{})}});
 if(!r.ok)throw Error("NSE "+path.split("?")[0]+" HTTP "+r.status);
 return r.text();
}
async function archive(url){
 const r=await fetch(url,{cache:"no-store",signal:AbortSignal.timeout(9000),headers:{"User-Agent":UA,Accept:"application/xml,text/xml,*/*"}});
 if(!r.ok)throw Error("HTTP "+r.status);
 return r.text();
}
const ddmmyyyy=d=>`${String(d.getUTCDate()).padStart(2,"0")}-${String(d.getUTCMonth()+1).padStart(2,"0")}-${d.getUTCFullYear()}`;
const ist=()=>new Date(Date.now()+19800000);
async function pool(items,n,fn){const out=[];let i=0;await Promise.all(Array.from({length:Math.min(n,items.length)},async()=>{while(i<items.length){const k=i++;try{out[k]=await fn(items[k]);}catch{out[k]=null;}}}));return out;}

async function refreshAll(sql,{pitBudget=60,holderBudget=60}={}){
 const cookie=await nseSession();
 const now=ist(),to=ddmmyyyy(now);
 const meta={at:new Date().toISOString(),errors:{}};

 // 1. Large deals (latest trading day only from NSE; history is ours)
 try{
  const deals=parseLargeDeals(await nseApi("/api/snapshot-capital-market-largedeal",cookie));
  const byDay={};for(const d of deals)(byDay[d.date]||=[]).push(d);
  const days=(await getValue(sql,"bp-deals-days"))?.value||[];
  for(const [d,rows] of Object.entries(byDay)){await putValue(sql,"bp-deals:"+d,rows);if(!days.includes(d))days.push(d);}
  days.sort().reverse();
  await putValue(sql,"bp-deals-days",days.slice(0,90));
  meta.deals=deals.length;
 }catch(e){meta.errors.deals=e.message;}

 // 2. SAST Reg 29, last 45 days
 try{
  const from=ddmmyyyy(new Date(now.getTime()-45*86400000));
  const sast=parseSast(await nseApi(`/api/corporate-sast-reg29?index=equities&from_date=${from}&to_date=${to}`,cookie));
  if(sast.length)await putValue(sql,"bp-sast",{rows:sast,from,to});
  meta.sast=sast.length;
 }catch(e){meta.errors.sast=e.message;}

 // 3. Insider trades: parse new filings (newest first), a limited number per refresh
 try{
  const list=parsePitList(await nseApi("/api/corporates-pit-gg?index=equities",cookie));
  const stored=(await getValue(sql,"bp-pit"))?.value||{rows:[],done:[]};
  const done=new Set(stored.done);
  const todo=list.filter(f=>!done.has(f.id)).slice(0,pitBudget);
  const parsed=await pool(todo,8,async f=>({f,rows:parsePitXml(await archive(f.xml),f)}));
  const fresh=[];
  for(const p of parsed){if(!p)continue;done.add(p.f.id);fresh.push(...p.rows);}
  const rows=[...fresh,...stored.rows].sort((a,b)=>String(b.filed).localeCompare(String(a.filed))).slice(0,9000);
  await putValue(sql,"bp-pit",{rows,done:[...done].slice(-8000)});
  meta.pit={filings:list.length,parsedNow:fresh.length,backlog:list.filter(f=>!done.has(f.id)).length};
 }catch(e){meta.errors.pit=e.message;}

 // Deal history (CSV) and named holders: catch-up work, bounded per refresh
 try{meta.dealHistory=await backfillDeals(sql,cookie);}catch(e){meta.errors.dealHistory=e.message;}
 try{meta.holders=await ingestHolders(sql,cookie,{budget:holderBudget});}catch(e){meta.errors.holders=e.message;}

 // 4. Analyst / institutional-investor meets, last 21 days
 try{
  const from=ddmmyyyy(new Date(now.getTime()-21*86400000));
  const meets=parseMeets(await nseApi(`/api/corporate-announcements?index=equities&from_date=${from}&to_date=${to}&subject=${encodeURIComponent("Analysts/Institutional Investor Meet/Con. Call Updates")}`,cookie));
  if(meets.length)await putValue(sql,"bp-meets",{rows:meets.slice(0,2500),from,to});
  meta.meets=meets.length;
 }catch(e){meta.errors.meets=e.message;}

 await putValue(sql,"bp-meta",meta);
 return meta;
}

/** Bulk + block deal history from NSE's CSV download (complete, unlike the 70-row JSON). 90 days once, then the last 7. */
export async function backfillDeals(sql,cookie){
 const flag=(await getValue(sql,"bp-deals-backfill"))?.value;
 const span=flag?.done?7:90;
 const now=ist(),out={span,days:0,rows:0};
 const store=new Map();
 for(const [opt,kind] of [["bulk_deals","BULK"],["block_deals","BLOCK"]]){
  for(let end=0;end<span;end+=30){
   const to=new Date(now.getTime()-end*86400000),from=new Date(now.getTime()-Math.min(span,end+29)*86400000);
   const csv=await nseText(`/api/historicalOR/bulk-block-short-deals?optionType=${opt}&from=${ddmmyyyy(from)}&to=${ddmmyyyy(to)}&csv=true`,cookie,SITE+"/report-detail/display-bulk-and-block-deals");
   for(const d of parseDealsCsv(csv,kind)){const k=d.date;if(!store.has(k))store.set(k,{BULK:null,BLOCK:null});const e=store.get(k);(e[kind]||=[]).push(d);}
  }
 }
 const days=(await getValue(sql,"bp-deals-days"))?.value||[];
 for(const [d,byKind] of store){
  const existing=(await getValue(sql,"bp-deals:"+d))?.value||[];
  // The CSV is complete for bulk and block; short-selling rows only come from the daily snapshot.
  const keep=existing.filter(r=>!(byKind[r.kind]));
  const rows=[...keep,...(byKind.BULK||[]),...(byKind.BLOCK||[])];
  await putValue(sql,"bp-deals:"+d,rows);out.rows+=rows.length;out.days++;
  if(!days.includes(d))days.push(d);
 }
 days.sort().reverse();
 await putValue(sql,"bp-deals-days",days.slice(0,120));
 await putValue(sql,"bp-deals-backfill",{done:true,at:new Date().toISOString(),last:out});
 return out;
}

// ---------- named holders from shareholding-pattern filings (table bp_holders) ----------
export async function ensureHolderTables(sql){
 await sql`CREATE TABLE IF NOT EXISTS bp_holders (symbol TEXT NOT NULL, quarter DATE NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL,
   promoter BOOLEAN NOT NULL DEFAULT false, shares NUMERIC, pct NUMERIC, company TEXT, record_id TEXT, filing TEXT,
   PRIMARY KEY (symbol, quarter, name, category))`;
 await sql`CREATE INDEX IF NOT EXISTS bp_holders_name_idx ON bp_holders (lower(name))`;
 await sql`CREATE TABLE IF NOT EXISTS bp_shp_done (record_id TEXT PRIMARY KEY, symbol TEXT, quarter DATE, holders INTEGER, done_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
}
/** Read up to `budget` unread shareholding filings (newest first) from the last ~6 months. */
export async function ingestHolders(sql,cookie,{budget=100}={}){
 await ensureHolderTables(sql);
 const now=ist(),list=[];
 for(let m=0;m<6;m++){
  const to=new Date(now.getTime()-m*30*86400000),from=new Date(now.getTime()-(m*30+29)*86400000);
  try{list.push(...parseShpList(await nseApi(`/api/corporate-share-holdings-master?index=equities&from_date=${ddmmyyyy(from)}&to_date=${ddmmyyyy(to)}`,cookie,SITE+"/companies-listing/corporate-filings-shareholding-pattern")));}catch{}
 }
 const done=new Set((await sql`SELECT record_id FROM bp_shp_done`).map(r=>r.record_id));
 const todo=list.filter(f=>f.recordId&&!done.has(f.recordId)).slice(0,budget);
 let filings=0,holders=0;
 await pool(todo,6,async f=>{
  const r=parseShpXml(await archive(f.xbrl));
  const symbol=r.symbol||f.symbol;
  const seen=new Set(),rows=r.holders.filter(h=>{const k=h.name+"|"+h.category;if(seen.has(k))return false;seen.add(k);return true;});
  await sql`DELETE FROM bp_holders WHERE symbol=${symbol} AND quarter=${f.quarter}`;
  if(rows.length)await sql`INSERT INTO bp_holders (symbol,quarter,name,category,promoter,shares,pct,company,record_id,filing)
    SELECT ${symbol},${f.quarter}::date,n,c,p,s,pc,${f.company||r.company},${f.recordId},${f.xbrl}
    FROM unnest(${rows.map(h=>h.name)}::text[],${rows.map(h=>h.category)}::text[],${rows.map(h=>h.promoter)}::boolean[],${rows.map(h=>h.shares)}::numeric[],${rows.map(h=>h.pct)}::numeric[]) AS t(n,c,p,s,pc)
    ON CONFLICT (symbol,quarter,name,category) DO UPDATE SET shares=EXCLUDED.shares,pct=EXCLUDED.pct,promoter=EXCLUDED.promoter`;
  await sql`INSERT INTO bp_shp_done (record_id,symbol,quarter,holders) VALUES (${f.recordId},${symbol},${f.quarter}::date,${rows.length}) ON CONFLICT (record_id) DO NOTHING`;
  filings++;holders+=rows.length;
 });
 const backlog=list.filter(f=>f.recordId&&!done.has(f.recordId)).length-filings;
 return {listed:list.length,filings,holders,backlog:Math.max(0,backlog)};
}
/** Named holders for a symbol (latest two quarters) or by holder name (latest quarter per stock, with the prior %). */
export async function holderData(sql,{symbol=null,q=null,limit=500}={}){
 await ensureHolderTables(sql);
 if(symbol){
  const S=String(symbol).toUpperCase();
  const qs=(await sql`SELECT DISTINCT quarter FROM bp_holders WHERE symbol=${S} ORDER BY quarter DESC LIMIT 2`).map(r=>r.quarter);
  if(!qs.length)return {rows:[],quarters:[]};
  const rows=await sql`SELECT symbol,company,quarter,name,category,promoter,shares::float8 AS shares,pct::float8 AS pct,filing FROM bp_holders WHERE symbol=${S} AND quarter=ANY(${qs}::date[]) ORDER BY quarter DESC, pct DESC NULLS LAST`;
  return {rows,quarters:qs};
 }
 const Q=String(q||"").trim();
 if(Q.length<3)return {rows:[],quarters:[],note:"Type at least 3 letters of a holder's name, or a stock symbol."};
 const rows=await sql`WITH hit AS (SELECT DISTINCT ON (symbol,name,category) symbol,company,quarter,name,category,promoter,shares,pct,filing
    FROM bp_holders WHERE lower(name) LIKE ${"%"+Q.toLowerCase()+"%"} ORDER BY symbol,name,category,quarter DESC)
   SELECT h.symbol,h.company,h.quarter,h.name,h.category,h.promoter,h.shares::float8 AS shares,h.pct::float8 AS pct,h.filing,
    (SELECT p.pct::float8 FROM bp_holders p WHERE p.symbol=h.symbol AND p.name=h.name AND p.category=h.category AND p.quarter<h.quarter ORDER BY p.quarter DESC LIMIT 1) AS prev_pct
   FROM hit h ORDER BY h.pct DESC NULLS LAST LIMIT ${limit}`;
 return {rows};
}

/** Refresh when older than 30 minutes (one refresh at a time); callers always get what is stored. */
export async function ensureFresh(sql,opts){
 const meta=(await getValue(sql,"bp-meta"))?.value;
 if(meta&&Date.now()-Date.parse(meta.at)<TTL_MS)return meta;
 const lock=await getValue(sql,"bp-lock");
 if(lock&&Date.now()-Date.parse(lock.value.at)<LOCK_MS)return meta||null;
 await putValue(sql,"bp-lock",{at:new Date().toISOString()});
 try{return await refreshAll(sql,opts);}catch(e){
  const m={...(meta||{}),lastError:e.message,lastErrorAt:new Date().toISOString()};
  await putValue(sql,"bp-meta",{...m,at:meta?.at||new Date(0).toISOString()});
  return m;
 }
}
export async function forceRefresh(sql,opts){await putValue(sql,"bp-lock",{at:new Date().toISOString()});return refreshAll(sql,opts);}

/** Everything stored, optionally for one symbol or a name search (investor/person/company). */
export async function bigPlayerData(sql,{symbol=null,q=null,days=30}={}){
 const S=symbol?String(symbol).toUpperCase():null;
 const Q=q?String(q).toLowerCase():null;
 const keep=r=>(!S||r.symbol===S)&&(!Q||[r.client,r.acquirer,r.person,r.company,r.symbol].some(v=>v&&String(v).toLowerCase().includes(Q)));
 const dayList=((await getValue(sql,"bp-deals-days"))?.value||[]).slice(0,days);
 const dealDays=await Promise.all(dayList.map(d=>getValue(sql,"bp-deals:"+d).then(v=>v?.value||[]).catch(()=>[])));
 const deals=dealDays.flat().filter(keep);
 const sast=((await getValue(sql,"bp-sast"))?.value?.rows||[]).filter(keep);
 const pit=((await getValue(sql,"bp-pit"))?.value?.rows||[]).filter(keep);
 const meets=((await getValue(sql,"bp-meets"))?.value?.rows||[]).filter(r=>(!S||r.symbol===S)&&(!Q||[r.company,r.symbol].some(v=>v&&v.toLowerCase().includes(Q))));
 const meta=(await getValue(sql,"bp-meta"))?.value||null;
 return {deals,sast,pit,meets,dealDays:dayList,meta};
}
