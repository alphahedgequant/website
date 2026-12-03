import test from "node:test";
import assert from "node:assert/strict";
import { isMcxSession, isSession, mcxCloseMinutesIst, expiryCloseMs, yearsToExpiry, contractsFromChain, bsGreeks, summarize, tagExpiries } from "../lib/optionsIntel.mjs";
import { qtyText } from "../lib/optionsSignals.mjs";

const ist = (d, h, m) => Date.parse(`${d}T00:00:00Z`) + ((h * 60 + m) - 330) * 60000;

test("MCX session: 09:00 to 23:30 IST in winter, 23:55 in US summer time, weekdays only", () => {
  assert.equal(isMcxSession(ist("2026-12-03", 8, 59)), false);
  assert.equal(isMcxSession(ist("2026-12-03", 9, 0)), true);
  assert.equal(isMcxSession(ist("2026-12-03", 16, 51)), true);   // after NSE closes
  assert.equal(isSession("IN", ist("2026-12-03", 16, 51)), false);
  assert.equal(isSession("MCX", ist("2026-12-03", 16, 51)), true);
  assert.equal(isMcxSession(ist("2026-12-03", 23, 29)), true);
  assert.equal(isMcxSession(ist("2026-12-03", 23, 30)), false);  // winter close
  assert.equal(mcxCloseMinutesIst(ist("2026-07-15", 12, 0)), 23 * 60 + 55);
  assert.equal(isMcxSession(ist("2026-07-15", 23, 50)), true);   // summer close 23:55
  assert.equal(isMcxSession(ist("2026-12-05", 12, 0)), false);   // Saturday
});

test("MCX expiry closes at the session end in IST", () => {
  assert.equal(new Date(expiryCloseMs("2026-12-16", "MCX")).toISOString(), "2026-12-16T18:00:00.000Z"); // 23:30 IST
  assert.equal(new Date(expiryCloseMs("2026-07-16", "MCX")).toISOString(), "2026-07-16T18:25:00.000Z"); // 23:55 IST
  assert.equal(new Date(expiryCloseMs("2026-12-16", "IN")).toISOString(), "2026-12-16T10:00:00.000Z");
  // At 16:51 IST on expiry day an MCX option still has ~6.65 hours; an NSE one would be expired.
  const now = ist("2026-12-16", 16, 51);
  assert.ok(Math.abs(yearsToExpiry("2026-12-16", now, "MCX") * 365 * 24 - 6.65) < 0.01);
  const tags = tagExpiries(["2026-12-16", "2027-01-15"], ist("2026-12-16", 10, 0), "MCX");
  assert.equal(tags[0].zeroDte, true);
});

test("MCX chain: IV solved from bid/ask against the parity-implied futures level", () => {
  const F = 5600, T = yearsToExpiry("2026-12-16", ist("2026-12-03", 17, 0), "MCX"), sigma = 0.42, r = 0.065, disc = Math.exp(-r * T);
  // Black-76 prices (options on futures): C = e^{-rT}[F N(d1) − K N(d2)] — equal to BS with S = F e^{-rT}.
  const price = (K, type) => bsGreeks(F * disc, K, T, sigma, type, r).price;
  const strikes = [5500, 5550, 5600, 5650, 5700].map(K => {
    const leg = type => { const p = price(K, type); return { ltp: +p.toFixed(1), bid_price: +(p - 0.5).toFixed(1), ask_price: +(p + 0.5).toFixed(1), oi: 120000, volume: 5000, lot_size: 100 }; };
    return { strike_price: K, expiry: "2026-12-16", call: leg("CE"), put: leg("PE") };
  });
  const payload = { success: true, data: { market: "MCX", spot_price: F, expiry: "2026-12-16", lot_size: 100, strikes, received_at: new Date(ist("2026-12-03", 17, 0)).toISOString() } };
  const p = contractsFromChain(payload);
  assert.equal(p.market, "MCX");
  assert.ok(Math.abs(p.basis - (F * disc - F)) < 1.5, `basis ${p.basis}`); // implied level = discounted futures
  const atm = p.contracts.find(c => c.strike === 5600 && c.type === "CE");
  assert.ok(Math.abs(atm.iv - sigma) < 0.01, `iv ${atm.iv}`);
  assert.equal(atm.market, "MCX"); assert.equal(atm.lot, 100);
  const s = summarize(p, { nowMs: ist("2026-12-03", 17, 0) });
  assert.ok(s && s.spot === F);
});

test("MCX quantities read in lots", () => {
  assert.equal(qtyText(120000, 100, "MCX"), "1,200 lots");
  assert.equal(qtyText(-500, 100, "MCX", true), "−5 lots");
  assert.match(qtyText(150000, 75, "IN"), /units/);
});
