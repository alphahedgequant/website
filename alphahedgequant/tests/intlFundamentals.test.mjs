import test from "node:test";
import assert from "node:assert/strict";
import {parseTimeseries,deriveFundamentals,majorUnits,fundamentalsTypes} from "../lib/intlFundamentals.mjs";

const pt=(date,ccy,v)=>({asOfDate:date,currencyCode:ccy,reportedValue:{raw:v}});
const ser=(type,ccy,vals)=>({meta:{type:[type]},[type]:vals.map(([d,v])=>v===null?null:pt(d,ccy,v))});
// Kweichow Moutai (600519.SS), values as reported by Yahoo in Dec 2026 (CNY).
const MOUTAI={timeseries:{result:[
 ser("annualOperatingRevenue","CNY",[["2022-12-31",124100e6],["2023-12-31",147694e6],["2024-12-31",170899e6],["2025-12-31",172054.17e6]]),
 ser("annualNetIncomeCommonStockholders","CNY",[["2024-12-31",86228e6],["2025-12-31",82320.07e6]]),
 ser("annualOrdinarySharesNumber","CNY",[["2024-12-31",1256197800],["2025-12-31",1252270215]]),
 ser("annualStockholdersEquity","CNY",[["2025-12-31",244637.81e6]]),
 ser("annualTotalAssets","CNY",[["2025-12-31",303834.84e6]]),
 ser("annualTotalDebt","CNY",[["2025-12-31",233.71e6]]),
 ser("annualCashAndCashEquivalents","CNY",[["2025-12-31",51690.61e6]]),
 ser("annualNormalizedEBITDA","CNY",[["2025-12-31",116926.24e6]]),
 ser("annualCurrentAssets","CNY",[["2025-12-31",252518.66e6]]),
 ser("annualCurrentLiabilities","CNY",[["2025-12-31",49610.48e6]]),
 ser("annualEBIT","CNY",[["2025-12-31",114784e6]]),ser("annualInterestExpense","CNY",[["2025-12-31",28.73e6]]),
 ser("annualGrossProfit","CNY",[["2025-12-31",157161.89e6]]),ser("annualOperatingIncome","CNY",[["2025-12-31",114072.52e6]]),
 ser("trailingOperatingRevenue","CNY",[["2026-09-30",174433.93e6]]),ser("trailingNetIncomeCommonStockholders","CNY",[["2026-09-30",82160.75e6]]),
 ser("annualDilutedEPS","CNY",[]),{meta:{type:["annualEBITDA"]}},
]}};

test("timeseries parse: currency, fiscal year, sorted series, trailing values; empty series ignored",()=>{
 const st=parseTimeseries(MOUTAI);
 assert.equal(st.currency,"CNY");assert.equal(st.fy,"2025-12-31");
 assert.equal(st.annual.OperatingRevenue.length,4);assert.equal(st.annual.OperatingRevenue[0].date,"2022-12-31");
 assert.equal(st.trailing.NetIncomeCommonStockholders,82160.75e6);
 assert.equal(st.annual.DilutedEPS,undefined);assert.equal(st.annual.EBITDA,undefined);
 assert.ok(fundamentalsTypes().includes("annualOperatingRevenue"));
});

test("same-currency ratios (Moutai at CN¥1,500)",()=>{
 const st=parseTimeseries(MOUTAI);
 const usd=0.14;
 const f=deriveFundamentals(st,{price:1500,quoteCurrency:"CNY",fx:(a,b)=>a==="CNY"&&b==="USD"?usd:null});
 const shares=1252270215,cap=1500*shares;
 assert.equal(f.marketCapLocal,Math.round(cap));
 assert.equal(f.marketCap,Math.round(cap*usd));
 assert.equal(f.pe,Math.round(1500/(82160.75e6/shares)*100)/100);
 assert.equal(f.pb,Math.round(cap/244637.81e6*100)/100);
 assert.equal(f.ps,Math.round(cap/174433.93e6*100)/100);
 assert.equal(f.evEbitda,Math.round((cap+233.71e6-51690.61e6)/116926.24e6*100)/100);
 assert.equal(f.roe,Math.round(82160.75e6/244637.81e6*10000)/100);
 assert.equal(f.netMargin,Math.round(82160.75e6/174433.93e6*10000)/100);
 assert.equal(f.revenueGrowth,Math.round((172054.17/170899-1)*10000)/100);
 assert.equal(f.revenueCagr3y,Math.round((Math.pow(172054.17/124100,1/3)-1)*10000)/100);
 assert.equal(f.earningsGrowth,Math.round(((82320.07e6/1252270215)/(86228e6/1256197800)-1)*10000)/100);
 assert.equal(f.currentRatio,Math.round(252518.66/49610.48*100)/100);
 assert.ok(f.peSource.includes("FY to 2025-12-31"));
});

test("statements in another currency: London pence price converted to GBP then USD (AstraZeneca reports in USD)",()=>{
 const st={currency:"USD",fy:"2025-12-31",annual:{OrdinarySharesNumber:[{date:"2025-12-31",value:1550760380}],StockholdersEquity:[{date:"2025-12-31",value:48667e6}],NetIncomeCommonStockholders:[{date:"2025-12-31",value:10225e6}]},trailing:{NetIncomeCommonStockholders:11030e6,OperatingRevenue:62384e6}};
 const gbpusd=1.27;
 const f=deriveFundamentals(st,{price:12000,quoteCurrency:"GBp",fx:(a,b)=>a==="GBP"&&b==="USD"?gbpusd:null});
 const capUsd=120*gbpusd*1550760380;
 assert.equal(f.marketCap,Math.round(capUsd));
 assert.equal(f.marketCapLocal,Math.round(120*1550760380));
 assert.equal(f.pe,Math.round(120*gbpusd/(11030e6/1550760380)*100)/100);
 assert.equal(f.reportingCurrency,"USD");
 assert.ok(f.peSource.includes("statements in USD, price converted"));
});

test("missing FX or bad inputs give nulls, never wrong numbers",()=>{
 const st={currency:"CNY",fy:"2025-12-31",annual:{OrdinarySharesNumber:[{date:"2025-12-31",value:9e9}],StockholdersEquity:[{date:"2025-12-31",value:-5}],NetIncomeCommonStockholders:[{date:"2025-12-31",value:-1e9}]},trailing:{}};
 const f=deriveFundamentals(st,{price:600,quoteCurrency:"HKD",fx:()=>null});
 assert.equal(f.pe,null);assert.equal(f.pb,null);assert.equal(f.marketCap,null);assert.equal(f.roe,null);assert.equal(f.debtEquity,null);
 assert.equal(f.marketCapLocal,600*9e9);
 assert.deepEqual(majorUnits(1234,"GBp"),{price:12.34,currency:"GBP"});
 assert.equal(deriveFundamentals(null,{}),null);
});
