import test from "node:test";
import assert from "node:assert/strict";
import { MSCI_REVIEWS, reviewTotals, effectiveStatus } from "../lib/msciRebalance.mjs";

test("every review is sourced, dated and internally consistent", () => {
  for (const r of MSCI_REVIEWS) {
    assert.match(r.announced, /^\d{4}-\d{2}-\d{2}$/); assert.match(r.effective, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(r.announced < r.effective, r.id);
    assert.ok(r.sources.length && r.sources.every(s => s.url.startsWith("https://")), r.id);
    const syms = r.standard.map(x => x.symbol);
    assert.equal(new Set(syms).size, syms.length, "duplicate symbol in " + r.id);
    for (const x of r.standard) {
      assert.ok(["add", "delete", "up", "down"].includes(x.kind));
      assert.equal(Math.sign(x.flow), x.kind === "add" || x.kind === "up" ? 1 : -1, x.symbol);
    }
  }
});

test("November 2026 totals match the reported Nuvama figures", () => {
  const t = reviewTotals(MSCI_REVIEWS.find(r => r.id === "2026-11"));
  assert.equal(t.inflow, 2261); assert.equal(t.outflow, -548); assert.equal(t.net, 1713);
  assert.equal(t.adds, 4); assert.equal(t.deletes, 1);
});

test("effective-date status by IST day", () => {
  assert.equal(effectiveStatus("2026-11-30", "2026-11-30").text, "Takes effect at today's close");
  assert.equal(effectiveStatus("2026-11-30", "2026-11-27").d, 3);
  assert.equal(effectiveStatus("2026-11-30", "2026-12-01").live, false);
});
