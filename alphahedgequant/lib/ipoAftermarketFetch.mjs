// Server-only: daily prices after listing for mainboard IPOs (Yahoo daily bars, NSE symbol + ".NS"), summarised
// and kept in one ipo_store key so IPO pages never wait on Yahoo. Refreshed in the background after a page view
// when older than 6 hours. Category-wise subscription is the copy NSE gave while the issue was open (nse-subs:SYM).
import { unstable_cache } from "next/cache";
import { ipoDB, getValue, putValue } from "./ipoStore.mjs";
import { summarizeAftermarket, aftermarketTargets } from "./ipoInsights.mjs";
import { nseDailyBars } from "./nseIpoFetch.mjs";
export { aftermarketTargets };

const KEY = "ipo-after", LOCK = "ipo-after-lock", META = "ipo-after-meta";
const TTL_MS = 6 * 3600000, LOCK_MS = 2 * 60000;
const YUA = "Mozilla/5.0 (compatible; AlphaHedgeQuant/1.0; +https://alphahedgequant.com)";
const SYM = s => (typeof s === "string" && /^[A-Z0-9&-]{1,20}$/.test(s) ? s : null);

// Yahoo's fixed ranges; a period1/period2 request returns only the latest bar for recently listed NSE stocks.
function rangeFor(listingDate) {
  const days = (Date.now() - Date.parse(listingDate + "T00:00:00Z")) / 86400000;
  return days <= 25 ? "1mo" : days <= 85 ? "3mo" : days <= 175 ? "6mo" : days <= 355 ? "1y" : "2y";
}
async function yahooBars(symbol, listingDate, suffix = ".NS") {
  const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol + suffix)}?range=${rangeFor(listingDate)}&interval=1d`,
    { cache: "no-store", signal: AbortSignal.timeout(8000), headers: { "User-Agent": YUA, Accept: "application/json" } });
  if (r.status === 404) { WHY.set(symbol, "not on Yahoo"); return []; }
  if (!r.ok) throw new Error("HTTP " + r.status);
  const c = (await r.json())?.chart?.result?.[0];
  const off = (c?.meta?.gmtoffset ?? 19800) * 1000;
  const q = c?.indicators?.quote?.[0] || {};
  // A symbol that traded before the listing date belongs to another company: no bars.
  const ft = c?.meta?.firstTradeDate;
  const ftDay = typeof ft === "number" ? new Date(ft * 1000 + off).toISOString().slice(0, 10) : null;
  if (ftDay && ft > 0 && ftDay < listingDate && !(suffix === ".BO" && Date.parse(listingDate) - Date.parse(ftDay) <= 10 * 86400000)) { WHY.set(symbol, `first trade ${ftDay} before listing ${listingDate}`); return []; }
  const out = (c?.timestamp || []).map((t, k) => [new Date(t * 1000 + off).toISOString().slice(0, 10), q.open?.[k] ?? null, q.close?.[k] ?? null])
    .filter(b => typeof b[2] === "number" && b[2] > 0);
  // Today's bar is still moving until the close (15:30 IST): leave it out until then.
  const ist = new Date(Date.now() + 19800000).toISOString();
  if (out.length && out[out.length - 1][0] === ist.slice(0, 10) && ist.slice(11, 16) < "15:45") out.pop();
  WHY.set(symbol, out.length ? `first bar ${out[0][0]} open ${out[0][1]} close ${out[0][2]}, listing ${listingDate}` : "no bars");
  return out;
}
const WHY = new Map();
const dropLiveBar = out => {
  // Today's bar is still moving until the close (15:30 IST): leave it out until then.
  const ist = new Date(Date.now() + 19800000).toISOString();
  if (out.length && out[out.length - 1][0] === ist.slice(0, 10) && ist.slice(11, 16) < "15:45") out.pop();
  return out;
};
/**
 * Yahoo first; when Yahoo lacks the listing day (it returns only the latest bar for some recent listings),
 * NSE's own historical trade data for the same symbol.
 */
async function bars(symbol, listingDate) {
  const y = await yahooBars(symbol, listingDate);
  if (y.length && y[0][0] === listingDate) return y;
  const yWhy = WHY.get(symbol) || "";
  if (/before listing/.test(yWhy)) return y; // the symbol belongs to an older company: no fallback
  try {
    const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
    const { bars: n, via } = await nseDailyBars(symbol, listingDate, today);
    const out = dropLiveBar(n.filter(b => b[0] >= listingDate));
    WHY.set(symbol, `NSE ${via}: ` + (out.length ? `first bar ${out[0][0]} open ${out[0][1]} close ${out[0][2]}, listing ${listingDate}` : "no bars"));
    return out;
  } catch (e) {
    // Listed on BSE only (the NSE exchange itself, for one): BSE bars, accepted only when they start on the listing day.
    const b = await yahooBars(symbol, listingDate, ".BO").catch(() => []);
    if (b.length && b[0][0] === listingDate) return b;
    WHY.set(symbol, (`Yahoo: ${yWhy}; NSE: ` + (e instanceof Error ? e.message : "error")).slice(0, 200));
    return [];
  }
}
const STORE_V = 3;

/**
 * Refresh stale entries within the time budget, newest listings first, saving after every few symbols so a run
 * that is cut short still keeps its progress. Returns {rows, pending}.
 */
export async function refreshAftermarket(sql, ipos, { seconds = 40, retryEmpty = false } = {}) {
  const deadline = Date.now() + seconds * 1000;
  const stored = (await getValue(sql, KEY))?.value || { rows: {} };
  const rows = stored.rows || {};
  const targets = aftermarketTargets(ipos);
  const keep = new Set(targets.map(x => x.symbol));
  let pruned = false;
  for (const k of Object.keys(rows)) if (!keep.has(k)) { delete rows[k]; pruned = true; }
  const now = Date.now();
  const recentFail = r => r?.errAt && now - Date.parse(r.errAt) < 5 * 60000;
  // An entry without data is checked again after 30 minutes (a newly listed stock can take a day to appear on Yahoo).
  // STORE_V changes when the way bars are fetched changes, so every entry is fetched again once.
  const due = r => r.v !== STORE_V || (retryEmpty && !r.s) || now - Date.parse(r.at) > (r.s ? TTL_MS : 30 * 60000);
  const todo = targets.filter(x => !rows[x.symbol] || (due(rows[x.symbol]) && !recentFail(rows[x.symbol])))
    .sort((a, b) => String(b.listingDate).localeCompare(String(a.listingDate)));
  const save = () => putValue(sql, KEY, { at: new Date().toISOString(), rows });
  let done = 0;
  for (let i = 0; i < todo.length && Date.now() < deadline; i += 4) {
    const batch = todo.slice(i, i + 4);
    await Promise.all(batch.map(async x => {
      try {
        const s = summarizeAftermarket(await bars(x.symbol, x.listingDate), { issuePrice: x.issuePrice, listingDate: x.listingDate });
        if (s) s.src = /^NSE /.test(WHY.get(x.symbol) || "") ? "NSE" : "Yahoo";
        rows[x.symbol] = s ? { v: STORE_V, at: new Date().toISOString(), id: x.id, s } : { v: STORE_V, at: new Date().toISOString(), id: x.id, s: null, why: (WHY.get(x.symbol) || "rejected").slice(0, 200) };
      } catch (e) {
        // A failed fetch (rate limit, timeout) keeps the previous summary and its old time, so the next run retries it.
        const prev = rows[x.symbol];
        const err = (e instanceof Error ? e.message : "unknown").slice(0, 80);
        rows[x.symbol] = { at: prev?.s ? prev.at : new Date(0).toISOString(), id: x.id, s: prev?.s ?? null, err, errAt: new Date().toISOString() };
        console.error("[ipo-after]", x.symbol, err);
      }
    }));
    done += batch.length;
    await save();
    await new Promise(r => setTimeout(r, 400));
  }
  if (!done && pruned) await save();
  return { rows, pending: Math.max(0, todo.length - done) };
}

/**
 * Refresh when stale, at most one at a time. Returns what happened: {skipped} | {symbols, withData} | {error}.
 * `force` ignores the freshness check (not the lock).
 */
export async function ensureAftermarketFresh(ipos, { force = false, seconds = 35 } = {}) {
  const sql = ipoDB();
  if (!sql) return { skipped: "no database" };
  try {
    // A small meta key says when the store was last written (no cached reads here: this can run inside after()).
    const meta = (await getValue(sql, META))?.value;
    const at = meta?.at;
    if (!force && at && !(meta.pending > 0) && Date.now() - Date.parse(at) < 30 * 60000) return { skipped: "fresh", at };
    const lock = await getValue(sql, LOCK);
    if (lock && Date.now() - Date.parse(lock.value.at) < LOCK_MS) return { skipped: "locked", since: lock.value.at };
    await putValue(sql, LOCK, { at: new Date().toISOString() });
    const { rows, pending } = await refreshAftermarket(sql, ipos, { seconds, retryEmpty: force });
    const done = { at: new Date().toISOString(), symbols: Object.keys(rows).length, withData: Object.values(rows).filter(r => r?.s).length, pending };
    await putValue(sql, META, done);
    await putValue(sql, LOCK, { at: new Date(0).toISOString() });
    return done;
  } catch (e) {
    const error = (e instanceof Error ? e.message : "unknown").slice(0, 200);
    console.error("[ipo-after] refresh failed", error);
    await putValue(sql, META, { at: null, failedAt: new Date().toISOString(), error }).catch(() => {});
    await putValue(sql, LOCK, { at: new Date(0).toISOString() }).catch(() => {});
    return { error };
  }
}

/** {SYMBOL: summary} for every symbol with a valid summary, plus the time the store was written. Cached 10 minutes. */
export const storedAftermarket = unstable_cache(async () => {
  const sql = ipoDB();
  if (!sql) return { at: null, map: {} };
  try {
    const v = (await getValue(sql, KEY))?.value;
    const map = {};
    for (const [k, r] of Object.entries(v?.rows || {})) if (r?.s) map[k] = r.s;
    return { at: v?.at || null, map };
  } catch { return { at: null, map: {} }; }
}, ["ipo-aftermarket"], { revalidate: 600 });

/** NSE category-wise subscription saved while the issue was open: {at, subs}. Cached 10 minutes. */
export const storedCategorySubs = unstable_cache(async symbol => {
  const sym = SYM(symbol);
  const sql = ipoDB();
  if (!sym || !sql) return null;
  try {
    const v = (await getValue(sql, "nse-subs:" + sym))?.value;
    return Array.isArray(v?.subs) && v.subs.length ? { at: v.at || null, subs: v.subs } : null;
  } catch { return null; }
}, ["ipo-category-subs"], { revalidate: 600 });
