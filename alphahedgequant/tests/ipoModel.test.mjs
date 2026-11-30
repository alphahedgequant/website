import test from "node:test";
import assert from "node:assert/strict";
import { gmpPercent, finalGmp, trainingPoints, fitLine, fitModel, estimate, segmentKey } from "../lib/ipoModel.mjs";

test("GMP percent and the last observation before listing", () => {
  assert.equal(gmpPercent({ gmp: 20 }, 100), 20);
  assert.equal(gmpPercent({ gmp: 20, gmpPct: 19 }, 100), 19);
  assert.equal(gmpPercent({ gmp: 20 }, null), null);
  const h = [{ observedAt: "2026-10-01", gmp: 5 }, { observedAt: "2026-10-05", gmp: 9 }, { observedAt: "2026-10-09", gmp: 12 }];
  assert.equal(finalGmp(h, "2026-10-08").gmp, 9);
  assert.equal(finalGmp(h).gmp, 12);
  assert.equal(segmentKey("SME"), "SME"); assert.equal(segmentKey("Mainboard"), "Mainboard");
});

test("training uses GMP strictly before listing day and skips incomplete records", () => {
  const pts = trainingPoints([
    { slug: "a", segment: "Mainboard", issuePrice: 100, listingDate: "2026-10-10", listingGain: 25,
      gmpHistory: [{ observedAt: "2026-10-08", gmp: 20 }, { observedAt: "2026-10-10", gmp: 40 }] },
    { slug: "b", segment: "SME", issuePrice: 50, listingDate: "2026-10-10", listingGain: null, gmpHistory: [{ observedAt: "2026-10-08", gmp: 5 }] },
    { slug: "c", segment: "SME", issuePrice: 50, listingDate: "2026-10-10", listingGain: 3, gmpHistory: [] },
  ]);
  assert.equal(pts.length, 1); assert.deepEqual([pts[0].slug, pts[0].segment, pts[0].x, pts[0].y], ["a", "Mainboard", 20, 25]);
});

test("robust line ignores an outlier", () => {
  const pts = Array.from({ length: 20 }, (_, i) => ({ x: i, y: 2 + 0.5 * i }));
  pts.push({ x: 5, y: 300 });
  const f = fitLine(pts);
  assert.ok(Math.abs(f.b - 0.5) < 0.05, `b=${f.b}`);
  assert.ok(Math.abs(f.a - 2) < 0.6, `a=${f.a}`);
});

test("model is used only when it beats GMP-at-face-value out of sample", () => {
  // Listing gains systematically ~60% of GMP + 2: the model should win
  const shrunk = Array.from({ length: 30 }, (_, i) => ({ segment: "Mainboard", x: i * 3, y: 2 + 0.6 * i * 3 + ((i % 3) - 1) }));
  const m = fitModel(shrunk);
  assert.equal(m.segments.Mainboard.method, "model");
  assert.ok(m.segments.Mainboard.maeModel < m.segments.Mainboard.maeNaive);
  const e = estimate(m, { segment: "Mainboard", issuePrice: 100, gmpPct: 50 });
  assert.ok(Math.abs(e.gainPct - 32) < 2, `gain=${e.gainPct}`);
  assert.ok(e.lowPct <= e.gainPct && e.gainPct <= e.highPct);
  assert.ok(Math.abs(e.price - 100 * (1 + e.gainPct / 100)) < 0.1);
  // Gains equal to GMP: face value is as good, so it is kept
  const exact = Array.from({ length: 20 }, (_, i) => ({ segment: "SME", x: i * 4, y: i * 4 }));
  assert.equal(fitModel(exact).segments.SME.method, "gmp");
});

test("no estimate without GMP or enough history", () => {
  const m = fitModel(Array.from({ length: 3 }, (_, i) => ({ segment: "SME", x: i, y: i })));
  assert.equal(estimate(m, { segment: "SME", issuePrice: 100, gmpPct: 10 }), null);
  const m2 = fitModel(Array.from({ length: 20 }, (_, i) => ({ segment: "SME", x: i, y: i })));
  assert.equal(estimate(m2, { segment: "SME", issuePrice: 100, gmpPct: null }), null);
});

test("track record rows are out-of-sample and newest first", () => {
  const pts = Array.from({ length: 12 }, (_, i) => ({ slug: "s" + i, name: "N" + i, listingDate: "2026-10-" + String(10 + i), segment: "Mainboard", x: i * 5, y: 1 + 0.5 * i * 5 }));
  const m = fitModel(pts);
  assert.equal(m.recent[0].slug, "s11");
  assert.equal(m.recent.length, 12);
  for (const r of m.recent) assert.ok(Number.isFinite(r.estimatePct));
});
