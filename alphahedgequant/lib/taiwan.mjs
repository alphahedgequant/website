// Taiwan Stock Exchange open data (Open Government Data License, version 1.0): monthly sales of every listed company, and new listings.
// Pure functions. Dates come in Taiwan's calendar (year 115 = 2026).
export const TW_SOURCE = "Taiwan Stock Exchange open data (Open Government Data License 1.0)";
const num = s => { const t = String(s ?? "").replace(/,/g, "").trim(), v = Number(t); return t && Number.isFinite(v) ? v : null; };
export const twDate = s => { const m = String(s || "").trim().match(/^(\d{2,3})(\d{2})(\d{2})$/); return m && Number(m[2]) >= 1 && Number(m[2]) <= 12 ? `${Number(m[1]) + 1911}-${m[2]}-${m[3]}` : null; };
export const twMonth = s => { const m = String(s || "").trim().match(/^(\d{2,3})(\d{2})$/); return m ? `${Number(m[1]) + 1911}-${m[2]}` : null; };
const text = s => String(s ?? "").replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(Number(n))).trim();

/** Company register rows -> code -> English short name (Chinese one when there is none). */
export function twNames(...lists) {
  const out = {};
  for (const l of lists) for (const x of l || []) { const code = text(x["公司代號"]), en = text(x["英文簡稱"]), zh = text(x["公司簡稱"]); if (code && !out[code]) out[code] = { en: /[A-Za-z]/.test(en) ? en : null, zh: zh || null }; }
  return out;
}
/** Monthly revenue rows. Amounts arrive in thousands of New Taiwan dollars. */
export function twSales(rows, names = {}) {
  const list = (rows || []).map(x => ({ code: text(x["公司代號"]), zh: text(x["公司名稱"]), month: twMonth(x["資料年月"]), sales: num(x["營業收入-當月營收"]), prev: num(x["營業收入-上月營收"]), year: num(x["營業收入-去年當月營收"]), ytd: num(x["累計營業收入-當月累計營收"]), ytdYear: num(x["累計營業收入-去年累計營收"]) }))
    .filter(x => /^\d{4}$/.test(x.code) && x.month && x.sales !== null);
  const month = list.map(x => x.month).sort().at(-1) || null, g = (a, b) => (b > 0 ? Math.round((a / b - 1) * 1000) / 10 : null);
  return { month, rows: list.filter(x => x.month === month).map(x => ({ code: x.code, name: names[x.code]?.en || x.zh, zh: x.zh, sales: x.sales * 1000, mom: g(x.sales, x.prev), yoy: g(x.sales, x.year), ytdYoy: x.ytd === null ? null : g(x.ytd, x.ytdYear) })).sort((a, b) => b.sales - a.sales) };
}
export function twSalesBoard(rows, size = 15) {
  const big = rows.filter(r => r.sales >= 1e9 && r.yoy !== null), total = k => rows.reduce((a, r) => a + r[k], 0), base = rows.filter(r => r.yoy !== null && r.yoy > -100), before = base.reduce((a, r) => a + r.sales / (1 + r.yoy / 100), 0);
  return { largest: rows.slice(0, 50), up: [...big].sort((a, b) => b.yoy - a.yoy).slice(0, size), down: [...big].sort((a, b) => a.yoy - b.yoy).slice(0, size), companies: rows.length, total: total("sales"), totalYoy: before > 0 ? Math.round((base.reduce((a, r) => a + r.sales, 0) / before - 1) * 1000) / 10 : null,
    rising: base.filter(r => r.yoy > 0).length, compared: base.length };
}
/** The local-applications file has its columns shifted one place: "Code" holds a row number and "Company" the code. */
function unshift(x) {
  const keys = ["Code", "Company", "ApplicationDate", "Chairman", "AmountofCapital ", "CommitteeDate", "ApprovedDate", "AgreementDate", "ListingDate", "ApprovedListingDate", "Underwriter", "UnderwritingPrice", "Note"];
  if (x.No !== undefined || !/^\d{4}$/.test(text(x.Company))) return x;
  const v = Object.values(x), out = {}; keys.slice(0, -1).forEach((k, i) => { out[k] = v[i + 1]; }); return out;
}
/** New listings (newest first) and companies that have applied but not listed yet. closes: code -> latest close. */
export function twListings({ listed = [], local = [], foreign = [], names = {}, closes = {}, today }) {
  const done = listed.map(x => ({ code: text(x.Code), zh: text(x.Company), listed: twDate(x.ListingDate) || twDate(x.ApprovedListingDate), price: num(x.UnderwritingPrice), underwriter: text(x.Underwriter) || null, note: text(x.Note) || null }))
    .filter(x => /^\d{4}$/.test(x.code) && x.listed).sort((a, b) => b.listed.localeCompare(a.listed));
  const seen = new Set(done.map(x => x.code)), since = `${Number(today.slice(0, 4)) - 2}${today.slice(4)}`;
  const recent = done.filter(x => x.listed >= since).map(x => { const close = closes[x.code] ?? null, up = x.price > 0 && close > 0 && x.listed <= today ? Math.round((close / x.price - 1) * 1000) / 10 : null; return { ...x, name: names[x.code]?.en || x.zh, close: x.listed <= today ? close : null, since: up }; });
  const pipeline = [...local.map(unshift), ...foreign].map(x => ({ code: text(x.Code), zh: text(x.Company), applied: twDate(x.ApplicationDate), committee: twDate(x.CommitteeDate), approved: twDate(x.ApprovedDate) || twDate(x.AgreementDate), listed: twDate(x.ListingDate) || twDate(x.ApprovedListingDate), underwriter: text(x.Underwriter) || null }))
    .filter(x => /^\d{4}$/.test(x.code) && x.applied && !x.listed && !seen.has(x.code) && x.applied >= `${Number(today.slice(0, 4)) - 1}${today.slice(4)}`).map(x => ({ ...x, name: names[x.code]?.en || x.zh })).sort((a, b) => b.applied.localeCompare(a.applied));
  return { recent, pipeline: [...new Map(pipeline.map(x => [x.code, x])).values()] };
}
