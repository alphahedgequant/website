// Pure helpers for the US Dark Pool & ECN tracker (no network, no database).
// Sources:
//   FINRA Query API, otcMarket group: regShoDaily (off-exchange volume per symbol and reporting facility, each trading day)
//     and weeklySummary (ATS and non-ATS OTC volume per symbol and per firm, published ~2 weeks after the week for NMS Tier 1).
//   Cboe U.S. Equities Market Volume Summary: daily matched volume per exchange and FINRA TRF volume.
//   Yahoo Finance daily bars: consolidated daily volume per symbol (includes extended hours).

/** FINRA reporting facilities for exchange-listed (NMS) stocks. ORF (OTC equities) is excluded. */
export const NMS_FACILITIES = new Set(["NQTRF", "NCTRF", "NYTRF", "ADF", "DQ", "DN", "DB"]);
export const FACILITY_LABEL = { NQTRF: "FINRA/Nasdaq TRF Carteret", NCTRF: "FINRA/Nasdaq TRF Chicago", NYTRF: "FINRA/NYSE TRF", ADF: "FINRA ADF" };

/** Exchanges in Cboe's market volume summary: owner group, and the ECN each began as where that is the case. */
export const VENUES = {
  N: { group: "NYSE" }, P: { group: "NYSE", ecn: "Archipelago ECN; a registered exchange as NYSE Arca since 2006" },
  A: { group: "NYSE" }, C: { group: "NYSE" }, M: { group: "NYSE" },
  Q: { group: "Nasdaq", ecn: "Matching engine built from the INET (Island and Instinet) ECN that Nasdaq bought in 2005" },
  B: { group: "Nasdaq" }, X: { group: "Nasdaq" },
  Z: { group: "Cboe", ecn: "BATS ECN; a registered exchange since 2008" }, Y: { group: "Cboe", ecn: "BATS Y; a registered exchange since 2010" },
  K: { group: "Cboe", ecn: "Direct Edge EDGX ECN; a registered exchange since 2010" }, J: { group: "Cboe", ecn: "Direct Edge EDGA ECN; a registered exchange since 2010" },
  V: { group: "IEX" }, U: { group: "MEMX" }, H: { group: "MIAX" }, F: { group: "TXSE" }, G: { group: "24X" }, L: { group: "LTSE" },
};

const num = v => { if (v === null || v === undefined || v === "") return null; const n = Number(String(v).replace(/,/g, "")); return Number.isFinite(n) ? n : null; };
const round = (x, dp = 0) => x === null || x === undefined || !Number.isFinite(x) ? null : Math.round(x * 10 ** dp) / 10 ** dp;

/** Minimal RFC 4180 CSV parser (quoted fields, embedded commas and quotes). Returns an array of row arrays. */
export function parseCsvRows(text) {
  const rows = []; let row = [], cell = "", q = false;
  const s = String(text || "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); if (row.length > 1 || row[0] !== "") rows.push(row); }
  return rows;
}
/** CSV text with a header row -> array of objects keyed by header. */
export function parseCsvObjects(text) {
  const [head, ...body] = parseCsvRows(text);
  if (!head) return [];
  return body.map(r => Object.fromEntries(head.map((h, i) => [h.trim(), r[i]])));
}

/**
 * FINRA regShoDaily rows (one per symbol and facility) -> one row per symbol for exchange-listed stocks.
 * off = total off-exchange volume reported to the TRFs/ADF in regular hours (media-reported trades only).
 */
export function aggregateRegSho(rows) {
  const by = new Map();
  for (const r of rows || []) {
    const fac = String(r.reportingFacilityCode || "").trim();
    if (!NMS_FACILITIES.has(fac)) continue;
    const sym = String(r.securitiesInformationProcessorSymbolIdentifier || "").trim().toUpperCase();
    if (!sym) continue;
    const off = num(r.totalParQuantity) || 0, sh = num(r.shortParQuantity) || 0, ex = num(r.shortExemptParQuantity) || 0;
    const e = by.get(sym) || { sym, off: 0, short: 0, exempt: 0 };
    e.off += off; e.short += sh; e.exempt += ex;
    by.set(sym, e);
  }
  return [...by.values()].map(e => ({ sym: e.sym, off: round(e.off), short: round(e.short), exempt: round(e.exempt) }));
}
/** Market totals for one day of aggregated rows. */
export function dayTotals(agg) {
  let off = 0, short = 0;
  for (const r of agg) { off += r.off; short += r.short; }
  return { off: round(off), short: round(short), shortRatio: off > 0 ? round(short / off * 100, 2) : null, symbols: agg.length };
}

/** Cboe market-share history CSV -> [{date, venues:[{name,code,kind,group,ecn,vol}], lit, off, total, offPct}] oldest first. */
export function parseCboeHistory(text) {
  const days = new Map();
  for (const r of parseCsvObjects(text)) {
    const date = String(r.Date || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const vol = num(r.Market);
    if (vol === null) continue;
    const name = String(r["Trading Market Centre"] || "").trim();
    const book = String(r["Order Book Type"] || "").trim();
    const kind = /FINRA|TRF/i.test(book) ? "off" : "lit";
    const code = kind === "lit" ? (name.match(/\(([A-Z])\)\s*$/) || [])[1] || null : null;
    const info = code ? VENUES[code] || {} : {};
    const d = days.get(date) || { date, venues: [] };
    d.venues.push({ name, code, kind, group: kind === "off" ? "FINRA TRF" : info.group || "Other", ecn: info.ecn || null, vol: round(vol) });
    days.set(date, d);
  }
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date)).map(d => {
    const lit = d.venues.filter(v => v.kind === "lit").reduce((s, v) => s + v.vol, 0);
    const off = d.venues.filter(v => v.kind === "off").reduce((s, v) => s + v.vol, 0);
    const total = lit + off;
    d.venues.sort((a, b) => b.vol - a.vol);
    for (const v of d.venues) v.share = total ? round(v.vol / total * 100, 2) : null;
    return { ...d, lit: round(lit), off: round(off), total: round(total), offPct: total ? round(off / total * 100, 2) : null };
  });
}
/** Exchange-group shares for one Cboe day. */
export function groupShares(day) {
  const g = new Map();
  for (const v of day?.venues || []) g.set(v.group, (g.get(v.group) || 0) + v.vol);
  return [...g.entries()].map(([group, vol]) => ({ group, vol: round(vol), share: day.total ? round(vol / day.total * 100, 2) : null })).sort((a, b) => b.vol - a.vol);
}

/** "MOAT MOSAIC ATS" with MPID "MOAT" -> "MOSAIC ATS". */
export function atsName(mpid, name) {
  const n = String(name || "").trim(), m = String(mpid || "").trim();
  if (/^de minimis/i.test(n)) return "Smaller firms combined (FINRA de minimis)";
  return m && n.toUpperCase().startsWith(m.toUpperCase() + " ") ? n.slice(m.length + 1).trim() : n || m || "Unknown";
}
/** Weekly firm totals (ATS_W_FIRM or OTC_W_FIRM rows) -> ranked list with market share and average trade size. */
export function weeklyFirms(rows) {
  const list = (rows || []).map(r => {
    const shares = num(r.totalWeeklyShareQuantity) || 0, trades = num(r.totalWeeklyTradeCount) || 0, notional = num(r.totalNotionalSum);
    return { mpid: r.MPID || null, name: atsName(r.MPID, r.marketParticipantName), shares: round(shares), trades: round(trades), notional: round(notional),
      avgSize: trades ? round(shares / trades) : null, avgValue: trades && notional !== null ? round(notional / trades) : null };
  }).filter(r => r.shares > 0);
  const total = list.reduce((s, r) => s + r.shares, 0);
  for (const r of list) r.share = total ? round(r.shares / total * 100, 2) : null;
  return list.sort((a, b) => b.shares - a.shares);
}
/** Weekly symbol totals (ATS_W_SMBL or OTC_W_SMBL rows) -> compact arrays [sym, shares, trades, notional]. Names separately. */
export function weeklySymbols(rows) {
  const out = [], names = {};
  for (const r of rows || []) {
    const sym = String(r.issueSymbolIdentifier || "").trim().toUpperCase();
    if (!sym) continue;
    const shares = num(r.totalWeeklyShareQuantity) || 0;
    if (shares <= 0) continue;
    out.push([sym, round(shares), round(num(r.totalWeeklyTradeCount) || 0), round(num(r.totalNotionalSum))]);
    if (r.issueName) names[sym] = String(r.issueName).trim();
  }
  out.sort((a, b) => b[1] - a[1]);
  return { rows: out, names };
}

/**
 * Unusual weekly ATS volume: latest week vs the average of the earlier weeks the symbol appears in.
 * weeks: [{week, ats:[[sym,shares,trades,notional]]}] newest first. Needs at least `minBase` earlier weeks.
 */
export function unusualWeekly(weeks, { minShares = 500000, minBase = 3, lookback = 6 } = {}) {
  if (!weeks?.length) return [];
  const [latest, ...prior] = weeks;
  const hist = new Map();
  for (const w of prior.slice(0, lookback)) for (const [sym, sh, tr] of w.ats || []) {
    const h = hist.get(sym) || []; h.push({ sh, tr }); hist.set(sym, h);
  }
  const out = [];
  for (const [sym, sh, tr, notional] of latest.ats || []) {
    if (sh < minShares) continue;
    const h = hist.get(sym) || [];
    if (h.length < minBase) continue;
    const base = h.reduce((s, x) => s + x.sh, 0) / h.length;
    const baseSize = h.reduce((s, x) => s + (x.tr ? x.sh / x.tr : 0), 0) / h.length;
    if (!base) continue;
    const size = tr ? sh / tr : null;
    out.push({ sym, shares: sh, trades: tr, notional, base: round(base), ratio: round(sh / base, 2), avgSize: round(size), baseSize: round(baseSize),
      sizeRatio: size && baseSize ? round(size / baseSize, 2) : null, weeksUsed: h.length });
  }
  return out.sort((a, b) => b.ratio - a.ratio);
}

/** Mean of numbers, or null. */
const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;

/**
 * Daily leaders. latest: [{sym,off,short,exempt}] for the latest day; hist: Map sym -> [off,...] for earlier days (newest first);
 * cons: Map sym -> {vol, close, prevClose} consolidated volume for the same day. Returns rows sorted by off-exchange volume.
 */
export function dailyLeaders(latest, hist, cons, { minBase = 5, lookback = 20 } = {}) {
  return (latest || []).map(r => {
    const prior = (hist?.get(r.sym) || []).slice(0, lookback);
    const base = prior.length >= minBase ? mean(prior) : null;
    const c = cons?.get(r.sym);
    return {
      sym: r.sym, off: r.off, short: r.short, shortRatio: r.off ? round(r.short / r.off * 100, 1) : null,
      rel: base ? round(r.off / base, 2) : null, base: base ? round(base) : null, days: prior.length,
      cons: c?.vol ?? null, offPct: c?.vol ? round(Math.min(100, r.off / c.vol * 100), 1) : null,
      close: c?.close ?? null, chg: c?.close && c?.prevClose ? round((c.close / c.prevClose - 1) * 100, 2) : null,
    };
  }).sort((a, b) => b.off - a.off);
}

/** Yahoo v8 chart JSON -> [[YYYY-MM-DD (exchange local), volume, close]]. */
export function yahooBars(json) {
  const r = json?.chart?.result?.[0];
  if (!r?.timestamp) return [];
  const off = Number(r.meta?.gmtoffset) || 0, q = r.indicators?.quote?.[0] || {};
  return r.timestamp.map((t, i) => [new Date((t + off) * 1000).toISOString().slice(0, 10), q.volume?.[i] ?? null, q.close?.[i] ?? null])
    .filter(b => b[1] !== null && b[2] !== null).map(b => [b[0], b[1], round(b[2], 4)]);
}
/** Consolidated volume and closes for one date from Yahoo bars. */
export function consFor(bars, date) {
  const i = (bars || []).findIndex(b => b[0] === date);
  if (i < 0) return null;
  return { vol: bars[i][1], close: bars[i][2], prevClose: i > 0 ? bars[i - 1][2] : null };
}
/** Sum of consolidated volume for the trading days of a Monday-start week. */
export function weekVolume(bars, weekStart) {
  const end = addDays(weekStart, 6);
  const sel = (bars || []).filter(b => b[0] >= weekStart && b[0] <= end);
  return sel.length ? sel.reduce((s, b) => s + b[1], 0) : null;
}

export function addDays(iso, n) { const d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
/** Monday of the week containing `iso` (UTC dates). */
export function mondayOf(iso) { const d = new Date(iso + "T00:00:00Z"); const k = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - k); return d.toISOString().slice(0, 10); }
/** Mondays from `weeksBack` weeks before `today`'s week, newest first. */
export function recentMondays(today, count = 8, skip = 0) {
  const m = mondayOf(today), out = [];
  for (let i = skip; i < skip + count; i++) out.push(addDays(m, -7 * i));
  return out;
}

export const SYMBOL_RE = /^[A-Z][A-Z0-9.\/-]{0,9}$/;
export const FINRA_NOTICE = "FINRA is the owner and source of the FINRA OTC transparency and short sale volume data on this page. Provided free for non-commercial personal or professional use; it may not be redistributed.";
