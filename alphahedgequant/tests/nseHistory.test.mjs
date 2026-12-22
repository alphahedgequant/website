import test from "node:test";
import assert from "node:assert/strict";
import {nseDate,nseHistoryBars} from "../lib/nseIpo.mjs";
test("NSE date formats",()=>{
 assert.equal(nseDate("2026-12-18"),"2026-12-18");
 assert.equal(nseDate("18-Dec-2026"),"2026-12-18");
 assert.equal(nseDate("18-12-2026"),"2026-12-18");
 assert.equal(nseDate("8 Dec 2026"),"2026-12-08");
 assert.equal(nseDate("soon"),null);
});
test("older NSE historical shape",()=>{
 const j={data:[
  {CH_SYMBOL:"ATOMBERG",CH_SERIES:"EQ",CH_TIMESTAMP:"2026-12-19",CH_OPENING_PRICE:175,CH_CLOSING_PRICE:171.31,CH_PREVIOUS_CLS_PRICE:178.07,TIMESTAMP:"2026-12-19T00:00:00.000+00:00"},
  {CH_SYMBOL:"ATOMBERG",CH_SERIES:"EQ",CH_TIMESTAMP:"2026-12-18",CH_OPENING_PRICE:166,CH_CLOSING_PRICE:178.07,CH_PREVIOUS_CLS_PRICE:127},
  {CH_SYMBOL:"ATOMBERG",CH_SERIES:"BL",CH_TIMESTAMP:"2026-12-18",CH_OPENING_PRICE:1,CH_CLOSING_PRICE:1}]};
 assert.deepEqual(nseHistoryBars(j),[["2026-12-18",166,178.07],["2026-12-19",175,171.31]]);
});
test("newer NSE quote-api shape",()=>{
 const j=[{chSymbol:"LALBABA",chSeries:"EQ",mtimestamp:"17-Dec-2026",chOpeningPrice:"530.05",chClosingPrice:"539.75",chPreviousClsPrice:"422"},
  {chSymbol:"LALBABA",chSeries:"EQ",mtimestamp:"18-Dec-2026",chOpeningPrice:"540",chClosingPrice:"1,020.5",chPreviousClsPrice:"539.75"}];
 assert.deepEqual(nseHistoryBars(j),[["2026-12-17",530.05,539.75],["2026-12-18",540,1020.5]]);
 assert.deepEqual(nseHistoryBars({data:[]}),[]);
});
