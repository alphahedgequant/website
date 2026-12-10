// Server-only: US off-exchange (dark pool / ATS, internalizer) and exchange (ECN) volume, stored in Neon.
//   table dp_daily (d, sym, off, short, exempt)   FINRA regShoDaily per symbol per trading day (symbols with >= 20,000 shares off-exchange)
//   ipo_store keys:
//     dp-days            [{date, off, short, shortRatio, symbols}] ingested FINRA days, newest first (market totals use every symbol)
//     dp-empty           FINRA dates checked that had no records (holidays), with check time
//     dp-venues          {days:[Cboe venue days]} oldest first, up to 130 trading days
//     dp-week:<monday>   FINRA weekly NMS Tier 1 totals: ATS and non-ATS firms, ATS and non-ATS symbols
//     dp-weeks           stored weeks, newest first;  dp-week-miss:<monday>  last time an unpublished week was checked
//     dp-cons:<SYM>      Yahoo daily bars [[date, volume, close]] for consolidated volume
//     dp-symv:<SYM>:<monday>  per-venue weekly breakdown for one symbol (cached FINRA query)
//     dp-meta, dp-lock
import {getValue,putValue} from "./ipoStore.mjs";
import {aggregateRegSho,dayTotals,parseCboeHistory,parseCsvObjects,weeklyFirms,weeklySymbols,unusualWeekly,dailyLeaders,
 yahooBars,consFor,weekVolume,recentMondays,addDays,groupShares,atsName} from "./darkPool.mjs";

const FINRA="https://api.finra.org/data/group/otcMarket/name/";
const CBOE_HISTORY="https://ww2.cboe.com/us/equities/market_share/market/csv/history/?bias=volume&auctions=y&oddLots=y&subdollars=y";
const UA="Mozilla/5.0 (compatible; AlphaHedgeQuant/1.0; +https://alphahedgequant.com)";
const PAGE=5000,MIN_STORE=20000,KEEP_DAYS=70,KEEP_WEEKS=12,TTL_MS=3*3600000,LOCK_MS=280000;

async function pool(items,n,fn){const out=[];let i=0;await Promise.all(Array.from({length:Math.min(n,items.length)},async()=>{while(i<items.length){const k=i++;try{out[k]=await fn(items[k]);}catch{out[k]=null;}}}));return out;}

// Optional FINRA API credentials (FINRA_API_CLIENT_ID / FINRA_API_CLIENT_SECRET). Public datasets also answer without them.
let token=null;
async function finraAuth(){
 const id=process.env.FINRA_API_CLIENT_ID,secret=process.env.FINRA_API_CLIENT_SECRET;
 if(!id||!secret)return {};
 if(token&&token.exp>Date.now()+60000)return {Authorization:"Bearer "+token.value};
 const r=await fetch("https://ews.fip.finra.org/fip/rest/ews/oauth2/access_token?grant_type=client_credentials",{method:"POST",
  headers:{Authorization:"Basic "+Buffer.from(id+":"+secret).toString("base64")},signal:AbortSignal.timeout(10000)});
 if(!r.ok)return {};
 const j=await r.json();
 token={value:j.access_token,exp:Date.now()+(Number(j.expires_in)||1800)*1000};
 return {Authorization:"Bearer "+token.value};
}
/** One FINRA Query API request. Returns {total, rows}. CSV for large daily pulls, JSON otherwise. */
async function finraPage(dataset,body,{csv=false}={}){
 const r=await fetch(FINRA+dataset,{method:"POST",cache:"no-store",signal:AbortSignal.timeout(25000),
  headers:{"Content-Type":"application/json",Accept:csv?"text/plain":"application/json","User-Agent":UA,...await finraAuth()},
  body:JSON.stringify(body)});
 if(r.status===204)return {total:0,rows:[]};
 if(!r.ok)throw Error("FINRA "+dataset+" HTTP "+r.status);
 const total=Number(r.headers.get("record-total"))||0;
 const text=await r.text();
 return {total,rows:csv?parseCsvObjects(text):(text?JSON.parse(text):[])};
}
/** All pages of a FINRA query. */
export async function finraAll(dataset,body,opts){
 const first=await finraPage(dataset,{...body,limit:PAGE,offset:0},opts);
 const rows=[...first.rows];
 const offsets=[];for(let o=PAGE;o<first.total;o+=PAGE)offsets.push(o);
 const rest=await pool(offsets,3,o=>finraPage(dataset,{...body,limit:PAGE,offset:o},opts));
 for(const p of rest){if(!p)throw Error("FINRA "+dataset+" page failed");rows.push(...p.rows);}
 return {total:first.total,rows};
}
const eq=(fieldName,fieldValue)=>({fieldName,compareType:"EQUAL",fieldValue});

/** US Eastern calendar date now. */
export function usToday(now=new Date()){return new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);}
function weekdaysBack(today,n){const out=[];let d=today;while(out.length<n){const w=new Date(d+"T00:00:00Z").getUTCDay();if(w>0&&w<6)out.push(d);d=addDays(d,-1);}return out;}

export async function ensureDpTables(sql){
 await sql`CREATE TABLE IF NOT EXISTS dp_daily (d DATE NOT NULL, sym TEXT NOT NULL, off DOUBLE PRECISION NOT NULL, short DOUBLE PRECISION, exempt DOUBLE PRECISION, PRIMARY KEY (sym, d))`;
 await sql`CREATE INDEX IF NOT EXISTS dp_daily_d_idx ON dp_daily (d, off DESC)`;
}
async function getMany(sql,keys){
 if(!keys.length)return new Map();
 const rows=await sql`SELECT key, value FROM ipo_store WHERE key = ANY(${keys}::text[])`;
 return new Map(rows.map(r=>[r.key,r.value]));
}

// ---------- daily FINRA off-exchange volume ----------
async function ingestDay(sql,date){
 const {total,rows}=await finraAll("regShoDaily",{compareFilters:[eq("tradeReportDate",date)],
  fields:["securitiesInformationProcessorSymbolIdentifier","shortParQuantity","shortExemptParQuantity","totalParQuantity","reportingFacilityCode"]},{csv:true});
 if(!total)return null;
 if(rows.length<total)throw Error(`FINRA ${date}: got ${rows.length} of ${total} rows`);
 const agg=aggregateRegSho(rows);
 const keep=agg.filter(r=>r.off>=MIN_STORE);
 await sql`DELETE FROM dp_daily WHERE d=${date}::date`;
 for(let i=0;i<keep.length;i+=2000){
  const c=keep.slice(i,i+2000);
  await sql`INSERT INTO dp_daily (d,sym,off,short,exempt) SELECT ${date}::date,s,o,sh,e
   FROM unnest(${c.map(r=>r.sym)}::text[],${c.map(r=>r.off)}::float8[],${c.map(r=>r.short)}::float8[],${c.map(r=>r.exempt)}::float8[]) AS t(s,o,sh,e)
   ON CONFLICT (sym,d) DO UPDATE SET off=EXCLUDED.off,short=EXCLUDED.short,exempt=EXCLUDED.exempt`;
 }
 return {date,...dayTotals(agg),stored:keep.length};
}
/** Ingest missing trading days, newest first, up to `budget` days. Covers the last ~60 weekdays. */
async function refreshDaily(sql,{budget=2,span=60,recheck=0,deadline=Infinity}={}){
 let days=(await getValue(sql,"dp-days"))?.value||[];
 // FINRA occasionally republishes a day's file; the evening cron re-reads the newest stored days.
 for(const old of [...days].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,recheck)){
  if(Date.now()>deadline)break;
  const r=await ingestDay(sql,old.date);
  if(r)days=days.map(d=>d.date===old.date?r:d);
 }
 const empty=(await getValue(sql,"dp-empty"))?.value||{};
 const have=new Set(days.map(d=>d.date));
 const today=usToday();
 const todo=weekdaysBack(today,span).filter(d=>!have.has(d)&&!(empty[d]&&(d<addDays(today,-3)||Date.now()-Date.parse(empty[d])<2*3600000)));
 const out={tried:0,added:[]};
 for(const d of todo.slice(0,budget)){
  if(Date.now()>deadline)break;
  out.tried++;
  const r=await ingestDay(sql,d);
  if(r){days.push(r);have.add(d);out.added.push(d);delete empty[d];}
  else empty[d]=new Date().toISOString();
 }
 days.sort((a,b)=>b.date.localeCompare(a.date));
 const kept=days.slice(0,KEEP_DAYS);
 if(days.length>KEEP_DAYS)await sql`DELETE FROM dp_daily WHERE d < ${kept[kept.length-1].date}::date`;
 await putValue(sql,"dp-days",kept);
 const cutoff=addDays(today,-(span*2));
 await putValue(sql,"dp-empty",Object.fromEntries(Object.entries(empty).filter(([d])=>d>=cutoff)));
 out.backlog=Math.max(0,todo.length-out.tried);
 return out;
}

// ---------- Cboe exchange / TRF volume ----------
async function refreshVenues(sql){
 const r=await fetch(CBOE_HISTORY,{cache:"no-store",signal:AbortSignal.timeout(15000),headers:{"User-Agent":UA,Accept:"text/csv,*/*"}});
 if(!r.ok)throw Error("Cboe HTTP "+r.status);
 const fresh=parseCboeHistory(await r.text());
 if(!fresh.length)throw Error("Cboe returned no days");
 const stored=(await getValue(sql,"dp-venues"))?.value?.days||[];
 const by=new Map(stored.map(d=>[d.date,d]));
 for(const d of fresh)by.set(d.date,d);
 const days=[...by.values()].sort((a,b)=>a.date.localeCompare(b.date)).slice(-130);
 await putValue(sql,"dp-venues",{days});
 return {days:days.length,latest:days[days.length-1].date};
}

// ---------- FINRA weekly ATS / non-ATS (NMS Tier 1) ----------
async function fetchWeek(week,tier="T1"){
 const base=[eq("weekStartDate",week),eq("tierIdentifier",tier)];
 const atsF=await finraAll("weeklySummary",{compareFilters:[...base,eq("summaryTypeCode","ATS_W_FIRM")]});
 if(!atsF.total)return null;
 const [otcF,atsS,otcS]=await Promise.all([
  finraAll("weeklySummary",{compareFilters:[...base,eq("summaryTypeCode","OTC_W_FIRM")]}),
  finraAll("weeklySummary",{compareFilters:[...base,eq("summaryTypeCode","ATS_W_SMBL")],fields:["issueSymbolIdentifier","issueName","totalWeeklyShareQuantity","totalWeeklyTradeCount","totalNotionalSum"]}),
  finraAll("weeklySummary",{compareFilters:[...base,eq("summaryTypeCode","OTC_W_SMBL")],fields:["issueSymbolIdentifier","totalWeeklyShareQuantity","totalWeeklyTradeCount","totalNotionalSum"]}),
 ]);
 const a=weeklySymbols(atsS.rows),o=weeklySymbols(otcS.rows);
 const first=atsF.rows[0]||{};
 return {week,tier,published:first.initialPublishedDate||null,updated:first.lastUpdateDate||null,
  atsFirms:weeklyFirms(atsF.rows),otcFirms:weeklyFirms(otcF.rows),ats:a.rows,otc:o.rows,names:a.names};
}
async function refreshWeekly(sql,{budget=2,deadline=Infinity}={}){
 const weeks=(await getValue(sql,"dp-weeks"))?.value||[];
 const have=new Set(weeks);
 const cands=recentMondays(usToday(),KEEP_WEEKS+2,1).filter(w=>!have.has(w));
 const out={checked:0,added:[]};
 for(const w of cands){
  if(out.checked>=budget||Date.now()>deadline)break;
  const miss=(await getValue(sql,"dp-week-miss:"+w))?.value;
  if(miss&&Date.now()-Date.parse(miss.at)<6*3600000)continue;
  out.checked++;
  const data=await fetchWeek(w);
  if(!data){await putValue(sql,"dp-week-miss:"+w,{at:new Date().toISOString()});continue;}
  await putValue(sql,"dp-week:"+w,data);
  weeks.push(w);out.added.push(w);
 }
 weeks.sort().reverse();
 await putValue(sql,"dp-weeks",weeks.slice(0,KEEP_WEEKS));
 out.stored=Math.min(weeks.length,KEEP_WEEKS);
 return out;
}

// ---------- Yahoo consolidated volume ----------
const yahooSym=s=>/^[A-Z][A-Z0-9.]{0,9}$/.test(s)?s.replace(/\./g,"-"):null;
async function yahoo(sym){
 const y=yahooSym(sym);if(!y)return null;
 const r=await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(y)}?range=6mo&interval=1d`,
  {cache:"no-store",headers:{"User-Agent":UA,Accept:"application/json"},signal:AbortSignal.timeout(9000)});
 if(!r.ok)return null;
 return yahooBars(await r.json());
}
/** Make sure dp-cons:<sym> covers `date`; refetch when it does not and the cache is over 2 hours old. */
async function ensureCons(sql,syms,date,{budget=60}={}){
 const keys=syms.map(s=>"dp-cons:"+s);
 const have=await getMany(sql,keys);
 const stale=syms.filter(s=>{const v=have.get("dp-cons:"+s);return !v||(!(v.bars||[]).some(b=>b[0]===date)&&Date.now()-Date.parse(v.at)>2*3600000);}).slice(0,budget);
 await pool(stale,8,async s=>{const bars=await yahoo(s);if(bars?.length){const v={at:new Date().toISOString(),bars};await putValue(sql,"dp-cons:"+s,v);have.set("dp-cons:"+s,v);}});
 return new Map(syms.map(s=>[s,have.get("dp-cons:"+s)?.bars||null]));
}

// ---------- refresh orchestration ----------
// `seconds` caps the whole refresh so it always finishes (and saves) inside the function's time limit.
async function refreshAll(sql,{dayBudget=2,weekBudget=2,consBudget=40,recheck=0,seconds=60}={}){
 await ensureDpTables(sql);
 const deadline=Date.now()+seconds*1000;
 const meta={at:new Date().toISOString(),errors:{}};
 try{meta.venues=await refreshVenues(sql);}catch(e){meta.errors.venues=e.message;}
 try{meta.daily=await refreshDaily(sql,{budget:dayBudget,recheck,deadline});}catch(e){meta.errors.daily=e.message;}
 try{meta.weekly=await refreshWeekly(sql,{budget:weekBudget,deadline});}catch(e){meta.errors.weekly=e.message;}
 try{
  const days=(await getValue(sql,"dp-days"))?.value||[];
  if(days[0]){
   // Consolidated volume for the daily top 100 and the latest week's top 150 dark pool stocks.
   const daily=(await sql`SELECT sym FROM dp_daily WHERE d=${days[0].date}::date ORDER BY off DESC LIMIT 100`).map(r=>r.sym);
   const wk=((await getValue(sql,"dp-weeks"))?.value||[])[0];
   const weekly=wk?(((await getValue(sql,"dp-week:"+wk))?.value?.ats)||[]).slice(0,150).map(r=>r[0]):[];
   const top=[...new Set([...daily,...weekly])];
   const m=await ensureCons(sql,top,days[0].date,{budget:Date.now()>deadline?0:consBudget});
   meta.cons={symbols:top.length,covered:[...m.values()].filter(b=>b?.some(x=>x[0]===days[0].date)).length};
  }
 }catch(e){meta.errors.cons=e.message;}
 await putValue(sql,"dp-meta",meta);
 // Pre-build the board payload so visitors never wait for it.
 try{await putValue(sql,"dp-view",await darkPoolData(sql));}catch(e){console.error("[dark-pool] view",e instanceof Error?e.message:e);}
 return meta;
}
export async function ensureFresh(sql,opts){
 const meta=(await getValue(sql,"dp-meta"))?.value;
 // While the history is still being filled in, refresh every 10 minutes instead of every 3 hours.
 const backfilling=!meta||meta.daily?.backlog>0||(meta.weekly&&meta.weekly.stored<KEEP_WEEKS-2);
 if(meta&&Date.now()-Date.parse(meta.at)<(backfilling?10*60000:TTL_MS))return meta;
 const lock=await getValue(sql,"dp-lock");
 if(lock&&Date.now()-Date.parse(lock.value.at)<LOCK_MS)return meta||null;
 await putValue(sql,"dp-lock",{at:new Date().toISOString()});
 try{return await refreshAll(sql,opts);}catch(e){
  const m={...(meta||{}),lastError:e.message,lastErrorAt:new Date().toISOString()};
  await putValue(sql,"dp-meta",{...m,at:meta?.at||new Date(0).toISOString()});
  return m;
 }
}
export async function forceRefresh(sql,opts){await putValue(sql,"dp-lock",{at:new Date().toISOString()});return refreshAll(sql,opts);}

// ---------- reads ----------
async function storedWeeks(sql,n=7){
 const list=((await getValue(sql,"dp-weeks"))?.value||[]).slice(0,n);
 const m=await getMany(sql,list.map(w=>"dp-week:"+w));
 return list.map(w=>m.get("dp-week:"+w)).filter(Boolean);
}

/** Everything the board shows, without per-symbol detail. */
export async function darkPoolData(sql){
 await ensureDpTables(sql);
 const [days,venuesV,meta]=await Promise.all([getValue(sql,"dp-days"),getValue(sql,"dp-venues"),getValue(sql,"dp-meta")]);
 const dayList=days?.value||[];
 const venueDays=venuesV?.value?.days||[];
 const out={meta:meta?.value||null,market:null,daily:null,weekly:null};

 if(venueDays.length){
  const last=venueDays[venueDays.length-1];
  out.market={date:last.date,venues:last.venues,groups:groupShares(last),lit:last.lit,off:last.off,total:last.total,offPct:last.offPct,
   series:venueDays.map(d=>({date:d.date,offPct:d.offPct,total:d.total,off:d.off}))};
 }

 if(dayList.length){
  const latest=dayList[0].date;
  const rows=await sql`SELECT sym, off, short, exempt FROM dp_daily WHERE d=${latest}::date ORDER BY off DESC LIMIT 600`;
  const syms=rows.map(r=>r.sym);
  const hrows=await sql`SELECT sym, d, off FROM dp_daily WHERE sym = ANY(${syms}::text[]) AND d < ${latest}::date AND d >= ${addDays(latest,-45)}::date ORDER BY d DESC`;
  const hist=new Map();for(const r of hrows){const a=hist.get(r.sym)||[];a.push(r.off);hist.set(r.sym,a);}
  const consKeys=syms.slice(0,100).map(s=>"dp-cons:"+s);
  const cm=await getMany(sql,consKeys);
  const cons=new Map();for(const s of syms.slice(0,100)){const c=consFor(cm.get("dp-cons:"+s)?.bars,latest);if(c)cons.set(s,c);}
  const leaders=dailyLeaders(rows,hist,cons);
  out.daily={date:latest,totals:dayList[0],
   series:[...dayList].reverse().map(d=>({date:d.date,off:d.off,shortRatio:d.shortRatio})),
   leaders:leaders.slice(0,200),
   rising:leaders.filter(r=>r.rel!==null&&r.off>=1e6&&r.days>=10).sort((a,b)=>b.rel-a.rel).slice(0,60),
   shortHeavy:leaders.filter(r=>r.off>=2e6).sort((a,b)=>b.shortRatio-a.shortRatio).slice(0,60),
   daysStored:dayList.length};
 }

 const weeks=await storedWeeks(sql,7);
 if(weeks.length){
  const w=weeks[0];
  const otcBy=new Map(w.otc.map(r=>[r[0],r]));
  const top=w.ats.slice(0,150);
  const cm=await getMany(sql,top.map(r=>"dp-cons:"+r[0]));
  const symbols=top.map(([sym,sh,tr,notional])=>{
   const o=otcBy.get(sym);const vol=weekVolume(cm.get("dp-cons:"+sym)?.bars,w.week);
   return {sym,name:w.names?.[sym]||null,ats:sh,trades:tr,notional,avgSize:tr?Math.round(sh/tr):null,otc:o?o[1]:null,
    atsPct:vol?Math.round(sh/vol*1000)/10:null,offPct:vol&&o?Math.min(100,Math.round((sh+o[1])/vol*1000)/10):null};
  });
  const atsTotal=w.atsFirms.reduce((s,r)=>s+r.shares,0),otcTotal=w.otcFirms.reduce((s,r)=>s+r.shares,0);
  const blocky=w.ats.filter(r=>r[1]>=1e6&&r[2]).map(([sym,sh,tr,notional])=>({sym,name:w.names?.[sym]||null,ats:sh,trades:tr,avgSize:Math.round(sh/tr),avgValue:notional?Math.round(notional/tr):null}))
   .sort((a,b)=>b.avgValue-a.avgValue).slice(0,40);
  out.weekly={week:w.week,weekEnd:addDays(w.week,4),tier:w.tier,published:w.published,updated:w.updated,
   atsTotal,otcTotal,atsFirms:w.atsFirms,otcFirms:w.otcFirms.slice(0,60),otcFirmCount:w.otcFirms.length,symbols,blocky,
   unusual:unusualWeekly(weeks).slice(0,60).map(r=>({...r,name:w.names?.[r.sym]||null})),
   history:[...weeks].reverse().map(x=>({week:x.week,ats:x.atsFirms.reduce((s,r)=>s+r.shares,0),otc:x.otcFirms.reduce((s,r)=>s+r.shares,0)})),
   weeksStored:weeks.length};
 }
 return out;
}

/** Per-venue weekly breakdown for one symbol: ATS by venue, and non-ATS firms (FINRA ATS_W_SMBL_FIRM / OTC_W_SMBL_FIRM). */
async function symbolVenues(sql,sym,week,tier){
 const key=`dp-symv:${sym}:${week}:${tier}`;
 const c=await getValue(sql,key);
 if(c)return c.value;
 const base=[eq("weekStartDate",week),eq("tierIdentifier",tier),eq("issueSymbolIdentifier",sym)];
 const [a,o]=await Promise.all([
  finraAll("weeklySummary",{compareFilters:[...base,eq("summaryTypeCode","ATS_W_SMBL_FIRM")]}),
  finraAll("weeklySummary",{compareFilters:[...base,eq("summaryTypeCode","OTC_W_SMBL_FIRM")]}),
 ]);
 const v={week,tier,ats:weeklyFirms(a.rows),otc:weeklyFirms(o.rows).slice(0,25),name:(a.rows[0]||o.rows[0])?.issueName||null};
 if(a.total||o.total)await putValue(sql,key,v);
 return v;
}

/** One symbol: daily off-exchange history, weekly ATS/non-ATS history and the latest per-venue split. */
export async function symbolData(sql,symbol){
 await ensureDpTables(sql);
 const sym=String(symbol).toUpperCase();
 const daily=await sql`SELECT to_char(d,'YYYY-MM-DD') AS d, off, short, exempt FROM dp_daily WHERE sym=${sym} ORDER BY d DESC LIMIT 70`;
 const weeks=await storedWeeks(sql,KEEP_WEEKS);
 const bars=(await ensureCons(sql,[sym],daily[0]?.d||usToday(),{budget:1})).get(sym)||[];
 const barBy=new Map(bars.map((b,i)=>[b[0],{vol:b[1],close:b[2],prev:i?bars[i-1][2]:null}]));
 const days=[...daily].reverse().map(r=>{const b=barBy.get(r.d);return {date:r.d,off:r.off,short:r.short,shortRatio:r.off?Math.round(r.short/r.off*1000)/10:null,
  cons:b?.vol??null,offPct:b?.vol?Math.min(100,Math.round(r.off/b.vol*1000)/10):null,close:b?.close??null};});
 const weekly=[...weeks].reverse().map(w=>{
  const a=w.ats.find(r=>r[0]===sym),o=w.otc.find(r=>r[0]===sym),vol=weekVolume(bars,w.week);
  return {week:w.week,ats:a?a[1]:0,atsTrades:a?a[2]:0,otc:o?o[1]:0,cons:vol,atsPct:vol&&a?Math.round(a[1]/vol*1000)/10:null,otcPct:vol&&o?Math.round(o[1]/vol*1000)/10:null};
 });
 let name=weeks.find(w=>w.names?.[sym])?.names[sym]||null,venues=null;
 // Tier 1 (S&P 500, Russell 1000, large ETFs) is published ~2 weeks after the week; other NMS stocks (Tier 2) ~4 weeks after.
 try{
  if(weeks[0]){
   venues=await symbolVenues(sql,sym,weeks[0].week,"T1");
   if(!venues.ats.length&&!venues.otc.length){
    const t2=addDays(weeks[0].week,-14);
    const v2=await symbolVenues(sql,sym,t2,"T2");
    if(v2.ats.length||v2.otc.length)venues=v2;
   }
   name=name||venues?.name||null;
  }
 }catch(e){venues={error:"FINRA venue breakdown temporarily unavailable"};}
 return {sym,name,days,weekly,venues,hasData:days.length>0||weekly.some(w=>w.ats||w.otc)};
}
export {atsName};
