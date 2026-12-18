// After FINRA posts the day's off-exchange file (by 6pm ET) and on Mondays/Tuesdays when weekly ATS data is published:
// ingest new days (catching up the history), re-read the newest two days, new weeks and consolidated volume.
import {ipoDB,ensureIpoTables} from "@/lib/ipoStore.mjs";
import {forceRefresh} from "@/lib/darkPoolFetch.mjs";
import {forceEuRefresh} from "@/lib/euDarkPoolFetch.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=300;
export async function GET(request){
 const secret=process.env.CRON_SECRET;
 if(!secret||request.headers.get("authorization")!=="Bearer "+secret)return Response.json({error:"Unauthorized"},{status:401});
 const sql=ipoDB();
 if(!sql)return Response.json({ok:false,error:"Database not configured"},{status:503});
 await ensureIpoTables(sql);
 try{
  const meta=await forceRefresh(sql,{dayBudget:25,weekBudget:12,consBudget:120,recheck:2,seconds:200});
  // European venue data (Cboe Europe): catch up any missing sessions.
  let europe=null;try{europe=await forceEuRefresh(sql,{budget:40,seconds:60});}catch(e){europe={error:String(e.message||e).slice(0,200)};}
  return Response.json({ok:true,meta,europe},{headers:{"Cache-Control":"no-store"}});
 }catch(e){return Response.json({ok:false,error:String(e.message||e).slice(0,200)},{status:500});}
}
