import test from "node:test";
import assert from "node:assert/strict";
import { valuation, fmtRatio, RATIO_DEFS, RATIO_GROUPS } from "../lib/ratios.mjs";

const r = { netProfitTTM: 100, revenueTTM: 1000, equity: 500, ebitdaTTM: 200, totalDebt: 300, cash: 100, sharesCrore: 10 };

test("valuation from price × reported shares", () => {
  const v = valuation(r, { price: 200 });                 // market cap 2,000 Cr
  assert.equal(v.marketCapCr, 2000);
  assert.equal(v.pe, 20); assert.equal(v.pb, 4); assert.equal(v.ps, 2);
  assert.equal(v.evEbitda, 11);                           // (2000 + 300 - 100) / 200
  assert.equal(v.earningsYieldPct, 5);
});

test("a supplied market cap wins over price × shares", () => {
  assert.equal(valuation(r, { price: 200, marketCapCr: 3000 }).pe, 30);
});

test("no price and no market cap -> no valuation; losses -> no P/E", () => {
  assert.deepEqual(valuation(r, {}), {});
  const v = valuation({ ...r, netProfitTTM: -5 }, { price: 200 });
  assert.equal(v.pe, undefined);
  assert.equal(v.earningsYieldPct, -0.25);
  assert.equal(valuation({ ...r, isBank: true }, { price: 200 }).evEbitda, undefined);
});

test("formatting and definitions", () => {
  assert.equal(fmtRatio("roePct", 12.345), "12.3%");
  assert.equal(fmtRatio("revenueGrowthTTMPct", 5), "+5.0%");
  assert.equal(fmtRatio("debtEquity", 0.5), "0.50×");
  assert.equal(fmtRatio("revenueTTM", 123456.7), "₹1,23,457 Cr");
  assert.equal(fmtRatio("roePct", null), "—");
  for (const [, keys] of RATIO_GROUPS) for (const k of keys) assert.ok(RATIO_DEFS[k]?.method, k);
});
