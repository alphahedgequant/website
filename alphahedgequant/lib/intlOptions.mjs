// End-of-day index option chains for Hong Kong (HKEX), Japan (JPX/OSE) and China (CFFEX), parsed from the
// exchanges' own free daily files. Pure functions only (no network) so every parser is unit tested.
// Output per underlying: settlement prices, OI, OI change, volume per strike, plus the exchange's IV where
// published. Nothing is estimated except the parity-implied index level (documented below).

export const INTL_MARKETS = {
  HK: {
    name: "Hong Kong", exchange: "HKEX", currency: "HK$", rate: 0.035, closeUtcMin: 8 * 60, // 16:00 HKT
    symbols: {
      HSI: { label: "HANG SENG", name: "Hang Seng Index", multiplier: 50, yahoo: "^HSI", file: "hsio" },
      HSCEI: { label: "HSCEI", name: "Hang Seng China Enterprises Index", multiplier: 50, yahoo: "^HSCE", file: "hhio" },
    },
  },
  JP: {
    name: "Japan", exchange: "JPX (Osaka Exchange)", currency: "¥", rate: null /* from the JPX file */, closeUtcMin: 6 * 60 + 45, // 15:45 JST
    symbols: { NK225: { label: "NIKKEI 225", name: "Nikkei 225", multiplier: 1000, yahoo: "^N225" } },
  },
  CN: {
    name: "China", exchange: "CFFEX", currency: "CN¥", rate: 0.015, closeUtcMin: 7 * 60, // 15:00 CST
    symbols: {
      IO: { label: "CSI 300", name: "CSI 300 Index", multiplier: 100, yahoo: "000300.SS" },
      MO: { label: "CSI 1000", name: "CSI 1000 Index", multiplier: 100, yahoo: "000852.SS" },
      HO: { label: "SSE 50", name: "SSE 50 Index", multiplier: 100, yahoo: "000016.SS" },
    },
  },
};
export const INTL_MARKET_IDS = Object.keys(INTL_MARKETS);
/** Bump when parsing changes, so snapshots stored by older code are rebuilt on the next request. */
export const SNAPSHOT_VERSION = 3;
export const marketOfSymbol = sym => INTL_MARKET_IDS.find(m => INTL_MARKETS[m].symbols[sym]) || null;

const MONTHS = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12 };
const pad = n => String(n).padStart(2, "0");
const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
const toNum = s => { const v = Number(String(s).replace(/,/g, "").replace(/^\+/, "")); return Number.isFinite(v) ? v : null; };

// Hong Kong public holidays that can fall at month end (best effort; HKEX notices are authoritative).
const HK_HOLIDAYS = new Set(["2026-12-25", "2027-01-01", "2027-03-26", "2027-03-29", "2027-04-05", "2027-05-13",
  "2027-06-09", "2027-07-01", "2027-09-16", "2027-10-01", "2027-10-08", "2027-12-27", "2028-01-03"]);
const isWeekend = (y, m, d) => { const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); return wd === 0 || wd === 6; };

/** HKEX index options expire on the business day before the last business day of the contract month. */
export function hkexExpiry(year, month) {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const biz = [];
  for (let d = last; d >= 1 && biz.length < 2; d--) if (!isWeekend(year, month, d) && !HK_HOLIDAYS.has(iso(year, month, d))) biz.push(d);
  return iso(year, month, biz[1]);
}
/** CFFEX index options expire on the third Friday of the contract month (next business day if a holiday). */
export function cffexExpiry(year, month) {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const d = 1 + ((5 - first + 7) % 7) + 14;
  return iso(year, month, d);
}

/** Exchange-only anchor: the strike where call and put settlements are closest (≈ the forward). */
export function crossingStrike(strikes) {
  let best = null;
  for (const s of strikes || []) {
    if (!(s.call?.ltp > 0 && s.put?.ltp > 0)) continue;
    const d = Math.abs(s.call.ltp - s.put.ltp);
    if (!best || d < best.d) best = { K: s.strike_price, d };
  }
  return best ? best.K : null;
}

/** Put–call parity level S* = C − P + K·e^(−rT), median over the 5 strikes nearest the reference level. */
export function parityLevel(strikes, ref, T, r) {
  if (!(ref > 0 && T > 0) || !Array.isArray(strikes)) return null;
  const est = strikes.filter(s => s.call?.ltp > 0 && s.put?.ltp > 0)
    .sort((a, b) => Math.abs(a.strike_price - ref) - Math.abs(b.strike_price - ref)).slice(0, 5)
    .map(s => s.call.ltp - s.put.ltp + s.strike_price * Math.exp(-r * T));
  if (!est.length) return null;
  est.sort((a, b) => a - b);
  return est[Math.floor(est.length / 2)];
}

function leg(settle, oiContracts, oiChg, volContracts, mult, ivPct) {
  return {
    ltp: settle > 0 ? settle : null, bid_price: null, ask_price: null,
    oi: oiContracts == null ? null : oiContracts * mult, oi_change: oiChg == null ? null : oiChg * mult,
    volume: volContracts == null ? null : volContracts * mult, oi_contracts: oiContracts, lot_size: mult,
    iv: ivPct > 0 ? ivPct : null,
  };
}
function strikesFromMap(map) {
  return [...map.values()].sort((a, b) => a.strike_price - b.strike_price);
}

// ---------- HKEX daily market report (hsioYYMMDD.htm / hhioYYMMDD.htm) ----------
/** Returns { tradeDate, expiries: [{ date, month, strikes }] }. Settlement = O.Q.P. close; IV% from HKEX. */
export function parseHkexReport(html, { multiplier = 50 } = {}) {
  const text = String(html || "").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
  const lines = text.split(/\r?\n/);
  let tradeDate = null;
  const li = lines.findIndex(l => /Trading Day of the Exchange/.test(l));
  if (li >= 0) {
    const dates = [...(lines[li + 1] || "").matchAll(/(\d{2}) ([A-Z]{3}) (\d{4})/g)];
    const d = dates.at(-1);
    if (d && MONTHS[d[2]]) tradeDate = iso(+d[3], MONTHS[d[2]], +d[1]);
  }
  const byMonth = new Map();
  for (const line of lines) {
    const m = line.match(/^([A-Z]{3})-(\d{2})\s+(\d+(?:\.\d+)?)\s+([CP])\s+(.*)$/);
    if (!m || !MONTHS[m[1]]) continue;
    const parts = m[5].split("|").map(s => s.trim().split(/\s+/).filter(Boolean).map(toNum));
    if (parts.length < 3) continue;
    const day = parts[1], comb = parts[2];
    if (day.length < 7 || comb.length < 4) continue;
    const settle = day[3], ivPct = day[5], vol = comb[2], oi = comb[3], oiChg = comb.length >= 5 ? comb[4] : null;
    const year = 2000 + +m[2], month = MONTHS[m[1]], K = toNum(m[3]);
    const key = `${year}-${pad(month)}`;
    const map = byMonth.get(key) || new Map();
    const row = map.get(K) || { strike_price: K, call: null, put: null };
    row[m[4] === "C" ? "call" : "put"] = leg(settle, oi, oiChg, vol, multiplier, ivPct);
    map.set(K, row); byMonth.set(key, map);
  }
  const expiries = [...byMonth.entries()].map(([key, map]) => {
    const [y, mo] = key.split("-").map(Number);
    return { date: hkexExpiry(y, mo), month: key, strikes: strikesFromMap(map) };
  }).sort((a, b) => a.date.localeCompare(b.date));
  return { tradeDate, expiries };
}

// ---------- JPX settlement prices CSV (rb_eYYYYMMDD.csv) + open interest workbook ----------
/** Large Nikkei 225 options from the settlement CSV: CAL_225_YYMMDD_K / PUT_225_YYMMDD_K (minis excluded). */
export function parseJpxSettlement(csv) {
  const out = new Map(); let underlying = null, rate = null; const rateByExpiry = new Map();
  for (const line of String(csv || "").split(/\r?\n/)) {
    const c = line.split(",");
    const m = (c[1] || "").match(/^(CAL|PUT)_225_(\d{2})(\d{2})(\d{2})_(\d+(?:\.\d+)?)$/);
    if (!m) continue;
    const date = iso(2000 + +m[2], +m[3], +m[4]), K = toNum(m[5]);
    const settle = toNum(c[5]), und = toNum(c[7]), vol = toNum(c[8]), r = toNum(c[9]);
    if (und > 0) underlying = und;
    if (r != null) { rateByExpiry.set(date, r / 100); if (rate == null) rate = r / 100; }
    const map = out.get(date) || new Map();
    const row = map.get(K) || { strike_price: K, settle: {} };
    row.settle[m[1] === "CAL" ? "call" : "put"] = { settle, iv: vol > 0 ? vol : null };
    map.set(K, row); out.set(date, map);
  }
  // JPX publishes one rate per expiry; `rate` is the nearest one (rateByExpiry has the rest).
  const first = [...rateByExpiry.keys()].sort()[0];
  return { underlying, rate: first ? rateByExpiry.get(first) : rate, rateByExpiry, byExpiry: out };
}
/** Rows of the open-interest workbook's Nikkei 225 options sheet, already read into cell arrays. */
export function parseJpxOiRows(rows) {
  const oi = new Map(); // "YYMM|C|K" → { vol, oi, chg }
  for (const r of rows || []) {
    for (let i = 0; i + 3 < r.length; i++) {
      const m = String(r[i] || "").match(/^NIKKEI 225 ([CP])(\d{4})-(\d+(?:\.\d+)?)$/);
      if (!m) continue;
      oi.set(`${m[2]}|${m[1]}|${toNum(m[3])}`, { vol: toNum(r[i + 1]), oi: toNum(r[i + 2]), chg: toNum(r[i + 3]) });
    }
  }
  return oi;
}
/** Join settlement prices with OI by contract month; keeps only expiries that have OI data. */
export function buildJpxChains(settlement, oiMap, { multiplier = 1000 } = {}) {
  const months = new Set([...oiMap.keys()].map(k => k.split("|")[0]));
  const expiries = [];
  for (const [date, map] of [...settlement.byExpiry.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const yymm = date.slice(2, 4) + date.slice(5, 7);
    if (!months.has(yymm)) continue;
    const strikes = new Map();
    for (const [K, row] of map) {
      const out = { strike_price: K, call: null, put: null };
      for (const [side, cp] of [["call", "C"], ["put", "P"]]) {
        const s = row.settle[side]; const o = oiMap.get(`${yymm}|${cp}|${K}`);
        if (!s) continue;
        out[side] = leg(s.settle, o ? o.oi : 0, o ? o.chg : 0, o ? o.vol : 0, multiplier, s.iv);
      }
      strikes.set(K, out);
    }
    expiries.push({ date, month: `20${yymm.slice(0, 2)}-${yymm.slice(2)}`, strikes: strikesFromMap(strikes) });
  }
  return expiries;
}

// ---------- CFFEX daily quotes CSV (YYYYMMDD_1.csv, GBK) ----------
/** Columns: 合约代码, 今开盘, 最高价, 最低价, 成交量, 成交金额, 持仓量, 持仓变化, 今收盘, 今结算, 前结算, 涨跌1, 涨跌2, Delta */
export function parseCffexCsv(csv, product, { multiplier = 100 } = {}) {
  const byMonth = new Map();
  for (const line of String(csv || "").split(/\r?\n/)) {
    const c = line.split(",").map(s => s.trim());
    const m = (c[0] || "").match(/^([A-Z]{2})(\d{2})(\d{2})-([CP])-(\d+(?:\.\d+)?)$/);
    if (!m || m[1] !== product) continue;
    const year = 2000 + +m[2], month = +m[3], K = toNum(m[5]);
    const key = `${year}-${pad(month)}`;
    const map = byMonth.get(key) || new Map();
    const row = map.get(K) || { strike_price: K, call: null, put: null };
    row[m[4] === "C" ? "call" : "put"] = leg(toNum(c[9]), toNum(c[6]), toNum(c[7]), toNum(c[4]), multiplier, null);
    map.set(K, row); byMonth.set(key, map);
  }
  return [...byMonth.entries()].map(([key, map]) => {
    const [y, mo] = key.split("-").map(Number);
    return { date: cffexExpiry(y, mo), month: key, strikes: strikesFromMap(map) };
  }).sort((a, b) => a.date.localeCompare(b.date));
}

// ---------- normalised snapshot → NSE-shaped chain payload ----------
/** Year fraction from the exchange close on the trade date to the close on expiry (calendar time). */
export function intlYears(market, tradeDate, expiry) {
  const close = INTL_MARKETS[market].closeUtcMin * 60000;
  const a = Date.parse(tradeDate + "T00:00:00Z") + close, b = Date.parse(expiry + "T00:00:00Z") + close;
  return Math.max(0, (b - a) / (365 * 86400000));
}
export const intlAsOf = (market, tradeDate) => new Date(Date.parse(tradeDate + "T00:00:00Z") + INTL_MARKETS[market].closeUtcMin * 60000).toISOString();

/**
 * Snapshot for one underlying. `indexClose` (from the index provider) anchors the parity search;
 * `spot` is the parity-implied level the option settlements are consistent with (carry and dividends
 * included), falling back to the index close when parity cannot be read.
 */
export function buildSnapshot({ market, symbol, tradeDate, expiries, rate, indexClose = null, indexPrevClose = null, underlying = null, source }) {
  const mk = INTL_MARKETS[market], sym = mk.symbols[symbol];
  const r = rate ?? mk.rate;
  const live = (expiries || []).filter(e => e.date >= tradeDate && e.strikes.some(s => s.call?.ltp || s.put?.ltp));
  const front = live[0];
  // Anchor: exchange-published underlying (JPX), else the index close, else the chain's own call/put crossing.
  const ref = underlying || indexClose || (front ? crossingStrike(front.strikes) : null);
  const parity = front && ref ? parityLevel(front.strikes, ref, intlYears(market, tradeDate, front.date), r) : null;
  const spot = parity ?? ref ?? null;
  return {
    v: SNAPSHOT_VERSION, market, symbol, label: sym.label, name: sym.name, exchange: mk.exchange, currency: mk.currency,
    tradeDate, asOf: intlAsOf(market, tradeDate), rate: r, multiplier: sym.multiplier,
    spot, spotBasis: parity != null ? "parity" : underlying || indexClose ? "index close" : ref ? "call/put crossing" : null, indexClose: indexClose ?? underlying ?? null, indexPrevClose,
    expiries: live, source,
  };
}

/** Stored snapshot → the same payload shape as /api/option-chain so the Options Intelligence parser works. */
export function chainPayload(snap, expiry) {
  if (!snap?.expiries?.length) return null;
  const e = (expiry && snap.expiries.find(x => x.date === expiry)) || snap.expiries[0];
  // Snapshots stored without a level (index close unavailable at build time) are re-anchored here.
  let spot = snap.spot, spotBasis = snap.spotBasis;
  if (!(spot > 0)) {
    const f = snap.expiries[0], K = crossingStrike(f.strikes);
    const p = K ? parityLevel(f.strikes, K, intlYears(snap.market, snap.tradeDate, f.date), snap.rate) : null;
    spot = p ?? K; spotBasis = p != null ? "parity" : K ? "call/put crossing" : null;
  }
  return {
    market: snap.market, underlying: snap.symbol, eod: true, trade_date: snap.tradeDate, received_at: snap.asOf,
    spot_price: spot, spot_basis: spotBasis, index_close: snap.indexClose, index_prev_close: snap.indexPrevClose,
    model_rate: snap.rate, currency: snap.currency, exchange: snap.exchange, source: snap.source,
    expiry: e.date, expiries: snap.expiries.map(x => x.date), lot_size: snap.multiplier,
    strikes: e.strikes.map(s => ({ ...s, expiry: e.date })),
  };
}
