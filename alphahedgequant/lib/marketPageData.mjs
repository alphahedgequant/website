// Server-only data for the public /markets pages: cached screener rows plus fundamentals, index levels and a summary.
import {SCREENER_MARKETS} from "./intlScreener.mjs";
import {screenerRows,indexLevels} from "./intlScreenerFetch.mjs";
import {ipoDB} from "./ipoStore.mjs";
import {withFundamentals} from "./intlFundamentalsFetch.mjs";
import {summarizeMarket} from "./marketSummary.mjs";
import {cache} from "react";

// One load per request, shared by the page and its metadata.
export const marketPageData=cache(async function marketPageData(code){
 const cfg=SCREENER_MARKETS[code];
 if(!cfg)return null;
 const [rowsR,idxR]=await Promise.allSettled([screenerRows(code),indexLevels(code)]);
 let rows=rowsR.status==="fulfilled"?rowsR.value.rows:[];
 const fetchedAt=rowsR.status==="fulfilled"?rowsR.value.fetchedAt:null;
 const sql=ipoDB();
 if(sql&&rows.length){try{rows=(await withFundamentals(sql,code,rows)).rows;}catch{}}
 const indices=idxR.status==="fulfilled"?idxR.value:{};
 return {code,cfg,fetchedAt,indices:cfg.indices.map(([,label])=>indices[label]?{label,...indices[label]}:null).filter(Boolean),summary:summarizeMarket(rows)};
});

/** First index of every market, for the hub. */
export async function hubIndices(){
 const out={};
 await Promise.all(Object.keys(SCREENER_MARKETS).map(async code=>{
  try{const lv=await indexLevels(code);const [,label]=SCREENER_MARKETS[code].indices[0];if(lv[label])out[code]={label,...lv[label]};}catch{}
 }));
 return out;
}
