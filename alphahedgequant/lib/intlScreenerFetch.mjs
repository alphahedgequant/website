// Server-only: build the Japan / Hong Kong / China / UK screener rows from Yahoo daily bars, cache in Neon.
import { marketConfig, screenerRow, indexRow } from "./intlScreener.mjs";
import { withFundamentals } from "./intlFundamentalsFetch.mjs";
import { ipoDB, ensureIpoTables, getValue, putValue } from "./ipoStore.mjs";

const UA = "Mozilla/5.0 (compatible; AlphaHedgeQuant/1.0; +https://alphahedgequant.com)";
const ROWS_TTL = 10 * 60000, SECTOR_TTL = 30 * 86400000;

async function chart(symbol, range = "1y") {
  const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=1d`,
    { cache: "no-store", headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(9000) });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}
export async function sectorOf(symbol) {
  const r = await fetch(`https://query2.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(symbol)}&quotesCount=3&newsCount=0&listsCount=0`,
    { cache: "no-store", headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(7000) });
  if (!r.ok) throw new Error("HTTP " + r.status);
  const q = ((await r.json())?.quotes || []).find(x => x.symbol === symbol);
  return q ? { sector: q.sectorDisp || q.sector || null, industry: q.industryDisp || q.industry || null } : { sector: null, industry: null };
}
async function pool(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; try { out[k] = await fn(items[k]); } catch { out[k] = null; } } }));
  return out;
}

export async function buildRows(market, sql) {
  const cfg = marketConfig(market);
  const nowMs = Date.now();
  const rows = (await pool(cfg.symbols, 12, async s => screenerRow(s, await chart(s, "2y"), { nowMs, country: cfg.country }))).filter(Boolean);
  // Sector / industry: Yahoo search, cached per market for 30 days (only missing or old entries refetched)).
  const key = `scr-sector:${market}`;
  const cached = (await getValue(sql, key))?.value || {};
  const todo = rows.map(r => r.symbol).filter(s => !cached[s] || nowMs - Date.parse(cached[s].at) > SECTOR_TTL).slice(0, 100);
  if (todo.length) {
    const got = await pool(todo, 6, s => sectorOf(s));
    todo.forEach((s, i) => { if (got[i]) cached[s] = { ...got[i], at: new Date(nowMs).toISOString() }; });
    await putValue(sql, key, cached);
  }
  for (const r of rows) { const c = cached[r.symbol]; if (c) { r.sector = c.sector; r.industry = c.industry; } }
  return rows;
}

/** Cached rows (10 min). A request that finds them stale rebuilds; concurrent requests get the stale copy. */
export async function screenerRows(market) {
  const sql = ipoDB();
  if (!sql) throw new Error("Database not configured");
  await ensureIpoTables(sql);
  const key = `scr:${market}`, lockKey = `scr-lock:${market}`;
  const stored = await getValue(sql, key);
  const age = stored ? Date.now() - Date.parse(stored.value.fetchedAt) : Infinity;
  if (stored && age < ROWS_TTL && stored.value.v === 4) return { ...stored.value, stale: false };
  const lock = await getValue(sql, lockKey);
  if (stored && lock && Date.now() - Date.parse(lock.value.at) < 90000) return { ...stored.value, stale: true };
  await putValue(sql, lockKey, { at: new Date().toISOString() });
  try {
    const rows = await buildRows(market, sql);
    if (!rows.length) throw new Error("No quotes returned");
    // Fundamentals are added once here and stored with the rows, so a page view does not read every statement again.
    let full = { rows, covered: 0 };
    try { full = await withFundamentals(sql, market, rows); } catch (e) { console.error("[screener] fundamentals", market, e instanceof Error ? e.message : e); }
    const value = { v: 4, rows: full.rows, covered: full.covered, fetchedAt: new Date().toISOString(), coverage: `${rows.length}/${marketConfig(market).symbols.length}` };
    await putValue(sql, key, value);
    return { ...value, stale: false };
  } catch (e) {
    if (stored) return { ...stored.value, stale: true };
    throw e;
  }
}

export async function indexLevels(market) {
  const cfg = marketConfig(market), out = {};
  await Promise.all(cfg.indices.map(async ([sym, label]) => { try { const r = indexRow(await chart(sym, "1mo")); if (r) out[label] = r; } catch {} }));
  return out;
}
