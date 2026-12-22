import test from "node:test";
import assert from "node:assert/strict";
import {demandScore,subsFromNse,demandTrack,demandSentence} from "../lib/ipoDemand.mjs";
test("strong, moderate and weak mainboard demand",()=>{
 assert.equal(demandScore({qib:150,nii:80,retail:51,total:90},"Mainboard").label,"Strong");
 const m=demandScore({qib:20,nii:15,retail:10,total:15},"Mainboard");
 assert.equal(m.label,"Moderate");assert.ok(m.score>=50&&m.score<=65);
 assert.equal(demandScore({qib:3,nii:2,retail:4,total:3},"Mainboard").label,"Weak");
});
test("undersubscribed issues are capped at weak",()=>{
 const d=demandScore({qib:5,nii:0.4,retail:0.6,total:0.9},"Mainboard");
 assert.equal(d.undersubscribed,true);assert.ok(d.score<=30);assert.equal(d.label,"Weak");
});
test("total-only basis and SME weights",()=>{
 const t=demandScore({total:100},"Mainboard");assert.equal(t.basis,"total");assert.equal(t.score,100);
 assert.equal(demandScore({},"Mainboard"),null);
 const s=demandScore({qib:30,nii:300,retail:200,total:200},"SME");assert.equal(s.segment,"SME");assert.equal(s.label,"Strong");
});
test("NSE categories and track record",()=>{
 assert.deepEqual(subsFromNse([{category:"QIB",timesSub:120.5},{category:"NII",timesSub:40},{category:"SNII (₹2-10L)",timesSub:30},{category:"RETAIL",timesSub:28.4},{category:"TOTAL (NSE BIDS ONLY)",timesSub:60}]),{qib:120.5,nii:40,retail:28.4,total:60});
 const rows=[...[10,20,-5,30,15].map(g=>({label:"Strong",listingGain:g})),...[1,-2].map(g=>({label:"Weak",listingGain:g}))];
 assert.deepEqual(demandTrack(rows),[{label:"Strong",count:5,abovePct:80,medianGain:15}]);
 assert.match(demandSentence("X",demandScore({qib:20,nii:15,retail:10,total:15},"Mainboard")),/AHQ demand score for X: \d+\/100 \(Moderate\), from QIB 20×, NII 15×, Retail 10×\./);
});
