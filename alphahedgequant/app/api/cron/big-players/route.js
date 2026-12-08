// Weekday evenings: refresh big-player filings (more insider filings per run) and discover new brokerage calls.
import {ipoDB,ensureIpoTables} from "@/lib/ipoStore.mjs";
import {forceRefresh} from "@/lib/bigPlayersFetch.mjs";
import {discoverAnalystCalls} from "@/lib/analystDiscovery.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=300;
export async function GET(request){
 const secret=process.env.CRON_SECRET;
 if(!secret||request.headers.get("authorization")!=="Bearer "+secret)return Response.json({error:"Unauthorized"},{status:401});
 const sql=ipoDB();
 if(!sql)return Response.json({ok:false,error:"Database not configured"},{status:503});
 await ensureIpoTables(sql);
 const out={};
 try{out.filings=await forceRefresh(sql,{pitBudget:1000,holderBudget:400});}catch(e){out.filings={error:String(e.message||e).slice(0,200)};}
 try{out.analystCalls=await discoverAnalystCalls(sql);}catch(e){out.analystCalls={error:String(e.message||e).slice(0,200)};}
 return Response.json({ok:true,out},{headers:{"Cache-Control":"no-store"}});
}
