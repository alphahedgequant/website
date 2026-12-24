// Server-only data for the public /markets pages: cached screener rows plus fundamentals, index levels and a summary.
import {SCREENER_MARKETS,marketConfig} from "./intlScreener.mjs";
import {screenerRows,indexLevels} from "./intlScreenerFetch.mjs";
import {ipoDB} from "./ipoStore.mjs";
import {withFundamentals,fillFundamentals} from "./intlFundamentalsFetch.mjs";
import {summarizeMarket} from "./marketSummary.mjs";
import {cache} from "react";
import {unstable_cache} from "next/cache";

async function loadMarket(code){
 const cfg=marketConfig(code);
 if(!cfg)return null;
 const [rowsR,idxR]=await Promise.allSettled([screenerRows(code),indexLevels(code)]);
 let covered=0;
 let rows=rowsR.status==="fulfilled"?rowsR.value.rows:[];
 const fetchedAt=rowsR.status==="fulfilled"?rowsR.value.fetchedAt:null;
 const sql=ipoDB();
 if(sql&&rows.length){try{const f=await withFundamentals(sql,code,rows);rows=f.rows;covered=f.covered;}catch{}}
 const indices=idxR.status==="fulfilled"?idxR.value:{};
 if(!rows.length)throw new Error("No rows for "+code); // an outage is not cached
 return {code,cfg,fetchedAt,missingFundamentals:Math.max(0,rows.length-covered),indices:cfg.indices.map(([,label])=>indices[label]?{label,...indices[label]}:null).filter(Boolean),summary:summarizeMarket(rows)};
}
// Shared for 10 minutes: visitors get the stored copy at once and it is refreshed behind them, instead of every visit
// waiting several seconds for the database and index lookups. One load per request, shared by the page and its metadata.
const cachedMarket=unstable_cache(loadMarket,["market-page-v1"],{revalidate:600});
export const marketPageData=cache(cachedMarket);

/** Background fill for a market whose reported financials are not all stored yet (new markets, before the daily job). */
export async function fillMarket(code){
 const sql=ipoDB();
 if(!sql)return;
 try{await fillFundamentals(sql,code,{budget:60,seconds:40});}catch(e){console.error("[markets] fill",code,e instanceof Error?e.message:"unknown");}
}

async function loadHub(){
 const out={};
 await Promise.all([...Object.keys(SCREENER_MARKETS),"US"].map(async code=>{
  try{const lv=await indexLevels(code);const [,label]=marketConfig(code).indices[0];if(lv[label])out[code]={label,...lv[label]};}catch{}
 }));
 if(!Object.keys(out).length)throw new Error("No index levels"); // an outage is not cached
 return out;
}
const cachedHub=unstable_cache(loadHub,["hub-indices-v3"],{revalidate:600});
/** First index of every market, for the hub and the homepage. Shared for 10 minutes, so a visit does not wait on 22 lookups. */
export async function hubIndices(){try{return await cachedHub();}catch{return {};}}
