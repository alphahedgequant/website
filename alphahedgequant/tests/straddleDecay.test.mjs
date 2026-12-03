import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import {
  conditionalQuantile, bucketForDte, tradingDaysToExpiry, profileValue, chooseProfile, compareToday, predictedPath,
  historicalOverlay, timeOnlyPath, impliedStraddleVol, tradingYears, istMinute, SESSION_CLOSE_MIN
} from "../lib/straddleDecay.mjs";

// A tiny synthetic profile: median melts linearly from 1.000 at 09:20 to 0.800 at 15:30.
const grid = [560, 700, 840, 930];
const lin = k => grid.map(m => Math.round(1000 - k * (m - 560)));
const doc = { grid, profiles: { "1": { n: 100, win: 60, q: { p10: lin(0.9), p25: lin(0.7), p50: lin(200 / 370), p75: lin(0.3), p90: lin(0.1) } } } };
const chosen = { doc, p: doc.profiles["1"], scope: "pooled" };
const IST = (h, m) => Date.parse("2026-12-03T00:00:00Z") + ((h * 60 + m) - 330) * 60000;

test("buckets and trading days", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 10, 11, 15, 16, 30].map(bucketForDte), ["0", "1", "2", "3", "4-5", "4-5", "6-10", "6-10", "11-15", "11-15", "16+", "16+"]);
  assert.equal(tradingDaysToExpiry("2026-12-03", "2026-12-03"), 0);
  assert.equal(tradingDaysToExpiry("2026-12-08", "2026-12-03"), 3); // Thu → Fri, Mon, Tue
  assert.equal(tradingDaysToExpiry("2026-12-01", "2026-12-03"), null);
  assert.equal(istMinute(IST(9, 20)), 560);
});

test("profile interpolation", () => {
  assert.equal(profileValue(grid, [1000, 900, 800, 700], 630), 0.95);
  assert.equal(profileValue(grid, [1000, 900, 800, 700], 100), 1);
  assert.equal(profileValue(grid, [1000, 900, 800, 700], 2000), 0.7);
});

test("compare: faster decay than normal is positive", () => {
  // Entry 09:20 at 100; at 12:20 (740) normal median = 1 - 180*200/370/1000 ≈ 0.9027 → today 85 is ~5.3 pts ahead
  const path = { strike: 100, points: [{ m: 560, total: 100, spot: 100 }, { m: 740, total: 85, spot: 100 }] };
  const c = compareToday(path, chosen);
  assert.ok(Math.abs(c.normalDecayPct - 9.73) < 0.05, c.normalDecayPct);
  assert.ok(Math.abs(c.aheadPts - 5.27) < 0.05, c.aheadPts);
  assert.ok(c.fasterThanPct > 50);
  const slow = compareToday({ ...path, points: [path.points[0], { m: 740, total: 99, spot: 100 }] }, chosen);
  assert.ok(slow.aheadPts < 0 && slow.fasterThanPct < 50);
});

test("no percentile rank in the first 30 minutes", () => {
  const c = compareToday({ strike: 100, points: [{ m: 600, total: 100 }, { m: 610, total: 90 }] }, chosen);
  assert.equal(c.fasterThanPct, null);
  assert.ok(c.aheadPts > 0);
});

test("no comparison from a single snapshot", () => {
  assert.equal(compareToday({ strike: 100, points: [{ m: 600, total: 100 }] }, chosen), null);
});

test("re-anchors when the page opened late", () => {
  const path = { strike: 100, points: [{ m: 700, total: 50 }, { m: 840, total: 50 * (profileValue(grid, doc.profiles["1"].q.p50, 840) / profileValue(grid, doc.profiles["1"].q.p50, 700)) }] };
  const c = compareToday(path, chosen);
  assert.ok(Math.abs(c.aheadPts) < 1e-9);
  assert.ok(Math.abs(c.fasterThanPct - 50) < 1e-6);
});

test("predicted path starts at now and follows the median to the close", () => {
  const path = { strike: 100, points: [{ m: 560, total: 100 }, { m: 742, total: 90 }] };
  const p = predictedPath(path, chosen);
  assert.equal(p[0].mid, 90);
  assert.equal(p.at(-1).m, SESSION_CLOSE_MIN);
  const ratio = profileValue(grid, doc.profiles["1"].q.p50, 930) / profileValue(grid, doc.profiles["1"].q.p50, 742);
  assert.ok(Math.abs(p.at(-1).mid - 90 * ratio) < 1e-9);
  assert.ok(p.every(x => x.lo <= x.mid + 1e-9 && x.mid <= x.hi + 1e-9));
  assert.ok(p.every((x, i) => i === 0 || x.m > p[i - 1].m));
  const ov = historicalOverlay(path, chosen);
  assert.equal(ov[0].p50, 100); assert.equal(ov.at(-1).m, 930);
});

test("time-only path: reproduces today's premium, decays to intrinsic on expiry", () => {
  const S = 24000, K = 24000;
  const T = tradingYears(0, 600);
  const sigma = impliedStraddleVol(S, K, T, 120);
  assert.ok(sigma > 0.05 && sigma < 1, sigma);
  const path = { strike: K, points: [{ m: 600, total: 120, spot: S }] };
  const p = timeOnlyPath(path, 0);
  assert.equal(p[0].v, 120);
  assert.ok(Math.abs(p.at(-1).v - 0) < 1e-9);           // ATM on expiry: intrinsic 0
  assert.ok(p.every((x, i) => i === 0 || x.v <= p[i - 1].v + 1e-9)); // monotone decay
  // sqrt-time: halfway through the remaining session ≈ 1/sqrt(2) of premium
  const mid = p.find(x => x.m === 765); assert.ok(Math.abs(mid.v / 120 - Math.SQRT1_2) < 0.01, mid.v);
  // ITM: never below intrinsic
  const itm = timeOnlyPath({ strike: 23900, points: [{ m: 600, total: 160, spot: S }] }, 0);
  assert.ok(Math.abs(itm.at(-1).v - 100) < 1e-6);
  assert.equal(impliedStraddleVol(S, 23900, T, 90), null); // below intrinsic: unsolvable
});

test("chooses own profile only with enough sessions", () => {
  const own = { profiles: { "1": { n: 10 } } }, all = { profiles: { "1": { n: 999 } } };
  assert.equal(chooseProfile(own, all, "1").scope, "pooled");
  assert.equal(chooseProfile({ profiles: { "1": { n: 50 } } }, all, "1").scope, "symbol");
  assert.equal(chooseProfile(null, null, "1"), null);
});

test("shipped profiles are well formed and contain ratios only", () => {
  const dir = new URL("../data/straddle-decay/", import.meta.url);
  const files = readdirSync(dir).filter(f => f.endsWith(".json"));
  assert.ok(files.includes("ALL.json") && files.length > 100);
  for (const f of files) {
    const d = JSON.parse(readFileSync(new URL(f, dir), "utf8"));
    assert.equal(d.grid.length, 75); assert.equal(d.grid[0], 560); assert.equal(d.grid.at(-1), 929);
    assert.deepEqual(Object.keys(d).sort(), ["buckets", "entry", "grid", "profiles", "scope", "symbol", "units", ...(d.symbol === "ALL" ? ["symbols"] : [])].sort());
    for (const p of Object.values(d.profiles)) {
      for (const q of ["p10", "p25", "p50", "p75", "p90"]) assert.equal(p.q[q].length, 75);
      assert.equal(p.q.p50[0], 1000); // every session starts at its own entry
      for (let i = 0; i < 75; i++) assert.ok(p.q.p10[i] <= p.q.p25[i] && p.q.p25[i] <= p.q.p50[i] && p.q.p50[i] <= p.q.p75[i] && p.q.p75[i] <= p.q.p90[i]);
    }
  }
});

test("conditional band: zero width at the anchor, raw quantiles when anchored at 09:20", () => {
  const P = chosen.p;
  for (const q of ["p10", "p25", "p75", "p90"]) {
    assert.ok(Math.abs(conditionalQuantile(doc, P, q, 700, 700) - 1) < 1e-12);
    assert.ok(Math.abs(conditionalQuantile(doc, P, q, 560, 840) - profileValue(grid, P.q[q], 840)) < 1e-12);
  }
  // later anchor → narrower band than the raw re-scaled quantile, ordering kept
  const lo = conditionalQuantile(doc, P, "p25", 700, 930), med = conditionalQuantile(doc, P, "p50", 700, 930), hi = conditionalQuantile(doc, P, "p75", 700, 930);
  assert.ok(lo < med && med < hi);
  const rawLo = profileValue(grid, P.q.p25, 930) / profileValue(grid, P.q.p50, 700);
  assert.ok(lo > rawLo);
  const ov = historicalOverlay({ strike: 100, points: [{ m: 700, total: 80 }] }, chosen);
  assert.equal(ov[0].p25, 80); assert.equal(ov[0].p75, 80);
  const pr = predictedPath({ strike: 100, points: [{ m: 560, total: 100 }, { m: 700, total: 80 }] }, chosen);
  assert.ok(Math.abs(pr[1].hi - pr[1].lo) < Math.abs(pr.at(-1).hi - pr.at(-1).lo));
});
