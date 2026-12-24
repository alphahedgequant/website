import test from "node:test";
import assert from "node:assert/strict";
import {parseStatements,withRatios,dividendsOf,compareRows,peersOf,highlights,secFilings,withoutShareMetrics,closesOf} from "../lib/companyData.mjs";
import {US_MARKET,SCREENER_MARKETS,marketConfig,tradedUnits} from "../lib/intlScreener.mjs";
import {localPrice} from "../lib/marketFormat.mjs";

const ser=(type,pts,period)=>({meta:{type:[type]},[type]:pts.map(([d,v,c="JPY"])=>v===null?null:{asOfDate:d,periodType:period,currencyCode:c,reportedValue:{raw:v}})});
test("statements: one record per period, one currency, growth matched by date",()=>{
 const st=parseStatements({timeseries:{result:[
  ser("annualOperatingRevenue",[["2023-12-31",50,"USD"],["2024-12-31",100],["2025-12-31",120]],"12M"),ser("annualNetIncomeCommonStockholders",[["2024-12-31",10],["2025-12-31",-6]],"12M"),
  ser("quarterlyOperatingRevenue",[["2025-06-30",20],["2025-12-31",30],["2026-06-30",25],["2026-09-30",180]].map(x=>x),"3M")]}});
 assert.equal(st.currency,"JPY");assert.deepEqual(st.annual.map(p=>p.date),["2024-12-31","2025-12-31"]);
 const a=withRatios(st.annual),q=withRatios(st.quarterly);
 assert.equal(a[1].revenueGrowth,20);assert.equal(a[1].netMargin,-5);assert.equal(a[0].revenueGrowth,null);
 assert.equal(q[2].revenueGrowth,25); // Jun 2026 against Jun 2025, not against the quarter before it
 assert.equal(q[1].revenueGrowth,null);
 const half=parseStatements({timeseries:{result:[ser("quarterlyOperatingRevenue",[["2026-06-30",60]],"6M")]}});
 assert.equal(half.quarterly.length,0); // a six-month figure is never shown as a quarter
 assert.deepEqual(parseStatements(null),{currency:null,annual:[],quarterly:[],shares:null});
});
test("dividends: 12-month yield, mixed pence and pounds rejected",()=>{
 const now=Date.UTC(2026,11,24),at=(m,a)=>({date:Date.UTC(2026,m,1)/1000,amount:a}),doc=l=>({chart:{result:[{events:{dividends:Object.fromEntries(l.map((x,i)=>[i,x]))}}]}});
 const d=dividendsOf(doc([at(2,20),at(8,30),{date:Date.UTC(2025,2,1)/1000,amount:18}]),1000,now);
 assert.equal(d.yield12m,5);assert.equal(d.list[0].amount,30);assert.equal(d.list.length,3);
 assert.equal(dividendsOf(doc([at(2,20),at(8,.3),at(5,20)]),1000,now),null);
 assert.equal(dividendsOf(doc([]),1000,now),null);
 assert.deepEqual(closesOf({chart:{result:[{timestamp:[1,2],indicators:{quote:[{close:[null,5]}]}}]}}),[[2000,5]]);
});
test("comparison leaves the company out and needs enough companies; peers put the industry first",()=>{
 const mk=(symbol,pe,industry="Cars",marketCap=1)=>({symbol,name:symbol,sector:"Auto",industry,pe,marketCap,price:1});
 const rows=[mk("A",100),mk("B",10,"Parts",9),mk("C",12),mk("D",14)];
 const c=compareRows(rows[0],rows).find(x=>x.key==="pe");
 assert.equal(c.sector,12);assert.equal(c.market,null);
 assert.deepEqual(peersOf(rows[0],rows).map(p=>p.symbol),["C","D","B"]);
 assert.deepEqual(compareRows({symbol:"Z",pe:null},rows),[]);
});
test("highlights state only what the numbers show, and skip debt and cash-flow points for banks",()=>{
 const annual=withRatios([{date:"2023-12-31",revenue:1,net:1},{date:"2024-12-31",revenue:2,net:2},{date:"2025-12-31",revenue:3,net:1,cash:9,debt:1,fcf:-1}]);
 const a=highlights({row:{sector:"Technology",price:60,high52w:100},annual,quarterly:[],compare:[]});
 assert.ok(a.good.some(x=>/each of the last 2/.test(x)));assert.ok(a.good.some(x=>/more cash than debt/.test(x)));assert.ok(a.watch.some(x=>/fell 50.0%/.test(x)));assert.ok(a.watch.some(x=>/40% below/.test(x)));
 const b=highlights({row:{sector:"Financial Services",price:1},annual,quarterly:[],compare:[]});
 assert.ok(![...b.good,...b.watch].some(x=>/cash/i.test(x)));
});
test("SEC filings: groups, 8-K items, links, and foreign filers",()=>{
 const j={cik:"0000320193",name:"Apple Inc.",filings:{recent:{form:["4","8-K","10-K","SCHEDULE 13G/A"],accessionNumber:["0000320193-26-000001","0000320193-26-000002","0000320193-26-000003","0000320193-26-000004"],filingDate:["2026-12-23","2026-12-01","2026-10-30","2026-02-01"],reportDate:["","","",""],items:["","2.02,9.01","",""],primaryDocument:["a.xml","b.htm","c.htm","d.xml"]}}};
 const f=secFilings(j);
 assert.equal(f.domestic,true);assert.equal(f.groups.events[0].title,"Results announced");
 assert.equal(f.groups.reports[0].url,"https://www.sec.gov/Archives/edgar/data/320193/000032019326000003/c.htm");
 assert.equal(f.groups.holders[0].title,"Holder of over 5% (passive) (amended)");
 j.filings.recent.form=["4","6-K","20-F","4"];assert.equal(secFilings(j).domestic,false);
 assert.equal(secFilings({}),null);
 const r=withoutShareMetrics({pe:5,peSource:"x",marketCap:1,roe:9});assert.equal(r.pe,null);assert.equal(r.marketCap,null);assert.equal(r.roe,9);assert.ok(!("peSource" in r));
});
test("the US has its own list, and Berkshire's count becomes B shares",()=>{
 assert.equal(marketConfig("US"),US_MARKET);assert.equal(marketConfig("JP"),SCREENER_MARKETS.JP);assert.equal(marketConfig("constructor"),null);
 assert.ok(US_MARKET.symbols.length>=200);assert.equal(new Set(US_MARKET.symbols).size,US_MARKET.symbols.length);assert.equal(tradedUnits("QSR.TO",5),null);assert.equal(tradedUnits("RMD.AX",1.5e8),1.5e9);
 assert.ok(Math.abs(tradedUnits("BRK-B",1.438e6)/2.157e9-1)<1e-9);
 assert.equal(localPrice(12.5,"UK","","GBP"),"£12.50");assert.equal(localPrice(1250,"UK","","GBp"),"1,250p");
});
test("a history that switches from rand to cents starts after the switch",()=>{
 const p={chart:{result:[{timestamp:[1,2,3,4],indicators:{quote:[{close:[30,31,3100,3200]}]}}]}};
 assert.deepEqual(closesOf(p).map(x=>x[1]),[3100,3200]);assert.deepEqual(closesOf({chart:{result:[{timestamp:[1,2],indicators:{quote:[{close:[10,19]}]}}]}}).length,2);
});
