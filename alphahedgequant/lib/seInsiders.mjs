// Swedish managers' share trades from Finansinspektionen's PDMR register (published as filed, not checked by FI). Pure functions.
import {parseDelimited} from "./csv.mjs";
export const SE_SOURCE = "Finansinspektionen (FI), register of transactions by persons discharging managerial responsibilities";
const iso = s => { const m = String(s || "").match(/^(\d{2})\/(\d{2})\/(\d{4})/) || null; if (m) return `${m[3]}-${m[2]}-${m[1]}`; return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null; };
const num = s => { const v = Number(String(s ?? "").replace(/\s/g, "").replace(",", ".")); return Number.isFinite(v) ? v : null; };
/** Export file -> open-market buys and sales of shares with a price. */
export function parsePdmr(text) {
  const rows = parseDelimited(text, ";"), h = (rows[0] || []).map(x => x.trim().toLowerCase()), at = n => h.indexOf(n);
  const c = { pub: at("publication date"), issuer: at("issuer"), notifier: at("notifier"), person: at("person discharging managerial responsibilities"), role: at("position"), assoc: at("closely associated"), option: at("linked to share option programme"),
    kind: at("nature of transaction"), type: at("intrument type") >= 0 ? at("intrument type") : at("instrument type"), isin: at("isin"), date: at("transaction date"), vol: at("volume"), unit: at("unit"), price: at("price"), ccy: at("currency"), venue: at("trading venue"), status: at("status") };
  for (const k of ["pub", "issuer", "person", "kind", "type", "isin", "date", "vol", "price", "ccy", "status"]) if (c[k] < 0) throw new Error("column not found: " + k);
  const out = [];
  for (const r of rows.slice(1)) {
    const g = k => (r[c[k]] || "").trim(), kind = g("kind").toLowerCase(), vol = num(g("vol")), price = num(g("price"));
    if (!/^(acquisition|disposal)$/.test(kind) || !/^share$/i.test(g("type")) || !/^quantity$/i.test(g("unit") || "quantity") || !/^current$/i.test(g("status")) || /^yes$/i.test(g("option"))) continue;
    if (!(vol > 0 && price > 0) || /outside a trading venue/i.test(g("venue"))) continue;
    const filed = iso(g("pub")), date = iso(g("date")); if (!filed || !date) continue;
    out.push({ filed, date, issuer: g("issuer"), person: g("person"), role: g("role").replace("Managing Directory", "Managing Director"), via: /^yes$/i.test(g("assoc")) ? g("notifier") : null, side: kind === "acquisition" ? "BUY" : "SELL", isin: g("isin"), shares: vol, price, ccy: g("ccy") || "SEK" });
  }
  return out;
}
const mid = xs => { const s = [...xs].sort((a, b) => a - b); return s[s.length >> 1]; };
/** Same person, company, day and side become one trade; prices far from the others for that share are typing errors and are dropped. */
export function pdmrTrades(rows, rate = c => (c === "SEK" ? 1 : null)) {
  const px = new Map(); for (const r of rows) { const k = r.isin + r.ccy; if (!px.has(k)) px.set(k, []); px.get(k).push(r.price); }
  const by = new Map();
  for (const r of rows) {
    const all = px.get(r.isin + r.ccy), m = mid(all), fx = rate(r.ccy);
    if (fx === null || (all.length >= 3 && (r.price > m * 3 || r.price < m / 3))) continue;
    const k = [r.isin, r.person, r.date, r.side].join("|"), t = by.get(k) || { ...r, shares: 0, local: 0, value: 0 };
    t.shares += r.shares; t.local += r.shares * r.price; t.value += r.shares * r.price * fx; if (r.filed > t.filed) t.filed = r.filed; by.set(k, t);
  }
  return [...by.values()].map(t => ({ ...t, shares: Math.round(t.shares), price: Math.round(t.local / t.shares * 1e4) / 1e4, value: Math.round(t.value), local: undefined })).filter(t => t.value < 2e10);
}
export function pdmrBoard(trades, size = 25) {
  const buys = trades.filter(t => t.side === "BUY"), sells = trades.filter(t => t.side === "SELL"), by = (a, b) => b.value - a.value, cl = new Map();
  for (const t of buys) { const c = cl.get(t.isin) || { isin: t.isin, issuer: t.issuer, ticker: t.ticker || null, people: new Set(), value: 0, last: t.filed }; { const n = t.person.trim().toLowerCase().split(/\s+/); c.people.add(n[0] + " " + n.at(-1)); } c.value += t.value; if (t.filed > c.last) c.last = t.filed; cl.set(t.isin, c); }
  return { buys: [...buys].sort(by).slice(0, size), sells: [...sells].sort(by).slice(0, size), clusters: [...cl.values()].filter(c => c.people.size > 1).map(c => ({ ...c, people: c.people.size })).sort((a, b) => b.people - a.people || b.value - a.value).slice(0, size),
    totals: { buys: buys.length, sells: sells.length, bought: buys.reduce((a, t) => a + t.value, 0), sold: sells.reduce((a, t) => a + t.value, 0) } };
}
