// Turns an ahq.fundamentals.v1 document into display rows: reported lines, lines derived by a
// stated formula (flagged), ratios, and year-on-year change. Nothing is estimated: a derived
// value exists only when every input it needs was reported.

export const UNIT_LABEL = { crore: "Cr", lakh: "L", million: "M", billion: "B", thousand: "K", units: "" };
const CUR = { INR: "₹", USD: "$", EUR: "€", GBP: "£" };

const LAYOUT = {
  income: [
    ["revenue", "Revenue", { strong: true }], ["other_income", "Other income"], ["total_income", "Total income"],
    ["cogs", "Cost of revenue"], ["gross_profit", "Gross profit", { strong: true, derive: v => sub(v.revenue, v.cogs), formula: "Revenue − cost of revenue" }],
    ["employee_cost", "Employee cost"], ["rnd", "R&D"], ["sga", "SG&A"], ["other_expenses", "Other expenses"], ["total_expenses", "Total expenses"],
    ["ebitda", "EBITDA", { strong: true, derive: v => add(v.ebit, v.depreciation), formula: "EBIT + depreciation & amortisation" }],
    ["depreciation", "Depreciation & amortisation"],
    ["ebit", "Operating income (EBIT)", { strong: true }],
    ["interest", "Interest expense"], ["pbt", "Profit before tax"], ["tax", "Tax"],
    ["net_income", "Net income", { strong: true }],
    ["eps", "EPS (basic)", { perShare: true }], ["eps_diluted", "EPS (diluted)", { perShare: true }], ["dps", "Dividend per share", { perShare: true }],
    ["shares", "Shares outstanding", { count: true }],
  ],
  balance: [
    ["cash", "Cash & equivalents"], ["st_investments", "Short-term investments"], ["receivables", "Receivables"], ["inventory", "Inventory"],
    ["current_assets", "Current assets", { strong: true }],
    ["ppe", "Property, plant & equipment"], ["cwip", "Capital work in progress"], ["goodwill", "Goodwill"], ["intangibles", "Intangible assets"], ["lt_investments", "Long-term investments"],
    ["total_assets", "Total assets", { strong: true }],
    ["payables", "Payables"], ["st_debt", "Short-term debt"], ["current_liabilities", "Current liabilities", { strong: true }],
    ["lt_debt", "Long-term debt"], ["total_debt", "Total debt", { strong: true, derive: v => add(v.st_debt, v.lt_debt), formula: "Short-term + long-term debt" }],
    ["total_liabilities", "Total liabilities", { strong: true }],
    ["share_capital", "Share capital"], ["reserves", "Reserves"], ["equity", "Shareholders' equity", { strong: true }], ["minority", "Non-controlling interest"],
    ["total_liabilities_equity", "Total liabilities & equity"],
  ],
  cashflow: [
    ["cfo", "Operating cash flow", { strong: true }], ["capex", "Capital expenditure"], ["cfi", "Investing cash flow", { strong: true }],
    ["cff", "Financing cash flow", { strong: true }], ["dividends_paid", "Dividends paid"], ["buybacks", "Share buybacks"], ["net_change_cash", "Net change in cash"],
    ["fcf", "Free cash flow", { strong: true, derive: v => (v.cfo == null || v.capex == null ? null : v.cfo - Math.abs(v.capex)), formula: "Operating cash flow − capital expenditure" }],
  ],
};

const RATIOS = [
  ["gross_margin", "Gross margin", "pct", v => div(v.gross_profit, v.revenue)],
  ["ebitda_margin", "EBITDA margin", "pct", v => div(v.ebitda, v.revenue)],
  ["operating_margin", "Operating margin", "pct", v => div(v.ebit, v.revenue)],
  ["net_margin", "Net margin", "pct", v => div(v.net_income, v.revenue)],
  ["roe", "ROE (on closing equity)", "pct", v => div(v.net_income, v.equity)],
  ["roa", "ROA (on closing assets)", "pct", v => div(v.net_income, v.total_assets)],
  ["debt_equity", "Debt / equity", "x", v => div(v.total_debt, v.equity)],
  ["current_ratio", "Current ratio", "x", v => div(v.current_assets, v.current_liabilities)],
  ["interest_cover", "Interest coverage", "x", v => (v.interest ? div(v.ebit, Math.abs(v.interest)) : null)],
  ["tax_rate", "Effective tax rate", "pct", v => div(v.tax, v.pbt)],
  ["fcf_margin", "FCF margin", "pct", v => div(v.fcf, v.revenue)],
  ["payout", "Dividend payout", "pct", v => (v.dividends_paid == null ? null : div(Math.abs(v.dividends_paid), v.net_income))],
];

function add(a, b) { return a == null || b == null ? null : a + b; }
function sub(a, b) { return a == null || b == null ? null : a - b; }
function div(a, b) { return a == null || b == null || b === 0 ? null : a / b; }

/** Per-period value maps (reported + derived), one per period index. */
export function periodValues(block) {
  if (!block?.periods?.length) return [];
  return block.periods.map((_, i) => {
    const v = {};
    for (const st of ["income", "balance", "cashflow"]) for (const [code, arr] of Object.entries(block[st] || {})) if (arr[i] != null) v[code] = arr[i];
    const derived = {};
    for (const st of Object.keys(LAYOUT)) for (const [code, , opt] of LAYOUT[st]) {
      if (v[code] == null && opt?.derive) { const d = opt.derive(v); if (d != null && Number.isFinite(d)) { v[code] = d; derived[code] = true; } }
    }
    return { values: v, derived };
  });
}

/** Index of the comparison period for year-on-year: next older annual period, or same quarter a year earlier. */
/** A period flagged as possibly not 12 months (change of financial year end) is not compared year on year. */
export function irregularPeriod(p) {
  return (p?.notes || []).some(n => /may not cover 12 months/i.test(n));
}

export function yoyIndex(block, kind, i) {
  const ps = block.periods;
  if (irregularPeriod(ps[i])) return -1;
  const target = new Date(ps[i].end); target.setUTCFullYear(target.getUTCFullYear() - 1);
  for (let j = i + 1; j < ps.length; j++) {
    const days = Math.abs(new Date(ps[j].end) - target) / 864e5;
    if (days <= 20) return irregularPeriod(ps[j]) ? -1 : j;
    if (new Date(ps[j].end) < target && days > 20) break;
  }
  return -1;
}

export function yoy(cur, prev) {
  if (cur == null || prev == null || prev === 0) return null;
  return (cur - prev) / Math.abs(prev) * 100;
}

/** Rows for one statement ("income" | "balance" | "cashflow" | "ratios"). Only rows with at least one value. */
export function statementRows(doc, kind, statement) {
  const block = doc?.[kind];
  if (!block) return { periods: [], rows: [] };
  const pv = periodValues(block);
  const periods = block.periods;
  const comp = periods.map((_, i) => yoyIndex(block, kind, i));
  let rows;
  if (statement === "ratios") {
    rows = RATIOS.map(([code, label, fmt, fn]) => {
      const values = pv.map(p => { const r = fn(p.values); return r == null || !Number.isFinite(r) ? null : (fmt === "pct" ? r * 100 : r); });
      return { code, label, fmt, values, derived: values.map(() => true), change: values.map((v, i) => (comp[i] >= 0 && v != null && values[comp[i]] != null ? v - values[comp[i]] : null)) };
    });
  } else {
    rows = (LAYOUT[statement] || []).map(([code, label, opt = {}]) => {
      const values = pv.map(p => p.values[code] ?? null);
      return { code, label, fmt: opt.perShare ? "ps" : opt.count ? "count" : "amt", strong: !!opt.strong, formula: opt.formula,
        values, derived: pv.map(p => !!p.derived[code]), change: values.map((v, i) => (comp[i] >= 0 ? yoy(v, values[comp[i]]) : null)) };
    });
    const other = block.other && statement === "income" ? Object.entries(block.other) : [];
    for (const [label, values] of other) rows.push({ code: "other:" + label, label, fmt: "amt", other: true, values, derived: values.map(() => false), change: values.map((v, i) => (comp[i] >= 0 ? yoy(v, values[comp[i]]) : null)) });
  }
  return { periods, rows: rows.filter(r => r.values.some(v => v != null)) };
}

/** Numbered notes for the visible periods: { marks: [index or null per period], list: [text] }. */
export function periodNotes(periods) {
  const list = [], marks = periods.map(p => {
    const ns = p?.notes || [];
    if (!ns.length) return null;
    return ns.map(n => { let k = list.indexOf(n); if (k < 0) { list.push(n); k = list.length - 1; } return k + 1; });
  });
  return { marks, list };
}

export function basisText(doc) {
  const b = String(doc?.basis || "").toLowerCase();
  return b === "consolidated" ? "Consolidated" : b === "standalone" ? "Standalone" : b === "mixed" ? "Mixed consolidated/standalone" : "";
}

export function unitText(doc) {
  const c = CUR[doc?.currency] ?? (doc?.currency ? doc.currency + " " : "");
  const u = UNIT_LABEL[doc?.unit] ?? doc?.unit ?? "";
  return `${c}${u ? " " + u : ""}`.trim();
}

export function fmtValue(v, fmt) {
  if (v == null || !Number.isFinite(v)) return "—";
  if (fmt === "pct") return v.toFixed(1) + "%";
  if (fmt === "x") return v.toFixed(2) + "×";
  if (fmt === "ps") return v.toFixed(2);
  if (fmt === "count") return Math.abs(v) >= 1e7 ? (v / 1e7).toFixed(2) + " Cr" : Math.abs(v) >= 1e5 ? (v / 1e5).toFixed(2) + " L" : Math.round(v).toLocaleString("en-IN");
  const a = Math.abs(v);
  const s = a >= 1e5 ? a.toLocaleString("en-IN", { maximumFractionDigits: 0 }) : a >= 100 ? a.toLocaleString("en-IN", { maximumFractionDigits: 1 }) : a.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  return v < 0 ? `(${s})` : s;
}

export function fmtChange(c, fmt) {
  if (c == null || !Number.isFinite(c)) return "";
  const dp = fmt === "x" ? 2 : 1;
  if (Math.abs(c) < 0.5 * 10 ** -dp) c = 0;            // no "-0.0" from rounding noise
  if (fmt === "pct") return `${c > 0 ? "+" : ""}${c.toFixed(1)} pp`;
  if (fmt === "x") return `${c > 0 ? "+" : ""}${c.toFixed(2)}×`;
  return `${c > 0 ? "+" : ""}${c.toFixed(Math.abs(c) >= 100 ? 0 : 1)}%`;
}
