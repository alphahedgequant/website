// Every 4 hours (six daily cron entries): tell IndexNow search engines which public pages changed —
// the IPO pages for issues that are live or listed in the last week, the IPO hub and daily page, and the market pages.
import {storedIpos} from "@/lib/ipoSnapshotServer.mjs";
import {indexable} from "@/lib/ipoSeo.mjs";
import {MARKET_SLUGS} from "@/lib/marketSummary.mjs";
import {pingIndexNow} from "@/lib/indexNow.mjs";
import {istToday,addDays} from "@/lib/ipoToday.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
const BASE="https://www.alphahedgequant.com";
export async function GET(request){
 const secret=process.env.CRON_SECRET;
 if(!secret||request.headers.get("authorization")!=="Bearer "+secret)return Response.json({error:"Unauthorized"},{status:401});
 const urls=[BASE+"/ipo",BASE+"/ipo/today",BASE+"/ipo/allotment-status",BASE+"/markets",...Object.keys(MARKET_SLUGS).map(s=>BASE+"/markets/"+s)];
 try{
  const weekAgo=addDays(istToday(),-7);
  for(const x of (await storedIpos()).values()){
   if(!indexable(x))continue;
   if(x.status!=="listed"||(x.listingDate&&x.listingDate>=weekAgo))urls.push(BASE+"/ipo/"+encodeURIComponent(x.id));
  }
 }catch{}
 try{const r=await pingIndexNow(urls);return Response.json({ok:true,...r},{headers:{"Cache-Control":"no-store"}});}
 catch(e){return Response.json({ok:false,error:String(e?.message||e).slice(0,160),urls:urls.length},{status:502});}
}
