// Named net short positions of 0.5% or more, as published by the French, Dutch, Norwegian and Swedish market regulators. Pure functions.
// EU rules: a holder is named once its net short position reaches 0.5% of a company's shares.
import {parseDelimited,odsRows} from "./csv.mjs";
import {nameKey} from "./us13f.mjs";

export const SHORT_COUNTRIES = {
  FR: { code: "FR", slug: "france", name: "France", regulator: "AMF", source: "Autorité des marchés financiers, via data.gouv.fr (Licence Ouverte 2.0)", url: "https://www.data.gouv.fr/datasets/62738e33f1be79935d3e5553" },
  NL: { code: "NL", slug: "netherlands", name: "Netherlands", regulator: "AFM", source: "Netherlands Authority for the Financial Markets (AFM)", url: "https://www.afm.nl/en/sector/registers/meldingenregisters/netto-shortposities-actueel" },
  NO: { code: "NO", slug: "norway", name: "Norway", regulator: "Finanstilsynet", source: "Finanstilsynet, Short Sale Register open API", url: "https://ssr.finanstilsynet.no/" },
  SE: { code: "SE", slug: "sweden", name: "Sweden", regulator: "FI", source: "Finansinspektionen (FI)", url: "https://www.fi.se/en/our-registers/net-short-positions/" },
};
const PUBLIC = 0.5;
const iso = s => { const m = String(s || "").trim(); let x = m.match(/^(\d{4})-(\d{2})-(\d{2})/); if (x) return x.slice(1, 4).join("-"); x = m.match(/^(\d{2})[/.-](\d{2})[/.-](\d{4})/); return x ? `${x[3]}-${x[2]}-${x[1]}` : null; };
const pct = s => { const v = Number(String(s ?? "").replace(/[%\s]/g, "").replace(",", ".")); return String(s ?? "").trim() && Number.isFinite(v) && v >= 0 && v < 100 ? v : null; };
const ISIN = /^[A-Z]{2}[A-Z0-9]{9}\d$/;
// A list of patterns is tried in order: the registers word their headings differently, and the Dutch one depends on the reader's language.
const col = (head, re) => { for (const r of [re].flat()) { const i = head.findIndex(h => r.test(h.trim())); if (i >= 0) return i; } return -1; };
function read(rows, head, map) {
  const at = Object.fromEntries(Object.entries(map).map(([k, re]) => [k, col(head, re)]));
  for (const k of ["holder", "issuer", "isin", "pct", "date"]) if (at[k] < 0) throw new Error("column not found: " + k + " in " + head.join("|").slice(0, 300));
  return rows.map(r => ({ holder: (r[at.holder] || "").trim(), issuer: (r[at.issuer] || "").trim(), isin: (r[at.isin] || "").trim().toUpperCase(), pct: pct(r[at.pct]), date: iso(r[at.date]), end: at.end >= 0 ? iso(r[at.end]) : null }))
    .filter(x => x.holder && x.issuer && ISIN.test(x.isin) && x.pct !== null && x.date);
}
export function parseAfm(text) { const r = parseDelimited(text); return read(r.slice(1), r[0] || [], { holder: /holder|houder/i, issuer: /issuer|emittent/i, isin: /isin/i, pct: /^net(to)? ?short/i, date: /date|datum/i }); }
export function parseAmf(text) { const r = parseDelimited(text); return read(r.slice(1), r[0] || [], { holder: /^d[ée]tenteur/i, issuer: /emetteur|issuer/i, isin: /isin/i, pct: /ratio/i, date: [/^date (de )?position/i, /^date de d[ée]but (de )?(la )?position/i, /^date de d[ée]but/i], end: /^date de fin/i }); }
export function parseFi(xml) { const r = odsRows(xml), h = r.findIndex(x => x.some(c => /^isin$/i.test(c)) && x.some(c => /innehavare/i.test(c))); if (h < 0) throw new Error("header not found"); return read(r.slice(h + 1), r[h], { holder: /innehavare/i, issuer: /emittent/i, isin: /^isin$/i, pct: /procent/i, date: /datum/i }); }

/** Norway's API lists, per share, dated events (newest first) with the positions open at the time. */
export function parseNo(list) {
  const out = [];
  for (const x of list || []) {
    const ev = [...(x.events || [])].sort((a, b) => String(b.date).localeCompare(String(a.date))), live = new Set((ev[0]?.activePositions || []).map(p => holderKey(p.positionHolder)));
    if (!ISIN.test(x.isin || "")) continue;
    const seen = new Set();
    for (const e of ev) for (const p of e.activePositions || []) {
      const date = iso(p.date), v = pct(p.shortPercent), k = holderKey(p.positionHolder) + date;
      if (!live.has(holderKey(p.positionHolder)) || !date || v === null || seen.has(k)) continue;
      seen.add(k); out.push({ holder: p.positionHolder.trim(), issuer: x.issuerName, isin: x.isin, pct: v, date, end: null });
    }
  }
  return out;
}
const LEGAL = /\b(LLC|LLP|LP|L P|LTD|LIMITED|INC|PLC|SA|SAS|AG|AB|BV|NV|SARL|GMBH|CORP|CORPORATION|CO|COMPANY|THE)\b/g;
export const holderKey = s => String(s || "").toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\./g, "").replace(/&/g, " AND ").replace(/[^A-Z0-9]+/g, " ").replace(LEGAL, " ").replace(/\s+/g, " ").trim();
export const slugOf = s => holderKey(s).toLowerCase().replace(/ /g, "-");
export const issuerKey = s => nameKey(String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\(publ\.?\)?/gi, " ").replace(/\b(aktiebolag(et)?|AB|publ|OYJ|ASA|SPA|S\.p\.A\.?|SCA|SE|N\.V\.?|S\.A\.?)(?=\W|$)/gi, " "));

/**
 * Raw rows of one country -> open positions, with the one before each. history: "holder|isin" -> [[date, pct], ...] kept from
 * earlier reads, for registers that publish only the current list.
 */
export function openPositions(rows, history = {}, today = new Date().toISOString().slice(0, 10)) {
  const by = new Map();
  for (const r of rows) { const k = holderKey(r.holder) + "|" + r.isin; if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
  const open = [], next = {};
  for (const [k, list] of by) {
    list.sort((a, b) => a.date.localeCompare(b.date));
    const last = list.at(-1), seen = [...(history[k] || []), ...list.map(x => [x.date, x.pct])].sort((a, b) => a[0].localeCompare(b[0]));
    const track = seen.filter((x, i) => i === seen.length - 1 || seen[i + 1][0] !== x[0]).slice(-8);
    if (last.pct < PUBLIC || (last.end && last.end < today)) continue; // the holder has dropped below the level at which it is named
    next[k] = track;
    const prev = track.length > 1 ? track.at(-2) : null;
    open.push({ holder: last.holder, issuer: last.issuer, isin: last.isin, pct: last.pct, date: last.date, prev: prev ? prev[1] : null, prevDate: prev ? prev[0] : null });
  }
  return { open: open.sort((a, b) => b.date.localeCompare(a.date) || b.pct - a.pct), history: next };
}
/** Positions -> the most shorted companies, and the holders with the most positions. */
export function shortBoards(positions) {
  const co = new Map(), fund = new Map();
  for (const p of positions) {
    const c = co.get(p.isin) || { isin: p.isin, issuer: p.issuer, cc: p.cc, ticker: p.ticker || null, total: 0, n: 0, last: p.date, top: null };
    c.total += p.pct; c.n++; if (p.date > c.last) c.last = p.date; if (!c.top || p.pct > c.top.pct) c.top = { holder: p.holder, pct: p.pct }; co.set(p.isin, c);
    const k = slugOf(p.holder), f = fund.get(k) || { slug: k, holder: p.holder, n: 0, largest: null, cc: new Set() };
    f.n++; f.cc.add(p.cc); if (/[a-z]/.test(p.holder) && !/[a-z]/.test(f.holder)) f.holder = p.holder; if (!f.largest || p.pct > f.largest.pct) f.largest = { issuer: p.issuer, pct: p.pct }; fund.set(k, f);
  }
  return { companies: [...co.values()].map(c => ({ ...c, total: Math.round(c.total * 100) / 100 })).sort((a, b) => b.total - a.total),
    funds: [...fund.values()].map(f => ({ ...f, cc: [...f.cc] })).sort((a, b) => b.n - a.n || b.largest.pct - a.largest.pct) };
}
