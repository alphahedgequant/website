// Server-only: download the exchanges' end-of-day option files, parse them (lib/intlOptions.mjs) and keep the
// latest snapshot per underlying in Neon (ipo_store key-value table, keys "intl:<SYMBOL>").
import { inflateRawSync } from "node:zlib";
import { INTL_MARKETS, SNAPSHOT_VERSION, parseHkexReport, parseJpxSettlement, parseJpxOiRows, buildJpxChains, parseCffexCsv, buildSnapshot } from "./intlOptions.mjs";
import { ipoDB, ensureIpoTables, getValue, putValue } from "./ipoStore.mjs";

const UA = "Mozilla/5.0 (compatible; AlphaHedgeQuant/1.0; +https://alphahedgequant.com)";
const pad = n => String(n).padStart(2, "0");
// Approximate publication times (UTC minutes) after which today's files should exist.
const PUBLISH_UTC = { HK: 10 * 60 + 30, JP: 9 * 60 + 30, CN: 9 * 60 };

async function get(url, { binary = false, timeout = 20000 } = {}) {
  const res = await fetch(url, { cache: "no-store", redirect: "follow", headers: { "User-Agent": UA, Accept: "*/*" }, signal: AbortSignal.timeout(timeout) });
  if (!res.ok) { const e = new Error(`HTTP ${res.status} for ${url}`); e.status = res.status; throw e; }
  return binary ? Buffer.from(await res.arrayBuffer()) : res;
}

/** Weekdays to try, newest first: today (once files are due) and the previous few sessions. */
export function candidateDays(market, nowMs = Date.now(), n = 5) {
  const out = []; const d = new Date(nowMs);
  const mins = d.getUTCHours() * 60 + d.getUTCMinutes();
  let t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  if (mins < PUBLISH_UTC[market]) t -= 86400000;
  while (out.length < n) {
    const wd = new Date(t).getUTCDay();
    if (wd !== 0 && wd !== 6) out.push(new Date(t).toISOString().slice(0, 10));
    t -= 86400000;
  }
  return out;
}

// ---- minimal .xlsx reader (shared strings + one sheet) ----
export function readXlsxSheet(buf, sheetPath) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let eocd = buf.length - 22; while (eocd > 0 && dv.getUint32(eocd, true) !== 0x06054b50) eocd--;
  const count = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true); const files = {};
  for (let i = 0; i < count; i++) {
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nlen = dv.getUint16(p + 28, true),
      elen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    files[buf.subarray(p + 46, p + 46 + nlen).toString("utf8")] = { method, csize, off };
    p += 46 + nlen + elen + clen;
  }
  const read = name => {
    const f = files[name]; if (!f) return "";
    const a = dv.getUint16(f.off + 26, true), b = dv.getUint16(f.off + 28, true);
    const data = buf.subarray(f.off + 30 + a + b, f.off + 30 + a + b + f.csize);
    return (f.method === 0 ? data : inflateRawSync(data)).toString("utf8");
  };
  const strs = [...read("xl/sharedStrings.xml").matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => m[1].replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&"));
  const unesc = x => x.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  const colIndex = ref => { let n = 0; for (const ch of (ref.match(/^[A-Z]+/) || [""])[0]) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
  return [...read(sheetPath).matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map(r => {
    const row = [];
    for (const c of r[1].matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const at = (c[1].match(/r="([A-Z]+)\d+"/) || [])[1]; const i = at ? colIndex(at) : row.length;
      const inner = c[2] || "", v = (inner.match(/<v>([^<]*)<\/v>/) || [])[1];
      let val = "";
      if (/t="inlineStr"/.test(c[1])) val = unesc((inner.match(/<t[^>]*>([\s\S]*?)<\/t>/) || [])[1] || "");
      else if (v != null) val = /t="s"/.test(c[1]) ? strs[+v] : v;
      while (row.length < i) row.push("");
      row[i] = val;
    }
    return row;
  });
}

// ---- index closes (Yahoo daily bars) for the strip and as the parity anchor ----
export async function indexCloses(yahooSymbol, tradeDate) {
  try {
    const res = await get(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?range=1mo&interval=1d`, { timeout: 10000 });
    const r = (await res.json())?.chart?.result?.[0];
    const off = (r?.meta?.gmtoffset || 0) * 1000, ts = r?.timestamp || [], cl = r?.indicators?.quote?.[0]?.close || [];
    const bars = ts.map((t, i) => ({ day: new Date(t * 1000 + off).toISOString().slice(0, 10), close: cl[i] })).filter(b => b.close > 0);
    const i = bars.findIndex(b => b.day === tradeDate);
    if (i < 0) return { close: null, prevClose: null };
    return { close: bars[i].close, prevClose: i > 0 ? bars[i - 1].close : null };
  } catch { return { close: null, prevClose: null }; }
}

// ---- per-market fetchers: return [{ symbol, tradeDate, expiries, rate?, underlying?, source }] ----
async function fetchHK(nowMs) {
  const out = [];
  for (const [symbol, s] of Object.entries(INTL_MARKETS.HK.symbols)) {
    for (const day of candidateDays("HK", nowMs)) {
      const url = `https://www.hkex.com.hk/eng/stat/dmstat/dayrpt/${s.file}${day.slice(2, 4)}${day.slice(5, 7)}${day.slice(8, 10)}.htm`;
      try {
        const html = await (await get(url)).text();
        const r = parseHkexReport(html, { multiplier: s.multiplier });
        if (r.tradeDate && r.expiries.length) { out.push({ symbol, tradeDate: r.tradeDate, expiries: r.expiries, source: url }); break; }
      } catch (e) { if (e.status && e.status !== 404) throw e; }
    }
  }
  return out;
}
async function fetchJP() {
  const base = "https://www.jpx.co.jp";
  const page = await (await get(base + "/english/markets/derivatives/settlement-price/index.html")).text();
  const csvPath = (page.match(/href="([^"]*rb_e(\d{8})\.csv)"/) || []);
  const volPage = await (await get(base + "/english/markets/derivatives/trading-volume/index.html")).text();
  const oiPath = (volPage.match(/href="([^"]*(\d{8})open_interest_e\.xlsx)"/) || []);
  if (!csvPath[1] || !oiPath[1]) throw new Error("JPX file links not found");
  if (csvPath[2] !== oiPath[2]) throw new Error(`JPX files for different days (${csvPath[2]} vs ${oiPath[2]})`);
  const csvBuf = await get(new URL(csvPath[1], base).href, { binary: true });
  const csv = new TextDecoder("shift_jis").decode(csvBuf);
  const xlsx = await get(new URL(oiPath[1], base).href, { binary: true });
  const settlement = parseJpxSettlement(csv);
  const oi = parseJpxOiRows(readXlsxSheet(xlsx, "xl/worksheets/sheet2.xml"));
  const d = csvPath[2], tradeDate = `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
  const expiries = buildJpxChains(settlement, oi, { multiplier: INTL_MARKETS.JP.symbols.NK225.multiplier });
  // Rate of the front expiry that has open interest (JPX publishes one per expiry).
  const live = expiries.find(e => e.date >= tradeDate);
  const rate = (live && settlement.rateByExpiry.get(live.date)) ?? settlement.rate;
  return [{ symbol: "NK225", tradeDate, expiries, rate, underlying: settlement.underlying, source: new URL(csvPath[1], base).href }];
}
async function fetchCN(nowMs) {
  for (const day of candidateDays("CN", nowMs)) {
    const ymd = day.replace(/-/g, "");
    for (const proto of ["https", "http"]) {
      const url = `${proto}://www.cffex.com.cn/sj/hqsj/rtj/${ymd.slice(0, 6)}/${ymd.slice(6)}/${ymd}_1.csv`;
      try {
        const buf = await get(url, { binary: true });
        const csv = new TextDecoder("gbk").decode(buf);
        if (!/合约代码/.test(csv)) continue;
        return Object.entries(INTL_MARKETS.CN.symbols).map(([symbol, s]) => ({ symbol, tradeDate: day, expiries: parseCffexCsv(csv, symbol, { multiplier: s.multiplier }), source: url }))
          .filter(x => x.expiries.length);
      } catch (e) { if (e.status === 404) break; }
    }
  }
  return [];
}
const FETCHERS = { HK: fetchHK, JP: fetchJP, CN: fetchCN };

/** Fetch one market's latest files and store a snapshot per underlying. Returns a per-symbol report. */
export async function refreshMarket(market, { sql = ipoDB(), nowMs = Date.now() } = {}) {
  if (!sql) throw new Error("Database not configured");
  await ensureIpoTables(sql);
  await putValue(sql, `intl-attempt:${market}`, { at: new Date(nowMs).toISOString() });
  const raw = await FETCHERS[market](nowMs);
  const report = [];
  for (const x of raw) {
    const sym = INTL_MARKETS[market].symbols[x.symbol];
    const idx = await indexCloses(sym.yahoo, x.tradeDate);
    const snap = buildSnapshot({ market, symbol: x.symbol, tradeDate: x.tradeDate, expiries: x.expiries, rate: x.rate,
      indexClose: idx.close, indexPrevClose: idx.prevClose, underlying: x.underlying, source: x.source });
    if (!snap.expiries.length) { report.push({ symbol: x.symbol, ok: false, reason: "no live expiries" }); continue; }
    await putValue(sql, `intl:${x.symbol}`, snap);
    report.push({ symbol: x.symbol, ok: true, tradeDate: snap.tradeDate, expiries: snap.expiries.length, spot: snap.spot, spotBasis: snap.spotBasis });
  }
  await putValue(sql, `intl-attempt:${market}`, { at: new Date(nowMs).toISOString(), report });
  return report;
}

/** Stored snapshot, refreshed on demand when a newer trading day should exist (at most every 30 min). */
export async function latestSnapshot(symbol, market, { nowMs = Date.now() } = {}) {
  const sql = ipoDB();
  if (!sql) return { snap: null, error: "Database not configured" };
  await ensureIpoTables(sql);
  let stored = await getValue(sql, `intl:${symbol}`);
  const due = candidateDays(market, nowMs, 1)[0];
  const outdated = stored && (stored.value.v || 1) < SNAPSHOT_VERSION;
  if (!stored || stored.value.tradeDate < due || outdated) {
    const attempt = await getValue(sql, `intl-attempt:${market}`);
    const last = attempt ? Date.parse(attempt.value.at) : 0;
    if (nowMs - last > 30 * 60000) {
      try { await refreshMarket(market, { sql, nowMs }); stored = await getValue(sql, `intl:${symbol}`); }
      catch (e) { return { snap: stored?.value || null, error: String(e.message || e).slice(0, 200) }; }
    }
  }
  return { snap: stored?.value || null, error: null };
}
export { pad };
