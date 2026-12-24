// Server-only: everything a company page outside India shows. Prices are shared for 15 minutes and statements for a day.
import {unstable_cache} from "next/cache";
import {marketConfig,screenerRow,tradedUnits} from "./intlScreener.mjs";
import {screenerRows,sectorOf} from "./intlScreenerFetch.mjs";
import {withFundamentals,fxTable} from "./intlFundamentalsFetch.mjs";
import {parseTimeseries,deriveFundamentals,fundamentalsTypes} from "./intlFundamentals.mjs";
import {yahooSymbol} from "./secInsiders.mjs";
import {ipoDB} from "./ipoStore.mjs";
import {statementTypes,parseStatements,withRatios,closesOf,splitsOf,dividendsOf,compareRows,peersOf,highlights,secFilings,withoutShareMetrics} from "./companyData.mjs";

const UA="Mozilla/5.0 (compatible; AlphaHedgeQuant/1.0; +https://alphahedgequant.com)";
const SEC_UA="AlphaHedgeQuant research hello@alphahedgequant.com"; // EDGAR fair access: a declared contact
async function getJson(url,ua=UA){
 const r=await fetch(url,{cache:"no-store",signal:AbortSignal.timeout(10000),headers:{"User-Agent":ua,Accept:"application/json"}});
 if(r.status===404)return null;
 if(!r.ok)throw new Error("HTTP "+r.status);
 return r.json();
}
const Y1="https://query1.finance.yahoo.com/v8/finance/chart/",Y2="https://query2.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/";
const series=(symbol,types)=>getJson(`${Y2}${encodeURIComponent(symbol)}?type=${types}&period1=1420070400&period2=${Math.floor(Date.now()/86400000)*86400+86400*30}`);

const prices=unstable_cache(async symbol=>{
 const [d,w]=await Promise.all([getJson(`${Y1}${encodeURIComponent(symbol)}?range=1y&interval=1d`),getJson(`${Y1}${encodeURIComponent(symbol)}?range=5y&interval=1wk&events=div%2Csplits`)]);
 if(!w?.chart?.result)throw new Error("No price history"); // an outage is not cached
 return {daily:closesOf(d),weekly:closesOf(w),splits:splitsOf(w),events:{chart:{result:[{events:{dividends:w.chart.result[0].events?.dividends||{}}}]}}};
},["company-prices-v1"],{revalidate:900});
const statements=unstable_cache(async symbol=>{
 const st=parseStatements(await series(symbol,statementTypes()));
 if(!st.annual.length&&!st.quarterly.length)throw new Error("No statements");
 return {...st,annual:withRatios(st.annual),quarterly:withRatios(st.quarterly)};
},["company-statements-v1"],{revalidate:86400});

// A US company outside the tracked list: its row is built here in the same way as the screener's.
const usRow=unstable_cache(async symbol=>{
 const [chart,ts,sec]=await Promise.all([getJson(`${Y1}${encodeURIComponent(symbol)}?range=2y&interval=1d`),series(symbol,fundamentalsTypes()).catch(()=>null),sectorOf(symbol).catch(()=>null)]);
 const row=screenerRow(symbol,chart,{country:null});
 if(!row||row.currency!=="USD")return null;
 Object.assign(row,sec||{});
 const st=ts?parseTimeseries(ts):null;
 if(!st||!Object.keys(st.annual).length)return row;
 let t={};if(st.currency&&st.currency!=="USD"){const sql=ipoDB();try{if(sql)t=await fxTable(sql,["USD>"+st.currency]);}catch{}}
 const f=deriveFundamentals(st,{price:row.price,quoteCurrency:"USD",fx:(a,b)=>a===b?1:t[a+">"+b]?.rate??null,units:n=>tradedUnits(symbol,n)});
 return f?{...row,...f}:row;
},["company-us-row-v2"],{revalidate:900});

const secTickers=unstable_cache(async()=>{
 const j=await getJson("https://www.sec.gov/files/company_tickers.json",SEC_UA);
 const out={};for(const x of Object.values(j||{}))if(x?.ticker&&!out[x.ticker])out[x.ticker]=x.cik_str;
 if(Object.keys(out).length<1000)throw new Error("SEC ticker list unavailable");
 return out;
},["sec-tickers-v1"],{revalidate:7*86400});
const secSubmissions=unstable_cache(async cik=>{
 const f=secFilings(await getJson(`https://data.sec.gov/submissions/CIK${String(cik).padStart(10,"0")}.json`,SEC_UA));
 if(!f)throw new Error("No SEC filings list");
 return f;
},["sec-submissions-v1"],{revalidate:3600});
async function sec(symbol){const cik=(await secTickers())[symbol];return cik?secSubmissions(cik):null;}

const quiet=(name,symbol,p)=>p.catch(e=>{console.error("[company]",name,symbol,e instanceof Error?e.message:e);return null;});

/** null when the market or symbol is unknown. */
export async function companyDoc(market,raw){
 const cfg=marketConfig(market);if(!cfg)return null;
 const symbol=market==="US"?yahooSymbol(raw):String(raw||"").toUpperCase();
 const listed=cfg.symbols.includes(symbol);
 if(!listed&&(market!=="US"||!/^[A-Z][A-Z0-9-]{0,9}$/.test(symbol)))return null;
 const [set,px,st,filings]=await Promise.all([
  quiet("rows",market,(async()=>{const r=await screenerRows(market),sql=ipoDB();return sql?(await withFundamentals(sql,market,r.rows)).rows:r.rows;})()),
  quiet("prices",symbol,prices(symbol)),quiet("statements",symbol,statements(symbol)),market==="US"?quiet("sec",symbol,sec(symbol)):null]);
 const rows=set||[];
 let row=rows.find(r=>r.symbol===symbol)||null;
 if(!row&&market==="US")row=await quiet("us row",symbol,usRow(symbol));
 if(!row&&market==="US"&&!listed&&!filings&&!px)return null;
 if(!row)return {market,symbol,country:cfg.country,unavailable:true};
 let shareNote=null;
 if(market==="US"&&!listed&&row.marketCap!=null){
  // ADRs: the reported share count is ordinary shares, not ADRs, so a cap or P/E from it could be several times wrong.
  if(!filings?.domestic){row=withoutShareMetrics(row);shareNote=filings?"Market cap and valuation are left out: this company files as a foreign issuer, so its US-traded unit may not equal one share.":"Market cap and valuation are left out until the company's SEC filing status can be confirmed.";}
  else if((px?.splits||[]).some(s=>s.date>Date.parse(st?.annual?.at(-1)?.date||0))){row=withoutShareMetrics(row);shareNote="Market cap and valuation are left out until the share count is updated for a recent stock split.";}
 }
 const annual=(st?.annual||[]).slice(-5),quarterly=(st?.quarterly||[]).slice(-6),compare=compareRows(row,rows);
 return {market,symbol,country:cfg.country,quoteUnit:cfg.currency,row,shareNote,currency:st?.currency||row.reportingCurrency||null,annual,quarterly,
  daily:px?.daily||[],weekly:px?.weekly||[],dividends:px?dividendsOf(px.events,row.price):null,compare,peers:peersOf(row,rows),highlights:highlights({row,annual,quarterly,compare}),filings:filings||null};
}
