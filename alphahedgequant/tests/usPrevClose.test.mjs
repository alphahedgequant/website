import test from "node:test";
import assert from "node:assert/strict";
import { closeFromChange, priorSessionClose, withPrevClose, correctUsPayload } from "../lib/usPrevClose.mjs";
const t = d => Math.floor(Date.parse(d) / 1000);
const ts = ["2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27", "2026-11-30"].map(d => t(d + "T14:30:00Z"));

test("previous session close comes from the daily bars, not the window start", () => {
  assert.equal(priorSessionClose(ts, [7000, 7100, 7200, 7300, 7350], t("2026-11-30T20:04:49Z"), -18000), 7300);
  // session not traded yet today: last bar is yesterday's, previous is the one before it
  assert.equal(priorSessionClose(ts.slice(0, 4), [7000, 7100, 7200, 7300], t("2026-11-27T20:00:00Z"), -18000), 7200);
  assert.equal(priorSessionClose(null, [], 1), null);
});

test("unverified change is blanked, verified change recomputed", () => {
  assert.deepEqual(withPrevClose({ price: 110, change: 30, changePct: 37.5 }, null), { price: 110, prevClose: null, change: null, changePct: null, changeVerified: false });
  const r = withPrevClose({ price: 110 }, 100);
  assert.equal(r.change, 10); assert.equal(r.changePct, 10); assert.equal(r.changeVerified, true);
});

test("screener payload is corrected from a spark response; failures blank the change", async () => {
  const spark = { spark: { result: [{ symbol: "NVDA", response: [{ meta: { regularMarketTime: t("2026-11-30T20:00:00Z"), gmtoffset: -18000 }, timestamp: ts, indicators: { quote: [{ close: [150, 160, 170, 180, 181.8] }] } }] }] } };
  const ok = async () => ({ ok: true, json: async () => spark });
  const out = await correctUsPayload("us-screener", { success: true, data: [{ symbol: "NVDA", price: 181.8, change: 30.3, changePct: 20.13 }, { symbol: "ZZZZ", price: 5, change: 1, changePct: 25 }] }, ok);
  assert.equal(out.data[0].changePct, 1); assert.equal(out.data[0].prevClose, 180);
  assert.equal(out.data[1].changePct, null);
  const bad = async () => { throw new Error("blocked"); };
  const out2 = await correctUsPayload("us-indices", { success: true, data: { VIX: { value: 22.09, change: -4.27, changePct: -16.2 } } }, bad);
  assert.equal(out2.data.VIX.changePct, null);
});

test("a blank previous session is worked back from the session change, never skipped",()=>{
  const day=86400,t0=Date.UTC(2026,11,18,14,30)/1000,ts=[t0,t0+3*day,t0+4*day,t0+5*day],now=t0+5*day+3600;
  const prev=priorSessionClose(ts,[141.22,141.44,null,139.05],now,-18000,{regularMarketPrice:139.055,regularMarketChangePercent:3.057});
  assert.ok(Math.abs(prev-134.93)<0.02,String(prev));
  assert.equal(priorSessionClose(ts,[141.22,141.44,null,139.05],now,-18000),null);
  assert.equal(priorSessionClose(ts,[141.22,141.44,135,139.05],now,-18000,{regularMarketPrice:139.055,regularMarketChangePercent:9}),135);
});

test("US screener uses the session change when the history has lost a day",async()=>{
  const day=86400,t0=Date.UTC(2026,11,21,14,30)/1000;
  const j={spark:{result:[{symbol:"MSFT",response:[{meta:{regularMarketPrice:139.05,regularMarketChangePercent:3.053,regularMarketTime:t0+2*day,gmtoffset:-18000},timestamp:[t0,t0+2*day],indicators:{quote:[{close:[141.44,139.05]}]}}]}]}};
  const r=await correctUsPayload("us-screener",{success:true,data:[{symbol:"MSFT",price:139.05}]},async()=>({ok:true,json:async()=>j}));
  assert.ok(Math.abs(r.data[0].changePct-3.05)<0.02,String(r.data[0].changePct));
  assert.equal(closeFromChange({regularMarketPrice:10}),null);
});
