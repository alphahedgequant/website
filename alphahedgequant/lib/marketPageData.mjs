// Server-only data for the public /markets pages: cached screener rows plus fundamentals, index levels and a summary.
import {SCREENER_MARKETS} from "./intlScreener.mjs";
import {screenerRows,indexLevels} from "./intlScreenerFetch.mjs";
import {ipoDB} from "./ipoStore.mjs";
import {withFundamentals,fillFundamentals} from "./intlFundamentalsFetch.mjs";
import {summarizeMarket} from "./marketSummary.mjs";
import {cache} from "react";

// One load per request, shared by the page and its metadata.
export const marketPageData=cache(async function marketPageData(code){
 const cfg=SCREENER_MARKETS[code];
 if(!cfg)return null;
 const [rowsR,idxR]=await Promise.allSettled([screenerRows(code),indexLevels(code)]);
 let covered=0;
 let rows=rowsR.status==="fulfilled"?rowsR.value.rows:[];
 const fetchedAt=rowsR.status==="fulfilled"?rowsR.value.fetchedAt:null;
 const sql=ipoDB();
 if(sql&&rows.length){try{const f=await withFundamentals(sql,code,rows);rows=f.rows;covered=f.covered;}catch{}}
 const indices=idxR.status==="fulfilled"?idxR.value:{};
 return {code,cfg,fetchedAt,missingFundamentals:Math.max(0,rows.length-covered),indices:cfg.indices.map(([,label])=>indices[label]?{label,...indices[label]}:null).filter(Boolean),summary:summarizeMarket(rows)};
});

/** Background fill for a market whose reported financials are not all stored yet (new markets, before the daily job). */
export async function fillMarket(code){
 const sql=ipoDB();
 if(!sql)return;
 try{await fillFundamentals(sql,code,{budget:60,seconds:40});}catch(e){console.error("[markets] fill",code,e instanceof Error?e.message:"unknown");}
}

/** First index of every market, for the hub. */
export async function hubIndices(){
 const out={};
 await Promise.all(Object.keys(SCREENER_MARKETS).map(async code=>{
  try{const lv=await indexLevels(code);const [,label]=SCREENER_MARKETS[code].indices[0];if(lv[label])out[code]={label,...lv[label]};}catch{}
 }));
 return out;
}
