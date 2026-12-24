import test from "node:test";
import assert from "node:assert/strict";
import {parseInfoTable,coverTotal,nameKey,tickerIndex,comparePositions,splitSuspects,consensus,mergeClasses,MANAGERS} from "../lib/us13f.mjs";
import {parseTimeseries,deriveFundamentals} from "../lib/intlFundamentals.mjs";
const row=(name,cusip,value,shares,x="",cls="COM")=>`<ns1:infoTable><ns1:nameOfIssuer>${name}</ns1:nameOfIssuer><ns1:titleOfClass>${cls}</ns1:titleOfClass><ns1:cusip>${cusip}</ns1:cusip><ns1:value>${value}</ns1:value><ns1:shrsOrPrnAmt><ns1:sshPrnamt>${shares}</ns1:sshPrnamt><ns1:sshPrnamtType>${x==="PRN"?"PRN":"SH"}</ns1:sshPrnamtType></ns1:shrsOrPrnAmt>${x==="Put"?"<ns1:putCall>Put</ns1:putCall>":""}</ns1:infoTable>`;
test("information table: rows of one security are summed, options and bonds left out",()=>{
 const d=parseInfoTable(row("AT&amp;T INC","A",100,10)+row("AT&amp;T INC","A",50,5)+row("X","B",900,9,"Put")+row("Y","C",70,70,"PRN")+row("Z","D",300,3));
 assert.deepEqual(d.positions.map(p=>[p.name,p.value,p.shares]),[["Z",300,3],["AT&T INC",150,15]]);
 assert.equal(d.total,1420);assert.equal(d.options,1);assert.equal(d.bonds,1);
 assert.equal(coverTotal("<ns1:tableValueTotal>1420</ns1:tableValueTotal>"),1420);assert.equal(parseInfoTable("<x/>"),null);
 const k=parseInfoTable(["A","B","C","D","E"].map(c=>row(c,c,50,1000)).join(""));assert.equal(k.positions[0].value,50000);
});
test("issuer names match SEC company names exactly after shortening, never by guess",()=>{
 const t=tickerIndex([["Apple Inc.","AAPL",1],["BANK OF AMERICA CORP /DE/","BAC",2],["COCA COLA CO","KO",3],["OCCIDENTAL PETROLEUM CORP /DE/","OXY",4],["Alphabet Inc.","GOOGL",5],["Alphabet Inc.","GOOG",5],["Liberty Co","AA",6],["Liberty Inc","BB",7],["Amazon Com Inc","AMZN",8],["BERKSHIRE HATHAWAY INC","BRK-B",9]].map(([title,ticker,cik_str])=>({title,ticker,cik_str})));
 for(const [n,x] of [["APPLE INC","AAPL"],["BANK AMER CORP","BAC"],["COCA COLA CO","KO"],["OCCIDENTAL PETE CORP","OXY"],["ALPHABET INC","GOOGL"],["LIBERTY CORP",null],["AMAZON COM INC","AMZN"],["BERKSHIRE HATHAWAY INC DEL","BRK-B"],["APPLIED INC",null]])assert.equal(t(nameKey(n)),x,n);
});
test("changes against last quarter, with splits, CUSIP changes and missing data",()=>{
 const P=(cusip,value,shares,name=cusip)=>({cusip,name,cls:"COM",value,shares});
 const prev={positions:[P("A",100,10),P("B",100,10),P("C",100,10),P("D",40,4),P("OLD",10,1,"RENAMED INC"),P("U",100,10)]};
 const cur={positions:[P("A",220,20),P("B",110,100),P("C",50,5),P("N",30,3),P("NEW",10,1,"RENAMED CORP"),P("U",10,100)]};
 assert.deepEqual(splitSuspects(cur,prev).map(p=>p.cusip),["B","U"]);
 const c=comparePositions(cur,prev,new Map([["B",10],["U",null]])),k=Object.fromEntries(c.held.map(p=>[p.cusip,[p.kind,p.change]]));
 assert.deepEqual(k,{A:["added",100],B:["same",0],C:["cut",-50],N:["new",null],NEW:["unknown",null],U:["unknown",null]});
 assert.deepEqual(c.sold.map(p=>p.cusip),["D"]);
 assert.ok(comparePositions(cur,null).held.every(p=>p.kind==="unknown"));
});
test("consensus counts net buyers and sellers",()=>{
 const h=(cusip,kind)=>({cusip,name:cusip,cls:"",value:1,kind}),m=(id,held,sold=[])=>({id,held,sold});
 const c=consensus([m("a",[h("X","new"),h("Y","cut")]),m("b",[h("X","added")],[h("Y")]),m("c",[h("X","cut"),h("Z","same")])]);
 assert.deepEqual(c.bought.map(x=>x.cusip),["X"]);assert.deepEqual(c.sold[0].sellers,["a","b"]);assert.deepEqual(c.held.map(x=>x.cusip),["X"]);
 assert.equal(new Set(MANAGERS.map(x=>x.id)).size,MANAGERS.length);assert.equal(new Set(MANAGERS.map(x=>x.cik)).size,MANAGERS.length);assert.equal(MANAGERS.length,26);
});
test("market cap uses the latest quarter's share count, unless it jumped",()=>{
 const s=(t,pts)=>({meta:{type:[t]},[t]:pts.map(([asOfDate,raw])=>({asOfDate,currencyCode:"JPY",reportedValue:{raw}}))});
 const cap=q=>deriveFundamentals(parseTimeseries({timeseries:{result:[s("annualOperatingRevenue",[["2026-03-31",10]]),s("annualOrdinarySharesNumber",[["2026-03-31",1000]]),s("quarterlyOrdinarySharesNumber",[["2026-09-30",q]])]}}),{price:2,quoteCurrency:"JPY",fx:()=>1}).marketCapLocal;
 assert.equal(cap(900),1800);assert.equal(cap(5000),2000);
});
test("two share classes of one company become one line per manager",()=>{
 const a={shares:50,before:100,value:5,weight:2,kind:"cut",change:-50},b={shares:100,before:0,value:10,weight:4,kind:"new",change:null};
 const m=mergeClasses([a,b]);assert.deepEqual([m.value,m.weight,m.kind,m.change],[15,6,"added",50]);
 assert.equal(mergeClasses([a]),a);assert.equal(mergeClasses([a,{...b,kind:"unknown",before:null}]).kind,"unknown");
});
