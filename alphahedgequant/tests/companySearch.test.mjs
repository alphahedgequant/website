import test from "node:test";
import assert from "node:assert/strict";
import {SCREENER_MARKETS,US_MARKET} from "../lib/intlScreener.mjs";
import {searchCompanies,ALIASES} from "../lib/companySearchRank.mjs";
const R=[["7203.T","Toyota Motor Corporation","JP",286],["8015.T","Toyota Tsusho Corporation","JP",30],["OR.PA","L'Oréal S.A.","FR",250],["RO.SW","Roche Holding AG","CH",300],["T","AT&T Inc.","US",190],["TSLA","Tesla, Inc.","US",1300],["0700.HK","Tencent Holdings Limited","HK",413]];
const s=q=>searchCompanies(R,q).map(x=>x.symbol);
test("company search: tickers, names, accents, word order and size",()=>{
 assert.deepEqual(s("toyota"),["7203.T","8015.T"]);assert.deepEqual(s("7203"),["7203.T"]);assert.deepEqual(s("loreal"),["OR.PA"]);assert.deepEqual(s("motor toyota"),["7203.T"]);
 assert.equal(s("at&t")[0],"T");assert.equal(s("0700.hk")[0],"0700.HK");assert.deepEqual(s("zzzz"),[]);assert.equal(s("te")[0],"TSLA");
});
test("every nickname points at a company we cover",()=>{const all=new Set([...Object.values(SCREENER_MARKETS),US_MARKET].flatMap(m=>m.symbols));for(const [k,v] of Object.entries(ALIASES))assert.ok(all.has(v),k+" "+v);
 assert.equal(searchCompanies([["2330.TW","Taiwan Semiconductor Manufacturing","TW",1]],"TSMC")[0].symbol,"2330.TW");});
