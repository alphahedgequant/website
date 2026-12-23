// Correct US daily changes from the backend. The backend reads Yahoo's 5-day chart and takes
// chartPreviousClose, which is the close BEFORE the 5-day window, so a 5-day move was shown as the
// day's move (e.g. NVDA +20%). Until the backend fix is deployed, this recomputes the previous session's
// close from Yahoo's daily bars here. If it cannot be verified, change fields are blanked rather than shown wrong.

const finite = (v) => (v === null || v === undefined || v === "" ? null : Number.isFinite(Number(v)) ? Number(v) : null);
const positive = (v) => { const n = finite(v); return n !== null && n > 0 ? n : null; };

/** Previous close implied by Yahoo's own session change. The daily history can miss a whole session (22 Dec 2026 was absent
 *  for every US stock), which would turn the day's change into a two-day move; this figure does not depend on it. */
export function closeFromChange(meta) {
  const px = positive(meta?.regularMarketPrice), pct = finite(meta?.regularMarketChangePercent);
  return px !== null && pct !== null && pct > -100 ? Math.round(px / (1 + pct / 100) * 100) / 100 : null;
}

/** Close of the last daily bar strictly before the session of `epochSec` (exchange-local day via gmtoffset).
 *  When Yahoo lists that session but leaves its close blank, an older close would give a two-day move, so the close is
 *  worked back from Yahoo's own session change (`meta`), or null when that is missing too. */
export function priorSessionClose(timestamps, closes, epochSec, gmtoffset = 0, meta = null) {
  if (!Array.isArray(timestamps) || !Array.isArray(closes) || timestamps.length !== closes.length || finite(epochSec) === null) return null;
  const day = (t) => Math.floor((t + (finite(gmtoffset) ?? 0)) / 86400);
  const today = day(epochSec);
  for (let i = timestamps.length - 1; i >= 0; i--) {
    const t = finite(timestamps[i]);
    if (t === null || day(t) >= today) continue;
    const c = positive(closes[i]);
    if (c !== null) return c;
    return closeFromChange(meta);
  }
  return null;
}

const round = (x, d = 2) => Math.round(x * 10 ** d) / 10 ** d;

/** Apply a verified previous close to a row with a price; otherwise blank the change fields. */
export function withPrevClose(row, prev) {
  const price = positive(row?.price ?? row?.value);
  if (price === null || prev === null) return { ...row, prevClose: null, change: null, changePct: null, changeVerified: false };
  return { ...row, prevClose: prev, change: round(price - prev), changePct: round(((price - prev) / prev) * 100), changeVerified: true };
}

const UA = { "User-Agent": "Mozilla/5.0 (compatible; AlphaHedgeQuant/1.0)", Accept: "application/json" };

/** Previous session closes for up to ~20 symbols per call via Yahoo's spark endpoint. */
// Previous close only changes once a session, so cache it for 15 minutes per server instance.
const CACHE = new Map(), TTL = 15 * 60 * 1000;
export async function fetchPrevCloses(symbols, fetchImpl = fetch, now = Date.now()) {
  const out = {}, need = [];
  for (const s of symbols) { const c = CACHE.get(s); if (c && now - c.at < TTL) out[s] = c.prev; else need.push(s); }
  const chunks = [];
  for (let i = 0; i < need.length; i += 20) chunks.push(need.slice(i, i + 20));
  await Promise.all(chunks.map(async (chunk) => {
    try {
      const url = "https://query1.finance.yahoo.com/v7/finance/spark?range=5d&interval=1d&symbols=" + chunk.map(encodeURIComponent).join(",");
      const res = await fetchImpl(url, { headers: UA, signal: AbortSignal.timeout(8000) });
      if (!res.ok) return;
      const j = await res.json();
      for (const r of j?.spark?.result || []) {
        const resp = r?.response?.[0];
        const meta = resp?.meta || {};
        const prev = positive(meta.previousClose) ?? closeFromChange(meta) ?? priorSessionClose(resp?.timestamp, resp?.indicators?.quote?.[0]?.close, meta.regularMarketTime, meta.gmtoffset, meta);
        if (r?.symbol && prev !== null) { out[r.symbol] = prev; CACHE.set(r.symbol, { prev, at: now }); }
      }
    } catch { /* leave missing: caller blanks the change */ }
  }));
  return out;
}

export const US_INDEX_SYMBOLS = { "S&P 500": "^GSPC", NASDAQ: "^IXIC", "DOW JONES": "^DJI", VIX: "^VIX" };

/** Fix a backend us-indices or us-screener payload in place-safe fashion. */
export async function correctUsPayload(kind, payload, fetchImpl = fetch) {
  if (!payload || payload.success !== true || !payload.data) return payload;
  if (kind === "us-indices") {
    const entries = Object.entries(payload.data);
    const syms = entries.map(([k]) => US_INDEX_SYMBOLS[k]).filter(Boolean);
    const prev = await fetchPrevCloses(syms, fetchImpl);
    const data = Object.fromEntries(entries.map(([k, v]) => [k, withPrevClose(v, prev[US_INDEX_SYMBOLS[k]] ?? null)]));
    return { ...payload, data, changeBasis: "previous session close (verified)" };
  }
  if (kind === "us-screener" && Array.isArray(payload.data)) {
    const syms = payload.data.map((r) => r?.symbol).filter((s) => typeof s === "string" && /^[A-Z.\-^]{1,12}$/.test(s));
    const prev = await fetchPrevCloses(syms, fetchImpl);
    return { ...payload, data: payload.data.map((r) => withPrevClose(r, prev[r?.symbol] ?? null)), changeBasis: "previous session close (verified)" };
  }
  if (kind === "us-stock" && typeof payload.data === "object" && typeof payload.data.symbol === "string" && positive(payload.data.price) !== null) {
    const sym = payload.data.symbol.toUpperCase();
    const prev = await fetchPrevCloses([sym], fetchImpl);
    return { ...payload, data: withPrevClose(payload.data, prev[sym] ?? null), changeBasis: "previous session close (verified)" };
  }
  return payload;
}
