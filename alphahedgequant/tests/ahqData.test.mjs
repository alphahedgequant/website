// Tests for the AHQ data layer. Fixture files in tests/fixtures/ahq-data were produced by
// scripts/data/ahq_build.py from synthetic test data — they are not market data.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { statementRows, periodValues, yoyIndex, fmtValue, fmtChange, unitText } from "../lib/fundamentals.mjs";
import { dailyBars, resampleDaily } from "../lib/ahqData.mjs";

const fx = p => JSON.parse(readFileSync(new URL("./fixtures/ahq-data/" + p, import.meta.url), "utf8"));
const doc = fx("fundamentals/TESTCO.json");

test("income statement rows keep reported values, newest first, with YoY", () => {
  const { periods, rows } = statementRows(doc, "annual", "income");
  assert.deepEqual(periods.map(p => p.label), ["FY2026", "FY2025", "FY2024"]);
  const rev = rows.find(r => r.code === "revenue");
  assert.deepEqual(rev.values, [1500, 1200, 1000]);
  assert.equal(rev.change[0].toFixed(1), "25.0");     // 1500 vs 1200
  assert.equal(rev.change[2], null);                  // no older year
  assert.ok(rows.find(r => r.label === "Some company-specific item" && r.other), "unmapped lines are shown, not dropped");
});

test("derived lines exist only when all inputs are reported, and are flagged", () => {
  const { rows } = statementRows(doc, "annual", "income");
  const gp = rows.find(r => r.code === "gross_profit");
  assert.deepEqual(gp.values, [700, 500, 400]);       // reported in the fixture
  assert.deepEqual(gp.derived, [false, false, false]);
  assert.ok(!rows.find(r => r.code === "ebitda"), "no EBIT/D&A reported → no EBITDA row");
  const pv = periodValues({ periods: [{ end: "2026-03-31" }], income: { revenue: [100], cogs: [60] } });
  assert.equal(pv[0].values.gross_profit, 40);
  assert.equal(pv[0].derived.gross_profit, true);
});

test("ratios are computed from statement lines only", () => {
  const { rows } = statementRows(doc, "annual", "ratios");
  const nm = rows.find(r => r.code === "net_margin");
  assert.equal(nm.values[0].toFixed(1), "17.0");      // 255 / 1500
  const roe = rows.find(r => r.code === "roe");
  assert.equal(roe.values[0].toFixed(1), "19.6");     // 255 / 1300
  assert.equal(roe.values[2], null);                  // FY2024 has no balance sheet
  const de = rows.find(r => r.code === "debt_equity");
  assert.equal(de.values[0].toFixed(2), "0.22");      // 280 / 1300
});

test("quarterly YoY compares the same quarter a year earlier, not the previous quarter", () => {
  const block = { periods: [{ end: "2026-09-30" }, { end: "2026-06-30" }, { end: "2026-03-31" }, { end: "2025-12-31" }, { end: "2025-09-30" }] };
  assert.equal(yoyIndex(block, "quarterly", 0), 4);
  assert.equal(yoyIndex(block, "quarterly", 1), -1);
  const q = statementRows(doc, "quarterly", "income");
  assert.deepEqual(q.rows.find(r => r.code === "revenue").change, [null, null]);
});

test("formatting: negatives in brackets, units, YoY", () => {
  assert.equal(fmtValue(-50, "amt"), "(50)");
  assert.equal(fmtValue(123456.7, "amt"), "1,23,457");
  assert.equal(fmtValue(null, "amt"), "—");
  assert.equal(fmtValue(17.04, "pct"), "17.0%");
  assert.equal(fmtChange(25, "amt"), "+25.0%");
  assert.equal(fmtChange(-1.25, "pct"), "-1.3 pp");
  assert.equal(fmtChange(-0.00001, "pct"), "0.0 pp");
  assert.equal(fmtChange(-0.001, "x"), "0.00×");
  assert.equal(unitText(doc), "₹ Cr");
});

test("daily bars and weekly/monthly resampling", () => {
  const bars = dailyBars(fx("prices/daily/TESTCO.json"));
  assert.deepEqual(bars.map(b => b.day), ["2026-11-25", "2026-11-26", "2026-11-27"]);
  const w = resampleDaily(bars, "W");
  assert.equal(w.length, 1);
  assert.deepEqual([w[0].open, w[0].high, w[0].low, w[0].close, w[0].volume], [10, 12, 9, 12.5, 600]);
  assert.equal(resampleDaily(bars, "M").length, 1);
});

test("intraday Parquet written by the builder is readable in JS (ms UTC timestamps)", async () => {
  const { parquetReadObjects } = await import("hyparquet");
  const buf = readFileSync(new URL("./fixtures/ahq-data/intraday/TESTCO/2026-11.parquet", import.meta.url));
  const file = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const rows = await parquetReadObjects({ file });
  assert.equal(rows.length, 2);
  assert.equal(new Date(Number(rows[0].ts)).toISOString(), "2026-11-02T03:45:00.000Z"); // 09:15 IST
  assert.equal(rows[1].close, 3);
});

test("manifest describes coverage", () => {
  const m = fx("manifest.json");
  assert.equal(m.schema, "ahq.manifest.v1");
  assert.deepEqual(m.symbols.TESTCO.fundamentals.annual, { periods: 3, first: "FY2024", last: "FY2026" });
});

test("period notes are numbered, basis is labelled, irregular years are not compared", async () => {
  const { periodNotes, basisText, statementRows } = await import("../lib/fundamentals.mjs");
  const ps = [{ end: "2026-03-31" }, { end: "2025-03-31", notes: ["A"] }, { end: "2024-03-31", notes: ["A", "B"] }];
  const n = periodNotes(ps);
  assert.deepEqual(n.list, ["A", "B"]);
  assert.deepEqual(n.marks, [null, [1], [1, 2]]);
  assert.equal(basisText({ basis: "consolidated" }), "Consolidated");
  assert.equal(basisText({}), "");
  const irregular = "Financial year end changed from Dec to Mar; this period may not cover 12 months";
  const doc = { annual: { periods: [{ end: "2026-03-31", label: "FY2026" }, { end: "2025-03-31", label: "FY2025", notes: [irregular] }, { end: "2024-03-31", label: "FY2024" }],
    income: { revenue: [120, 110, 100] } } };
  const rev = statementRows(doc, "annual", "income").rows.find(r => r.code === "revenue");
  assert.equal(rev.change[0], null);  // FY2026 vs an irregular FY2025: not compared
  assert.equal(rev.change[1], null);  // the irregular year itself: not compared
});

test("data URL defaults to the AHQ R2 domain and can be switched off", async () => {
  const { execFileSync } = await import("node:child_process");
  const run = (env) => execFileSync(process.execPath, ["--input-type=module", "-e",
    "const m = await import('./lib/ahqData.mjs'); console.log(JSON.stringify([m.DATA_URL, m.dataEnabled()]))"],
    { env: { ...process.env, ...env }, encoding: "utf8" }).trim();
  const clean = { ...process.env }; delete clean.NEXT_PUBLIC_AHQ_DATA_URL;
  assert.equal(execFileSync(process.execPath, ["--input-type=module", "-e",
    "const m = await import('./lib/ahqData.mjs'); console.log(JSON.stringify([m.DATA_URL, m.dataEnabled()]))"],
    { env: clean, encoding: "utf8" }).trim(), JSON.stringify(["https://data.alphahedgequant.com", true]));
  assert.equal(run({ NEXT_PUBLIC_AHQ_DATA_URL: "off" }), JSON.stringify(["", false]));
  assert.equal(run({ NEXT_PUBLIC_AHQ_DATA_URL: "https://example.test/data/" }), JSON.stringify(["https://example.test/data", true]));
});
