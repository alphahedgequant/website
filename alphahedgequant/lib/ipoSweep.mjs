// Server-only: fills the two things IPO records lose when nobody is looking at them:
//   1) final category bids (NSE + BSE together): NSE's table settles at 7 pm on the closing day, after most page views;
//   2) debut prices for issues our sources give no listing price for (mostly SME, including BSE-only issues).
// Everything is checked against the listing date; what cannot be confirmed stays blank.
import { unstable_cache } from "next/cache";
import { ipoDB, getValue, putValue } from "./ipoStore.mjs";
import { ipoIssuerKey } from "./ipoFeed.mjs";
import { debutOpen } from "./nseIpo.mjs";
import { session, fetchSubs, nseDailyBars } from "./nseIpoFetch.mjs";
import { subsDue, debutDue, debutPlausible, matchTicker } from "./ipoSweepRules.mjs";

const DEBUTS = "ipo-debut", LOCK = "ipo-sweep-lock", LOCK_MS = 90000;
const YUA = "Mozilla/5.0 (compatible; AlphaHedgeQuant/1.0; +https://alphahedgequant.com)";
const istNow = () => new Date(Date.now() + 19800000).toISOString();
const addDays = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);

async function yahoo(path) {
  const r = await fetch("https://query1.finance.yahoo.com" + path, { cache: "no-store", signal: AbortSignal.timeout(8000), headers: { "User-Agent": YUA, Accept: "application/json" } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error("Yahoo HTTP " + r.status);
  return r.json();
}
const rangeFor = d => { const n = (Date.now() - Date.parse(d)) / 86400000; return n <= 25 ? "1mo" : n <= 85 ? "3mo" : n <= 175 ? "6mo" : n <= 355 ? "1y" : "2y"; };
const yahooDebut = async (ticker, listingDate, slackDays) => debutOpen(await yahoo(`/v8/finance/chart/${encodeURIComponent(ticker)}?range=${rangeFor(listingDate)}&interval=1d`), listingDate, { slackDays });

/** {price, source} for one listed issue, or null. NSE's own trade data first, then the BSE ticker found by company name. */
async function debutFor(x, cookie) {
  const sym = x.symbol && /^[A-Z0-9&-]{1,20}$/.test(x.symbol) ? x.symbol : null, sme = x.segment === "SME";
  if (sym) {
    try {
      const { bars } = await nseDailyBars(sym, x.listingDate, addDays(x.listingDate, 7), { sme, cookie });
      if (bars[0]?.[0] === x.listingDate && debutPlausible(bars[0][1], x)) return { price: bars[0][1], source: "NSE debut-session open (NSE historical data)" };
    } catch {}
    // On listing day itself NSE's history is not out yet; Yahoo already has the opening price.
    for (const t of sme ? [sym + "-SM.NS", sym + "-ST.NS"] : [sym + ".NS"]) {
      const p = await yahooDebut(t, x.listingDate, 0).catch(() => null);
      if (debutPlausible(p, x)) return { price: p, source: "NSE debut-session open (Yahoo daily bar)" };
    }
  }
  const q = x.name.replace(/\b(limited|ltd|private|pvt)\b\.?/gi, " ").replace(/[^A-Za-z0-9& ]/g, " ").replace(/\s+/g, " ").trim();
  const words = q.split(" ");
  let ticker = null;
  for (const term of [...new Set([q, words.slice(0, 2).join(" "), words[0]])]) {
    if (term.length < 4) continue;
    const found = await yahoo("/v1/finance/search?newsCount=0&quotesCount=8&q=" + encodeURIComponent(term));
    ticker = matchTicker(found?.quotes, ipoIssuerKey(x.name));
    if (ticker) break;
  }
  if (!ticker) return null;
  const p = await yahooDebut(ticker, x.listingDate, 10);
  return debutPlausible(p, x) ? { price: p, source: "BSE debut-session open (Yahoo daily bar)" } : null;
}

/** Runs one sweep within the time budget. Never throws. ipos: normalized records (lib/ipoFeed.mjs). */
export async function sweepIpos(sql, ipos, { seconds = 35 } = {}) {
  if (!sql) return { skipped: "no database" };
  const deadline = Date.now() + seconds * 1000, out = { subs: 0, subsPending: 0, debuts: 0, debutsTried: 0, debutsPending: 0, errors: [] };
  const note = e => { if (out.errors.length < 5) out.errors.push((e instanceof Error ? e.message : "unknown").slice(0, 120)); };
  try {
    const lock = (await getValue(sql, LOCK))?.value;
    if (lock && Date.now() - Date.parse(lock.at) < LOCK_MS) return { skipped: "locked" };
    const now = Date.now(), ist = istNow();
    const held = Object.fromEntries((await sql`SELECT key, value FROM ipo_store WHERE key LIKE 'nse-subs:%'`).map(r => [r.key.slice(9), r.value]));
    const tries = (await getValue(sql, "nse-subs-tries"))?.value || {};
    const subs = ipos.filter(x => subsDue(x, held[x.symbol], tries[x.symbol], now))
      .sort((a, b) => (a.status === "open" ? 0 : 1) - (b.status === "open" ? 0 : 1) || String(b.close).localeCompare(String(a.close)));
    const debutStore = (await getValue(sql, DEBUTS))?.value || {};
    const debuts = ipos.filter(x => debutDue(x, debutStore[x.id], ist, now)).sort((a, b) => b.listingDate.localeCompare(a.listingDate));
    if (!subs.length && !debuts.length) return { ...out, skipped: "nothing due" };
    await putValue(sql, LOCK, { at: new Date().toISOString() });
    const cookie = await session();
    let i = 0;
    for (; i < subs.length && Date.now() < deadline; i += 5) {
      await Promise.all(subs.slice(i, i + 5).map(async x => {
        tries[x.symbol] = new Date().toISOString();
        try {
          const e = await fetchSubs(x.symbol, "EQ", cookie);
          // A combined entry is never replaced by an NSE-only one.
          if (e && !(held[x.symbol]?.basis === "combined" && e.basis !== "combined")) { await putValue(sql, "nse-subs:" + x.symbol, e); out.subs++; }
        } catch (e) { note(e); }
      }));
    }
    if (i) await putValue(sql, "nse-subs-tries", tries);
    out.subsPending = Math.max(0, subs.length - i);
    let k = 0;
    for (; k < debuts.length && Date.now() < deadline; k += 4) {
      await Promise.all(debuts.slice(k, k + 4).map(async x => {
        let d = null;
        try { d = await debutFor(x, cookie); } catch (e) { note(e); }
        debutStore[x.id] = { ...(d || { price: null }), listingDate: x.listingDate, checkedAt: new Date().toISOString() };
        out.debutsTried++; if (d) out.debuts++;
      }));
      await putValue(sql, DEBUTS, debutStore);
    }
    out.debutsPending = Math.max(0, debuts.length - k);
  } catch (e) { note(e); console.error("[ipo-sweep]", out.errors.join("; ")); }
  await putValue(sql, LOCK, { at: new Date(0).toISOString() }).catch(() => {});
  return out;
}

/** {ipoId: {price, listingDate, source}} for debuts found by the sweep. Cached 10 minutes. */
export const storedDebuts = unstable_cache(async () => {
  const sql = ipoDB();
  if (!sql) return {};
  try { return Object.fromEntries(Object.entries((await getValue(sql, DEBUTS))?.value || {}).filter(([, d]) => d?.price > 0)); }
  catch { return {}; }
}, ["ipo-debuts"], { revalidate: 600 });
