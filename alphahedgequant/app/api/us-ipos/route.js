// Public, read-only: US IPOs from SEC EDGAR final prospectuses (424B4), with debut and since-IPO returns.
import {after} from "next/server";
import {ipoDB,ensureIpoTables} from "@/lib/ipoStore.mjs";
import {ensureUsIposFresh,usIposView} from "@/lib/usIposFetch.mjs";
import {US_IPO_SOURCE} from "@/lib/usIpos.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
export async function GET(){
 const sql=ipoDB();
 if(!sql)return Response.json({ok:false,error:"Data store unavailable"},{status:503});
 try{
  await ensureIpoTables(sql);
  const refresh=()=>ensureUsIposFresh(sql,{docBudget:8,seconds:40});
  let v=await usIposView(sql);
  if(v)after(refresh);else{await refresh();v=await usIposView(sql);}
  if(!v)return Response.json({ok:false,error:"US IPO data is still loading"},{status:503,headers:{"Cache-Control":"no-store"}});
  return Response.json({ok:true,source:US_IPO_SOURCE,...v},{headers:{"Cache-Control":"public, s-maxage=600, stale-while-revalidate=1200"}});
 }catch(e){
  console.error("[us-ipos]",e instanceof Error?e.message:e);
  return Response.json({ok:false,error:"US IPO data temporarily unavailable"},{status:503,headers:{"Cache-Control":"no-store"}});
 }
}
