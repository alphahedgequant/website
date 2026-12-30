import {test} from "node:test";
import assert from "node:assert/strict";
import {nseCombinedSubs,nseUpdateTime,debutOpen,nseHistoryBars} from "../lib/nseIpo.mjs";
import {subsDue,debutDue,debutPlausible,matchTicker,settled} from "../lib/ipoSweepRules.mjs";
import {applyDebuts} from "../lib/ipoInsights.mjs";
import {subsFromNse} from "../lib/ipoDemand.mjs";
import {ipoIssuerKey} from "../lib/ipoFeed.mjs";

const cat=(srNo,category,off,x)=>({srNo,category,noOfShareOffered:off,noOfSharesBid:"1",noOfTotalMeant:x});
const kb={updateTime:"Updated as on 24-Dec-2026 19:00:00",dataList:[cat("Sr.No.","Category","No.of shares offered/reserved","No. of times"),cat("1","Qualified Institutional Buyers(QIBs)","1980000","1.9044444444444444"),cat("1(a)","FIIs","",""),cat("2","Non Institutional Investors","1485000","10.03"),cat("3","Retail Individual Investors(RIIs)","3465000","7.65"),cat(null,"Total","6930000.0","6.52")]};
test("combined NSE + BSE bids are read with NSE's own update time",()=>{
 const e=nseCombinedSubs({activeCat:kb});
 assert.equal(e.at,"2026-12-24T13:30:00.000Z");
 assert.deepEqual(subsFromNse(e.subs),{qib:1.9,nii:10.03,retail:7.65,total:6.52});
});
test("SME tables without shares offered give nothing rather than zeros",()=>{
 assert.equal(nseCombinedSubs({activeCat:{updateTime:kb.updateTime,dataList:[cat("1","QIB","0","0.00"),cat(null,"Total","0.0","0.00")]}}),null);
 assert.equal(nseCombinedSubs({}),null);
});
test("both of NSE's update-time styles",()=>{
 assert.equal(nseUpdateTime("Updated as on 22nd December 2026 at 17:00 hrs"),"2026-12-22T11:30:00.000Z");
 assert.equal(nseUpdateTime("soon"),null);
});
const x={segment:"Mainboard",symbol:"KBUILD",status:"listed",close:"2026-12-24",listingDate:"2026-12-30",issuePrice:136,listingPrice:null,id:"k"};
const now=Date.parse("2026-12-30T12:00:00Z");
test("closed issues are read until the final table is held",()=>{
 const fin={basis:"combined",at:"2026-12-24T13:30:00.000Z"};
 assert.equal(settled(x,fin),true);
 assert.equal(subsDue(x,fin,null,now),false);
 assert.equal(subsDue(x,{basis:"combined",at:"2026-12-24T09:00:00.000Z"},null,now),true);
 assert.equal(subsDue(x,{at:"2026-12-24T18:13:00.000Z"},null,now),true);
 assert.equal(subsDue({...x,status:"open",close:"2026-12-30"},fin,new Date(now-60000).toISOString(),now),false);
 assert.equal(subsDue({...x,segment:"SME"},null,null,now),false);
});
test("debut lookups wait for trading and stop once found",()=>{
 assert.equal(debutDue(x,null,"2026-12-30T09:30",now),false);
 assert.equal(debutDue(x,null,"2026-12-30T11:00",now),true);
 assert.equal(debutDue(x,{price:138.99,listingDate:"2026-12-30"},"2026-12-30T11:00",now),false);
 assert.equal(debutDue({...x,listingPrice:5},null,"2026-12-30T11:00",now),false);
 assert.equal(debutPlausible(1390,x),false);assert.equal(debutPlausible(90,{issuePrice:108}),true);
});
test("tickers are matched on the company name only",()=>{
 const q=[{symbol:"DUDANI.BO",longname:"Dudani Retail Limited"},{symbol:"DUDANI.NS",longname:"Dudani Retail Limited"}];
 assert.equal(matchTicker(q,ipoIssuerKey("Dudani Retail Limited")),"DUDANI.BO");
 assert.equal(matchTicker([{symbol:"ACMERAIL.BO",longname:"Acme Rail Limited"}],ipoIssuerKey("Acme India Industries Limited")),null);
});
test("a debut bar must fall on the listing date",()=>{
 const p=(day,ft)=>({chart:{result:[{meta:{gmtoffset:19800,firstTradeDate:ft},timestamp:[Date.parse(day+"T04:00:00Z")/1000],indicators:{quote:[{open:[72]}]}}]}});
 const early=Date.parse("2026-12-24T04:00:00Z")/1000;
 assert.equal(debutOpen(p("2026-12-29",early),"2026-12-29"),null);
 assert.equal(debutOpen(p("2026-12-29",early),"2026-12-29",{slackDays:10}),72);
 assert.equal(debutOpen(p("2026-12-29",0),"2026-12-29"),72);
 assert.equal(debutOpen(p("2026-12-30",0),"2026-12-29"),null);
});
test("SME trade series are read; stored debuts only fill gaps",()=>{
 assert.deepEqual(nseHistoryBars([{mtimestamp:"29-Dec-2026",chOpeningPrice:90,chClosingPrice:85.5,chSeries:"ST"}]),[["2026-12-29",90,85.5]]);
 const r=[{...x,id:"e",issuePrice:108,listingDate:"2026-12-29"},{...x,id:"e",listingPrice:100}];
 assert.equal(applyDebuts(r,{e:{price:90,listingDate:"2026-12-29",source:"s"}}),1);
 assert.equal(r[0].listingGain,-16.67);assert.equal(r[1].listingPrice,100);
});
test("an unverified SME price is checked and replaced by the exchange's opening price",()=>{
 const m={...x,id:"m",segment:"SME",symbol:"MAXENGS",issuePrice:158,listingPrice:315.2,listingGain:99.49,listingDate:"2026-11-06"};
 assert.equal(debutDue(m,null,"2026-12-30T11:00",now),true);
 assert.equal(debutDue({...m,listingSource:"NSE"},null,"2026-12-30T11:00",now),false);
 applyDebuts([m],{m:{price:300.2,listingDate:"2026-11-06",source:"NSE debut-session open"}});
 assert.equal(m.listingGain,90);
});
