import test from "node:test";
import assert from "node:assert/strict";
import { screenerRow, indexRow, barsFromChart, SCREENER_MARKETS, US_MARKET, tradedUnits, SHARES_PER_UNIT, UNRESTATED_SPLITS } from "../lib/intlScreener.mjs";

// 260 daily bars: price rises 0.1/day from 100; last bar is today (intraday), previous is yesterday.
function chart({ n = 260, start = 100, step = 0.1, lastPrice, gmtoffset = 32400 } = {}) {
  const day = 86400000, t0 = Date.parse("2025-11-20T06:00:00Z");
  const ts = [], close = [], high = [], low = [], open = [], volume = [];
  let d = 0;
  for (let i = 0; i < n; i++) {
    let t; do { t = t0 + d * day; d++; } while ([0, 6].includes(new Date(t).getUTCDay()));
    ts.push(t / 1000); const c = start + step * i; close.push(c); high.push(c + 0.5); low.push(c - 0.5); open.push(c - 0.05); volume.push(1000 + i);
  }
  close[5] = null; // a missing bar is skipped
  const price = lastPrice ?? close.at(-1);
  return { chart: { result: [{ meta: { regularMarketPrice: price, regularMarketTime: ts.at(-1), gmtoffset, longName: "Test Corp", currency: "JPY", fullExchangeName: "Tokyo", regularMarketVolume: 5000 },
    timestamp: ts, indicators: { quote: [{ open, high, low, close, volume }] } }] } };
}

test("row: change vs prior session, returns, SMAs, 52w range, RSI, volume", () => {
  const p = chart();
  const last = 100 + 0.1 * 259, prev = 100 + 0.1 * 258;
  const nowMs = p.chart.result[0].timestamp.at(-1) * 1000 + 3600000;
  const r = screenerRow("TEST.T", p, { nowMs, country: "Japan" });
  assert.equal(r.name, "Test Corp"); assert.equal(r.country, "Japan"); assert.equal(r.currency, "JPY");
  assert.equal(r.price, +last.toFixed(3)); assert.equal(r.prevClose, +prev.toFixed(3));
  assert.ok(Math.abs(r.changePct - (last / prev - 1) * 100) < 0.01);
  assert.ok(Math.abs(r.perfMonth - (last / (100 + 0.1 * 238) - 1) * 100) < 0.01);
  const sma50 = Array.from({ length: 50 }, (_, k) => 100 + 0.1 * (259 - k)).reduce((a, b) => a + b) / 50;
  assert.ok(Math.abs(r.sma50 - sma50) < 0.01);
  assert.ok(r.distSma50 > 0 && r.distSma200 > 0);
  assert.equal(r.rsi14, 100); // only up days
  assert.equal(r.relVolume, +(5000 / ((1258 + 1239) / 2)).toFixed(2));
  assert.ok(r.high52w >= last && r.low52w <= last); assert.equal(r.marketCap, null);
  assert.ok(r.volatility20 != null && r.volatility20 < 5);
});

test("stale or empty charts give no row", () => {
  const p = chart();
  const ts = p.chart.result[0].timestamp.at(-1) * 1000;
  assert.equal(screenerRow("X", p, { nowMs: ts + 20 * 86400000 }), null);
  assert.equal(screenerRow("X", { chart: { result: null } }), null);
  assert.equal(barsFromChart({}), null);
});

test("index row: level and change vs prior session", () => {
  const p = chart({ lastPrice: 130 });
  const r = indexRow(p);
  assert.equal(r.value, 130); assert.equal(r.change, +(130 - (100 + 0.1 * 258)).toFixed(2)); assert.ok(r.prevClose > 0);
});

test("universes are Yahoo tickers with the market suffix, no duplicates", () => {
  const suffix = { JP: /\.T$/, HK: /^\d{4}\.HK$/, CN: /^\d{6}\.(SS|SZ)$/, UK: /\.L$/, DE: /\.DE$/, FR: /\.PA$/, CA: /\.TO$/, AU: /\.AX$/, KR: /^\d{6}\.KS$/, TW: /^\d{4}\.TW$/,
    CH: /\.SW$/, NL: /\.AS$/, ES: /\.MC$/, IT: /\.MI$/, SE: /\.ST$/, BR: /^[A-Z0-9]{4}\d{1,2}\.SA$/, MX: /\.MX$/, SG: /\.SI$/, ID: /^[A-Z]{4}\.JK$/, MY: /^\d{4}(SS)?\.KL$/, SA: /^\d{4}\.SR$/, ZA: /\.JO$/ };
  for (const [m, cfg] of Object.entries(SCREENER_MARKETS)) {
    assert.ok(suffix[m], m + " has a suffix rule");
    assert.ok(cfg.symbols.length >= (["JP", "HK", "CN", "UK"].includes(m) ? 50 : 40), m);
    assert.ok(cfg.indices.length >= 1 && cfg.priceBuckets.length === 5, m + " indices and price buckets");
    assert.equal(new Set(cfg.symbols).size, cfg.symbols.length, m + " duplicates");
    for (const s of cfg.symbols) assert.match(s, suffix[m], s);
  }
});

test("1-year return by calendar date, even with fewer than 250 trading days", () => {
  const p = chart({ n: 245, step: 0.1 }); // ~245 sessions in a year (holiday-heavy market)
  const r0 = p.chart.result[0];
  // stretch timestamps so the first bar is just over a year before the last
  const first = r0.timestamp[0], last = r0.timestamp.at(-1), span = last - first, want = 366 * 86400;
  r0.timestamp = r0.timestamp.map(t => Math.round(last - (last - t) * want / span));
  const nowMs = last * 1000 + 3600000;
  const r = screenerRow("X.T", p, { nowMs });
  assert.ok(r.perfYear != null && r.perfYear > 0, String(r.perfYear));
  const short = chart({ n: 100 });
  assert.equal(screenerRow("Y.T", short, { nowMs: short.chart.result[0].timestamp.at(-1) * 1000 }).perfYear, null); // < 1y of history
});

test("index with a single daily bar uses Yahoo's session change for the previous close", async () => {
  const { indexRow } = await import("../lib/intlScreener.mjs");
  const p = { chart: { result: [{ meta: { regularMarketPrice: 4059.932, regularMarketTime: 1796281229, gmtoffset: 28800, fulldayChange: -16.16 },
    timestamp: [1796281229], indicators: { quote: [{ open: [4058.4], high: [4075.6], low: [4045.5], close: [4059.932], volume: [1] }] } }] } };
  const r = indexRow(p);
  assert.equal(r.prevClose, 4076.09);
  assert.equal(r.changePct, -0.4);
  delete p.chart.result[0].meta.fulldayChange;
  assert.equal(indexRow(p).prevClose, null); // nothing to compare against: stays blank
});

test("bundled units and un-restated splits adjust the share count, and switch off after a restatement", () => {
  assert.equal(tradedUnits("TLEVISACPO.MX", 624353.4e6), 624353.4e6 / 117);
  assert.equal(tradedUnits("6861.T", 243e6), 1215e6);
  assert.equal(tradedUnits("6861.T", 1213e6), 1213e6);
  assert.equal(tradedUnits("7203.T", 13e9), 13e9);
  assert.equal(tradedUnits("7203.T", null), null);
  const all = new Set([...Object.values(SCREENER_MARKETS), US_MARKET].flatMap(m => m.symbols));
  for (const s of [...Object.keys(SHARES_PER_UNIT), ...Object.keys(UNRESTATED_SPLITS)]) assert.ok(all.has(s), s);
});

test("a blank previous session is filled from Yahoo's own session change, so the day's move is not a two-day move",()=>{
 const D=86400,t0=Date.UTC(2026,11,18,1)/1000,mk=(closes,live,pct)=>({chart:{result:[{meta:{regularMarketPrice:live,regularMarketTime:t0+5*D+3600*4.5,regularMarketChangePercent:pct,gmtoffset:28800},timestamp:[t0,t0+3*D,t0+4*D,t0+5*D],indicators:{quote:[{close:closes}]}}]}});
 const gap=indexRow(mk([38437.4,39520.69,null,null],37271.13,-3.611));
 assert.ok(Math.abs(gap.changePct+3.61)<0.02,String(gap.changePct));
 // Complete history: the exchange's own previous close wins, whatever the summary says.
 assert.ok(Math.abs(indexRow(mk([100,101,102,103.02],103.02,5)).changePct-1)<0.01);
 // Only today's bar is blank: nothing to fill.
 assert.ok(Math.abs(indexRow(mk([100,101,102,null],103.02,5)).changePct-1)<0.01);
});
