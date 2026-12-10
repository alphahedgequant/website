// Public, read-only: big-player activity from exchange filings (bulk/block deals, SAST, insider trades, investor meets).
import {after} from "next/server";
import {ipoDB,ensureIpoTables} from "@/lib/ipoStore.mjs";
import {ensureFresh,bigPlayerData,holderData} from "@/lib/bigPlayersFetch.mjs";
import {getValue,putValue} from "@/lib/ipoStore.mjs";
import {discoverAnalystCalls} from "@/lib/analystDiscovery.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=120;
const cap=(a,n)=>a.slice(0,n);
export async function GET(request){
 const url=new URL(request.url);
 const symbol=url.searchParams.get("symbol"),q=url.searchParams.get("q");
 if(symbol&&!/^[A-Za-z0-9&.-]{1,30}$/.test(symbol))return Response.json({ok:false,error:"Invalid symbol"},{status:400});
 if(q&&q.length>60)return Response.json({ok:false,error:"Search too long"},{status:400});
 const sql=ipoDB();
 if(!sql)return Response.json({ok:false,error:"Data store unavailable"},{status:503});
 try{
  await ensureIpoTables(sql);
  if(url.searchParams.get("view")==="holders"){
   // Named holders from shareholding-pattern filings: by stock symbol, or by holder name (3+ letters).
   const h=await holderData(sql,{symbol,q});
   return Response.json({ok:true,source:"NSE shareholding-pattern filings (XBRL)",...h},{headers:{"Cache-Control":"public, s-maxage=600, stale-while-revalidate=1200"}});
  }
  // Serve stored filings straight away; refresh (and brokerage-call discovery, at most every 6 hours) after the
  // response. Only a store with no data yet makes the visitor wait.
  const refresh=async()=>{
   try{await ensureFresh(sql,{pitBudget:40,holderBudget:25});}catch(e){console.error("[big-players] refresh",e instanceof Error?e.message:e);}
   try{const dm=(await getValue(sql,"analyst-discovery-meta"))?.value;if(!dm||Date.now()-Date.parse(dm.at)>6*3600000)await discoverAnalystCalls(sql);}catch(e){console.error("[big-players] discovery",e instanceof Error?e.message:e);}
  };
  if((await getValue(sql,"bp-meta"))?.value)after(refresh);else await refresh();
  const days=Math.min(90,Math.max(1,Number(url.searchParams.get("days"))||30));
  // The default board (no search, 30 days) is stored and rebuilt only after the filings change.
  const isDefault=!symbol&&!q&&days===30;
  let d=null;
  if(isDefault){
   const [meta,view]=await Promise.all([getValue(sql,"bp-meta"),getValue(sql,"bp-view")]);
   if(view?.value&&meta?.value&&view.value.metaAt===meta.value.at)d=view.value.data;
   if(!d){d=await bigPlayerData(sql,{days});if(meta?.value)await putValue(sql,"bp-view",{metaAt:meta.value.at,data:d});}
  }else d=await bigPlayerData(sql,{symbol,q,days});
  return Response.json({ok:true,source:"NSE filings (bulk/block deals, SAST Reg 29, PIT Reg 7, corporate announcements)",
   counts:{deals:d.deals.length,sast:d.sast.length,pit:d.pit.length,meets:d.meets.length},
   discovery:await getValue(sql,"analyst-discovery-meta").then(v=>v?.value||null).catch(()=>null),
   deals:cap(d.deals,1500),sast:cap(d.sast,800),pit:cap(d.pit,1200),meets:cap(d.meets,600),dealDays:d.dealDays,meta:d.meta},
   {headers:{"Cache-Control":"public, s-maxage=300, stale-while-revalidate=600"}});
 }catch(e){
  console.error("[big-players]",e instanceof Error?e.message:e);
  return Response.json({ok:false,error:"Filings temporarily unavailable"},{status:503,headers:{"Cache-Control":"no-store"}});
 }
}
