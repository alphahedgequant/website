// AHQ IPO listing model: listing-day gain (%) predicted from the final reported (unofficial) GMP.
// Fitted on past Indian IPOs whose GMP history and actual listing are both known, separately for
// Mainboard and SME. Robust (Huber) line y = a + b·x, where x = final GMP as % of issue price and
// y = actual listing gain %. Leave-one-out tests compare it with "GMP taken at face value" (y = x);
// if the model is not better out of sample, the face-value reading is used instead. The likely range
// comes from the model's own out-of-sample errors (20th–80th percentile). Pure functions; tests in tests/ipoModel.test.mjs.

const num = (x) => (typeof x === "number" && Number.isFinite(x) ? x : null);
const isDay = (x) => typeof x === "string" && /^\d{4}-\d{2}-\d{2}/.test(x);

/** GMP as % of issue price (uses the reported % when present). */
export function gmpPercent(obs, issuePrice) {
  const pct = num(obs?.gmpPct), g = num(obs?.gmp), p = num(issuePrice);
  if (pct !== null) return pct;
  if (g !== null && p !== null && p > 0) return (g / p) * 100;
  return null;
}

/** Last GMP observation on or before `cutoff` (YYYY-MM-DD); if no cutoff, the last observation. */
export function finalGmp(history, cutoff) {
  const rows = (Array.isArray(history) ? history : [])
    .filter((o) => isDay(o?.observedAt) && (num(o.gmp) !== null || num(o.gmpPct) !== null))
    .filter((o) => !cutoff || o.observedAt.slice(0, 10) <= cutoff.slice(0, 10))
    .sort((a, b) => a.observedAt.localeCompare(b.observedAt));
  return rows.at(-1) || null;
}

export function segmentKey(s) { return /sme/i.test(String(s || "")) ? "SME" : "Mainboard"; }

/** Training points from stored IPO records: {segment, issuePrice, listingDate, listingGain, gmpHistory}. */
export function trainingPoints(records) {
  const out = [];
  for (const r of records || []) {
    const y = num(r.listingGain), p = num(r.issuePrice);
    if (y === null || p === null || p <= 0 || !isDay(r.listingDate)) continue;
    // GMP strictly before listing day (the debut itself is not information we would have had)
    const prev = new Date(Date.parse(r.listingDate.slice(0, 10) + "T00:00:00Z") - 86400000).toISOString().slice(0, 10);
    const o = finalGmp(r.gmpHistory, prev);
    const x = o ? gmpPercent(o, p) : null;
    if (x === null || Math.abs(x) > 400 || Math.abs(y) > 400) continue;
    out.push({ slug: r.slug, name: r.name, listingDate: r.listingDate, segment: segmentKey(r.segment), x, y });
  }
  return out;
}

/** Robust line fit (Huber IRLS). Returns {a, b} or null. */
export function fitLine(points, iters = 30) {
  const n = points.length;
  if (n < 3) return null;
  let w = points.map(() => 1), a = 0, b = 1;
  for (let it = 0; it < iters; it++) {
    let sw = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
    points.forEach((p, i) => { sw += w[i]; sx += w[i] * p.x; sy += w[i] * p.y; sxx += w[i] * p.x * p.x; sxy += w[i] * p.x * p.y; });
    const den = sw * sxx - sx * sx;
    if (Math.abs(den) < 1e-9) return null;
    b = (sw * sxy - sx * sy) / den; a = (sy - b * sx) / sw;
    const res = points.map((p) => p.y - (a + b * p.x));
    const mad = median(res.map(Math.abs)) || 1;
    const k = 1.345 * mad / 0.6745;
    w = res.map((r) => (Math.abs(r) <= k ? 1 : k / Math.abs(r)));
  }
  b = Math.max(0, Math.min(2.5, b));   // GMP should not move the estimate backwards or explode
  return { a, b };
}

function median(v) { const s = [...v].sort((p, q) => p - q), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0; }
function quantile(v, q) { const s = [...v].sort((p, q2) => p - q2); if (!s.length) return null; const i = (s.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); }
const mean = (v) => (v.length ? v.reduce((s, x) => s + x, 0) / v.length : null);
const sign = (x) => (x > 0.5 ? 1 : x < -0.5 ? -1 : 0);

const MIN_SEGMENT = 10;

/** Fit per segment (pooled fallback), with leave-one-out evaluation and an empirical range. */
export function fitModel(points) {
  const segs = {}, checked = [];
  for (const key of ["Mainboard", "SME"]) {
    const own = points.filter((p) => p.segment === key);
    const pool = own.length >= MIN_SEGMENT ? own : points;
    const evalSet = own.length ? own : [];
    const loo = evalSet.map((p) => {
      const rest = pool.filter((q) => q !== p);
      const f = fitLine(rest);
      return { p, pred: f ? f.a + f.b * p.x : p.x };
    });
    const errModel = loo.map(({ p, pred }) => p.y - pred), errNaive = evalSet.map((p) => p.y - p.x);
    const maeModel = mean(errModel.map(Math.abs)), maeNaive = mean(errNaive.map(Math.abs));
    const fit = fitLine(pool);
    const useModel = Boolean(fit) && evalSet.length >= 5 && maeModel !== null && maeNaive !== null && maeModel < maeNaive;
    const errs = useModel ? errModel : errNaive;
    const preds = useModel ? loo.map((r) => r.pred) : evalSet.map((p) => p.x);
    evalSet.forEach((p, i) => checked.push({ name: p.name || p.slug, slug: p.slug, segment: key, listingDate: p.listingDate, gmpPct: round(p.x, 1), estimatePct: round(preds[i], 1), actualPct: round(p.y, 1) }));
    segs[key] = {
      n: evalSet.length, pooled: own.length < MIN_SEGMENT,
      method: useModel ? "model" : "gmp",
      a: useModel ? round(fit.a, 3) : 0, b: useModel ? round(fit.b, 3) : 1,
      maeModel: round(maeModel, 2), maeNaive: round(maeNaive, 2),
      directionHitPct: evalSet.length ? round(100 * evalSet.filter((p, i) => sign(preds[i]) === sign(p.y)).length / evalSet.length, 1) : null,
      low: round(quantile(errs, 0.2), 2), high: round(quantile(errs, 0.8), 2),
    };
  }
  checked.sort((a, b) => String(b.listingDate || "").localeCompare(String(a.listingDate || "")));
  // "estimatePct" is out-of-sample: each IPO's estimate comes from a fit that did not see that IPO.
  return { version: "ahq.ipo.v1", trainedOn: points.length, segments: segs, recent: checked.slice(0, 20) };
}

function round(x, d) { return x === null || x === undefined || !Number.isFinite(x) ? null : Math.round(x * 10 ** d) / 10 ** d; }

/** Estimate for an IPO with a current GMP. Returns null when there is no GMP or not enough history. */
export function estimate(model, { segment, issuePrice, gmpPct }) {
  const s = model?.segments?.[segmentKey(segment)], x = num(gmpPct), p = num(issuePrice);
  if (!s || x === null || p === null || p <= 0 || !s.n || s.n < 5) return null;
  const pct = s.a + s.b * x;
  const lo = s.low !== null ? pct + s.low : null, hi = s.high !== null ? pct + s.high : null;
  return {
    gainPct: round(pct, 1), lowPct: round(lo, 1), highPct: round(hi, 1),
    price: round(p * (1 + pct / 100), 2), lowPrice: lo === null ? null : round(p * (1 + lo / 100), 2), highPrice: hi === null ? null : round(p * (1 + hi / 100), 2),
    method: s.method, basedOn: s.n,
  };
}
