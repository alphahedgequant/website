// Company page data for every market outside India (signed-in, like the screener).
import {after} from "next/server";
import {companyDoc} from "@/lib/companyFetch.mjs";
import {worldFor,ensureWorld} from "@/lib/worldFetch.mjs";
import {fillFundamentals} from "@/lib/intlFundamentalsFetch.mjs";
import {holdersOf,ensure13f} from "@/lib/us13fFetch.mjs";
import {ipoDB} from "@/lib/ipoStore.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=300;
export async function GET(request){
 const p=new URL(request.url).searchParams,market=(p.get("market")||"").toUpperCase(),symbol=(p.get("symbol")||"").trim().toUpperCase();
 if(!/^[A-Z]{2}$/.test(market)||!/^[A-Z0-9&.\-]{1,20}$/.test(symbol))return Response.json({ok:false,error:"Unknown company"},{status:404});
 try{
  const d=await companyDoc(market,symbol);
  if(!d)return Response.json({ok:false,error:"Unknown company"},{status:404});
  if(d.unavailable)return Response.json({ok:false,error:"Prices are unavailable right now",...d},{status:503});
  if(market==="US"){const sql=ipoDB();try{d.holders=sql?await holdersOf(sql,d.symbol):null;}catch{d.holders=null;}if(sql)after(()=>ensure13f(sql));}
  else{const sql=ipoDB();if(sql){try{d.world=await worldFor(sql,market,d.symbol);}catch{d.world=null;}after(()=>ensureWorld(sql));}}
  if(d.row.latestAnnualPeriod==null&&!d.shareNote){const sql=ipoDB();if(sql)after(()=>fillFundamentals(sql,market,{budget:60,seconds:40}).catch(()=>{}));}
  return Response.json({ok:true,...d},{headers:{"Cache-Control":"private, max-age=60"}});
 }catch(e){
  console.error("[company]",market,symbol,e instanceof Error?e.message:e);
  return Response.json({ok:false,error:"Company data is unavailable right now"},{status:503});
 }
}
