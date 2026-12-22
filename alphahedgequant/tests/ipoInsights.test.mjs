import test from "node:test";
import assert from "node:assert/strict";
import {applicationSizes,allotmentOdds,summarizeAftermarket,aftermarketSentences,aftermarketPeers} from "../lib/ipoInsights.mjs";
import {aftermarketTargets} from "../lib/ipoInsights.mjs";

test("application sizes per SEBI category at the upper price",()=>{
 // lot 118 × ₹127 = ₹14,986 per lot
 const s=applicationSizes({segment:"Mainboard",lotSize:118,issuePrice:127});
 assert.equal(s.length,3);
 assert.deepEqual([s[0].minLots,s[0].maxLots,s[0].maxShares,s[0].maxAmount],[1,13,1534,194818]);
 assert.ok(s[0].maxAmount<=200000&&(s[0].maxLots+1)*14986>200000);
 assert.deepEqual([s[1].minLots,s[1].maxLots],[14,66]);
 assert.ok(s[1].maxAmount<=1000000&&67*14986>1000000);
 assert.deepEqual([s[2].minLots,s[2].maxLots],[67,null]);
});
test("no sizes for SME, missing lot or a lot above ₹2 lakh",()=>{
 assert.equal(applicationSizes({segment:"SME",lotSize:1000,issuePrice:100}),null);
 assert.equal(applicationSizes({segment:"Mainboard",lotSize:null,issuePrice:100}),null);
 assert.equal(applicationSizes({segment:"Mainboard",lotSize:3000,issuePrice:100}),null);
 assert.equal(applicationSizes({name:"NDR InvIT Trust",segment:"Mainboard",lotSize:103,issuePrice:145}),null);
 assert.equal(applicationSizes({name:"Knowledge Realty REIT",segment:"Mainboard",lotSize:150,issuePrice:100}),null);
});
test("allotment odds from category subscription",()=>{
 const subs=[{category:"QIB",timesSub:120.5},{category:"RETAIL",timesSub:28.4},{category:"SNII (₹2-10L)",timesSub:1.6},{category:"TOTAL (NSE BIDS ONLY)",timesSub:40}];
 const o=allotmentOdds({segment:"Mainboard"},subs);
 assert.equal(o.length,2);
 assert.deepEqual([o[0].category,o[0].oneIn,o[0].full],["Retail",28,false]);
 assert.equal(o[1].oneIn,null);assert.equal(o[1].chancePct,62.5);
 assert.equal(allotmentOdds({segment:"Mainboard"},[{category:"RETAIL",timesSub:0.8}])[0].full,true);
 assert.deepEqual(allotmentOdds({segment:"SME"},subs),[]);
});
test("after-listing summary only when the first bar is the listing day",()=>{
 const bars=[["2026-12-18",166,178.07],["2026-12-19",175,171.31],["2026-12-22",172,180]];
 const s=summarizeAftermarket(bars,{issuePrice:127,listingDate:"2026-12-18"});
 assert.equal(s.firstOpen,166);assert.equal(s.openPct,30.71);assert.equal(s.day1Pct,40.21);
 assert.equal(s.sessions,3);assert.equal(s.lastClose,180);assert.equal(s.sinceIssuePct,41.73);
 assert.equal(s.high.day,"2026-12-22");assert.equal(s.low.day,"2026-12-19");
 assert.equal(summarizeAftermarket(bars,{issuePrice:127,listingDate:"2026-12-17"}),null);
 assert.equal(summarizeAftermarket(bars,{issuePrice:1000,listingDate:"2026-12-18"}),null,"debut far from issue price means wrong symbol");
 const t=aftermarketSentences("Atomberg",s);
 assert.equal(t.length,3);assert.match(t[0],/opened at ₹166 \(\+30\.7% vs the ₹127 issue price\)/);assert.match(t[1],/After 3 trading sessions/);
});
test("peers need at least five tracked mainboard listings",()=>{
 const all=[1,2,3,4,5].map(i=>({id:"i"+i,segment:"Mainboard",status:"listed",symbol:"S"+i,listingDate:"2026-11-0"+i}));
 const store=Object.fromEntries(all.map((x,i)=>[x.symbol,{sinceIssuePct:[10,-5,3,20,-1][i]}]));
 const p=aftermarketPeers(all[0],all,store);
 assert.deepEqual([p.count,p.above,p.median,p.rank],[5,3,3,2]);
 assert.equal(aftermarketPeers(all[0],all.slice(0,4),store),null);
});
test("targets: recent listed mainboard issues with a clean NSE symbol",()=>{
 const t=aftermarketTargets([
  {segment:"Mainboard",status:"listed",symbol:"ATOMBERG",issuePrice:127,listingDate:"2026-12-18"},
  {segment:"SME",status:"listed",symbol:"ACOL",issuePrice:106,listingDate:"2026-12-16"},
  {segment:"Mainboard",status:"listed",symbol:"bad sym",issuePrice:10,listingDate:"2026-12-10"},
  {segment:"Mainboard",status:"listed",symbol:"OLD",issuePrice:10,listingDate:"2024-01-10"},
  {segment:"Mainboard",status:"closed",symbol:"NEXT",issuePrice:10,listingDate:"2026-12-24"}],"2026-12-22");
 assert.deepEqual(t.map(x=>x.symbol),["ATOMBERG"]);
});
import {applyDebutOpens} from "../lib/ipoInsights.mjs";
test("listing price corrected to the debut-session open",()=>{
 const rows=[{status:"listed",symbol:"MAHACOAL",issuePrice:136,listingDate:"2026-11-27",listingPrice:132.5,listingGain:-2.57},
  {status:"listed",symbol:"OTHER",issuePrice:100,listingDate:"2026-11-27",listingPrice:110,listingGain:10},
  {status:"listed",symbol:"WRONGDAY",issuePrice:100,listingDate:"2026-11-28",listingPrice:110,listingGain:10}];
 const n=applyDebutOpens(rows,{MAHACOAL:{firstOpen:134,listingDate:"2026-11-27",src:"NSE"},WRONGDAY:{firstOpen:90,listingDate:"2026-11-27"}});
 assert.equal(n,1);
 assert.deepEqual([rows[0].listingPrice,rows[0].listingGain],[134,-1.47]);
 assert.match(rows[0].listingSource,/NSE historical/);
 assert.equal(rows[2].listingPrice,110);
});
