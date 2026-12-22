// AHQ Expected Premium: our own estimate of an IPO's listing-day premium, from NSE subscription only (no grey market).
// Fitted on past mainboard listings: listing gain % = a + b × ln(1 + QIB times subscribed), with a robust (Huber)
// regression so a few extreme debuts do not dominate. The likely range and the accuracy figures come from
// leave-one-out tests: each past IPO is predicted by a fit that never saw it. Pure functions, tested.

const num = x => (typeof x === "number" && Number.isFinite(x) ? x : null);
const r1 = x => Math.round(x * 10) / 10;
const r2 = x => Math.round(x * 100) / 100;
const median = xs => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const quantile = (xs, q) => { const s = [...xs].sort((a, b) => a - b); if (!s.length) return null; const i = (s.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };

export const MIN_POINTS = 30;
export const HIGH_QIB = 10; // demand above this behaves differently (wider spread), so it gets its own range

/** Robust straight-line fit y = a + b·x (Huber weights, small ridge on b). */
export function huberLine(xs, ys, { lambda = 1, iters = 30 } = {}) {
  const n = xs.length;
  let w = new Array(n).fill(1), a = 0, b = 0;
  for (let it = 0; it < iters; it++) {
    let sw = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (let i = 0; i < n; i++) { sw += w[i]; sx += w[i] * xs[i]; sy += w[i] * ys[i]; sxx += w[i] * xs[i] * xs[i]; sxy += w[i] * xs[i] * ys[i]; }
    const det = sw * (sxx + lambda) - sx * sx;
    if (!det) break;
    b = (sw * sxy - sx * sy) / det;
    a = (sy - b * sx) / sw;
    const res = xs.map((x, i) => ys[i] - (a + b * x));
    const s = median(res.map(Math.abs)) / 0.6745 + 1e-9, k = 1.345 * s;
    w = res.map(r => (Math.abs(r) <= k ? 1 : k / Math.abs(r)));
  }
  return { a, b };
}

/**
 * Fit from past listings [{qib, gain}] (mainboard). Returns null with fewer than MIN_POINTS.
 * {a, b, n, mae, naiveMae, inRangePct, bands:{low:[p20,p80], high:[p20,p80]}, counts:{low, high}, maeLow, maeHigh}
 */
export function fitPremium(points) {
  const p = (points || []).filter(x => num(x?.qib) !== null && x.qib >= 0 && num(x?.gain) !== null);
  if (p.length < MIN_POINTS) return null;
  const xs = p.map(x => Math.log1p(x.qib)), ys = p.map(x => x.gain);
  const { a, b } = huberLine(xs, ys);
  const loo = p.map((x, i) => {
    const f = huberLine(xs.filter((_, j) => j !== i), ys.filter((_, j) => j !== i));
    return { high: x.qib >= HIGH_QIB, err: ys[i] - (f.a + f.b * xs[i]) };
  });
  const med = median(ys);
  const band = list => { const e = list.map(x => x.err); return e.length >= 8 ? [r1(quantile(e, 0.2)), r1(quantile(e, 0.8))] : null; };
  const low = loo.filter(x => !x.high), high = loo.filter(x => x.high);
  const all = band(loo);
  const bands = { low: band(low) || all, high: band(high) || all };
  const inRange = loo.filter(x => { const bd = x.high ? bands.high : bands.low; return x.err >= bd[0] && x.err <= bd[1]; }).length;
  const mae = list => (list.length ? r1(list.reduce((s, x) => s + Math.abs(x.err), 0) / list.length) : null);
  return {
    a: r2(a), b: r2(b), n: p.length,
    mae: mae(loo), naiveMae: r1(ys.reduce((s, y) => s + Math.abs(y - med), 0) / ys.length),
    maeLow: mae(low), maeHigh: mae(high), counts: { low: low.length, high: high.length },
    inRangePct: Math.round((100 * inRange) / loo.length), bands
  };
}

/**
 * Expected premium for one mainboard issue from its QIB times-subscribed.
 * {pct, premium (₹ per share), price, lowPct, highPct, lowPrice, highPrice, qib, weak}
 */
export function premiumFor(model, { issuePrice, qib, segment } = {}) {
  const ip = num(issuePrice), q = num(qib);
  if (!model || segment !== "Mainboard" || !(ip > 0) || q === null || q < 0) return null;
  const pct = model.a + model.b * Math.log1p(q);
  const high = q >= HIGH_QIB, bd = high ? model.bands.high : model.bands.low;
  const lowPct = pct + bd[0], highPct = pct + bd[1];
  const at = g => r2(ip * (1 + g / 100));
  return {
    pct: r1(pct), premium: r2((ip * pct) / 100), price: at(pct),
    lowPct: r1(lowPct), highPct: r1(highPct), lowPrice: at(lowPct), highPrice: at(highPct),
    qib: q, weak: !high
  };
}
