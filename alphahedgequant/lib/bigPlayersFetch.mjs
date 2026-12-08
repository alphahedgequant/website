// Server-only: refresh big-player filings from NSE into Neon (ipo_store key-value table).
//   bp-deals:<YYYY-MM-DD>  daily bulk/block/short deals (NSE serves only the latest day, so we keep history)
//   bp-deals-days          list of stored deal days (newest first, max 90)
//   bp-sast                last 45 days of SAST Reg 29 disclosures
//   bp-pit                 parsed insider trades (newest first, max 3000) + ids of parsed filings
//   bp-meets               last 21 days of analyst / institutional-investor meet notices
//   bp-meta                last refresh time, counts, errors
import {getValue,putValue} from "./ipoStore.mjs";
import {parseLargeDeals,parseSast,parsePitList,parsePitXml,parseMeets} from "./bigPlayers.mjs";

const SITE="https://www.nseindia.com";
const PAGE=SITE+"/companies-listing/corporate-filings-insider-trading";
const UA="Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const TTL_MS=30*60000,LOCK_MS=110000;

export async function nseSession(page=PAGE){
 const r=await fetch(page,{cache:"no-store",redirect:"follow",signal:AbortSignal.timeout(9000),
  headers:{"User-Agent":UA,Accept:"text/html,application/xhtml+xml","Accept-Language":"en-IN,en;q=0.9"}});
 const set=typeof r.headers.getSetCookie==="function"?r.headers.getSetCookie():[];
 const cookie=set.map(c=>c.split(";")[0]).filter(Boolean).join("; ");
 if(!r.ok&&!cookie)throw Error("NSE page HTTP "+r.status);
 return cookie;
}
export async function nseApi(path,cookie,referer=PAGE){
 const r=await fetch(SITE+path,{cache:"no-store",signal:AbortSignal.timeout(12000),
  headers:{"User-Agent":UA,Accept:"application/json, text/plain, */*","Accept-Language":"en-IN,en;q=0.9",Referer:referer,...(cookie?{Cookie:cookie}:{})}});
 if(!r.ok)throw Error("NSE "+path.split("?")[0]+" HTTP "+r.status);
 return r.json();
}
async function archive(url){
 const r=await fetch(url,{cache:"no-store",signal:AbortSignal.timeout(9000),headers:{"User-Agent":UA,Accept:"application/xml,text/xml,*/*"}});
 if(!r.ok)throw Error("HTTP "+r.status);
 return r.text();
}
const ddmmyyyy=d=>`${String(d.getUTCDate()).padStart(2,"0")}-${String(d.getUTCMonth()+1).padStart(2,"0")}-${d.getUTCFullYear()}`;
const ist=()=>new Date(Date.now()+19800000);
async function pool(items,n,fn){const out=[];let i=0;await Promise.all(Array.from({length:Math.min(n,items.length)},async()=>{while(i<items.length){const k=i++;try{out[k]=await fn(items[k]);}catch{out[k]=null;}}}));return out;}

async function refreshAll(sql,{pitBudget=40}={}){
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
  const parsed=await pool(todo,4,async f=>({f,rows:parsePitXml(await archive(f.xml),f)}));
  const fresh=[];
  for(const p of parsed){if(!p)continue;done.add(p.f.id);fresh.push(...p.rows);}
  const rows=[...fresh,...stored.rows].sort((a,b)=>String(b.filed).localeCompare(String(a.filed))).slice(0,3000);
  await putValue(sql,"bp-pit",{rows,done:[...done].slice(-6000)});
  meta.pit={filings:list.length,parsedNow:fresh.length,backlog:list.filter(f=>!done.has(f.id)).length};
 }catch(e){meta.errors.pit=e.message;}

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
