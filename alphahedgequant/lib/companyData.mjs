// Company pages outside India: pure helpers that turn Yahoo's reported statements, price bars and dividends, and SEC
// submission lists, into what /stock/<symbol>?market=<code> shows. Missing values stay null; nothing is estimated.
import { unitJump } from "./intlScreener.mjs";
const num = x => (typeof x === "number" && Number.isFinite(x) ? x : null);
const r2 = x => (x === null || !Number.isFinite(x) ? null : Math.round(x * 100) / 100);
const DAY = 86400000;

// key -> Yahoo field name.
export const LINES = { revenue: "OperatingRevenue", gross: "GrossProfit", operating: "OperatingIncome", ebitda: "NormalizedEBITDA", net: "NetIncomeCommonStockholders",
  equity: "StockholdersEquity", assets: "TotalAssets", debt: "TotalDebt", cash: "CashAndCashEquivalents", cfo: "OperatingCashFlow", capex: "CapitalExpenditure", fcf: "FreeCashFlow", dividends: "CashDividendsPaid" };
const QUARTER_LINES = ["revenue", "gross", "operating", "net", "cfo", "fcf"];
export const statementTypes = () => [...Object.values(LINES).map(t => "annual" + t), ...QUARTER_LINES.map(k => "quarterly" + LINES[k]), "quarterlyOrdinarySharesNumber"].join(",");

/** Yahoo timeseries JSON -> one record per period end, oldest first, all in the latest reporting currency. */
export function parseStatements(json) {
  const get = type => { const x = (json?.timeseries?.result || []).find(r => r?.meta?.type?.[0] === type);
    return (x?.[type] || []).filter(p => p?.asOfDate && num(p.reportedValue?.raw) !== null).sort((a, b) => a.asOfDate.localeCompare(b.asOfDate)); };
  const ref = ["revenue", "net", "equity"].map(k => get("annual" + LINES[k])).find(a => a.length);
  const currency = ref?.at(-1).currencyCode || null;
  const build = (prefix, keys, period) => {
    const by = new Map();
    for (const k of keys) for (const p of get(prefix + LINES[k])) {
      // A company that changed its reporting currency keeps only the periods in the current one.
      if (currency && p.currencyCode && p.currencyCode !== currency) continue;
      if (p.periodType && p.periodType !== period) continue;
      if (!by.has(p.asOfDate)) by.set(p.asOfDate, { date: p.asOfDate });
      by.get(p.asOfDate)[k] = p.reportedValue.raw;
    }
    return [...by.values()].filter(p => num(p.revenue) !== null || num(p.net) !== null).sort((a, b) => a.date.localeCompare(b.date));
  };
  return { currency, annual: build("annual", Object.keys(LINES), "12M"), quarterly: build("quarterly", QUARTER_LINES, "3M"), shares: get("quarterlyOrdinarySharesNumber").map(p => ({ date: p.asOfDate, value: p.reportedValue.raw })).at(-1) || null };
}

const near = (list, date, days, tol) => { const want = Date.parse(date) - days * DAY; return list.find(p => Math.abs(Date.parse(p.date) - want) <= tol * DAY) || null; };
const growth = (a, b) => (num(a) !== null && num(b) !== null && b > 0 ? r2((a / b - 1) * 100) : null);
const share = (a, b) => (num(a) !== null && num(b) !== null && b > 0 ? r2(a / b * 100) : null);

/** Margins and growth for each period. Growth is against the same period a year earlier, found by date: some quarters are missing. */
export function withRatios(list) {
  return list.map(p => { const y = near(list, p.date, 365, 20); return { ...p,
    grossMargin: share(p.gross, p.revenue), operatingMargin: share(p.operating, p.revenue), netMargin: share(p.net, p.revenue),
    roe: share(p.net, p.equity), revenueGrowth: growth(p.revenue, y?.revenue), netGrowth: p.net >= 0 ? growth(p.net, y?.net) : null }; });
}

/** Closes from a Yahoo chart payload as [ms, close], blanks dropped. */
export function closesOf(payload) {
  const r = payload?.chart?.result?.[0], c = r?.indicators?.quote?.[0]?.close || [];
  const all = (r?.timestamp || []).map((t, i) => [t * 1000, num(c[i])]).filter(p => p[1] > 0).map(([t, v]) => [t, Math.round(v * 1000) / 1000]);
  return all.slice(unitJump(all.map(p => p[1])));
}
export function splitsOf(payload) {
  return Object.values(payload?.chart?.result?.[0]?.events?.splits || {}).map(s => ({ date: s.date * 1000, ratio: num(s.numerator) && num(s.denominator) ? s.numerator / s.denominator : null })).sort((a, b) => a.date - b.date);
}
/** Dividends newest first, and the yield on what was paid in the last 12 months. */
export function dividendsOf(payload, price, nowMs = Date.now()) {
  const list = Object.values(payload?.chart?.result?.[0]?.events?.dividends || {}).map(d => ({ date: d.date * 1000, amount: num(d.amount) })).filter(d => d.amount > 0 && d.date <= nowMs).sort((a, b) => b.date - a.date);
  if (!list.length) return null;
  const amounts = list.map(d => d.amount).sort((a, b) => a - b), mid = amounts[amounts.length >> 1];
  // Pence and pounds (or cents and rand) mixed in one series would make both the list and the yield wrong.
  if (amounts.some(a => a < mid / 40)) return null;
  const year = list.filter(d => d.date > nowMs - 365 * DAY), paid = year.reduce((a, d) => a + d.amount, 0);
  const y = price > 0 && year.length ? paid / price * 100 : null;
  return { list: list.slice(0, 20), paid12m: year.length ? Math.round(paid * 1e4) / 1e4 : null, yield12m: y !== null && y >= 0.01 && y <= 20 ? r2(y) : null };
}

export const COMPARE = [["pe", "P/E", "x", "low"], ["pb", "P/B", "x", "low"], ["evEbitda", "EV / EBITDA", "x", "low"], ["roe", "Return on equity", "%", "high"], ["netMargin", "Net margin", "%", "high"],
  ["revenueGrowth", "Revenue growth", "%", "high"], ["netProfitGrowth", "Profit growth", "%", "high"], ["perfYear", "1-year return", "%", "high"]];
const median = xs => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return r2(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2); };
/** The company beside the median of its sector and of all tracked companies in its market (the company itself left out). */
export function compareRows(row, rows) {
  const rest = rows.filter(r => r.symbol !== row.symbol), sector = row.sector ? rest.filter(r => r.sector === row.sector) : [];
  const med = (list, k, min) => { const xs = list.map(r => num(r[k])).filter(x => x !== null); return xs.length >= min ? median(xs) : null; };
  return COMPARE.map(([k, label, unit, better]) => ({ key: k, label, unit, better, value: num(row[k]), sector: med(sector, k, 3), market: med(rest, k, 8) })).filter(x => x.value !== null && (x.sector !== null || x.market !== null));
}
/** Same industry first, then same sector, largest first. */
export function peersOf(row, rows, n = 6) {
  const cap = r => num(r.marketCap) || 0;
  return rows.filter(r => r.symbol !== row.symbol && row.sector && r.sector === row.sector)
    .sort((a, b) => (b.industry === row.industry && row.industry ? 1 : 0) - (a.industry === row.industry && row.industry ? 1 : 0) || cap(b) - cap(a)).slice(0, n)
    .map(r => ({ symbol: r.symbol, name: r.name, industry: r.industry || null, currency: r.currency, price: num(r.price), changePct: num(r.changePct), marketCap: num(r.marketCap), pe: num(r.pe), pb: num(r.pb), roe: num(r.roe), netMargin: num(r.netMargin), perfYear: num(r.perfYear) }));
}

/** Plain statements of fact worth noticing. Each one is a number on the page, not an opinion or a forecast. */
export function highlights({ row, annual, quarterly, compare }) {
  const good = [], watch = [], a = annual || [], last = a.at(-1), prev = a.at(-2), q = (quarterly || []).at(-1);
  const f = (x, d = 1) => Math.abs(x).toFixed(d) + "%";
  if (a.length >= 3 && a.every((p, i) => !i || (num(p.revenue) !== null && num(a[i - 1].revenue) !== null && p.revenue > a[i - 1].revenue))) good.push(`Revenue rose in each of the last ${a.length - 1} fiscal years.`);
  if (last && prev && last.netGrowth !== null) (last.netGrowth >= 10 ? good : last.netGrowth <= -10 ? watch : []).push(`Net profit ${last.netGrowth > 0 ? "rose" : "fell"} ${f(last.netGrowth)} in the last fiscal year.`);
  if (last && num(last.net) !== null && last.net < 0) watch.push(prev && prev.net > 0 ? "It swung from a net profit to a net loss in the last fiscal year." : "It made a net loss in the last fiscal year.");
  if (q && q.revenueGrowth !== null) (q.revenueGrowth >= 10 ? good : q.revenueGrowth <= -5 ? watch : []).push(`Latest quarter's revenue ${q.revenueGrowth > 0 ? "rose" : "fell"} ${f(q.revenueGrowth)} from a year earlier.`);
  const financial = /financ|bank|insur/i.test(row.sector || "");
  if (!financial && last && num(last.fcf) !== null) { if (last.fcf < 0) watch.push("Free cash flow was negative in the last fiscal year."); else if (last.net > 0 && last.fcf >= last.net) good.push("Free cash flow was larger than net profit in the last fiscal year."); }
  if (!financial && last && num(last.cash) !== null && num(last.debt) !== null && last.cash > last.debt) good.push("It holds more cash than debt.");
  if (!financial && num(row.debtEquity) > 2) watch.push(`Debt is ${row.debtEquity.toFixed(1)} times equity.`);
  for (const c of compare || []) {
    if (c.sector === null) continue;
    if (c.key === "roe" && c.value > 0 && c.value >= c.sector + 5) good.push(`Return on equity of ${c.value.toFixed(1)}% is above its sector's median of ${c.sector.toFixed(1)}%.`);
    if (c.key === "pe" && c.sector > 0 && c.value >= c.sector * 1.5) watch.push(`P/E of ${c.value.toFixed(1)} is well above its sector's median of ${c.sector.toFixed(1)}.`);
  }
  if (num(row.high52w) > 0 && row.price <= row.high52w * 0.7) watch.push(`The price is ${f((1 - row.price / row.high52w) * 100, 0)} below its 52-week high.`);
  return { good: good.slice(0, 5), watch: watch.slice(0, 5) };
}

// ── US: SEC submissions ──────────────────────────────────────
const ITEMS = { "1.01": "Material agreement", "1.02": "Agreement ended", "1.03": "Bankruptcy", "1.05": "Cybersecurity incident", "2.01": "Acquisition or sale completed", "2.02": "Results announced", "2.03": "New debt obligation", "2.05": "Restructuring costs", "2.06": "Impairment",
  "3.01": "Listing notice", "3.02": "Unregistered share sale", "4.01": "Auditor change", "4.02": "Past accounts not reliable", "5.01": "Change of control", "5.02": "Director or officer change", "5.03": "Bylaw change", "5.07": "Shareholder vote", "7.01": "Investor disclosure", "8.01": "Other event" };
const GROUPS = [["reports", /^(10-K|10-Q|20-F|40-F)(\/A)?$/], ["events", /^(8-K|6-K)(\/A)?$/], ["holders", /^(SC 13D|SC 13G|SCHEDULE 13D|SCHEDULE 13G)(\/A)?$/], ["proxy", /^DEF 14A$/]];
const TITLE = { "10-K": "Annual report", "10-Q": "Quarterly report", "20-F": "Annual report", "40-F": "Annual report", "6-K": "Report by a foreign company", "DEF 14A": "Proxy statement", "SC 13D": "Holder of over 5% (active)", "SC 13G": "Holder of over 5% (passive)" };
/** EDGAR submissions JSON -> the filings investors read, newest first, each linked to the document. */
export function secFilings(j, perGroup = 12) {
  const r = j?.filings?.recent, cik = Number(j?.cik);
  if (!r?.form || !(cik > 0)) return null;
  const out = {};
  r.form.forEach((form, i) => {
    const g = GROUPS.find(([, re]) => re.test(form))?.[0];
    if (!g || (out[g] ||= []).length >= perGroup) return;
    const base = form.replace("/A", "").replace("SCHEDULE", "SC"), acc = String(r.accessionNumber[i] || "");
    if (!/^\d{10}-\d{2}-\d{6}$/.test(acc)) return;
    const items = base === "8-K" ? String(r.items?.[i] || "").split(",").map(x => ITEMS[x.trim()]).filter(Boolean) : [];
    out[g].push({ form, date: r.filingDate[i], period: r.reportDate?.[i] || null, title: (items.length ? items.join(", ") : TITLE[base] || "Company event") + (form.endsWith("/A") ? " (amended)" : ""),
      url: `https://www.sec.gov/Archives/edgar/data/${cik}/${acc.replace(/-/g, "")}/${/^[\w.\-/]+$/.test(r.primaryDocument?.[i] || "") ? r.primaryDocument[i] : ""}` });
  });
  // Companies that file 10-Ks report the shares that trade in the US. Others usually trade as ADRs, where one ADR is some number of shares.
  return { cik, name: j.name || null, domestic: r.form.some(f => f === "10-K" || f === "10-Q"), groups: out, url: `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${String(cik).padStart(10, "0")}` };
}
// Everything that needs a share count that matches the traded unit.
const PER_SHARE = ["marketCap", "marketCapLocal", "marketCapSource", "pe", "pb", "ps", "evEbitda", "eps"];
export function withoutShareMetrics(row) { const r = { ...row }; for (const k of PER_SHARE) { r[k] = null; delete r[k + "Source"]; } return r; }
