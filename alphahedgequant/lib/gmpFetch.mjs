// Server-only: InvestorGain live GMP table, fetched at most once an hour and kept in Neon.
//   ipo_store keys: ig-gmp {at, rows, error?}; ig-gmp-lock; gmp-hist {issuerKey: [[date, gmp], ...]} (one value per day)
import {getValue,putValue} from "./ipoStore.mjs";
import {parseInvestorGain,IG_URL} from "./gmpInvestorGain.mjs";
import {ipoIssuerKey,istToday} from "./ipoFeed.mjs";

const TTL_MS=60*60000,LOCK_MS=60000,UA="Mozilla/5.0 (compatible; AlphaHedgeQuant/1.0; +https://alphahedgequant.com)";

async function fetchTable(){
 const r=await fetch(IG_URL,{cache:"no-store",signal:AbortSignal.timeout(12000),headers:{"User-Agent":UA,Accept:"text/html,application/xhtml+xml","Accept-Language":"en-IN,en;q=0.9"}});
 if(!r.ok)throw Error("InvestorGain HTTP "+r.status);
 const rows=parseInvestorGain(await r.text(),istToday());
 if(rows.length<3)throw Error("InvestorGain table not found ("+rows.length+" rows)");
 return rows;
}
async function addHistory(sql,rows){
 const day=istToday();
 const hist=(await getValue(sql,"gmp-hist"))?.value||{};
 for(const g of rows){
  if(g.gmp===null||g.state==="C"&&!g.open)continue;
  const k=ipoIssuerKey(g.name);if(!k)continue;
  const h=(hist[k]||[]).filter(x=>x[0]!==day);
  h.push([day,g.gmp]);
  hist[k]=h.slice(-40);
 }
 // Forget issuers not seen for ~4 months.
 const cutoff=new Date(Date.now()-120*86400000).toISOString().slice(0,10);
 for(const k of Object.keys(hist))if(!hist[k].length||hist[k][hist[k].length-1][0]<cutoff)delete hist[k];
 await putValue(sql,"gmp-hist",hist);
}
/** {at, rows, stale, error?}: the stored table, refreshed when older than an hour. Never throws. */
export async function investorGainGmp(sql){
 const stored=(await getValue(sql,"ig-gmp"))?.value||null;
 if(stored?.rows&&Date.now()-Date.parse(stored.at)<TTL_MS)return {...stored,stale:false};
 const lock=(await getValue(sql,"ig-gmp-lock"))?.value;
 if(lock&&Date.now()-Date.parse(lock.at)<LOCK_MS)return stored?{...stored,stale:true}:{rows:[],at:null,stale:true};
 await putValue(sql,"ig-gmp-lock",{at:new Date().toISOString()});
 try{
  const rows=await fetchTable();
  const value={at:new Date().toISOString(),rows};
  await putValue(sql,"ig-gmp",value);
  try{await addHistory(sql,rows);}catch(e){console.error("[GMP] history",e instanceof Error?e.message:e);}
  return {...value,stale:false};
 }catch(e){
  const error=e instanceof Error?e.message:"unknown";
  console.error("[GMP] InvestorGain refresh failed",error);
  // Keep serving the last good table for up to a day, marked stale; after that show no GMP rather than old numbers.
  if(stored?.rows&&Date.now()-Date.parse(stored.at)<24*3600000)return {...stored,stale:true,error};
  return {rows:[],at:stored?.at||null,stale:true,error};
 }
}
/** Stored copy only (no network), for server rendering. Older than a day → none. */
export async function storedInvestorGainGmp(sql){
 const v=(await getValue(sql,"ig-gmp"))?.value;
 return v?.rows&&Date.now()-Date.parse(v.at)<24*3600000?v:{rows:[],at:null};
}
export async function gmpHistoryFor(sql,name){
 const k=ipoIssuerKey(name);if(!k)return [];
 const hist=(await getValue(sql,"gmp-hist"))?.value||{};
 return (hist[k]||[]).map(([date,gmp])=>({date,premium:gmp,source:"InvestorGain"}));
}
