// Key ratios computed by scripts/data/ratios.py (ahq.ratios.v1) — labels, methods, formatting and
// price-based valuation. Pure functions; tested in tests/ratios.test.mjs.

export const RATIO_DEFS = {
  revenueTTM: { label: "Revenue (TTM)", kind: "cr", method: "Sum of the latest four reported quarters (or the latest FY)" },
  netProfitTTM: { label: "Net profit (TTM)", kind: "cr", method: "Sum of the latest four reported quarters (or the latest FY)" },
  epsTTM: { label: "EPS (TTM)", kind: "inr", method: "Sum of reported basic EPS for the latest four quarters (as reported, not split-adjusted)" },
  ebitdaTTM: { label: "EBITDA (TTM)", kind: "cr", method: "Profit before tax + finance costs + depreciation" },
  revenueGrowthTTMPct: { label: "Revenue growth (TTM)", kind: "pct", signed: true, method: "TTM revenue vs the four quarters before" },
  netProfitGrowthTTMPct: { label: "Profit growth (TTM)", kind: "pct", signed: true, method: "TTM net profit vs the four quarters before; blank if the base was a loss" },
  epsGrowthTTMPct: { label: "EPS growth (TTM)", kind: "pct", signed: true, method: "TTM EPS vs the four quarters before (as reported)" },
  revenueQYoYPct: { label: "Revenue growth (quarter YoY)", kind: "pct", signed: true, method: "Latest quarter vs the same quarter a year earlier" },
  netProfitQYoYPct: { label: "Profit growth (quarter YoY)", kind: "pct", signed: true, method: "Latest quarter vs the same quarter a year earlier; blank if the base was a loss" },
  revenueCagr3yPct: { label: "Revenue CAGR (3y)", kind: "pct", signed: true, method: "Latest FY vs the FY three years earlier" },
  netProfitCagr3yPct: { label: "Profit CAGR (3y)", kind: "pct", signed: true, method: "Latest FY vs the FY three years earlier; blank if either year was a loss" },
  netMarginPct: { label: "Net margin", kind: "pct", method: "TTM net profit / TTM revenue" },
  operatingMarginPct: { label: "Operating margin", kind: "pct", method: "(Profit before tax + finance costs − other income) / revenue, TTM" },
  ebitdaMarginPct: { label: "EBITDA margin", kind: "pct", method: "TTM EBITDA / TTM revenue" },
  roePct: { label: "ROE", kind: "pct", method: "TTM net profit / average equity (latest and ~12 months earlier)" },
  rocePct: { label: "ROCE", kind: "pct", method: "TTM EBIT / average (equity + borrowings)" },
  roaPct: { label: "ROA", kind: "pct", method: "TTM net profit / average total assets" },
  debtEquity: { label: "Debt / equity", kind: "x", method: "Total borrowings / equity, latest balance sheet" },
  currentRatio: { label: "Current ratio", kind: "x", method: "Current assets / current liabilities, latest balance sheet" },
  interestCoverage: { label: "Interest coverage", kind: "x", method: "TTM EBIT / TTM finance costs" },
  netDebt: { label: "Net debt", kind: "cr", method: "Total borrowings − cash, latest balance sheet" },
  equity: { label: "Equity (book value)", kind: "cr", method: "Total equity, latest balance sheet" },
  cfo: { label: "Operating cash flow", kind: "cr", method: "Latest financial year" },
  fcf: { label: "Free cash flow", kind: "cr", method: "Operating cash flow − capital expenditure, latest FY" },
  cfoToNetProfit: { label: "Cash conversion", kind: "x", method: "Operating cash flow / net profit, latest FY" },
  bookValuePerShare: { label: "Book value / share", kind: "inr", method: "Equity / shares (paid-up capital ÷ face value)" },
  sharesCrore: { label: "Shares (crore)", kind: "num", method: "Paid-up equity capital ÷ face value, latest filing" },
  pe: { label: "P/E", kind: "x", method: "Market cap / TTM net profit (blank when loss-making)" },
  pb: { label: "P/B", kind: "x", method: "Market cap / equity" },
  ps: { label: "P/S", kind: "x", method: "Market cap / TTM revenue" },
  evEbitda: { label: "EV / EBITDA", kind: "x", method: "(Market cap + borrowings − cash) / TTM EBITDA" },
  earningsYieldPct: { label: "Earnings yield", kind: "pct", method: "TTM net profit / market cap" },
};

const nfIN = (d) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: d, minimumFractionDigits: d });
const isNum = (v) => typeof v === "number" && Number.isFinite(v);

export function fmtRatio(key, v) {
  if (!isNum(v)) return "—";
  const def = RATIO_DEFS[key] || {};
  switch (def.kind) {
    case "pct": return `${def.signed && v > 0 ? "+" : ""}${v.toFixed(1)}%`;
    case "x": return `${v.toFixed(2)}×`;
    case "cr": return `₹${nfIN(0).format(v)} Cr`;
    case "inr": return `₹${nfIN(2).format(v)}`;
    default: return nfIN(2).format(v);
  }
}

/**
 * Price-based valuation from reported fundamentals.
 * marketCapCr: market cap in ₹ crore if known; otherwise price × shares (crore) when both exist.
 */
export function valuation(r, { price = null, marketCapCr = null } = {}) {
  const mcap = isNum(marketCapCr) && marketCapCr > 0 ? marketCapCr
    : isNum(price) && price > 0 && isNum(r?.sharesCrore) && r.sharesCrore > 0 ? price * r.sharesCrore : null;
  if (mcap == null) return {};
  const out = { marketCapCr: Math.round(mcap * 100) / 100 };
  const np = r?.netProfitTTM, rev = r?.revenueTTM, eq = r?.equity, ebitda = r?.ebitdaTTM;
  if (isNum(np) && np > 0) out.pe = mcap / np;
  if (isNum(np)) out.earningsYieldPct = np / mcap * 100;
  if (isNum(eq) && eq > 0) out.pb = mcap / eq;
  if (isNum(rev) && rev > 0) out.ps = mcap / rev;
  if (isNum(ebitda) && ebitda > 0 && isNum(r?.totalDebt) && isNum(r?.cash) && !r?.isBank) out.evEbitda = (mcap + r.totalDebt - r.cash) / ebitda;
  return out;
}

/** Groups for a "Key ratios" card; banks skip the groups' non-applicable rows automatically (values are absent). */
export const RATIO_GROUPS = [
  ["Valuation", ["pe", "pb", "ps", "evEbitda", "earningsYieldPct"]],
  ["Growth", ["revenueGrowthTTMPct", "netProfitGrowthTTMPct", "revenueQYoYPct", "netProfitQYoYPct", "revenueCagr3yPct", "netProfitCagr3yPct"]],
  ["Profitability", ["netMarginPct", "operatingMarginPct", "ebitdaMarginPct", "roePct", "rocePct", "roaPct"]],
  ["Balance sheet", ["debtEquity", "currentRatio", "interestCoverage", "netDebt", "bookValuePerShare"]],
  ["Cash flow", ["cfo", "fcf", "cfoToNetProfit"]],
  ["Scale (TTM)", ["revenueTTM", "netProfitTTM", "ebitdaTTM", "epsTTM"]],
];
