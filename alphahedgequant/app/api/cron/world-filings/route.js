// Daily: ?job=shorts | se | tw. Official filings from France, the Netherlands, Sweden and Taiwan.
import {ipoDB,ensureIpoTables} from "@/lib/ipoStore.mjs";
import {runJob} from "@/lib/worldFetch.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=300;
export async function GET(request){
 const secret=process.env.CRON_SECRET;
 if(!secret||request.headers.get("authorization")!=="Bearer "+secret)return Response.json({error:"Unauthorized"},{status:401});
 const job=new URL(request.url).searchParams.get("job");if(!["shorts","se","tw"].includes(job))return Response.json({error:"Unknown job"},{status:400});
 const sql=ipoDB();if(!sql)return Response.json({ok:false,error:"Database not configured"},{status:503});
 try{await ensureIpoTables(sql);const v=await runJob(sql,job);return Response.json({ok:true,job,at:v.at,errors:v.errors||null},{headers:{"Cache-Control":"no-store"}});}
 catch(e){return Response.json({ok:false,job,error:String(e?.message||e).slice(0,160)},{status:500});}
}
