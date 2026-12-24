import test from "node:test";
import assert from "node:assert/strict";
import {searchCompanies} from "../lib/companySearchRank.mjs";
const R=[["7203.T","Toyota Motor Corporation","JP",286],["8015.T","Toyota Tsusho Corporation","JP",30],["OR.PA","L'Oréal S.A.","FR",250],["RO.SW","Roche Holding AG","CH",300],["T","AT&T Inc.","US",190],["TSLA","Tesla, Inc.","US",1300],["0700.HK","Tencent Holdings Limited","HK",413]];
const s=q=>searchCompanies(R,q).map(x=>x.symbol);
test("company search: tickers, names, accents, word order and size",()=>{
 assert.deepEqual(s("toyota"),["7203.T","8015.T"]);assert.deepEqual(s("7203"),["7203.T"]);assert.deepEqual(s("loreal"),["OR.PA"]);assert.deepEqual(s("motor toyota"),["7203.T"]);
 assert.equal(s("at&t")[0],"T");assert.equal(s("0700.hk")[0],"0700.HK");assert.deepEqual(s("zzzz"),[]);assert.equal(s("te")[0],"TSLA");
});
