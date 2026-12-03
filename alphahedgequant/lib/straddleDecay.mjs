// Short-straddle decay: today's live fixed-strike straddle vs the historical intraday profile,
// plus two forward paths to the close:
//   - "predicted": the historical median path scaled from where today's premium is now;
//   - "time only": Black-Scholes re-pricing with spot frozen and IV held (pure theta, the ideal case).
// Historical profiles are per-mille ratios straddle(t)/straddle(09:20 entry), built from 1-minute
// NSE stock option data (strike fixed at the 09:20 ATM). No prices are stored, only ratios.
import { bsGreeks, contractsFromSnapshot, atmStrike, midPrice } from "./optionsIntel.mjs";

export const SESSION_OPEN_MIN = 9 * 60 + 15;
export const SESSION_CLOSE_MIN = 15 * 60 + 30;
const SESSION_MINUTES = SESSION_CLOSE_MIN - SESSION_OPEN_MIN; // 375

/** Minutes after entry before a percentile rank is meaningful (short windows have almost no spread). */
export const RANK_MIN_ELAPSED = 30;

export const DTE_BUCKETS = ["0", "1", "2", "3", "4-5", "6-10", "11-15", "16+"];
export function bucketForDte(d) {
  if (!Number.isFinite(d) || d < 0) return null;
  return d === 0 ? "0" : d === 1 ? "1" : d === 2 ? "2" : d === 3 ? "3" : d <= 5 ? "4-5" : d <= 10 ? "6-10" : d <= 15 ? "11-15" : "16+";
}

/** IST minute of day for a timestamp. */
export function istMinute(ms) {
  const d = new Date(ms + 330 * 60000);
  return d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60;
}
export const istDay = ms => new Date(ms + 330 * 60000).toISOString().slice(0, 10);
export const fmtMinute = m => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(Math.floor(m % 60)).padStart(2, "0")}`;

/** Weekday sessions after `day` up to and including the expiry date (exchange holidays are not known here). */
export function tradingDaysToExpiry(expiry, day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(expiry)) || !/^\d{4}-\d{2}-\d{2}$/.test(String(day))) return null;
  let a = Date.parse(day + "T00:00:00Z"); const b = Date.parse(expiry + "T00:00:00Z");
  if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) return null;
  let n = 0;
  while (a < b) { a += 86400000; const wd = new Date(a).getUTCDay(); if (wd !== 0 && wd !== 6) n++; }
  return n;
}

/** Linear interpolation of one quantile series of a profile at an IST minute (clamped to the grid). */
export function profileValue(grid, series, minute) {
  if (!grid?.length || !series?.length) return null;
  if (minute <= grid[0]) return series[0] / 1000;
  if (minute >= grid.at(-1)) return series.at(-1) / 1000;
  let i = 1; while (grid[i] < minute) i++;
  const w = (minute - grid[i - 1]) / (grid[i] - grid[i - 1]);
  return (series[i - 1] + w * (series[i] - series[i - 1])) / 1000;
}

/** Pick the profile to use: the symbol's own when it has enough sessions in this bucket, otherwise pooled. */
export function chooseProfile(symbolDoc, pooledDoc, bucket, minSessions = 40) {
  const own = symbolDoc?.profiles?.[bucket];
  if (own && own.n >= minSessions) return { doc: symbolDoc, p: own, scope: "symbol" };
  const all = pooledDoc?.profiles?.[bucket];
  return all ? { doc: pooledDoc, p: all, scope: "pooled" } : null;
}

/** Fixed-strike straddle path from stored chain snapshots of one session. Strike = ATM at the first snapshot. */
export function fixedStrikePath(snaps) {
  const list = (snaps || []).filter(s => s && Number.isFinite(s.t)).sort((a, b) => a.t - b.t);
  if (!list.length) return null;
  const first = contractsFromSnapshot(list[0]);
  const K = first.spot > 0 ? atmStrike(first.contracts, first.spot) : null;
  if (K == null) return null;
  const pts = [];
  for (const s of list) {
    const p = contractsFromSnapshot(s);
    const ce = p.contracts.find(c => c.strike === K && c.type === "CE");
    const pe = p.contracts.find(c => c.strike === K && c.type === "PE");
    const a = ce ? midPrice(ce) : null, b = pe ? midPrice(pe) : null;
    if (a == null || b == null || !(a + b > 0)) continue;
    const ivs = [ce?.iv, pe?.iv].filter(v => v != null && v > 0);
    pts.push({ t: s.t, m: istMinute(s.t), total: a + b, spot: p.spot, iv: ivs.length ? ivs.reduce((x, y) => x + y, 0) / ivs.length : null });
  }
  return pts.length ? { strike: K, expiry: list[0].expiry, day: istDay(list[0].t), points: pts } : null;
}

/**
 * Quantile q of the premium ratio straddle(t)/straddle(anchor), for a session already at `anchor`.
 * Median: p50(t)/p50(anchor). Spread: only the dispersion that builds up after the anchor
 * (variances add), i.e. sign · sqrt(max(0, d(t)² − d(anchor)²)) with d = (pq − p50)/p50(anchor).
 * With the anchor at 09:20 this equals the raw stored quantile.
 */
export function conditionalQuantile(doc, p, q, anchorMinute, minute) {
  const m50a = profileValue(doc.grid, p.q.p50, anchorMinute);
  const m50t = profileValue(doc.grid, p.q.p50, minute);
  if (!m50a || m50t == null) return null;
  const med = m50t / m50a;
  if (q === "p50") return med;
  const dT = (profileValue(doc.grid, p.q[q], minute) - m50t) / m50a;
  const dA = (profileValue(doc.grid, p.q[q], anchorMinute) - m50a) / m50a;
  const w = Math.sqrt(Math.max(0, dT * dT - dA * dA));
  return med + (dT < 0 ? -w : w);
}

/** Percentile (0–100) of a ratio inside the stored quantile fan at a minute; null outside p10–p90 coverage. */
function percentileOf(doc, p, minute, anchorMinute, ratio) {
  const Q = [10, 25, 50, 75, 90];
  const vals = Q.map(q => conditionalQuantile(doc, p, "p" + q, anchorMinute, minute));
  if (vals.some(v => v == null)) return null;
  if (vals[4] - vals[0] < 1e-9) return null;
  if (ratio <= vals[0]) return { pct: 10, bound: "below" };
  if (ratio >= vals[4]) return { pct: 90, bound: "above" };
  for (let i = 1; i < 5; i++) if (ratio <= vals[i]) {
    const w = (ratio - vals[i - 1]) / (vals[i] - vals[i - 1] || 1);
    return { pct: Q[i - 1] + w * (Q[i] - Q[i - 1]), bound: null };
  }
  return null;
}

/**
 * Compare today's path to history. Anchor = today's first point (the entry). Historical ratios are re-anchored
 * at the same minute (median(t) / median(anchor)), so a late page-open still compares like with like.
 * aheadPts > 0 means today's premium has melted faster than normal (good for the short straddle).
 */
export function compareToday(path, chosen) {
  if (!path?.points || path.points.length < 2 || !chosen) return null;
  const { doc, p } = chosen;
  const a = path.points[0], z = path.points.at(-1);
  if (z.m - a.m < 1) return null;
  const medA = profileValue(doc.grid, p.q.p50, a.m), medZ = profileValue(doc.grid, p.q.p50, z.m);
  if (!medA || medZ == null) return null;
  const todayRatio = z.total / a.total;
  const normalRatio = medZ / medA;
  const rank = z.m - a.m >= RANK_MIN_ELAPSED ? percentileOf(doc, p, z.m, a.m, todayRatio) : null;
  return {
    entryMinute: a.m, nowMinute: z.m, entry: a.total, now: z.total,
    todayDecayPct: (1 - todayRatio) * 100, normalDecayPct: (1 - normalRatio) * 100,
    aheadPts: (normalRatio - todayRatio) * 100,              // percentage points of entry premium
    aheadRs: (normalRatio - todayRatio) * a.total,           // premium points per unit
    // share of past sessions whose premium was HIGHER at this point (i.e. today decayed faster than them)
    fasterThanPct: rank ? 100 - rank.pct : null, rankBound: rank?.bound ?? null,
    sessions: p.n, winRatePct: p.win,
    endMedianDecayPct: (1 - profileValue(doc.grid, p.q.p50, SESSION_CLOSE_MIN) / medA) * 100,
  };
}

/** Historical band and median for chart overlay, in premium units, anchored at today's entry point. */
export function historicalOverlay(path, chosen, stepMin = 5) {
  if (!path?.points?.length || !chosen) return [];
  const { doc, p } = chosen;
  const a = path.points[0];
  if (!profileValue(doc.grid, p.q.p50, a.m)) return [];
  const out = [];
  for (let m = a.m; m <= SESSION_CLOSE_MIN + 1e-9; m = Math.min(SESSION_CLOSE_MIN, m + stepMin)) {
    const v = q => conditionalQuantile(doc, p, q, a.m, m) * a.total;
    out.push({ m, p25: v("p25"), p50: v("p50"), p75: v("p75") });
    if (m === SESSION_CLOSE_MIN) break;
  }
  return out;
}

/** Predicted path from now to the close: today's premium now × median(t)/median(now); band from p25/p75. */
export function predictedPath(path, chosen, stepMin = 5) {
  if (!path?.points?.length || !chosen) return [];
  const { doc, p } = chosen;
  const z = path.points.at(-1);
  if (z.m >= SESSION_CLOSE_MIN) return [];
  if (!profileValue(doc.grid, p.q.p50, z.m)) return [];
  const out = [{ m: z.m, mid: z.total, lo: z.total, hi: z.total }];
  let m = Math.ceil(z.m / stepMin) * stepMin; if (m <= z.m) m += stepMin;
  for (; ; m = Math.min(SESSION_CLOSE_MIN, m + stepMin)) {
    const f = q => conditionalQuantile(doc, p, q, z.m, m) * z.total;
    out.push({ m, mid: f("p50"), lo: f("p25"), hi: f("p75") });
    if (m >= SESSION_CLOSE_MIN) break;
  }
  return out;
}

// ---- Time-only (pure theta) path: spot frozen, IV re-solved in trading time and then held ----
const SESSIONS_PER_YEAR = 252;
/** Trading-time to expiry in years: whole sessions left after today + the unexpired part of today. */
export function tradingYears(daysLeftAfterToday, minute) {
  const today = Math.max(0, Math.min(SESSION_MINUTES, SESSION_CLOSE_MIN - minute)) / SESSION_MINUTES;
  return (daysLeftAfterToday + today) / SESSIONS_PER_YEAR;
}
function straddlePrice(S, K, T, sigma) {
  if (T <= 1e-9) return Math.abs(S - K);
  const c = bsGreeks(S, K, T, sigma, "CE", 0), p = bsGreeks(S, K, T, sigma, "PE", 0);
  return c && p ? c.price + p.price : null;
}
/** Implied vol (trading-time convention) that reproduces a straddle premium; null if not solvable. */
export function impliedStraddleVol(S, K, T, premium) {
  if (!(S > 0 && K > 0 && T > 0 && premium > Math.abs(S - K))) return null;
  let lo = 0.005, hi = 5;
  if (straddlePrice(S, K, T, hi) < premium) return null;
  for (let i = 0; i < 80; i++) { const mid = (lo + hi) / 2; if (straddlePrice(S, K, T, mid) > premium) hi = mid; else lo = mid; }
  return (lo + hi) / 2;
}
export function timeOnlyPath(path, daysLeftAfterToday, stepMin = 5) {
  if (!path?.points?.length || !Number.isFinite(daysLeftAfterToday)) return [];
  const z = path.points.at(-1);
  if (!(z.spot > 0) || z.m >= SESSION_CLOSE_MIN) return [];
  const K = path.strike;
  const sigma = impliedStraddleVol(z.spot, K, tradingYears(daysLeftAfterToday, z.m), z.total);
  if (sigma == null) return [];
  const out = [{ m: z.m, v: z.total }];
  let m = Math.ceil(z.m / stepMin) * stepMin; if (m <= z.m) m += stepMin;
  for (; ; m = Math.min(SESSION_CLOSE_MIN, m + stepMin)) {
    const v = straddlePrice(z.spot, K, tradingYears(daysLeftAfterToday, m), sigma);
    if (v != null) out.push({ m, v });
    if (m >= SESSION_CLOSE_MIN) break;
  }
  return out;
}
