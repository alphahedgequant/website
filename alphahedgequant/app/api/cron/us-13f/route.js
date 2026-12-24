// Daily: read new 13F-HR filings of the tracked managers (a new quarter arrives over the 45 days after a quarter ends).
import {ipoDB,ensureIpoTables} from "@/lib/ipoStore.mjs";
import {refresh13f} from "@/lib/us13fFetch.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=300;
export async function GET(request){
 const secret=process.env.CRON_SECRET;
 if(!secret||request.headers.get("authorization")!=="Bearer "+secret)return Response.json({error:"Unauthorized"},{status:401});
 const sql=ipoDB();if(!sql)return Response.json({ok:false,error:"Database not configured"},{status:503});
 try{await ensureIpoTables(sql);const v=await refresh13f(sql);return Response.json({ok:true,period:v.period,managers:v.managers.map(m=>[m.id,m.period,m.count])},{headers:{"Cache-Control":"no-store"}});}
 catch(e){return Response.json({ok:false,error:String(e?.message||e).slice(0,160)},{status:500});}
}
