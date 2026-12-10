// Public, read-only: US off-exchange (dark pool / ATS, internalizer) and exchange (ECN) volume.
// FINRA is the owner and source of the FINRA data; Cboe Global Markets is the source of the exchange market-share data.
import {after} from "next/server";
import {ipoDB,ensureIpoTables,getValue,putValue} from "@/lib/ipoStore.mjs";
import {ensureFresh,darkPoolData,symbolData} from "@/lib/darkPoolFetch.mjs";
import {SYMBOL_RE,FINRA_NOTICE} from "@/lib/darkPool.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=120;
const SOURCES={finra:"FINRA Query API (otcMarket: regShoDaily, weeklySummary)",cboe:"Cboe Global Markets, U.S. Equities Market Volume Summary",yahoo:"Yahoo Finance daily volume (consolidated, includes extended hours)",notice:FINRA_NOTICE};
export async function GET(request){
 const url=new URL(request.url);
 const raw=url.searchParams.get("symbol");
 const symbol=raw?raw.trim().toUpperCase():null;
 if(symbol&&!SYMBOL_RE.test(symbol))return Response.json({ok:false,error:"Invalid symbol"},{status:400});
 const sql=ipoDB();
 if(!sql)return Response.json({ok:false,error:"Data store unavailable"},{status:503});
 try{
  await ensureIpoTables(sql);
  // Serve what is stored straight away and refresh after the response; wait only when nothing is stored yet.
  const refresh=()=>ensureFresh(sql,{dayBudget:4,weekBudget:2,consBudget:30,seconds:55}).catch(e=>console.error("[dark-pool] refresh",e instanceof Error?e.message:e));
  if((await getValue(sql,"dp-meta"))?.value)after(refresh);else await refresh();
  if(symbol){
   const d=await symbolData(sql,symbol);
   return Response.json({ok:true,sources:SOURCES,...d},{headers:{"Cache-Control":"public, s-maxage=900, stale-while-revalidate=1800"}});
  }
  // The board payload is rebuilt only when the data has been refreshed since it was last built.
  const meta=(await getValue(sql,"dp-meta"))?.value;
  const cached=(await getValue(sql,"dp-view"))?.value;
  let d=cached&&meta&&cached.meta?.at===meta.at?cached:null;
  if(!d){d=await darkPoolData(sql);await putValue(sql,"dp-view",d);}
  return Response.json({ok:true,sources:SOURCES,...d},{headers:{"Cache-Control":"public, s-maxage=600, stale-while-revalidate=1200"}});
 }catch(e){
  console.error("[dark-pool]",e instanceof Error?e.message:e);
  return Response.json({ok:false,error:"Off-exchange data temporarily unavailable"},{status:503,headers:{"Cache-Control":"no-store"}});
 }
}
