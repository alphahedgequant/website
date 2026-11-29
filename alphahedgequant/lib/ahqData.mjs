// Reads AHQ's static data files (built by scripts/data/ahq_build.py, served from Cloudflare R2).
// A symbol missing from the dataset resolves to null and pages keep their existing data sources.
// Default: AHQ's public R2 bucket. Set NEXT_PUBLIC_AHQ_DATA_URL to another base URL, or to "off" to disable.
export const DEFAULT_DATA_URL = "https://data.alphahedgequant.com";
const RAW_DATA_URL = process.env.NEXT_PUBLIC_AHQ_DATA_URL;
export const DATA_URL = /^(off|false|0|none)$/i.test(String(RAW_DATA_URL || "").trim())
  ? ""
  : String(RAW_DATA_URL || DEFAULT_DATA_URL).trim().replace(/\/+$/, "");
export const dataEnabled = () => Boolean(DATA_URL);

const SYM = /^[A-Z0-9&_.-]{1,40}$/;
const MONTH = /^\d{4}-\d{2}$/;
const cache = new Map(); // path -> { at, promise }
const TTL = 10 * 60 * 1000;

export function dataPath(...parts) {
  return `${DATA_URL}/${parts.map(p => encodeURIComponent(p)).join("/")}`;
}

async function getJson(path, { fetchImpl = fetch } = {}) {
  if (!DATA_URL) return null;
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < TTL) return hit.promise;
  const promise = (async () => {
    const r = await fetchImpl(path, { headers: { accept: "application/json" } });
    if (r.status === 404) return null;               // symbol not in the dataset
    if (!r.ok) throw new Error(`AHQ data ${r.status}`);
    return r.json();
  })();
  cache.set(path, { at: Date.now(), promise });
  promise.catch(() => cache.delete(path));
  return promise;
}

export function getManifest(opts) { return getJson(dataPath("manifest.json"), opts); }

export async function getFundamentals(symbol, opts) {
  const s = String(symbol || "").toUpperCase();
  if (!SYM.test(s)) return null;
  const doc = await getJson(dataPath("fundamentals", `${s}.json`), opts);
  return doc?.schema === "ahq.fundamentals.v1" ? doc : null;
}

export async function getDaily(symbol, opts) {
  const s = String(symbol || "").toUpperCase();
  if (!SYM.test(s)) return null;
  const doc = await getJson(dataPath("prices", "daily", `${s}.json`), opts);
  return doc?.schema === "ahq.daily.v1" ? doc : null;
}

/** Cross-section of key ratios for every company (screener/ratios-latest.json). */
export async function getRatios(opts) {
  const doc = await getJson(dataPath("screener", "ratios-latest.json"), opts);
  return doc?.schema === "ahq.screener.ratios.v1" && Array.isArray(doc.rows) ? doc : null;
}

export async function getAnnouncements(symbol, opts) {
  const s = String(symbol || "").toUpperCase();
  if (!SYM.test(s)) return null;
  const doc = await getJson(dataPath("announcements", `${s}.json`), opts);
  return doc?.schema === "ahq.announcements.v1" && Array.isArray(doc.items) ? doc : null;
}

export async function getLatestAnnouncements(opts) {
  const doc = await getJson(dataPath("announcements", "latest.json"), opts);
  return doc?.schema === "ahq.announcements.latest.v1" && Array.isArray(doc.items) ? doc : null;
}

export async function getIntradayIndex(symbol, opts) {
  const s = String(symbol || "").toUpperCase();
  if (!SYM.test(s)) return null;
  const doc = await getJson(dataPath("intraday", s, "index.json"), opts);
  return doc?.schema === "ahq.intraday.index.v1" ? doc : null;
}

/** One month of intraday bars: [{t (ms UTC), open, high, low, close, volume}] — Parquet read in the browser. */
export async function getIntradayMonth(symbol, month) {
  const s = String(symbol || "").toUpperCase();
  if (!DATA_URL || !SYM.test(s) || !MONTH.test(String(month))) return null;
  const { asyncBufferFromUrl, parquetReadObjects } = await import("hyparquet");
  const file = await asyncBufferFromUrl({ url: dataPath("intraday", s, `${month}.parquet`) });
  const rows = await parquetReadObjects({ file });
  return rows.map(r => ({ t: Number(r.ts), open: r.open, high: r.high, low: r.low, close: r.close, volume: r.volume }));
}

/** Daily columnar doc → bars [{day, open, high, low, close, volume}] (oldest first). */
export function dailyBars(doc) {
  if (!doc?.t?.length) return [];
  return doc.t.map((day, i) => ({ day, open: doc.o?.[i], high: doc.h?.[i], low: doc.l?.[i], close: doc.c?.[i], volume: doc.v?.[i] ?? null }))
    .filter(b => [b.open, b.high, b.low, b.close].every(Number.isFinite));
}

/** Weekly / monthly aggregation of daily bars, for long ranges. */
export function resampleDaily(bars, every) {
  if (every === "D") return bars;
  const key = d => {
    if (every === "M") return d.slice(0, 7);
    const t = new Date(d + "T00:00:00Z"); const day = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - day); return t.toISOString().slice(0, 10);
  };
  const out = [];
  for (const b of bars) {
    const k = key(b.day), last = out[out.length - 1];
    if (last && last.k === k) { last.high = Math.max(last.high, b.high); last.low = Math.min(last.low, b.low); last.close = b.close; last.volume = last.volume == null || b.volume == null ? null : last.volume + b.volume; last.end = b.day; }
    else out.push({ k, day: b.day, end: b.day, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume });
  }
  return out;
}

export function _clearCache() { cache.clear(); }
