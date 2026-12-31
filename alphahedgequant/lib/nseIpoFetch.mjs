// Server-only: NSE public-issue lists (current, upcoming, past), cached in Neon for 10 minutes.
// NSE's JSON endpoints need the cookies its web page sets, so one page request opens a session first.
// If NSE cannot be reached, the last good copy is served and marked stale. Nothing is estimated.
import {nseRows,nseCategorySubs,nseCombinedSubs,nseIssueInfo,issueInfoRows,debutOpen,nseHistoryBars} from "./nseIpo.mjs";
import {getValue,putValue} from "./ipoStore.mjs";
import {istToday} from "./ipoFeed.mjs";

const SITE="https://www.nseindia.com";
const PAGE=SITE+"/market-data/all-upcoming-issues-ipo";
const UA="Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const TTL_MS=10*60000,LOCK_MS=60000,SUBS_TTL_MS=10*60000;
const KEY="nse-ipo",LOCK="nse-ipo-lock";
// NSE now redirects nseindia.com to nseindia.in. Its cookies belong to the host that served the page, and fetch drops
// the Cookie header on a cross-host redirect, so API calls go to that same host.
let BASE=SITE;

export async function session(){
 const r=await fetch(PAGE,{cache:"no-store",redirect:"follow",signal:AbortSignal.timeout(9000),
  headers:{"User-Agent":UA,Accept:"text/html,application/xhtml+xml","Accept-Language":"en-IN,en;q=0.9"}});
 try{const o=new URL(r.url).origin;if(/^https:\/\/(www\.)?nseindia\.(com|in)$/.test(o))BASE=o;}catch{}
 const set=typeof r.headers.getSetCookie==="function"?r.headers.getSetCookie():[];
 const cookie=set.map(c=>c.split(";")[0]).filter(Boolean).join("; ");
 if(!r.ok&&!cookie)throw Error("NSE page HTTP "+r.status);
 return cookie;
}
async function api(path,cookie){
 const r=await fetch(BASE+path,{cache:"no-store",signal:AbortSignal.timeout(9000),
  headers:{"User-Agent":UA,Accept:"application/json, text/plain, */*","Accept-Language":"en-IN,en;q=0.9",Referer:PAGE.replace(SITE,BASE),...(cookie?{Cookie:cookie}:{})}});
 if(!r.ok)throw Error("NSE "+path.split("?")[0]+" HTTP "+r.status);
 return r.json();
}
/**
 * Category demand for one issue from NSE: {at, subs, basis}. "combined" = NSE and BSE bids together (NSE's own update
 * time); "nse" = NSE bids only, when the combined table is missing. null when NSE gives neither.
 */
export function subsEntry(detail){
 const c=nseCombinedSubs(detail);
 if(c)return {...c,basis:"combined",checkedAt:new Date().toISOString()};
 const subs=nseCategorySubs(detail);
 return subs.some(x=>x.timesSub>0)?{at:new Date().toISOString(),subs,basis:"nse",checkedAt:new Date().toISOString()}:null;
}
export async function fetchSubs(symbol,series,cookie){
 return subsEntry(await api(`/api/ipo-detail?symbol=${encodeURIComponent(symbol)}&series=${series==="SME"?"SME":"EQ"}`,cookie));
}
const YAHOO_UA="Mozilla/5.0 (compatible; AlphaHedgeQuant/1.0; +https://alphahedgequant.com)";
async function yahooChart(symbol){
 const r=await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=6mo&interval=1d`,
  {cache:"no-store",headers:{"User-Agent":YAHOO_UA,Accept:"application/json"},signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error("HTTP "+r.status);
 return r.json();
}

/** Listing (debut) prices for NSE-listed issues the sources lack, cached for good once found. */
async function addDebutPrices(sql,rows,today){
 const key="nse-debut",stored=(await getValue(sql,key))?.value||{};
 let changed=false,tries=0;
 for(const r of rows){
  if(r.status!=="LISTED"||!r.symbol||!r.listingDate||r.listingDate>today)continue;
  const sym=r.symbol.toUpperCase();
  if(stored[sym]?.price>0){r.listingPrice=stored[sym].price;r._listingSource=stored[sym].source;continue;}
  const last=stored[sym]?.checkedAt?Date.parse(stored[sym].checkedAt):0;
  if(Date.now()-last<30*60000||tries>=8)continue; // retry a miss after 30 min, at most 8 lookups per refresh
  tries++;
  let price=null;
  try{price=debutOpen(await yahooChart(sym+".NS"),r.listingDate);}catch(e){console.error("[NSE IPO] debut lookup failed",sym,e instanceof Error?e.message:"unknown");}
  stored[sym]=price?{price,listingDate:r.listingDate,source:"NSE debut-session open (Yahoo daily bar)",checkedAt:new Date().toISOString()}:{price:null,checkedAt:new Date().toISOString()};
  if(price){r.listingPrice=price;r._listingSource=stored[sym].source;}
  changed=true;
 }
 if(changed)await putValue(sql,key,stored);
}

/**
 * Lot size, issue size and issue details from NSE ipo-detail (cached 6 h) for current and upcoming issues, and for closed
 * ones until they list: the registrar matters most on allotment day. A closed issue keeps the copy stored while it was open.
 */
async function addIssueInfo(sql,rows,cookie){
 const want=issueInfoRows(rows);
 for(const r of want){
  const sym=r.symbol.toUpperCase(),ser=r._nseSeries==="SME"||r.board==="SME"?"SME":"EQ";
  const key="nse-info:"+sym;
  let info=(await getValue(sql,key))?.value;
  if(!info||(Date.now()-Date.parse(info.at)>6*3600000&&!(r.status==="CLOSED"&&info.registrar))){
   try{
    const detail=await api(`/api/ipo-detail?symbol=${encodeURIComponent(sym)}&series=${ser}`,cookie);
    const next={at:new Date().toISOString(),...nseIssueInfo(detail,r.priceMax)};
    // NSE thins the page out after an issue closes: a blank never replaces a value already held.
    for(const k in next)next[k]=next[k]??info?.[k]??null;
    info=next;
    await putValue(sql,key,info);
    const e=subsEntry(detail);
    if(r.status==="OPEN"&&e)await putValue(sql,"nse-subs:"+sym,e);
   }catch(e){console.error("[NSE IPO] issue info failed",sym,e instanceof Error?e.message:"unknown");if(!info)continue;}
  }
  r.lotSize=r.lotSize??info.lotSize??null;
  r.issueSizeCr=r.issueSizeCr??info.issueSizeCr??null;
  r._issue={faceValue:info.faceValue,issueType:info.issueType,leadManagers:info.leadManagers,registrar:info.registrar,rhpUrl:info.rhpUrl};
 }
}

/** NSE lists the overall times-subscribed only while an issue is current: keep the last figure for after it closes. */
async function keepLastDemand(sql,rows){
 const key="nse-last-sub",stored=(await getValue(sql,key))?.value||{};
 let changed=false;
 for(const r of rows){
  if(!r.symbol)continue;
  const sym=r.symbol.toUpperCase();
  if(r.status==="OPEN"&&r.lastSubX>0){if(stored[sym]?.x!==r.lastSubX){stored[sym]={x:r.lastSubX,at:new Date().toISOString()};changed=true;}}
  else if(r.lastSubX===null&&stored[sym]?.x>0&&r.closeDate&&stored[sym].at.slice(0,10)>=r.closeDate)r.lastSubX=stored[sym].x;
 }
 if(changed)await putValue(sql,key,stored);
}

async function build(sql){
 const cookie=await session();
 const [current,upcoming,past]=await Promise.all([
  api("/api/ipo-current-issue",cookie),
  api("/api/all-upcoming-issues?category=ipo",cookie),
  api("/api/public-past-issues",cookie)
 ]);
 if(!Array.isArray(current)||!Array.isArray(upcoming)||!(Array.isArray(past)||Array.isArray(past?.data)))throw Error("NSE returned an unexpected shape");
 const today=istToday();
 const rows=nseRows({current,upcoming,past:Array.isArray(past)?past:past.data},today);
 if(!rows.length)throw Error("NSE returned no issues");
 await addDebutPrices(sql,rows,today);
 await keepLastDemand(sql,rows);
 await addIssueInfo(sql,rows,cookie);
 return {rows,fetchedAt:new Date().toISOString(),counts:{current:current.length,upcoming:upcoming.length}};
}

/** {rows, fetchedAt, stale, error?} — rows already in the Xflot raw shape (see lib/nseIpo.mjs). */
export async function nseIpoRows(sql){
 const stored=await getValue(sql,KEY);
 const age=stored?Date.now()-Date.parse(stored.value.fetchedAt):Infinity;
 if(stored&&age<TTL_MS)return {...stored.value,stale:false};
 const lock=await getValue(sql,LOCK);
 if(stored&&lock&&Date.now()-Date.parse(lock.value.at)<LOCK_MS)return {...stored.value,stale:true};
 await putValue(sql,LOCK,{at:new Date().toISOString()});
 try{
  const value=await build(sql);
  await putValue(sql,KEY,value);
  return {...value,stale:false};
 }catch(e){
  const error=e instanceof Error?e.message:"unknown";
  console.error("[NSE IPO] refresh failed",error);
  await putValue(sql,"nse-ipo-error",{at:new Date().toISOString(),error});
  if(stored)return {...stored.value,stale:true,error};
  return {rows:[],fetchedAt:null,stale:true,error};
 }
}

/** Category-wise subscription for one NSE issue (mainboard), cached 10 minutes; combined NSE + BSE where NSE gives it. */
export async function nseIssueSubs(sql,symbol,series){
 const sym=String(symbol||"").toUpperCase().replace(/[^A-Z0-9&-]/g,"").slice(0,20);
 const ser=/^(EQ|SME)$/i.test(series||"")?series.toUpperCase():"EQ";
 if(!sym)return [];
 const key=`nse-subs:${sym}`;
 const stored=await getValue(sql,key);
 const seen=stored?.value?.checkedAt||stored?.value?.at;
 // Combined figures from two or more days ago are final: NSE's table stops changing at 7 pm on the closing day.
 const settled=stored?.value?.basis==="combined"&&Date.now()-Date.parse(stored.value.at)>2*86400000;
 if(settled||(stored&&Date.now()-Date.parse(seen)<SUBS_TTL_MS))return stored.value.subs;
 try{
  const cookie=await session();
  const e=await fetchSubs(sym,ser,cookie);
  if(!e)return stored?.value?.subs||[];
  await putValue(sql,key,e);
  return e.subs;
 }catch(e){
  console.error("[NSE IPO] detail failed",sym,e instanceof Error?e.message:"unknown");
  return stored?.value?.subs||[];
 }
}

const ddmmyyyy=d=>`${d.slice(8,10)}-${d.slice(5,7)}-${d.slice(0,4)}`;
/**
 * NSE daily bars [date, open, close] for an equity between two ISO dates, from NSE's historical trade data.
 * A new listing trades in the trade-to-trade series first (BE, or ST for SME) and moves to EQ / SM later, so both are
 * read and joined. The older endpoint is a last resort. Returns {bars, via} or throws with what each endpoint gave.
 */
export async function nseDailyBars(symbol,fromISO,toISO,{sme=false,cookie=null}={}){
 const ck=cookie??await session();
 const sym=encodeURIComponent(symbol),f=ddmmyyyy(fromISO),t=ddmmyyyy(toISO);
 const notes=[],byDay=new Map();
 for(const series of sme?["ST","SM"]:["BE","EQ"]){
  try{
   const j=await api(`/api/NextApi/apiClient/GetQuoteApi?functionName=getHistoricalTradeData&symbol=${sym}&series=${series}&fromDate=${f}&toDate=${t}`,ck);
   const bars=nseHistoryBars(j);
   for(const b of bars)byDay.set(b[0],b);
   if(!bars.length)notes.push(series+": no rows");
  }catch(e){notes.push(series+": "+(e instanceof Error?e.message:"error"));}
 }
 if(byDay.size)return {bars:[...byDay.values()].sort((a,b)=>a[0].localeCompare(b[0])),via:"quote-api"};
 if(!sme){
  try{
   const bars=nseHistoryBars(await api(`/api/historical/cm/equity?symbol=${sym}&series=${encodeURIComponent('["EQ","BE"]')}&from=${f}&to=${t}`,ck));
   if(bars.length)return {bars,via:"historical"};
   notes.push("historical: no rows");
  }catch(e){notes.push("historical: "+(e instanceof Error?e.message:"error"));}
 }
 throw Error(notes.join("; ").slice(0,200));
}
