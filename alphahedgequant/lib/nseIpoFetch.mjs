// Server-only: NSE public-issue lists (current, upcoming, past), cached in Neon for 10 minutes.
// NSE's JSON endpoints need the cookies its web page sets, so one page request opens a session first.
// If NSE cannot be reached, the last good copy is served and marked stale. Nothing is estimated.
import {nseRows,nseCategorySubs,nseIssueInfo,debutOpen,nseHistoryBars} from "./nseIpo.mjs";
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

async function session(){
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

/** Lot size, issue size and issue details for current and upcoming issues from NSE ipo-detail (cached 6 h). */
async function addIssueInfo(sql,rows,cookie){
 const want=rows.filter(r=>(r.status==="OPEN"||r.status==="UPCOMING")&&r.symbol).slice(0,16);
 for(const r of want){
  const sym=r.symbol.toUpperCase(),ser=r._nseSeries==="SME"||r.board==="SME"?"SME":"EQ";
  const key="nse-info:"+sym;
  let info=(await getValue(sql,key))?.value;
  if(!info||Date.now()-Date.parse(info.at)>6*3600000){
   try{
    const detail=await api(`/api/ipo-detail?symbol=${encodeURIComponent(sym)}&series=${ser}`,cookie);
    info={at:new Date().toISOString(),...nseIssueInfo(detail,r.priceMax)};
    await putValue(sql,key,info);
    if(r.status==="OPEN")await putValue(sql,"nse-subs:"+sym,{at:new Date().toISOString(),subs:nseCategorySubs(detail)});
   }catch(e){console.error("[NSE IPO] issue info failed",sym,e instanceof Error?e.message:"unknown");if(!info)continue;}
  }
  r.lotSize=r.lotSize??info.lotSize??null;
  r.issueSizeCr=r.issueSizeCr??info.issueSizeCr??null;
  r._issue={faceValue:info.faceValue,issueType:info.issueType,leadManagers:info.leadManagers,registrar:info.registrar,rhpUrl:info.rhpUrl};
 }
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

/** Category-wise subscription for one NSE issue (mainboard), cached 10 minutes. */
export async function nseIssueSubs(sql,symbol,series){
 const sym=String(symbol||"").toUpperCase().replace(/[^A-Z0-9&-]/g,"").slice(0,20);
 const ser=/^(EQ|SME)$/i.test(series||"")?series.toUpperCase():"EQ";
 if(!sym)return [];
 const key=`nse-subs:${sym}`;
 const stored=await getValue(sql,key);
 if(stored&&Date.now()-Date.parse(stored.value.at)<SUBS_TTL_MS)return stored.value.subs;
 try{
  const cookie=await session();
  const subs=nseCategorySubs(await api(`/api/ipo-detail?symbol=${encodeURIComponent(sym)}&series=${ser}`,cookie));
  await putValue(sql,key,{at:new Date().toISOString(),subs});
  return subs;
 }catch(e){
  console.error("[NSE IPO] detail failed",sym,e instanceof Error?e.message:"unknown");
  return stored?.value?.subs||[];
 }
}

const ddmmyyyy=d=>`${d.slice(8,10)}-${d.slice(5,7)}-${d.slice(0,4)}`;
/**
 * NSE daily bars [date, open, close] for an equity between two ISO dates, from NSE's historical trade data.
 * Tries the current endpoint, then the older one. Returns {bars, via} or throws with what each endpoint gave.
 */
export async function nseDailyBars(symbol,fromISO,toISO){
 const cookie=await session();
 const sym=encodeURIComponent(symbol),f=ddmmyyyy(fromISO),t=ddmmyyyy(toISO);
 const tries=[
  ["quote-api",`/api/NextApi/apiClient/GetQuoteApi?functionName=getHistoricalTradeData&symbol=${sym}&series=EQ&fromDate=${f}&toDate=${t}`],
  ["historical",`/api/historical/cm/equity?symbol=${sym}&series=${encodeURIComponent('["EQ","BE"]')}&from=${f}&to=${t}`]
 ];
 const notes=[];
 for(const [via,path] of tries){
  try{
   const j=await api(path,cookie);
   const bars=nseHistoryBars(j);
   if(bars.length)return {bars,via};
   const sample=Array.isArray(j)?j[0]:Array.isArray(j?.data)?j.data[0]:j;
   notes.push(via+": no rows"+(sample&&typeof sample==="object"?" keys "+Object.keys(sample).slice(0,8).join(","):""));
  }catch(e){notes.push(via+": "+(e instanceof Error?e.message:"error"));}
 }
 throw Error(notes.join("; ").slice(0,200));
}
