// Public, read-only: US insider open-market buys and sells from SEC Form 4 filings (EDGAR, public data).
import {after} from "next/server";
import {ipoDB,ensureIpoTables} from "@/lib/ipoStore.mjs";
import {ensureInsidersFresh,insidersView,insidersForSymbol} from "@/lib/secInsidersFetch.mjs";
import {ensureWorld} from "@/lib/worldFetch.mjs";
import {ensure13f} from "@/lib/us13fFetch.mjs";
import {SEC_SOURCE} from "@/lib/secInsiders.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=300;
export async function GET(request){
 const url=new URL(request.url);
 const days=url.searchParams.get("days")==="30"?30:7;
 const raw=(url.searchParams.get("symbol")||"").trim().toUpperCase();
 if(raw&&!/^[A-Z][A-Z0-9.\-]{0,9}$/.test(raw))return Response.json({ok:false,error:"Invalid symbol"},{status:400});
 const sql=ipoDB();
 if(!sql)return Response.json({ok:false,error:"Data store unavailable"},{status:503});
 try{
  await ensureIpoTables(sql);
  const refresh=()=>ensureInsidersFresh(sql,{budget:220,seconds:34});
  if(raw){
   after(refresh);
   return Response.json({ok:true,source:SEC_SOURCE,symbol:raw,rows:await insidersForSymbol(sql,raw)},{headers:{"Cache-Control":"public, s-maxage=600, stale-while-revalidate=1200"}});
  }
  after(async()=>{await ensure13f(sql);await ensureWorld(sql);}); // quarterly holdings for /tracker/us-big-players, re-read at most twice a day
  let v=await insidersView(sql,days);
  if(v)after(refresh);else{await refresh();v=await insidersView(sql,days);}
  if(!v)return Response.json({ok:false,error:"Insider filings are still loading"},{status:503,headers:{"Cache-Control":"no-store"}});
  return Response.json({ok:true,source:SEC_SOURCE,...v},{headers:{"Cache-Control":"public, s-maxage=600, stale-while-revalidate=1200"}});
 }catch(e){
  console.error("[us-insiders]",e instanceof Error?e.message:e);
  return Response.json({ok:false,error:"Insider filings temporarily unavailable"},{status:503,headers:{"Cache-Control":"no-store"}});
 }
}
