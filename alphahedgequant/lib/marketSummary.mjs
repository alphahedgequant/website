// Public country market pages (/markets/<country>): slugs and a summary of the tracked large caps.
// Rows come from the international screener pipeline (Yahoo daily bars, technicals and fundamentals computed by AHQ).
// Pure functions only.

export const MARKET_SLUGS = {
  japan: "JP", "hong-kong": "HK", china: "CN", "united-kingdom": "UK", germany: "DE", france: "FR",
  canada: "CA", australia: "AU", "south-korea": "KR", taiwan: "TW",
  switzerland: "CH", netherlands: "NL", spain: "ES", italy: "IT", sweden: "SE", brazil: "BR", mexico: "MX",
  singapore: "SG", indonesia: "ID", malaysia: "MY", "saudi-arabia": "SA", "south-africa": "ZA", "united-states": "US",
};
export const SLUG_OF = Object.fromEntries(Object.entries(MARKET_SLUGS).map(([s, m]) => [m, s]));
// How each market's headline index is usually written.
export const INDEX_TITLE = { "NIKKEI 225": "Nikkei 225", "HANG SENG": "Hang Seng", HSCEI: "HSCEI", "SSE COMPOSITE": "SSE Composite", "CSI 300": "CSI 300", "SZSE COMPONENT": "SZSE Component",
  "FTSE 100": "FTSE 100", "FTSE 250": "FTSE 250", DAX: "DAX", MDAX: "MDAX", "CAC 40": "CAC 40", "S&P/TSX COMPOSITE": "S&P/TSX Composite", "S&P/ASX 200": "S&P/ASX 200",
  "ALL ORDINARIES": "All Ordinaries", KOSPI: "KOSPI", KOSDAQ: "KOSDAQ", TAIEX: "TAIEX",
  "OMX STOCKHOLM 30": "OMX Stockholm 30", IBOVESPA: "Ibovespa", "STRAITS TIMES INDEX": "Straits Times Index", "IDX COMPOSITE": "IDX Composite",
  "FTSE BURSA MALAYSIA KLCI": "FTSE Bursa Malaysia KLCI", "TADAWUL ALL SHARE": "Tadawul All Share", "FTSE/JSE ALL SHARE": "FTSE/JSE All Share", "FTSE/JSE TOP 40": "FTSE/JSE Top 40",
  "S&P 500": "S&P 500", "NASDAQ COMPOSITE": "Nasdaq Composite", "DOW JONES": "Dow Jones" };
export const indexTitle = l => INDEX_TITLE[l] || l;
// Region for the hub, and the order inside it (rough trading day, east to west).
export const MARKET_REGIONS = {
  "Asia-Pacific": ["JP", "KR", "TW", "AU", "HK", "CN", "SG", "MY", "ID"],
  Europe: ["DE", "FR", "UK", "CH", "NL", "IT", "ES", "SE"],
  "Middle East and Africa": ["SA", "ZA"],
  Americas: ["US", "CA", "BR", "MX"],
};
// Name used in headings and titles ("Japan stock market today").
export const MARKET_TITLE = { JP: "Japan", HK: "Hong Kong", CN: "China", UK: "UK", DE: "Germany", FR: "France", CA: "Canada", AU: "Australia", KR: "South Korea", TW: "Taiwan",
  CH: "Switzerland", NL: "Netherlands", ES: "Spain", IT: "Italy", SE: "Sweden", BR: "Brazil", MX: "Mexico", SG: "Singapore", ID: "Indonesia", MY: "Malaysia", SA: "Saudi Arabia", ZA: "South Africa", US: "US" };

const num = x => (typeof x === "number" && Number.isFinite(x) ? x : null);
const r2 = x => (x === null ? null : Math.round(x * 100) / 100);
const median = xs => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const pick = r => ({
  symbol: r.symbol, name: r.name, sector: r.sector || null, price: num(r.price), changePct: num(r.changePct), currency: r.currency || null,
  marketCap: num(r.marketCap), pe: num(r.pe), perfYtd: num(r.perfYtd), perfMonth: num(r.perfMonth), relVolume: num(r.relVolume),
  high52w: num(r.high52w), low52w: num(r.low52w),
});

/** Screener rows -> what a country page shows. Returns null when there are too few priced rows to say anything. */
export function summarizeMarket(rows) {
  const xs = (rows || []).filter(r => r && num(r.price) !== null && num(r.changePct) !== null);
  if (xs.length < 5) return null;
  const up = xs.filter(r => r.changePct > 0).length, down = xs.filter(r => r.changePct < 0).length;
  const capped = xs.filter(r => num(r.marketCap) > 0);
  const capTotal = capped.reduce((a, r) => a + r.marketCap, 0);
  const capWeighted = capped.length >= Math.ceil(xs.length / 2) && capTotal > 0 ? r2(capped.reduce((a, r) => a + r.changePct * r.marketCap, 0) / capTotal) : null;
  const bySector = new Map();
  for (const r of xs) {
    if (!r.sector) continue;
    const g = bySector.get(r.sector) || { sector: r.sector, n: 0, sum: 0, cap: 0 };
    g.n++; g.sum += r.changePct; g.cap += num(r.marketCap) || 0; bySector.set(r.sector, g);
  }
  const sectors = [...bySector.values()].filter(g => g.n >= 2).map(g => ({ sector: g.sector, stocks: g.n, avgChangePct: r2(g.sum / g.n), marketCap: g.cap || null }))
    .sort((a, b) => b.avgChangePct - a.avgChangePct);
  const near = xs.filter(r => num(r.high52w) > 0 && r.price >= r.high52w * 0.98).length;
  const above200 = xs.filter(r => num(r.sma200) > 0);
  const pes = xs.map(r => num(r.pe)).filter(x => x !== null && x > 0 && x < 300);
  const byChange = [...xs].sort((a, b) => b.changePct - a.changePct);
  return {
    stocks: xs.length, up, down, flat: xs.length - up - down,
    avgChangePct: r2(xs.reduce((a, r) => a + r.changePct, 0) / xs.length),
    capWeightedChangePct: capWeighted,
    nearHigh: near,
    aboveSma200Pct: above200.length >= 5 ? Math.round(above200.filter(r => r.price > r.sma200).length / above200.length * 100) : null,
    medianPe: pes.length >= 5 ? r2(median(pes)) : null,
    gainers: byChange.slice(0, 5).filter(r => r.changePct > 0).map(pick),
    losers: byChange.slice(-5).reverse().filter(r => r.changePct < 0).map(pick),
    active: [...xs].filter(r => num(r.relVolume) !== null).sort((a, b) => b.relVolume - a.relVolume).slice(0, 5).map(pick),
    sectors,
    largest: [...xs].sort((a, b) => (num(b.marketCap) || 0) - (num(a.marketCap) || 0)).slice(0, 20).map(pick),
    ytdLeaders: [...xs].filter(r => num(r.perfYtd) !== null).sort((a, b) => b.perfYtd - a.perfYtd).slice(0, 5).map(pick),
  };
}

/** One sentence for the page description and the share card, only from numbers that exist. */
export function marketHeadline(name, s, indexName, idx) {
  if (!s) return null;
  const parts = [];
  if (idx && num(idx.changePct) !== null) parts.push(`${indexTitle(indexName)} ${idx.changePct >= 0 ? "up" : "down"} ${Math.abs(idx.changePct).toFixed(2)}%`);
  parts.push(`${s.up} of ${s.stocks} large caps rising`);
  if (s.gainers[0]) parts.push(`${s.gainers[0].name} leads (+${s.gainers[0].changePct.toFixed(1)}%)`);
  return `${name} stock market: ${parts.join(", ")}.`;
}
