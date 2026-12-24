// Fundamentals for the Japan / Hong Kong / China / UK screener from Yahoo Finance reported financials
// (fundamentals-timeseries). Ratios are computed by AHQ. Pure functions only.
// Statements can be in a different currency from the share price (many HK stocks report in CNY, some UK
// stocks in USD), so the price is converted to the reporting currency before any per-share ratio.

// Field names that Yahoo fills for Tokyo, Hong Kong, Shanghai/Shenzhen and London listings (checked Dec 2026:
// TotalRevenue, DilutedEPS and EBITDA are empty there; OperatingRevenue and NormalizedEBITDA are filled).
export const ANNUAL = ["OperatingRevenue", "GrossProfit", "OperatingIncome", "NormalizedEBITDA", "EBIT", "InterestExpense", "NetIncomeCommonStockholders",
  "StockholdersEquity", "TotalAssets", "TotalDebt", "CashAndCashEquivalents", "CurrentAssets", "CurrentLiabilities", "OrdinarySharesNumber"];
export const TRAILING = ["OperatingRevenue", "NetIncomeCommonStockholders", "OperatingIncome", "GrossProfit"];
export const fundamentalsTypes = () => [...ANNUAL.map(t => "annual" + t), ...TRAILING.map(t => "trailing" + t), "quarterlyOrdinarySharesNumber"].join(",");

/** Yahoo timeseries JSON -> {currency, fy, annual:{Type:[{date,value}] oldest first}, trailing:{Type:value}} */
export function parseTimeseries(json) {
  const res = json?.timeseries?.result || [];
  const annual = {}, trailing = {};
  let currency = null, fy = null;
  for (const x of res) {
    const type = x?.meta?.type?.[0];
    if (!type) continue;
    const pts = (x[type] || []).filter(p => p && p.reportedValue && Number.isFinite(p.reportedValue.raw))
      .map(p => ({ date: p.asOfDate, value: p.reportedValue.raw, ccy: p.currencyCode || null }))
      .sort((a, b) => a.date.localeCompare(b.date));
    if (!pts.length) continue;
    if (type.startsWith("annual")) {
      annual[type.slice(6)] = pts.map(({ date, value }) => ({ date, value }));
      if (type === "annualOperatingRevenue" || (!currency && type !== "annualOrdinarySharesNumber")) currency = pts[pts.length - 1].ccy || currency;
      if (type === "annualOperatingRevenue" || !fy) fy = pts[pts.length - 1].date;
    } else if (type.startsWith("trailing")) {
      trailing[type.slice(8)] = pts[pts.length - 1].value;
    }
  }
  // Buybacks and share issues since the year end: use the latest quarter's count. A jump of a third or more is a split or a
  // merger that the accounts beside it may not reflect yet, so then the year-end count stays.
  const q = (res.find(x => x?.meta?.type?.[0] === "quarterlyOrdinarySharesNumber")?.quarterlyOrdinarySharesNumber || []).filter(p => p && p.reportedValue && Number.isFinite(p.reportedValue.raw)).sort((a, b) => a.asOfDate.localeCompare(b.asOfDate)).at(-1);
  const yearEnd = annual.OrdinarySharesNumber?.at(-1);
  const sharesNow = q && yearEnd && q.asOfDate > yearEnd.date && q.reportedValue.raw / yearEnd.value > 0.75 && q.reportedValue.raw / yearEnd.value < 1.33 ? { date: q.asOfDate, value: q.reportedValue.raw } : null;
  return { currency, fy, annual, trailing, sharesNow };
}

const last = (a, k) => { const s = a[k]; return s && s.length ? s[s.length - 1].value : null; };
const prev = (a, k) => { const s = a[k]; return s && s.length > 1 ? s[s.length - 2].value : null; };
const r2 = x => (x === null || !Number.isFinite(x) ? null : Math.round(x * 100) / 100);
const ratio = (a, b) => (a !== null && b !== null && b !== 0 ? a / b : null);
const pct = (a, b) => { const x = ratio(a, b); return x === null ? null : r2(x * 100); };
const growth = (now, before) => (now !== null && before !== null && before > 0 ? r2((now / before - 1) * 100) : null);

/** Price in the quote currency -> major units (London quotes in pence: GBp / GBX). */
export function majorUnits(price, quoteCurrency) {
  if (!(price > 0)) return { price: null, currency: quoteCurrency || null };
  if (quoteCurrency === "GBp" || quoteCurrency === "GBX") return { price: price / 100, currency: "GBP" };
  if (quoteCurrency === "ZAc" || quoteCurrency === "ILA") return { price: price / 100, currency: quoteCurrency === "ZAc" ? "ZAR" : "ILS" };
  return { price, currency: quoteCurrency || null };
}

/**
 * Stored statements + today's price -> screener fields.
 * fx(from, to) returns the rate (1 unit of `from` in `to`) or null; usdRate is 1 unit of the quote currency in USD.
 */
export function deriveFundamentals(st, { price, quoteCurrency, fx, units = x => x }) {
  if (!st || !st.annual) return null;
  const A = st.annual, T = st.trailing || {};
  const q = majorUnits(price, quoteCurrency);
  const fin = st.currency || q.currency;
  const toFin = q.currency && fin && q.currency !== fin ? fx(q.currency, fin) : 1;
  const priceFin = q.price !== null && toFin ? q.price * toFin : null;
  const toUsd = q.currency === "USD" ? 1 : q.currency ? fx(q.currency, "USD") : null;

  // units(): reported shares -> traded units (bundled units, splits not yet restated); identity for most stocks.
  const shares = units(st.sharesNow?.value ?? last(A, "OrdinarySharesNumber"));
  const revenue = T.OperatingRevenue ?? last(A, "OperatingRevenue");
  const net = T.NetIncomeCommonStockholders ?? last(A, "NetIncomeCommonStockholders");
  const eps = net !== null && shares > 0 ? net / shares : null;
  const ebitda = last(A, "NormalizedEBITDA");
  const opInc = T.OperatingIncome ?? last(A, "OperatingIncome");
  const gross = T.GrossProfit ?? last(A, "GrossProfit");
  const equity = last(A, "StockholdersEquity"), assets = last(A, "TotalAssets");
  const debt = last(A, "TotalDebt"), cash = last(A, "CashAndCashEquivalents");
  const ttm = T.OperatingRevenue !== undefined && T.OperatingRevenue !== null;
  // Annual EPS series (net income / shares at each fiscal year end) for EPS growth.
  const shareAt = new Map((A.OrdinarySharesNumber || []).map(p => [p.date, p.value]));
  const epsSeries = (A.NetIncomeCommonStockholders || []).filter(p => shareAt.get(p.date) > 0).map(p => p.value / shareAt.get(p.date));
  const capFin = priceFin !== null && shares > 0 ? priceFin * shares : null;
  const capLocal = q.price !== null && shares > 0 ? q.price * shares : null;
  const posEq = equity > 0 ? equity : null;
  const ev = capFin !== null && debt !== null ? capFin + debt - (cash || 0) : null; // no reported debt figure is not the same as no debt
  const ebit = last(A, "EBIT"), intExp = last(A, "InterestExpense");
  const revSeries = A.OperatingRevenue || [];
  const cagr3 = revSeries.length >= 4 && revSeries[revSeries.length - 4].value > 0 && revSeries[revSeries.length - 1].value > 0
    ? r2((Math.pow(revSeries[revSeries.length - 1].value / revSeries[revSeries.length - 4].value, 1 / 3) - 1) * 100) : null;

  const out = {
    marketCap: capLocal !== null && toUsd ? Math.round(capLocal * toUsd) : null,
    marketCapLocal: capLocal !== null ? Math.round(capLocal) : null,
    pe: priceFin !== null && eps > 0 ? r2(priceFin / eps) : null,
    pb: capFin !== null && posEq ? r2(capFin / posEq) : null,
    ps: capFin !== null && revenue > 0 ? r2(capFin / revenue) : null,
    evEbitda: ev !== null && ebitda > 0 ? r2(ev / ebitda) : null,
    roe: posEq && net !== null ? pct(net, posEq) : null,
    roa: assets > 0 && net !== null ? pct(net, assets) : null,
    grossMargin: revenue > 0 && gross !== null ? pct(gross, revenue) : null,
    operatingMargin: revenue > 0 && opInc !== null ? pct(opInc, revenue) : null,
    netMargin: revenue > 0 && net !== null ? pct(net, revenue) : null,
    debtEquity: posEq && debt !== null ? r2(debt / posEq) : null,
    currentRatio: r2(ratio(last(A, "CurrentAssets"), last(A, "CurrentLiabilities"))),
    interestCoverage: ebit !== null && intExp > 0 ? r2(ebit / intExp) : null,
    revenueGrowth: growth(last(A, "OperatingRevenue"), prev(A, "OperatingRevenue")),
    netProfitGrowth: growth(last(A, "NetIncomeCommonStockholders"), prev(A, "NetIncomeCommonStockholders")),
    earningsGrowth: epsSeries.length > 1 ? growth(epsSeries[epsSeries.length - 1], epsSeries[epsSeries.length - 2]) : null,
    revenueCagr3y: cagr3,
    eps: eps === null ? null : Math.round(eps * 10000) / 10000,
    reportingCurrency: fin || null,
    latestAnnualPeriod: st.fy || null,
  };
  const label = `AHQ derived from reported financials (Yahoo Finance; FY to ${st.fy || "n/a"}, ${ttm ? "trailing 12 months where reported" : "latest fiscal year"}${fin && q.currency && fin !== q.currency ? `; statements in ${fin}, price converted` : ""})`;
  for (const k of ["pe", "pb", "ps", "evEbitda"]) if (out[k] !== null) out[k + "Source"] = label;
  if (out.marketCap !== null) out.marketCapSource = `Price × ${Math.round(shares).toLocaleString("en-US")} shares (latest reported), in USD; ${q.currency} ${Math.round(capLocal).toLocaleString("en-US")}`;
  return out;
}
