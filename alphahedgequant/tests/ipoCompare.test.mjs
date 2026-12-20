import test from "node:test";
import assert from "node:assert/strict";
import {ipoComparison,comparisonSentences} from "../lib/ipoCompare.mjs";

const mk=(id,listingDate,gain,sub,extra={})=>({id,name:id.toUpperCase(),segment:"SME",status:"listed",listingDate,open:listingDate,close:listingDate,listingGain:gain,subscription:sub,issuePrice:100,listingPrice:100+gain,...extra});
const all=[mk("a","2026-10-01",20,50),mk("b","2026-10-05",-5,3),mk("c","2026-10-10",8,12,{gmp:15}),mk("d","2026-09-20",40,200),mk("e","2026-11-01",0,1.5),
 mk("main","2026-10-03",30,100,{segment:"Mainboard"}),mk("far","2026-03-01",90,500),{id:"up",name:"UP",segment:"SME",status:"upcoming",open:"2026-10-20",close:"2026-10-22"}];

test("ranks against same-board peers inside the window",()=>{
 const c=ipoComparison(all.find(x=>x.id==="c"),all);
 assert.equal(c.board,"SME");assert.equal(c.gainOf,5);assert.equal(c.gainRank,3);assert.equal(c.gainMedian,8);assert.equal(c.gainPositive,3);
 assert.equal(c.subOf,5);assert.equal(c.subRank,3);assert.equal(c.subMedian,12);
 assert.equal(c.gmpImplied,115);assert.equal(c.gmpImpliedPct,15);assert.equal(c.gmpMissPct,Math.round((108/115-1)*1000)/10);
 assert.ok(!c.related.some(r=>r.id==="main"||r.id==="far"||r.id==="c"));
 assert.ok(c.related.some(r=>r.id==="up"));
});
test("plain sentences only for facts that exist",()=>{
 const ipo=all.find(x=>x.id==="c");const s=comparisonSentences(ipo,ipoComparison(ipo,all));
 assert.equal(s.length,3);assert.match(s[0],/\+8% listing gain ranks 3rd of 5 SME IPOs/);assert.match(s[1],/3rd of 5/);assert.match(s[2],/below that/);
 const up=all.find(x=>x.id==="up");assert.deepEqual(comparisonSentences(up,ipoComparison(up,all)),[]);
 assert.equal(ipoComparison({id:"x"},all),null);
});
