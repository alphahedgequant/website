// Public: find a company in any covered market by name or ticker (names and tickers only; the company page needs an account).
import {companyIndexRows} from "@/lib/companySearch.mjs";
import {searchCompanies} from "@/lib/companySearchRank.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request){
 const q=(new URL(request.url).searchParams.get("q")||"").trim().slice(0,60);
 if(q.length<2)return Response.json({ok:true,results:[]});
 try{return Response.json({ok:true,results:searchCompanies(await companyIndexRows(),q)},{headers:{"Cache-Control":"public, s-maxage=600, stale-while-revalidate=3600"}});}
 catch{return Response.json({ok:false,error:"Search is unavailable right now"},{status:503});}
}
