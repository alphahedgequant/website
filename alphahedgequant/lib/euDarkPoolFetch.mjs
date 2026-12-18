// Server-only: Cboe Europe daily venue data -> compact day summaries in Neon (ipo_store).
//   eu-dp-days   {days:[summary]} oldest first, up to KEEP days (summaries from lib/euDarkPool.mjs)
//   eu-dp-miss   {date: checkedAt} weekdays that returned no rows (holidays), rechecked after 12 h for recent days
//   eu-dp-meta   {at, latest, stored, backlog, errors}
//   eu-dp-view   board payload built after each refresh;  eu-dp-lock
// Cboe Global Markets is the source; cite it where the data is shown.
import {getValue,putValue} from "./ipoStore.mjs";
import {parseEuVenueCsv,summarizeEuDay,euBoard} from "./euDarkPool.mjs";

const BASE="https://ww2.cboe.com/europe/equities/market_share/market/venue/data/";
const UA="Mozilla/5.0 (compatible; AlphaHedgeQuant/1.0; +https://alphahedgequant.com)";
const KEEP=65,SPAN=95,TTL_MS=3*3600000,LOCK_MS=150000,MISS_RECHECK=12*3600000;

export function londonToday(now=new Date()){return new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/London",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);}
const addDays=(iso,n)=>{const d=new Date(iso+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
/** Completed weekdays before `today`, newest first (today's file is intraday, so it is never stored). */
export function euCandidateDays(today,span=SPAN){
 const out=[];let d=addDays(today,-1);
 for(let i=0;i<span;i++){const w=new Date(d+"T00:00:00Z").getUTCDay();if(w>0&&w<6)out.push(d);d=addDays(d,-1);}
 return out;
}
async function fetchDay(date){
 const r=await fetch(`${BASE}?startDate=${date}&endDate=${date}`,{cache:"no-store",signal:AbortSignal.timeout(15000),headers:{"User-Agent":UA,Accept:"text/csv,*/*"}});
 if(!r.ok)throw new Error("Cboe Europe HTTP "+r.status);
 return parseEuVenueCsv(await r.text());
}

async function refresh(sql,{budget=4,seconds=50}={}){
 const deadline=Date.now()+seconds*1000;
 const stored=(await getValue(sql,"eu-dp-days"))?.value?.days||[];
 const miss=(await getValue(sql,"eu-dp-miss"))?.value||{};
 const have=new Set(stored.map(d=>d.date));
 const today=londonToday();
 const cands=euCandidateDays(today).slice(0,KEEP+10);
 // Newest first, so the latest session lands even when the budget is small; recent holidays are rechecked.
 const todo=cands.filter(d=>!have.has(d)&&(!miss[d]||(d>=addDays(today,-5)&&Date.now()-Date.parse(miss[d])>MISS_RECHECK)));
 const meta={at:new Date().toISOString(),errors:{},added:0};
 let days=[...stored];
 for(const date of todo.slice(0,budget)){
  if(Date.now()>deadline)break;
  try{
   const s=summarizeEuDay(await fetchDay(date),date);
   if(s){days.push(s);delete miss[date];meta.added++;}else miss[date]=new Date().toISOString();
  }catch(e){meta.errors[date]=String(e.message||e).slice(0,160);break;}
 }
 const oldest=cands[Math.min(cands.length,KEEP+10)-1];
 days=days.filter(d=>d.date>=oldest).sort((a,b)=>a.date.localeCompare(b.date)).slice(-KEEP);
 for(const k of Object.keys(miss))if(k<oldest)delete miss[k];
 await putValue(sql,"eu-dp-days",{days});
 await putValue(sql,"eu-dp-miss",miss);
 const haveNow=new Set(days.map(d=>d.date));
 meta.stored=days.length;meta.latest=days.at(-1)?.date||null;
 meta.backlog=cands.slice(0,KEEP).filter(d=>!haveNow.has(d)&&!miss[d]).length;
 await putValue(sql,"eu-dp-meta",meta);
 await putValue(sql,"eu-dp-view",{meta,board:euBoard(days)});
 return meta;
}

/** Refresh when stale (every 3 h; every 5 min while the history is still being filled). Never throws. */
export async function ensureEuFresh(sql,opts){
 const meta=(await getValue(sql,"eu-dp-meta"))?.value;
 const backfilling=!meta||meta.backlog>0;
 if(meta&&Date.now()-Date.parse(meta.at)<(backfilling?5*60000:TTL_MS))return meta;
 const lock=await getValue(sql,"eu-dp-lock");
 if(lock&&Date.now()-Date.parse(lock.value.at)<LOCK_MS)return meta||null;
 await putValue(sql,"eu-dp-lock",{at:new Date().toISOString()});
 try{return await refresh(sql,opts);}catch(e){console.error("[eu-dark-pool]",e instanceof Error?e.message:e);return meta||null;}
}
export async function forceEuRefresh(sql,opts){await putValue(sql,"eu-dp-lock",{at:new Date().toISOString()});return refresh(sql,opts);}
export async function euView(sql){return (await getValue(sql,"eu-dp-view"))?.value||null;}
