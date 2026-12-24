import test from "node:test";
import assert from "node:assert/strict";
import {summarizeMarket,marketHeadline,MARKET_SLUGS,SLUG_OF,MARKET_REGIONS,MARKET_TITLE} from "../lib/marketSummary.mjs";
import {SCREENER_MARKETS} from "../lib/intlScreener.mjs";

const row=(symbol,changePct,extra={})=>({symbol,name:symbol+" Co",price:100,changePct,sector:"Tech",marketCap:1e9,relVolume:1,high52w:110,sma200:90,pe:15,perfYtd:changePct*2,...extra});

test("every international screener market has a page slug, and back",()=>{
 for(const m of Object.keys(SCREENER_MARKETS))assert.ok(SLUG_OF[m],m);
 for(const [s,m] of Object.entries(MARKET_SLUGS))assert.equal(SLUG_OF[m],s);
});
test("breadth, cap-weighted move, movers, sectors",()=>{
 const rows=[row("A",3,{marketCap:9e9,high52w:101}),row("B",1),row("C",-2,{sector:"Banks"}),row("D",-4,{sector:"Banks",relVolume:3}),row("E",0),row("F",2,{sector:null}),{symbol:"BAD",price:null,changePct:1}];
 const s=summarizeMarket(rows);
 assert.equal(s.stocks,6);assert.equal(s.up,3);assert.equal(s.down,2);assert.equal(s.flat,1);
 assert.equal(s.avgChangePct,0);
 assert.equal(s.capWeightedChangePct,Math.round((3*9+1-2-4+0+2)/14*100)/100);
 assert.deepEqual(s.gainers.map(x=>x.symbol),["A","F","B"]);
 assert.deepEqual(s.losers.map(x=>x.symbol),["D","C"]);
 assert.equal(s.active[0].symbol,"D");
 assert.deepEqual(s.sectors.map(x=>x.sector),["Tech","Banks"]);
 assert.equal(s.nearHigh,1);assert.equal(s.aboveSma200Pct,100);assert.equal(s.medianPe,15);
 assert.equal(s.largest[0].symbol,"A");
 assert.equal(summarizeMarket(rows.slice(0,3)),null);
});
test("headline uses only numbers that exist",()=>{
 const s=summarizeMarket([row("A",3),row("B",1),row("C",-2),row("D",-4),row("E",0)]);
 assert.equal(marketHeadline("Japan",s,"NIKKEI 225",{changePct:-0.42}),"Japan stock market: Nikkei 225 down 0.42%, 2 of 5 large caps rising, A Co leads (+3.0%).");
 assert.equal(marketHeadline("Japan",s,"NIKKEI 225",null),"Japan stock market: 2 of 5 large caps rising, A Co leads (+3.0%).");
});

test("every market is in exactly one hub region and has a title",()=>{
 const listed=Object.values(MARKET_REGIONS).flat();
 assert.deepEqual([...listed].sort(),[...Object.keys(SCREENER_MARKETS),"US"].sort());
 for(const m of listed)assert.ok(MARKET_TITLE[m],m);
});
