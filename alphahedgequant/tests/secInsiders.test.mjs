import test from "node:test";
import assert from "node:assert/strict";
import {parseForm4,summarizeForm4,roleOf,eftsHit,form4XmlUrl,filingUrl,insiderBoard} from "../lib/secInsiders.mjs";
import {filingDays} from "../lib/secInsidersFetch.mjs";

// Shaped like the EDGAR ownershipDocument schema (X0609), values taken from filings read on 17 Dec 2026.
const owner=(cik,name,rel)=>`<reportingOwner><reportingOwnerId><rptOwnerCik>${cik}</rptOwnerCik><rptOwnerName>${name}</rptOwnerName></reportingOwnerId><reportingOwnerRelationship>${rel}</reportingOwnerRelationship></reportingOwner>`;
const nd=(code,date,sh,px,ad,after)=>`<nonDerivativeTransaction><securityTitle><value>Common Stock</value></securityTitle><transactionDate><value>${date}</value></transactionDate><transactionCoding><transactionFormType>4</transactionFormType><transactionCode>${code}</transactionCode><equitySwapInvolved>0</equitySwapInvolved></transactionCoding><transactionAmounts><transactionShares><value>${sh}</value></transactionShares><transactionPricePerShare>${px===null?'<footnoteId id="F1"/>':`<value>${px}</value>`}</transactionPricePerShare><transactionAcquiredDisposedCode><value>${ad}</value></transactionAcquiredDisposedCode></transactionAmounts><postTransactionAmounts><sharesOwnedFollowingTransaction><value>${after}</value></sharesOwnedFollowingTransaction></postTransactionAmounts><ownershipNature><directOrIndirectOwnership><value>D</value></directOrIndirectOwnership></ownershipNature></nonDerivativeTransaction>`;
const doc=({sym,name,cik,owners,plan=0,nds,deriv=""})=>`<?xml version="1.0"?><ownershipDocument><schemaVersion>X0609</schemaVersion><documentType>4</documentType><periodOfReport>2026-12-15</periodOfReport><issuer><issuerCik>${cik}</issuerCik><issuerName>${name}</issuerName><issuerTradingSymbol>${sym}</issuerTradingSymbol></issuer>${owners.join("")}<aff10b5One>${plan}</aff10b5One><nonDerivativeTable>${nds.join("")}</nonDerivativeTable><derivativeTable>${deriv}</derivativeTable></ownershipDocument>`;

const CEO_BUY=doc({sym:"ASYS",name:"AMTECH SYSTEMS INC",cik:"0000720500",owners:[owner("0002136935","Shechter Guy","<isDirector>1</isDirector><isOfficer>1</isOfficer><isTenPercentOwner>0</isTenPercentOwner><isOther>0</isOther><officerTitle>President &amp; CEO</officerTitle>")],nds:[nd("P","2026-12-15",2310,12.98,"A",7659)]});
const FUND_BUY=doc({sym:"PACK",name:"Ranpak Holdings Corp.",cik:"0001712463",owners:[owner("0001387590","JS Capital Management LLC","<isDirector>0</isDirector><isOfficer>0</isOfficer><isTenPercentOwner>1</isTenPercentOwner>"),owner("0001386955","SOROS JONATHAN T ALLAN","<isTenPercentOwner>1</isTenPercentOwner>")],nds:[nd("P","2026-12-15",4630292,3.75,"A",35161189)]});
const PLAN_SELL=doc({sym:"BSP",name:"Bending Spoons S.p.A.",cik:"0002141211",owners:[owner("0002141211","Mancone Francesco","<isOfficer>true</isOfficer><officerTitle>Chief Technology Officer</officerTitle>")],plan:1,
 nds:[nd("M","2026-12-15",151052,0.0599,"A",151052),nd("S","2026-12-15",55734,39.6802,"D",95318),nd("S","2026-12-16",95318,40.3912,"D",0)]});
const GRANT=doc({sym:"PAG",name:"PENSKE AUTOMOTIVE GROUP, INC.",cik:"0001019849",owners:[owner("0001562298","Pierce Sandra E.","<isDirector>1</isDirector>")],nds:[nd("A","2026-12-16",1344,null,"A",9000)]});

test("parses issuer, owners, plan flag and non-derivative trades",()=>{
 const d=parseForm4(CEO_BUY);
 assert.deepEqual(d.issuer,{cik:"0000720500",name:"AMTECH SYSTEMS INC",symbol:"ASYS"});
 assert.equal(d.owners[0].title,"President & CEO");
 assert.equal(d.owners[0].officer,true);
 assert.deepEqual(d.txns[0],{security:"Common Stock",date:"2026-12-15",code:"P",shares:2310,price:12.98,ad:"A",after:7659,direct:"D"});
 assert.equal(parseForm4(PLAN_SELL).plan10b51,true);
 assert.throws(()=>parseForm4("<html></html>"),/Not a Form 4/);
});

test("roles read cleanly",()=>{
 assert.equal(roleOf({officer:true,director:true,title:"President & CEO"}),"President & CEO, Director");
 assert.equal(roleOf({officer:true,title:"Chief Executive Officer and Chairman"}),"CEO");
 assert.equal(roleOf({tenPct:true}),"10% owner");
 assert.equal(roleOf({other:true,otherText:"Member of 13(d) group"}),"Member of 13(d) group");
});

test("open-market buy summary with holding change",()=>{
 const t=summarizeForm4(parseForm4(CEO_BUY),{adsh:"0002136935-26-000010",filed:"2026-12-17"});
 assert.equal(t.side,"BUY");assert.equal(t.value,Math.round(2310*12.98));assert.equal(t.price,12.98);
 assert.equal(t.sharesAfter,7659);
 assert.equal(t.holdingChangePct,Math.round(2310/(7659-2310)*10000)/100);
 assert.equal(t.insider,true);assert.equal(t.plan10b51,false);assert.equal(t.withExercise,false);
});

test("fund (10% holder) buy keeps joint filers",()=>{
 const t=summarizeForm4(parseForm4(FUND_BUY),{adsh:"0002152866-26-000001",filed:"2026-12-17"});
 assert.equal(t.owner,"JS Capital Management LLC");assert.equal(t.role,"10% owner");assert.equal(t.tenPct,true);assert.equal(t.insider,false);
 assert.equal(t.jointFilers,1);assert.equal(t.value,Math.round(4630292*3.75));
});

test("plan sale after exercise: VWAP, date span, no holding change",()=>{
 const t=summarizeForm4(parseForm4(PLAN_SELL),{adsh:"0002141211-26-000004",filed:"2026-12-17"});
 assert.equal(t.side,"SELL");assert.equal(t.shares,151052);
 assert.equal(t.value,Math.round(55734*39.6802+95318*40.3912));
 assert.ok(Math.abs(t.price-(55734*39.6802+95318*40.3912)/151052)<0.0001);
 assert.equal(t.tradeDate,"2026-12-15");assert.equal(t.tradeDateEnd,"2026-12-16");
 assert.equal(t.plan10b51,true);assert.equal(t.withExercise,true);assert.equal(t.holdingChangePct,null);
 assert.equal(t.role,"Chief Technology Officer");
});

test("grants and unpriced trades are not market trades",()=>{
 assert.equal(summarizeForm4(parseForm4(GRANT),{}),null);
});

test("EDGAR search hits and URLs",()=>{
 const h=eftsHit({_id:"0001628280-26-080236:wk-form4_1797595670.xml",_source:{ciks:["0001562298","0001019849"],file_date:"2026-12-18"}});
 assert.deepEqual(h,{adsh:"0001628280-26-080236",file:"wk-form4_1797595670.xml",cik:"0001562298",filed:"2026-12-18"});
 assert.equal(form4XmlUrl(h),"https://www.sec.gov/Archives/edgar/data/1562298/000162828026080236/wk-form4_1797595670.xml");
 assert.equal(filingUrl("0001019849","0001628280-26-080236"),"https://www.sec.gov/Archives/edgar/data/1019849/000162828026080236/0001628280-26-080236-index.htm");
 assert.equal(eftsHit({_id:"bad:x.htm",_source:{}}),null);
 assert.deepEqual(filingDays("2026-12-21",3),["2026-12-21","2026-12-18","2026-12-17"]);
});

test("board: top lists, totals and cluster buying",()=>{
 const r=(adsh,side,sym,owner,value,extra={})=>({adsh,side,symbol:sym,issuer:sym+" Inc",issuerCik:"1",owner,ownerCik:owner,value,filed:"2026-12-1"+adsh,role:"Director",...extra});
 const rows=[r("1","BUY","AAA","x",500000),r("2","BUY","AAA","y",200000),r("3","BUY","BBB","z",900000),r("4","SELL","CCC","w",5e6,{plan10b51:true}),r("5","BUY","AAA","x",100000)];
 const b=insiderBoard(rows);
 assert.equal(b.totals.buys,4);assert.equal(b.totals.sellValue,5e6);assert.equal(b.totals.plannedSells,1);
 assert.equal(b.topBuys[0].symbol,"BBB");
 assert.equal(b.clusters.length,1);assert.equal(b.clusters[0].symbol,"AAA");assert.equal(b.clusters[0].insiders,2);assert.equal(b.clusters[0].value,800000);
 assert.equal(b.latest[0].adsh,"5");
});

import {attachReturns,returnStats,closeOnOrBefore,yahooSymbol} from "../lib/secInsiders.mjs";
test("returns since filing and vs the insider's price",()=>{
 const px={"BRK-B":[["2026-12-10",100],["2026-12-11",102],["2026-12-15",110]],ASYS:[["2026-12-16",13],["2026-12-17",14.3]]};
 assert.equal(yahooSymbol("brk.b"),"BRK-B");
 assert.deepEqual(closeOnOrBefore(px["BRK-B"],"2026-12-12"),["2026-12-11",102]);
 const [a,b,c,d]=attachReturns([{symbol:"BRK.B",filed:"2026-12-12",price:98,side:"BUY"},{symbol:"ASYS",filed:"2026-12-17",price:12.98,side:"BUY"},{symbol:"NOPE",filed:"2026-12-17",price:1,side:"SELL"},{symbol:"ASYS",filed:"2026-12-18",price:13,side:"SELL"}],px);
 assert.equal(a.filedClose,102);assert.equal(a.sinceFiledPct,Math.round((110/102-1)*10000)/100);assert.equal(a.vsInsiderPct,Math.round((110/98-1)*10000)/100);
 assert.equal(b.sinceFiledPct,0);
 assert.equal(c.sinceFiledPct,undefined);
 assert.equal(d.sinceFiledPct,undefined);assert.equal(d.vsInsiderPct,10);
 assert.deepEqual(returnStats([{sinceFiledPct:10},{sinceFiledPct:-4},{sinceFiledPct:2},{}]),{n:3,avg:2.67,median:2,up:2});
 assert.deepEqual(returnStats([]),{n:0,avg:null,median:null,up:0});
});

import {normalizeTicker} from "../lib/secInsiders.mjs";
test("tickers as filed are cleaned; unlisted issuers have none",()=>{
 assert.equal(normalizeTicker("NONE"),null);assert.equal(normalizeTicker("N/A"),null);assert.equal(normalizeTicker(""),null);
 assert.equal(normalizeTicker("NASDAQ:SVC"),"SVC");assert.equal(normalizeTicker("BIO BIO.B"),"BIO");assert.equal(normalizeTicker("brk.b"),"BRK.B");
 assert.equal(normalizeTicker("RBCAA"),"RBCAA");
 const b=insiderBoard([{adsh:"1",side:"BUY",symbol:"NONE",value:1e8,filed:"2026-12-18"},{adsh:"2",side:"BUY",symbol:"NASDAQ:SVC",value:1e5,filed:"2026-12-18"}]);
 assert.equal(b.totals.buys,1);assert.equal(b.topBuys[0].symbol,"SVC");
});
