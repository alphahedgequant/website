// Public, read-only: European equity trading by venue and order-book type (lit, dark, auctions).
// Source: Cboe Global Markets, European Equities Market Share.
import {after} from "next/server";
import {ipoDB,ensureIpoTables} from "@/lib/ipoStore.mjs";
import {ensureEuFresh,euView} from "@/lib/euDarkPoolFetch.mjs";
import {EU_SOURCE} from "@/lib/euDarkPool.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
export async function GET(){
 const sql=ipoDB();
 if(!sql)return Response.json({ok:false,error:"Data store unavailable"},{status:503});
 try{
  await ensureIpoTables(sql);
  const refresh=()=>ensureEuFresh(sql,{budget:6,seconds:45});
  let v=await euView(sql);
  if(v?.board)after(refresh);else{await refresh();v=await euView(sql);}
  if(!v?.board)return Response.json({ok:false,error:"European venue data is still loading"},{status:503,headers:{"Cache-Control":"no-store"}});
  return Response.json({ok:true,source:EU_SOURCE,updated:v.meta?.at||null,...v.board},{headers:{"Cache-Control":"public, s-maxage=600, stale-while-revalidate=1200"}});
 }catch(e){
  console.error("[dark-pool/europe]",e instanceof Error?e.message:e);
  return Response.json({ok:false,error:"European venue data temporarily unavailable"},{status:503,headers:{"Cache-Control":"no-store"}});
 }
}
