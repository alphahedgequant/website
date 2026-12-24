// Server-only: Yahoo reported financials for the international screener, cached in Neon.
//   ipo_store: intl-fund:<MARKET> {symbol: {at, st}} statements per symbol (refetched after 7 days)
//              intl-fx {"HKD>CNY": {rate, at}} FX rates (refetched after 12 hours)
import {getValue,putValue} from "./ipoStore.mjs";
import {marketConfig,tradedUnits} from "./intlScreener.mjs";
import {parseTimeseries,deriveFundamentals,fundamentalsTypes} from "./intlFundamentals.mjs";

const UA="Mozilla/5.0 (compatible; AlphaHedgeQuant/1.0; +https://alphahedgequant.com)";
const FORMAT=2; // raise to refetch everything after a change to what is stored
const TTL=7*86400000,FX_TTL=12*3600000;

async function yjson(url,timeout=9000){
 const r=await fetch(url,{cache:"no-store",signal:AbortSignal.timeout(timeout),headers:{"User-Agent":UA,Accept:"application/json"}});
 if(!r.ok)throw new Error("Yahoo HTTP "+r.status);
 return r.json();
}
async function statements(symbol){
 const p2=Math.floor(Date.now()/1000)+86400*30;
 const j=await yjson(`https://query2.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/${encodeURIComponent(symbol)}?type=${fundamentalsTypes()}&period1=1420070400&period2=${p2}`);
 return parseTimeseries(j);
}
async function pool(items,n,fn){let i=0;await Promise.all(Array.from({length:Math.min(n,items.length)},async()=>{while(i<items.length){const k=items[i++];try{await fn(k);}catch{}}}));}

/** Fetch statements for symbols that have none or are older than 7 days, newest gaps first. */
export async function fillFundamentals(sql,market,{budget=20,seconds=40}={}){
 const cfg=marketConfig(market);if(!cfg)return {filled:0};
 const key="intl-fund:"+market,deadline=Date.now()+seconds*1000;
 const store=(await getValue(sql,key))?.value||{};
 const todo=cfg.symbols.filter(s=>!store[s]||store[s].v!==FORMAT||Date.now()-Date.parse(store[s].at)>TTL)
  .sort((a,b)=>(store[a]?Date.parse(store[a].at):0)-(store[b]?Date.parse(store[b].at):0)).slice(0,budget);
 let filled=0;
 await pool(todo,4,async s=>{
  if(Date.now()>deadline)return;
  const st=await statements(s);
  store[s]={v:FORMAT,at:new Date().toISOString(),st:Object.keys(st.annual).length?st:null};filled++;
 });
 if(filled)await putValue(sql,key,store);
 return {filled,missing:cfg.symbols.filter(s=>!store[s]).length};
}

export async function fxTable(sql,pairs){
 const key="intl-fx",now=Date.now();
 const t=(await getValue(sql,key))?.value||{};
 const need=[...new Set(pairs)].filter(p=>!t[p]||now-Date.parse(t[p].at)>FX_TTL);
 let changed=false;
 await pool(need,4,async p=>{
  const [a,b]=p.split(">");
  const j=await yjson(`https://query1.finance.yahoo.com/v8/finance/chart/${a}${b}=X?range=5d&interval=1d`);
  const r=j?.chart?.result?.[0];const closes=(r?.indicators?.quote?.[0]?.close||[]).filter(x=>x>0);
  const rate=closes.length?closes[closes.length-1]:r?.meta?.regularMarketPrice;
  if(rate>0){t[p]={rate,at:new Date().toISOString()};changed=true;}
 });
 if(changed)await putValue(sql,key,t);
 return t;
}

/** Adds fundamentals to screener rows from the cache (no statement fetching here). */
export async function withFundamentals(sql,market,rows){
 const store=(await getValue(sql,"intl-fund:"+market))?.value||{};
 const major=c=>c==="GBp"||c==="GBX"?"GBP":c==="ZAc"?"ZAR":c==="ILA"?"ILS":c;
 const pairs=[];
 for(const r of rows){const st=store[r.symbol]?.st;const q=major(r.currency);if(!q)continue;
  if(q!=="USD")pairs.push(q+">USD");
  if(st?.currency&&st.currency!==q)pairs.push(q+">"+st.currency);}
 let t={};try{t=await fxTable(sql,pairs);}catch{}
 const fx=(a,b)=>a===b?1:t[a+">"+b]?.rate??null;
 let covered=0;
 const out=rows.map(r=>{
  const st=store[r.symbol]?.st;
  if(!st)return r;
  const f=deriveFundamentals(st,{price:r.price,quoteCurrency:r.currency,fx,units:n=>tradedUnits(r.symbol,n)});
  if(!f)return r;
  if(store[r.symbol].v===FORMAT)covered++; // older entries still show, and are refetched in the background
  return {...r,...f};
 });
 return {rows:out,covered};
}
