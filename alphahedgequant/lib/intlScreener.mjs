// Screeners for Japan, Hong Kong, China (A-shares) and the UK from Yahoo daily bars (1 year).
// Everything except name/sector/industry is computed here from the price history; fields Yahoo's chart
// endpoint does not carry (market cap, P/E, ...) stay null rather than being estimated.

export const SCREENER_MARKETS = {
  JP: { name: "Japan", label: "Japan · Tokyo (TSE)", country: "Japan", currency: "¥",
    indices: [["^N225", "NIKKEI 225"]],
    priceBuckets: ["Any", "Under ¥1,000", "¥1,000 to ¥5,000", "¥5,000 to ¥20,000", "Over ¥20,000"],
    symbols: ["7203.T", "6758.T", "8306.T", "6861.T", "9984.T", "9983.T", "6098.T", "8035.T", "4063.T", "9432.T", "8316.T", "7974.T",
      "6501.T", "8058.T", "8001.T", "4568.T", "6367.T", "7267.T", "9433.T", "4502.T", "8766.T", "6902.T", "7741.T", "6981.T", "6954.T",
      "4519.T", "8031.T", "6594.T", "6273.T", "4661.T", "8411.T", "7011.T", "6702.T", "6503.T", "2914.T", "3382.T", "4901.T", "6146.T",
      "6857.T", "7751.T", "5108.T", "8053.T", "8002.T", "9434.T", "4543.T", "6723.T", "7269.T", "5401.T", "9020.T", "8801.T", "8591.T",
      "4452.T", "6178.T", "8725.T", "4503.T", "6326.T", "1925.T", "6752.T", "7733.T", "6301.T"] },
  HK: { name: "Hong Kong", label: "Hong Kong · HKEX", country: "Hong Kong", currency: "HK$",
    indices: [["^HSI", "HANG SENG"], ["^HSCE", "HSCEI"]],
    priceBuckets: ["Any", "Under HK$10", "HK$10 to HK$50", "HK$50 to HK$200", "Over HK$200"],
    symbols: ["0700.HK", "9988.HK", "0005.HK", "1299.HK", "3690.HK", "0939.HK", "1398.HK", "3988.HK", "0941.HK", "2318.HK", "1810.HK",
      "9618.HK", "9999.HK", "1211.HK", "0388.HK", "0883.HK", "0857.HK", "0386.HK", "2628.HK", "0016.HK", "0001.HK", "0002.HK", "0003.HK",
      "0006.HK", "0012.HK", "0027.HK", "1928.HK", "0066.HK", "0823.HK", "1113.HK", "2388.HK", "0688.HK", "1109.HK", "2020.HK", "2331.HK",
      "0291.HK", "1088.HK", "0267.HK", "2319.HK", "0175.HK", "9633.HK", "9961.HK", "9888.HK", "1024.HK", "2269.HK", "0669.HK", "0981.HK",
      "2382.HK", "0762.HK", "0728.HK", "1093.HK", "2899.HK", "1378.HK", "9868.HK", "2015.HK", "0241.HK", "1876.HK", "0868.HK", "0101.HK"] },
  CN: { name: "China", label: "China · Shanghai / Shenzhen (A-shares)", country: "China", currency: "CN¥",
    indices: [["000001.SS", "SSE COMPOSITE"], ["000300.SS", "CSI 300"], ["399001.SZ", "SZSE COMPONENT"]],
    priceBuckets: ["Any", "Under ¥10", "¥10 to ¥50", "¥50 to ¥200", "Over ¥200"],
    symbols: ["600519.SS", "300750.SZ", "601318.SS", "600036.SS", "000858.SZ", "601398.SS", "601288.SS", "601939.SS", "601988.SS",
      "600900.SS", "601857.SS", "600028.SS", "601088.SS", "600276.SS", "000333.SZ", "000651.SZ", "002594.SZ", "601012.SS", "600030.SS",
      "601166.SS", "600887.SS", "300059.SZ", "002415.SZ", "601899.SS", "600309.SS", "000568.SZ", "600809.SS", "002475.SZ", "300760.SZ",
      "600031.SS", "601328.SS", "600000.SS", "601601.SS", "601628.SS", "000001.SZ", "600104.SS", "601668.SS", "601390.SS", "600585.SS",
      "002714.SZ", "300124.SZ", "688981.SS", "603259.SS", "600050.SS", "601728.SS", "600941.SS", "002352.SZ", "300274.SZ", "600438.SS",
      "601138.SS", "000725.SZ", "600690.SS", "601919.SS", "688111.SS", "300015.SZ"] },
  UK: { name: "United Kingdom", label: "UK · London (LSE)", country: "UK", currency: "p",
    indices: [["^FTSE", "FTSE 100"], ["^FTMC", "FTSE 250"]],
    priceBuckets: ["Any", "Under 100p", "100p to 500p", "500p to 2,000p", "Over 2,000p"],
    symbols: ["AZN.L", "SHEL.L", "HSBA.L", "ULVR.L", "BP.L", "RIO.L", "GSK.L", "REL.L", "DGE.L", "BATS.L", "LSEG.L", "GLEN.L", "NG.L",
      "AAL.L", "LLOY.L", "BARC.L", "RR.L", "CPG.L", "BA.L", "HLN.L", "PRU.L", "VOD.L", "TSCO.L", "NWG.L", "EXPN.L", "SSE.L", "III.L",
      "IMB.L", "STAN.L", "LGEN.L", "AV.L", "BT-A.L", "SGE.L", "RKT.L", "ANTO.L", "IHG.L", "WPP.L", "BNZL.L", "HLMA.L", "SMIN.L", "ABF.L",
      "AUTO.L", "SN.L", "KGF.L", "SBRY.L", "MKS.L", "NXT.L", "PSON.L", "ITRK.L", "IAG.L", "CNA.L", "UU.L", "SVT.L", "LAND.L", "SGRO.L",
      "BKG.L", "FRES.L", "ADM.L", "INF.L", "WEIR.L"] },
};

const num = v => (typeof v === "number" && Number.isFinite(v) ? v : null);
const round = (v, d = 2) => (v == null ? null : Math.round(v * 10 ** d) / 10 ** d);

/** Clean daily bars from a Yahoo chart payload (drops null rows and an intraday-duplicate last bar). */
export function barsFromChart(payload) {
  const r = payload?.chart?.result?.[0];
  if (!r) return null;
  const ts = r.timestamp || [], q = r.indicators?.quote?.[0] || {};
  const bars = [];
  for (let i = 0; i < ts.length; i++) {
    const c = num(q.close?.[i]);
    if (!(c > 0)) continue;
    bars.push({ t: ts[i] * 1000, open: num(q.open?.[i]), high: num(q.high?.[i]), low: num(q.low?.[i]), close: c, volume: num(q.volume?.[i]) });
  }
  return { meta: r.meta || {}, bars };
}

const sma = (arr, n) => (arr.length >= n ? arr.slice(-n).reduce((a, b) => a + b, 0) / n : null);
function rsi14(closes) {
  if (closes.length < 15) return null;
  let g = 0, l = 0;
  for (let i = 1; i <= 14; i++) { const d = closes[i] - closes[i - 1]; if (d > 0) g += d; else l -= d; }
  g /= 14; l /= 14;
  for (let i = 15; i < closes.length; i++) { const d = closes[i] - closes[i - 1]; g = (g * 13 + Math.max(d, 0)) / 14; l = (l * 13 + Math.max(-d, 0)) / 14; }
  return l === 0 ? 100 : 100 - 100 / (1 + g / l);
}
const retOver = (closes, n) => (closes.length > n ? (closes.at(-1) / closes.at(-1 - n) - 1) * 100 : null);

/** One screener row from a Yahoo chart payload (range 1y, interval 1d). */
export function screenerRow(symbol, payload, { nowMs = Date.now(), country = null } = {}) {
  const parsed = barsFromChart(payload);
  if (!parsed || parsed.bars.length < 2) return null;
  const { meta, bars } = parsed;
  const price = num(meta.regularMarketPrice) ?? bars.at(-1).close;
  const asOf = num(meta.regularMarketTime) ? meta.regularMarketTime * 1000 : bars.at(-1).t;
  if (!(price > 0) || nowMs - asOf > 10 * 86400000) return null; // suspended / delisted
  // Previous close = last completed daily bar before the latest session.
  const dayOf = ms => new Date(ms + (meta.gmtoffset || 0) * 1000).toISOString().slice(0, 10);
  const lastDay = dayOf(asOf);
  const prior = [...bars].reverse().find(b => dayOf(b.t) < lastDay);
  const prevClose = prior?.close ?? null;
  const closes = bars.map(b => b.close);
  if (dayOf(bars.at(-1).t) === lastDay) closes[closes.length - 1] = price; else closes.push(price);
  const vols = bars.map(b => b.volume).filter(v => v > 0);
  const year = bars.filter(b => b.t >= asOf - 365 * 86400000);
  const high52w = Math.max(...year.map(b => b.high ?? b.close), price), low52w = Math.min(...year.map(b => b.low ?? b.close), price);
  // 1-year return by calendar date (trading-day counts differ by market holidays): last close on or before a year ago.
  const yearAgo = asOf - 365 * 86400000;
  const yearBase = bars[0].t <= yearAgo + 3 * 86400000 ? [...bars].reverse().find(b => b.t <= yearAgo + 86400000)?.close ?? null : null;
  const ytdBase = (() => { const y = new Date(asOf).getUTCFullYear(); const b = [...bars].reverse().find(x => new Date(x.t).getUTCFullYear() < y); return b?.close ?? null; })();
  const rets = closes.slice(-21).map((c, i, a) => (i ? Math.log(c / a[i - 1]) : null)).filter(v => v != null);
  const mean = rets.reduce((a, b) => a + b, 0) / (rets.length || 1);
  const vol20 = rets.length >= 10 ? Math.sqrt(rets.reduce((a, b) => a + (b - mean) ** 2, 0) / (rets.length - 1)) * Math.sqrt(252) * 100 : null;
  const sma50 = sma(closes, 50), sma200 = sma(closes, 200);
  const avgVol20 = vols.length >= 5 ? sma(vols.slice(-21, -1).length ? vols.slice(-21, -1) : vols, Math.min(20, vols.slice(-21, -1).length || vols.length)) : null;
  const volume = num(meta.regularMarketVolume) ?? bars.at(-1).volume;
  return {
    symbol, name: typeof meta.longName === "string" ? meta.longName : meta.shortName || symbol, country,
    exchange: meta.fullExchangeName || meta.exchangeName || null, currency: meta.currency || null,
    sector: null, industry: null,
    price: round(price, 3), prevClose: round(prevClose, 3),
    change: prevClose ? round(price - prevClose, 3) : null, changePct: prevClose ? round((price / prevClose - 1) * 100) : null,
    open: num(meta.regularMarketOpen) ?? bars.at(-1).open, high: num(meta.regularMarketDayHigh) ?? bars.at(-1).high, low: num(meta.regularMarketDayLow) ?? bars.at(-1).low,
    volume, avgVolume20: avgVol20 ? Math.round(avgVol20) : null, relVolume: avgVol20 && volume ? round(volume / avgVol20) : null,
    high52w: round(high52w, 3), low52w: round(low52w, 3),
    sma50: round(sma50, 3), sma200: round(sma200, 3),
    distSma50: sma50 ? round((price / sma50 - 1) * 100) : null, distSma200: sma200 ? round((price / sma200 - 1) * 100) : null,
    perfWeek: round(retOver(closes, 5)), perfMonth: round(retOver(closes, 21)), perfQuarter: round(retOver(closes, 63)),
    perfHalf: round(retOver(closes, 126)), perfYtd: ytdBase ? round((price / ytdBase - 1) * 100) : null, perfYear: yearBase ? round((price / yearBase - 1) * 100) : null,
    rsi14: round(rsi14(closes), 1), volatility20: round(vol20, 1),
    marketCap: null, pe: null, pb: null, dividend: null, beta: null,
    priceAsOf: new Date(asOf).toISOString(), priceSource: "Yahoo Finance chart (delayed, not a live exchange feed)", src: "yahoo",
  };
}

/** Index level row for the strip above the screener. */
export function indexRow(payload) {
  const p = barsFromChart(payload);
  if (!p) return null;
  const price = num(p.meta.regularMarketPrice);
  if (!(price > 0)) return null;
  const asOf = num(p.meta.regularMarketTime) ? p.meta.regularMarketTime * 1000 : p.bars.at(-1)?.t;
  const dayOf = ms => new Date(ms + (p.meta.gmtoffset || 0) * 1000).toISOString().slice(0, 10);
  const prior = [...p.bars].reverse().find(b => dayOf(b.t) < dayOf(asOf));
  // Some indices (CSI 300) come with a single daily bar; then use Yahoo's own session change.
  const dayChg = num(p.meta.fulldayChange) ?? num(p.meta.regularMarketChange);
  const prev = prior?.close ?? (dayChg != null && price - dayChg > 0 ? round(price - dayChg) : null);
  return { value: price, prevClose: prev, change: prev ? round(price - prev) : null, changePct: prev ? round((price / prev - 1) * 100) : null, priceAsOf: new Date(asOf).toISOString() };
}
