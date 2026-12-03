import test from "node:test";
import assert from "node:assert/strict";
import { hkexExpiry, cffexExpiry, parseHkexReport, parseJpxSettlement, parseJpxOiRows, buildJpxChains, parseCffexCsv,
  parityLevel, crossingStrike, buildSnapshot, chainPayload, intlYears, marketOfSymbol } from "../lib/intlOptions.mjs";
import { contractsFromChain, summarize, yearsToExpiry, bsGreeks } from "../lib/optionsIntel.mjs";

// Real rows (format) from the exchanges' files for 2 Dec 2026 / 3 Dec 2026.
const HKEX = `<HTML><BODY><PRE>
HANG SENG INDEX OPTIONS DAILY MARKET REPORT (Final)
Hang Seng Index Options HK$50 per point
                   Prev. Trading Day of the Exchange                             Trading Day of the Exchange
                   01 DEC 2026, TUESDAY                                          02 DEC 2026, WEDNESDAY
<A NAME="month1"></A>
CONTRACT STRIKE *OPENING  *DAILY  *DAILY   CLOSE  VOLUME  |*OPENING  *DAILY  *DAILY  O.Q.P.   O.Q.P.  IV%     VOLUME  | *Contract *Contract     Volume      Open Change in
DEC-26  20200 C        0       0       0       0       0  |       0       0       0    2521     -127   24          0  |      5919      4810          0         1         0
DEC-26  23000 C      300     310     290     295      40  |     300     392     228     291      -81   16        684  |      1200       150        724      1791       -81
DEC-26  23000 P        0       0       0       0       0  |     480     520     410     470       60   17        310  |      1100       200        310      1500       +14
JAN-27  23000 C        0       0       0       0       0  |       0       0       0     610      -60   17         12  |       700       500         12       300        +2
                              TOTAL CALL             383  |                               TOTAL CALL            4339  | TOTAL CALL                4722     31829        -7
</PRE></BODY></HTML>`;

test("calendar rules: HKEX second-last business day, CFFEX third Friday", () => {
  assert.equal(hkexExpiry(2026, 12), "2026-12-30");
  assert.equal(hkexExpiry(2027, 1), "2027-01-28");
  assert.equal(hkexExpiry(2027, 3), "2027-03-30"); // Good Friday 26 Mar does not affect month end
  assert.equal(cffexExpiry(2026, 12), "2026-12-18");
  assert.equal(cffexExpiry(2027, 1), "2027-01-15");
  assert.equal(marketOfSymbol("HSI"), "HK"); assert.equal(marketOfSymbol("IO"), "CN"); assert.equal(marketOfSymbol("NIFTY"), null);
});

test("HKEX report: trade date, settlement, IV, OI in units, months → expiries", () => {
  const r = parseHkexReport(HKEX, { multiplier: 50 });
  assert.equal(r.tradeDate, "2026-12-02");
  assert.deepEqual(r.expiries.map(e => e.date), ["2026-12-30", "2027-01-28"]);
  const dec = r.expiries[0].strikes;
  assert.deepEqual(dec.map(s => s.strike_price), [20200, 23000]);
  const c = dec[1].call, p = dec[1].put;
  assert.equal(c.ltp, 291); assert.equal(c.iv, 16); assert.equal(c.oi_contracts, 1791);
  assert.equal(c.oi, 1791 * 50); assert.equal(c.oi_change, -81 * 50); assert.equal(c.volume, 724 * 50);
  assert.equal(p.ltp, 470); assert.equal(p.oi_change, 14 * 50);
  assert.equal(dec[0].call.ltp, 2521); assert.equal(dec[0].put, null);
});

test("JPX: settlement CSV joined with the OI workbook by contract month", () => {
  const csv = [
    "Issue Code,Issue Name,Put／Call,Contract Month,Strike Price,Settlement Price,Theoretical Price,Underlying Price,Volatility ,Interest Rate,Days until Maturity,Underlying Name",
    "161120018,FUT_225_261210,,202612,,61750,61750,61609.9,,1.1238,8,Nikkei 225",
    "141129518,CAL_225_261210_61500,CAL,202612,61500,820,820,61609.9,24.1,1.1238,8,Nikkei 225",
    "141129519,PUT_225_261210_61500,PUT,202612,61500,700,700,61609.9,24.6,1.1238,8,Nikkei 225",
    "141129520,CAL_225_270107_62000,CAL,202701,62000,1500,1500,61609.9,22.0,1.5014,36,Nikkei 225",
    "141129521,CAL_225M_261203_61500,CAL,202612,61500,90,90,61609.9,20.0,1.1238,1,Nikkei 225",
    "141129522,CAL_225_280608_70000,CAL,202806,70000,3000,3000,61609.9,19.0,1.1238,900,Nikkei 225",
  ].join("\r\n");
  const s = parseJpxSettlement(csv);
  assert.equal(s.underlying, 61609.9); assert.ok(Math.abs(s.rate - 0.011238) < 1e-9); // front expiry's rate, not the last row's
  assert.ok(Math.abs(s.rateByExpiry.get("2027-01-07") - 0.015014) < 1e-9);
  assert.deepEqual([...s.byExpiry.keys()], ["2026-12-10", "2027-01-07", "2028-06-08"]); // minis excluded
  const oi = parseJpxOiRows([
    ["NIKKEI 225 P2612-61500", "500", "12000", "-300", "12300", "", "NIKKEI 225 C2612-61500", "800", "9000", "250", "8750"],
    ["NIKKEI 225 C2701-62000", "10", "400", "0", "400"],
  ]);
  assert.deepEqual(oi.get("2612|C|61500"), { vol: 800, oi: 9000, chg: 250 });
  const ex = buildJpxChains(s, oi, { multiplier: 1000 });
  assert.deepEqual(ex.map(e => e.date), ["2026-12-10", "2027-01-07"]); // 2028 has no OI rows → dropped
  const row = ex[0].strikes[0];
  assert.equal(row.call.ltp, 820); assert.equal(row.call.oi, 9000 * 1000); assert.equal(row.put.oi_change, -300 * 1000); assert.equal(row.call.iv, 24.1);
});

test("CFFEX CSV: product filter, settlement (今结算), OI and change", () => {
  const csv = [
    "合约代码,今开盘,最高价,最低价,成交量,成交金额,持仓量,持仓变化,今收盘,今结算,前结算,涨跌1,涨跌2,Delta",
    "HO2612-C-2450,368.8,368.8,368.8,1,3.688,71,-1,368.8,359.2,372.6,-3.8,-13.4,0.9770",
    "IO2612-C-4000,50,55,48,1200,600,8000,150,52,51.6,49,3,2.6,0.48",
    "IO2612-P-4000,60,66,58,900,540,7000,-20,61,60.2,63,-2,-2.8,-0.52",
    "IO2701-C-4100,null,null,null,0,0,300,0,30,29.8,30.2,0,-0.4,0.3",
    "IF2612,4010,4020,3990,1000,1,1000,1,4005,4006,4000,5,6,",
  ].join("\n");
  const ex = parseCffexCsv(csv, "IO", { multiplier: 100 });
  assert.deepEqual(ex.map(e => e.date), ["2026-12-18", "2027-01-15"]);
  const r = ex[0].strikes[0];
  assert.equal(r.call.ltp, 51.6); assert.equal(r.call.oi, 800000); assert.equal(r.call.oi_change, 15000); assert.equal(r.put.oi_change, -2000);
  assert.equal(parseCffexCsv(csv, "HO").length, 1);
});

test("parity level, snapshot and chain payload; IV recovered with the market's own rate", () => {
  // Build settlements from Black-Scholes with dividend carry: forward-consistent level S* = 22950.
  const tradeDate = "2026-12-02", expiry = "2026-12-30", r = 0.035, sigma = 0.2, Sstar = 22950;
  const T = intlYears("HK", tradeDate, expiry);
  const strikes = [22600, 22800, 23000, 23200, 23400].map(K => ({
    strike_price: K,
    call: { ltp: +bsGreeks(Sstar, K, T, sigma, "CE", r).price.toFixed(1), oi: 1000 * 50, oi_change: 0, volume: 0, lot_size: 50 },
    put: { ltp: +bsGreeks(Sstar, K, T, sigma, "PE", r).price.toFixed(1), oi: 1200 * 50, oi_change: 0, volume: 0, lot_size: 50 },
  }));
  assert.ok(Math.abs(parityLevel(strikes, 23010, T, r) - Sstar) < 0.2);
  const snap = buildSnapshot({ market: "HK", symbol: "HSI", tradeDate, expiries: [{ date: expiry, strikes }, { date: "2026-11-27", strikes }], indexClose: 23010, indexPrevClose: 23100, source: "HKEX" });
  assert.equal(snap.spotBasis, "parity"); assert.ok(Math.abs(snap.spot - Sstar) < 0.2);
  assert.deepEqual(snap.expiries.map(e => e.date), [expiry]); // expired months dropped
  assert.equal(snap.asOf, "2026-12-02T08:00:00.000Z");
  const payload = chainPayload(snap);
  assert.equal(payload.market, "HK"); assert.equal(payload.eod, true); assert.equal(payload.model_rate, 0.035); assert.equal(payload.lot_size, 50);
  const parsed = contractsFromChain({ data: payload });
  assert.equal(parsed.market, "HK");
  const atm = parsed.contracts.find(c => c.strike === 23000 && c.type === "CE");
  assert.ok(Math.abs(atm.iv - sigma) < 0.003, `iv ${atm.iv}`);
  const put = parsed.contracts.find(c => c.strike === 23000 && c.type === "PE");
  assert.ok(Math.abs(put.iv - sigma) < 0.003, `put iv ${put.iv}`);
  assert.ok(Math.abs(yearsToExpiry(expiry, Date.parse(snap.asOf), "HK") - T) < 1e-9);
  const s = summarize(parsed, { nowMs: Date.parse(snap.asOf) });
  assert.ok(s && s.spot > 0);
});

test("no index close: level anchored on the chain's own call/put crossing", () => {
  const tradeDate = "2026-12-03", expiry = "2026-12-30", r = 0.035, sigma = 0.2, Sstar = 22470;
  const T = intlYears("HK", tradeDate, expiry);
  const strikes = [22000, 22200, 22400, 22600, 22800, 23000].map(K => ({ strike_price: K,
    call: { ltp: +bsGreeks(Sstar, K, T, sigma, "CE", r).price.toFixed(1), oi: 50, lot_size: 50 },
    put: { ltp: +bsGreeks(Sstar, K, T, sigma, "PE", r).price.toFixed(1), oi: 50, lot_size: 50 } }));
  assert.equal(crossingStrike(strikes), 22600); // nearest the forward (≈ 22,528 with carry), not spot
  const snap = buildSnapshot({ market: "HK", symbol: "HSI", tradeDate, expiries: [{ date: expiry, strikes }], indexClose: null, source: "t" });
  assert.equal(snap.spotBasis, "parity"); assert.ok(Math.abs(snap.spot - Sstar) < 0.5, snap.spot);
  // A stored snapshot without a level is repaired when served.
  const old = { ...snap, spot: null, spotBasis: null };
  const pl = chainPayload(old);
  assert.ok(Math.abs(pl.spot_price - Sstar) < 0.5); assert.equal(pl.spot_basis, "parity");
});
