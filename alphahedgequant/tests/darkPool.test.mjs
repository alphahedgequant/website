import test from "node:test";
import assert from "node:assert/strict";
import {parseCsvRows,parseCsvObjects,aggregateRegSho,dayTotals,parseCboeHistory,groupShares,atsName,weeklyFirms,weeklySymbols,
 unusualWeekly,dailyLeaders,yahooBars,consFor,weekVolume,mondayOf,recentMondays,addDays} from "../lib/darkPool.mjs";

// Format as returned by FINRA Query API regShoDaily with Accept: text/plain
const REGSHO=`"securitiesInformationProcessorSymbolIdentifier","shortParQuantity","shortExemptParQuantity","totalParQuantity","reportingFacilityCode"
"AAPL","52899.16939","103.000000","103614.043059","NCTRF"
"AAPL","5482596.688584","119271.000000","9252346.653101","NQTRF"
"AAPL","318024.79764","680.000000","443333.0122","NYTRF"
"TRUX","40.000000","0.000000","604.000000","ORF"
"A","283.000000","0.000000","1892.216700","NCTRF"
`;

test("CSV parser handles quotes, embedded commas and CRLF",()=>{
 assert.deepEqual(parseCsvRows('a,"b,c","d ""e"""\r\n1,2,3\r\n'),[["a","b,c",'d "e"'],["1","2","3"]]);
 assert.deepEqual(parseCsvObjects("x,y\n1,2\n"),[{x:"1",y:"2"}]);
});

test("Reg SHO rows aggregate per symbol across TRFs and drop ORF (OTC equities)",()=>{
 const agg=aggregateRegSho(parseCsvObjects(REGSHO));
 const aapl=agg.find(r=>r.sym==="AAPL");
 assert.equal(aapl.off,Math.round(103614.043059+9252346.653101+443333.0122));
 assert.equal(aapl.short,Math.round(52899.16939+5482596.688584+318024.79764));
 assert.equal(aapl.exempt,120054);
 assert.equal(agg.some(r=>r.sym==="TRUX"),false);
 const t=dayTotals(agg);
 assert.equal(t.symbols,2);
 assert.ok(t.shortRatio>58&&t.shortRatio<60);
});

const CBOE=`Date,Order Book Type,Trading Market Centre,Tape A,Tape A Market Share,Tape B,Tape B Market Share,Tape C,Tape C Market Share,Market,% of Mkt
2026-12-09,FINRA and TRF,NASDAQ TRF Carteret,1,0,1,0,1,0,900,0.45
2026-12-09,Matched,NYSE Arca (P),1,0,1,0,1,0,600,0.3
2026-12-09,Matched,NASDAQ (Q),1,0,1,0,1,0,400,0.2
2026-12-09,Matched,Investors Exchange (V),1,0,1,0,1,0,100,0.05
2026-12-08,Matched,NASDAQ (Q),1,0,1,0,1,0,500,0.5
2026-12-08,FINRA and TRF,NYSE TRF,1,0,1,0,1,0,500,0.5
`;
test("Cboe history parses into days with lit/off split, ECN origin and groups",()=>{
 const days=parseCboeHistory(CBOE);
 assert.deepEqual(days.map(d=>d.date),["2026-12-08","2026-12-09"]);
 const d=days[1];
 assert.equal(d.total,2000);assert.equal(d.off,900);assert.equal(d.lit,1100);assert.equal(d.offPct,45);
 const arca=d.venues.find(v=>v.code==="P");
 assert.equal(arca.group,"NYSE");assert.match(arca.ecn,/Archipelago/);assert.equal(arca.share,30);
 assert.equal(d.venues.find(v=>v.code==="V").ecn,null);
 assert.equal(d.venues[0].kind,"off");
 const g=groupShares(d);
 assert.deepEqual(g.map(x=>x.group),["FINRA TRF","NYSE","Nasdaq","IEX"]);
});

test("ATS names drop the MPID prefix",()=>{
 assert.equal(atsName("MOAT","MOAT MOSAIC ATS"),"MOSAIC ATS");
 assert.equal(atsName(null,"VIRTU AMERICAS LLC"),"VIRTU AMERICAS LLC");
 assert.equal(atsName(null,"De Minimis Firms"),"Smaller firms combined (FINRA de minimis)");
});

test("weekly firms rank by shares with share and average trade size",()=>{
 const f=weeklyFirms([
  {MPID:"MOAT",marketParticipantName:"MOAT MOSAIC ATS",totalWeeklyShareQuantity:3344940,totalWeeklyTradeCount:27448,totalNotionalSum:377407013.315},
  {MPID:"MSPL",marketParticipantName:"MSPL MS POOL (ATS-4)",totalWeeklyShareQuantity:350676040,totalWeeklyTradeCount:1804908,totalNotionalSum:35925516117.55},
  {MPID:"ZERO",marketParticipantName:"ZERO NOTHING",totalWeeklyShareQuantity:0,totalWeeklyTradeCount:0},
 ]);
 assert.equal(f.length,2);
 assert.equal(f[0].mpid,"MSPL");assert.equal(f[0].name,"MS POOL (ATS-4)");
 assert.equal(f[0].avgSize,Math.round(350676040/1804908));
 assert.ok(Math.abs(f[0].share+f[1].share-100)<0.02);
});

test("weekly symbols are compact and keep names",()=>{
 const w=weeklySymbols([{issueSymbolIdentifier:"PL",issueName:"Planet Labs PBC",totalWeeklyShareQuantity:5352876,totalWeeklyTradeCount:72490,totalNotionalSum:64644028.02625},
  {issueSymbolIdentifier:"AAPL",issueName:"Apple Inc.",totalWeeklyShareQuantity:9e6,totalWeeklyTradeCount:1e5,totalNotionalSum:3e9}]);
 assert.deepEqual(w.rows[0],["AAPL",9000000,100000,3000000000]);
 assert.equal(w.names.PL,"Planet Labs PBC");
});

test("unusual weekly ATS activity needs enough history and ranks by ratio",()=>{
 const weeks=[
  {week:"2026-11-16",ats:[["X",3e6,1000,0],["Y",1e6,500,0],["Z",2e6,10,0]]},
  {week:"2026-11-09",ats:[["X",1e6,1000,0],["Y",1e6,500,0],["Z",1e6,10,0]]},
  {week:"2026-11-02",ats:[["X",1e6,1000,0],["Y",1e6,500,0]]},
  {week:"2026-10-26",ats:[["X",1e6,1000,0],["Y",1e6,500,0]]},
 ];
 const u=unusualWeekly(weeks);
 assert.deepEqual(u.map(r=>r.sym),["X","Y"]); // Z has only one earlier week
 assert.equal(u[0].ratio,3);assert.equal(u[0].sizeRatio,3);assert.equal(u[0].weeksUsed,3);
});

test("daily leaders: relative volume, short ratio and off-exchange share of consolidated volume",()=>{
 const hist=new Map([["A",[1e6,1e6,1e6,1e6,1e6]],["B",[1e6]]]);
 const cons=new Map([["A",{vol:8e6,close:110,prevClose:100}]]);
 const L=dailyLeaders([{sym:"B",off:5e5,short:1e5},{sym:"A",off:2e6,short:1e6}],hist,cons);
 assert.equal(L[0].sym,"A");assert.equal(L[0].rel,2);assert.equal(L[0].shortRatio,50);assert.equal(L[0].offPct,25);assert.equal(L[0].chg,10);
 assert.equal(L[1].rel,null);assert.equal(L[1].offPct,null); // too little history, no consolidated volume
});

test("Yahoo bars use the exchange's local date",()=>{
 const json={chart:{result:[{meta:{gmtoffset:-18000},timestamp:[1765290600,1765377000],indicators:{quote:[{volume:[38081400,31622700],close:[354.05,352.27]}]}}]}};
 const b=yahooBars(json);
 assert.deepEqual(b.map(x=>x[0]),["2025-12-09","2025-12-10"]);
 assert.deepEqual(consFor(b,"2025-12-10"),{vol:31622700,close:352.27,prevClose:354.05});
 assert.equal(weekVolume(b,"2025-12-08"),38081400+31622700);
 assert.equal(weekVolume(b,"2025-12-15"),null);
});

test("week helpers",()=>{
 assert.equal(mondayOf("2026-12-10"),"2026-12-07");
 assert.equal(mondayOf("2026-12-07"),"2026-12-07");
 assert.equal(mondayOf("2026-12-13"),"2026-12-07");
 assert.deepEqual(recentMondays("2026-12-10",3,1),["2026-11-30","2026-11-23","2026-11-16"]);
 assert.equal(addDays("2026-11-30",-7),"2026-11-23");
});
