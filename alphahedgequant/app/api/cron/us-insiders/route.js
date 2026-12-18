// Every two hours: read new SEC Form 4 filings (catching up the last 8 filing days) and rebuild the boards.
import {ipoDB,ensureIpoTables} from "@/lib/ipoStore.mjs";
import {forceInsidersRefresh} from "@/lib/secInsidersFetch.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=300;
export async function GET(request){
 const secret=process.env.CRON_SECRET;
 if(!secret||request.headers.get("authorization")!=="Bearer "+secret)return Response.json({error:"Unauthorized"},{status:401});
 const sql=ipoDB();
 if(!sql)return Response.json({ok:false,error:"Database not configured"},{status:503});
 await ensureIpoTables(sql);
 try{return Response.json({ok:true,meta:await forceInsidersRefresh(sql,{budget:1600,seconds:250})},{headers:{"Cache-Control":"no-store"}});}
 catch(e){return Response.json({ok:false,error:String(e.message||e).slice(0,200)},{status:500});}
}
