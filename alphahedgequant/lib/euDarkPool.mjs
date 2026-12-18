// European equity trading by venue and order-book type, from Cboe Europe's market-share data
// (ww2.cboe.com/europe/equities/market_share/market/venue/data/?startDate=D&endDate=D, one CSV per trading day).
// Columns: daterange, market, venue, category, subcategory, subvenue, notional (EUR), trade_count, volume.
// Pure functions only (no fetching) so they can be tested.

export const EU_SOURCE = "Cboe Global Markets, European Equities Market Share (on-book and off-book, by market and venue)";

// Order-book type -> bucket shown on the site.
//  lit       displayed order books (continuous trading where orders are visible before they trade)
//  dark      non-displayed books: dark pools / MTF dark books, including Cboe BIDS large-in-scale blocks
//  auction   the exchanges' scheduled opening, closing and intraday auctions
//  periodic  periodic (frequent batch) auctions run by MTFs, a lit-but-not-continuous alternative to dark books
//  rfq       request-for-quote trading
export const EU_BUCKETS = ["lit", "dark", "auction", "periodic", "rfq"];
export const EU_BUCKET_LABEL = { lit: "Lit order books", dark: "Dark books", auction: "Exchange auctions", periodic: "Periodic auctions", rfq: "Request for quote" };

export function euBucket(category, subcategory) {
  const c = String(category || "").toLowerCase(), s = String(subcategory || "").toLowerCase();
  if (c === "displayed") return "lit";
  if (c === "non-displayed") return "dark";
  if (c === "auctions") return s === "auctions-periodic" ? "periodic" : "auction";
  if (c === "request-for-quotes") return "rfq";
  return null;
}

const VENUE_NAME = {
  "cboe-europe": "Cboe Europe", euronext: "Euronext", turquoise: "Turquoise (LSEG)", aquis: "Aquis", equiduct: "Equiduct",
  "instinet-blockmatch": "Instinet BlockMatch", "virtu-posit": "Virtu POSIT", liquidnet: "Liquidnet", "sigma-x-mtf": "SIGMA X MTF (Goldman Sachs)",
  "nasdaq-omx": "Nasdaq Nordic", xetra: "Xetra (Deutsche Börse)", "bolsa-de-madrid": "Bolsa de Madrid", "lse-group": "London Stock Exchange",
  "wiener-borse": "Wiener Börse", "six-swiss-exchange": "SIX Swiss Exchange",
};
// Primary (listing) exchanges vs the MTFs and dark venues that compete with them.
const PRIMARY = new Set(["euronext", "xetra", "bolsa-de-madrid", "lse-group", "wiener-borse", "six-swiss-exchange", "nasdaq-omx"]);
const MARKET_NAME = {
  london: "London", "frankfurt-xetr": "Germany (Xetra)", "frankfurt-boerse": "Germany (Börse Frankfurt)", paris: "Paris", amsterdam: "Amsterdam",
  brussels: "Brussels", lisbon: "Lisbon", dublin: "Dublin", milan: "Milan", madrid: "Madrid", zurich: "Switzerland", stockholm: "Stockholm",
  copenhagen: "Copenhagen", helsinki: "Helsinki", oslo: "Oslo", vienna: "Vienna", warsaw: "Warsaw", prague: "Prague", budapest: "Budapest",
  "cboe-listings-uk": "Cboe UK listings",
};
const titleCase = s => String(s || "").split("-").filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join(" ");
export const venueName = v => VENUE_NAME[v] || titleCase(v);
export const marketName = m => MARKET_NAME[m] || titleCase(m);
export const isPrimaryVenue = v => PRIMARY.has(v);

/** CSV text -> rows. Rows that do not parse (bad numbers, unknown book type) are dropped. */
export function parseEuVenueCsv(text) {
  const lines = String(text || "").replace(/\r/g, "").split("\n").filter(Boolean);
  if (!lines.length) return [];
  const head = lines[0].split(",").map(h => h.trim().toLowerCase());
  const ix = k => head.indexOf(k);
  const I = { date: ix("daterange"), market: ix("market"), venue: ix("venue"), cat: ix("category"), sub: ix("subcategory"), notional: ix("notional"), trades: ix("trade_count"), volume: ix("volume") };
  if (Object.values(I).some(i => i < 0)) throw new Error("Unexpected Cboe Europe columns: " + lines[0].slice(0, 120));
  const out = [];
  for (const line of lines.slice(1)) {
    const c = line.split(",");
    const bucket = euBucket(c[I.cat], c[I.sub]);
    const notional = Number(c[I.notional]);
    if (!bucket || !Number.isFinite(notional) || notional < 0) continue;
    out.push({ date: c[I.date], market: c[I.market], venue: c[I.venue], bucket, notional, trades: Number(c[I.trades]) || 0, volume: Number(c[I.volume]) || 0 });
  }
  return out;
}

const emptyBuckets = () => Object.fromEntries(EU_BUCKETS.map(b => [b, 0]));
const r2 = x => Math.round(x * 100) / 100;

/** One day's rows -> compact summary (EUR notional). Returns null when there is nothing to summarise. */
export function summarizeEuDay(rows, date) {
  const day = rows.filter(r => !date || r.date === date);
  if (!day.length) return null;
  const tot = emptyBuckets(), venues = new Map(), markets = new Map();
  let trades = 0;
  for (const r of day) {
    tot[r.bucket] += r.notional; trades += r.trades;
    const v = venues.get(r.venue) || { venue: r.venue, ...emptyBuckets(), total: 0, trades: 0 };
    v[r.bucket] += r.notional; v.total += r.notional; v.trades += r.trades; venues.set(r.venue, v);
    const m = markets.get(r.market) || { market: r.market, ...emptyBuckets(), total: 0, venues: {} };
    m[r.bucket] += r.notional; m.total += r.notional; m.venues[r.venue] = (m.venues[r.venue] || 0) + r.notional; markets.set(r.market, m);
  }
  const total = EU_BUCKETS.reduce((s, b) => s + tot[b], 0);
  if (!(total > 0)) return null;
  const round = o => { for (const b of [...EU_BUCKETS, "total"]) if (o[b] !== undefined) o[b] = Math.round(o[b]); return o; };
  return {
    date: date || day[0].date,
    total: Math.round(total), trades,
    buckets: round({ ...tot }),
    venues: [...venues.values()].map(round).sort((a, b) => b.total - a.total),
    markets: [...markets.values()].map(m => {
      const top = Object.entries(m.venues).sort((a, b) => b[1] - a[1]);
      const primary = top.find(([v]) => PRIMARY.has(v));
      return { ...round({ ...m, venues: undefined }), venues: undefined, primary: primary ? primary[0] : null, primaryShare: primary ? r2(primary[1] / m.total * 100) : null };
    }).map(({ venues, ...m }) => m).sort((a, b) => b.total - a.total),
  };
}

const pctOf = (x, t) => (t > 0 ? r2(x / t * 100) : null);

/** Stored day summaries (oldest first) -> the payload the board renders. */
export function euBoard(days) {
  const list = (days || []).filter(d => d && d.total > 0).sort((a, b) => a.date.localeCompare(b.date));
  if (!list.length) return null;
  const last = list[list.length - 1];
  const window = list.slice(-20);
  const sum = window.reduce((s, d) => s + d.total, 0);
  const avgShare = {}; // venue -> 20-day share of notional
  for (const d of window) for (const v of d.venues) avgShare[v.venue] = (avgShare[v.venue] || 0) + v.total;
  const shares = b => Object.fromEntries(EU_BUCKETS.map(k => [k, pctOf(b[k], b.total ?? EU_BUCKETS.reduce((s, x) => s + b[x], 0))]));
  return {
    date: last.date,
    total: last.total,
    trades: last.trades,
    mix: shares({ ...last.buckets, total: last.total }),
    mix20: shares(window.reduce((acc, d) => { for (const k of EU_BUCKETS) acc[k] += d.buckets[k]; acc.total += d.total; return acc; }, { ...emptyBuckets(), total: 0 })),
    series: list.map(d => ({ date: d.date, total: d.total, ...Object.fromEntries(EU_BUCKETS.map(k => [k, pctOf(d.buckets[k], d.total)])) })),
    venues: last.venues.map(v => ({
      venue: v.venue, name: venueName(v.venue), primary: PRIMARY.has(v.venue), total: v.total, trades: v.trades,
      share: pctOf(v.total, last.total), share20: pctOf(avgShare[v.venue] || 0, sum),
      mix: Object.fromEntries(EU_BUCKETS.map(k => [k, pctOf(v[k], v.total)])),
      avgTrade: v.trades > 0 ? Math.round(v.total / v.trades) : null,
    })),
    markets: last.markets.map(m => ({
      market: m.market, name: marketName(m.market), total: m.total,
      mix: Object.fromEntries(EU_BUCKETS.map(k => [k, pctOf(m[k], m.total)])),
      primary: m.primary ? venueName(m.primary) : null, primaryShare: m.primaryShare,
    })),
    daysStored: list.length,
  };
}
