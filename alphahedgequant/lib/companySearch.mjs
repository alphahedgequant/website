// Server-only: [symbol, name, market, market cap] of every tracked company, from the stored screener rows. Shared for an hour.
import {unstable_cache} from "next/cache";
import {ipoDB,getValue} from "./ipoStore.mjs";
import {SCREENER_MARKETS} from "./intlScreener.mjs";
export const companyIndexRows=unstable_cache(async()=>{
 const sql=ipoDB();if(!sql)throw new Error("Database not configured");
 const sets=await Promise.all([...Object.keys(SCREENER_MARKETS),"US"].map(async m=>((await getValue(sql,"scr:"+m))?.value?.rows||[]).map(r=>[r.symbol,r.name,m,r.marketCap||0])));
 const out=sets.flat();if(out.length<200)throw new Error("Index not ready");return out;
},["company-search-v1"],{revalidate:3600});
