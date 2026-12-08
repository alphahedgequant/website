// Big-player activity from exchange filings: bulk/block deals, takeover-code (SAST Reg 29) stake changes,
// insider (PIT Reg 7) trades and analyst / institutional-investor meet notices. Pure parsers, no network.
// Every row keeps a link to the original filing; nothing is estimated.

const MON = {jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
export const num = v => { if (v == null) return null; const n = Number(String(v).replace(/[,₹\s]/g, "")); return Number.isFinite(n) ? n : null; };
const str = (v, n = 200) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : null) || null;
const sym = v => { const s = str(v, 30)?.toUpperCase(); return s && /^[A-Z0-9&.-]{1,30}$/.test(s) ? s : null; };
const httpsUrl = v => (typeof v === "string" && /^https:\/\/[a-z0-9.-]+\.(nseindia\.(com|in)|icicidirect\.com)\//i.test(v) ? v.slice(0, 400) : null);

/** "08-Dec-2026", "08-DEC-2026", "08-Dec-2026 22:56:12", "08-Dec-2026, 11-38" → "2026-12-08"; ISO passes through. */
export function day(s) {
  const t = String(s || "").trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(t)) return t.slice(0, 10);
  const m = /^(\d{1,2})[- ]([A-Za-z]{3})[a-z]*[- ](\d{4})/.exec(t);
  if (!m) return null;
  const mo = MON[m[2].toLowerCase()];
  return mo ? `${m[3]}-${String(mo).padStart(2, "0")}-${m[1].padStart(2, "0")}` : null;
}

/** NSE large-deal snapshot → deals. kind: BULK | BLOCK | SHORT. valueCr = qty × price / 1e7 (exact arithmetic). */
export function parseLargeDeals(snap) {
  const out = [];
  const asOf = day(snap?.as_on_date);
  for (const [key, kind] of [["BULK_DEALS_DATA", "BULK"], ["BLOCK_DEALS_DATA", "BLOCK"], ["SHORT_DEALS_DATA", "SHORT"]]) {
    for (const r of Array.isArray(snap?.[key]) ? snap[key] : []) {
      const symbol = sym(r?.symbol), qty = num(r?.qty), price = num(r?.watp);
      const side = /^b/i.test(r?.buySell) ? "BUY" : /^s/i.test(r?.buySell) ? "SELL" : kind === "SHORT" ? "SHORT" : null;
      if (!symbol || !(qty > 0)) continue;
      out.push({
        kind, date: day(r?.date) || asOf, symbol, company: str(r?.name, 120), client: str(r?.clientName, 160), side, qty,
        price: price > 0 ? price : null, valueCr: price > 0 ? +(qty * price / 1e7).toFixed(2) : null
      });
    }
  }
  return out;
}

/** SAST Reg 29 disclosures (≥5% holders and every 2% change after that). */
export function parseSast(json) {
  const rows = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
  const out = [];
  for (const r of rows) {
    const symbol = sym(r?.symbol);
    if (!symbol) continue;
    const sale = /sale|dispos/i.test(r?.acqSaleType || "");
    const changePct = num(sale ? r?.totSaleShare : r?.totAcqShare);
    const period = String(r?.acquirerDate || "");
    const [from, to] = period.split(/\s+to\s+/i).map(day);
    out.push({
      symbol, company: str(r?.company, 120), acquirer: str(r?.acquirerName, 220), side: sale ? "SELL" : "BUY",
      mode: str(r?.acquisitionMode, 60), promoter: r?.promoterType === "Y", reg: str(r?.regType, 20),
      shares: num(sale ? r?.noOfShareSale : r?.noOfShareAcq), changePct, afterPct: num(r?.totAftShare),
      from: from || null, to: to || from || null, filed: day(r?.timestamp || r?.time), filing: httpsUrl(r?.attachement)
    });
  }
  return out;
}

/** List of insider (PIT) filings: one entry per filing with its XBRL link. */
export function parsePitList(json) {
  const rows = Array.isArray(json?.data) ? json.data : [];
  return rows.map(r => ({
    id: str(r?.xmlFileName, 400), symbol: sym(r?.symbol), company: str(r?.companyName, 120),
    filed: day(r?.broadcastDateTime), xml: httpsUrl(r?.xmlFileName), html: httpsUrl(r?.ixbrl), revised: /revis/i.test(r?.typeOfSubmission || "")
  })).filter(r => r.symbol && r.xml);
}

/** One PIT XBRL file → individual trades (person, category, buy/sell, shares, ₹ value, dates, mode). */
export function parsePitXml(xml, meta = {}) {
  const facts = {};
  for (const m of String(xml || "").matchAll(/<([A-Za-z-]+):([A-Za-z]+)\b[^>]*contextRef="([^"]+)"[^>]*>([^<]{0,300})<\/\1:\2>/g)) {
    (facts[m[3]] ||= {})[m[2]] = m[4].trim();
  }
  const main = facts.MainI || {};
  const out = [];
  for (const [ctx, f] of Object.entries(facts)) {
    if (!/^Disclosure\d+$/.test(ctx) || !f.NameOfThePerson) continue;
    const type = String(f.SecuritiesAcquiredOrDisposedTransactionType || "");
    const side = /buy|acqui|purchase|subscri|allot/i.test(type) ? "BUY" : /sell|dispos|sale/i.test(type) ? "SELL" : /pledge/i.test(type) ? "PLEDGE" : str(type, 20);
    const shares = num(f.SecuritiesAcquiredOrDisposedNumberOfSecurity);
    const value = num(f.SecuritiesAcquiredOrDisposedValueOfSecurity);
    // XBRL percentages are filed as fractions (0.0012 = 0.12%), as in the shareholding-pattern files.
    const pct = v => { const n = num(v); return n === null || n < 0 || n > 1 ? null : +(n * 100).toFixed(4); };
    out.push({
      symbol: sym(main.Symbol) || meta.symbol || null, company: str(main.NameOfTheCompany, 120) || meta.company || null,
      person: str(f.NameOfThePerson, 160), category: str(f.CategoryOfPerson, 60), instrument: str(f.TypeOfInstrument, 40),
      side, shares, valueCr: value !== null ? +(value / 1e7).toFixed(4) : null,
      avgPrice: value !== null && shares > 0 ? +(value / shares).toFixed(2) : null,
      beforePct: pct(f.SecuritiesHeldPriorToAcquisitionOrDisposalPercentageOfShareholding),
      afterPct: pct(f.SecuritiesHeldPostAcquistionOrDisposalPercentageOfShareholding),
      from: day(f.DateOfAllotmentAdviceOrAcquisitionOfSharesOrSaleOfSharesSpecifyFromDate),
      to: day(f.DateOfAllotmentAdviceOrAcquisitionOfSharesOrSaleOfSharesSpecifyToDate),
      mode: str(f.ModeOfAcquisitionOrDisposal, 60), filed: day(main.DateOfFiling) || meta.filed || null, filing: meta.html || meta.xml || null
    });
  }
  return out;
}

/** Corporate announcements → analyst / institutional-investor meet notices. */
export function parseMeets(json) {
  const rows = Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : [];
  return rows.filter(r => /analyst|institutional investor|con\.? call/i.test(r?.desc || "")).map(r => ({
    symbol: sym(r?.symbol), company: str(r?.sm_name, 120), at: str(r?.an_dt || r?.exchdisstime, 30), date: day(r?.an_dt || r?.exchdisstime),
    text: str(r?.attchmntText, 300), filing: httpsUrl(r?.attchmntFile)
  })).filter(r => r.symbol);
}

// ---------- analyst calls: ICICI Direct "Investing Ideas" table ----------

const decode = s => String(s || "").replace(/<[^>]+>/g, " ").replace(/&#(\d{2,6});/g, (_, d) => String.fromCodePoint(Number(d))).replace(/&#x([0-9a-f]{2,6});/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();

/** Rows of the ICICI Direct investing-ideas table: company, entry, target, stop loss, call time, horizon, action, report PDF. */
export function parseIciciIdeas(html) {
  const tbody = /Call Date[\s\S]*?<tbody[^>]*>([\s\S]*?)<\/tbody>/i.exec(String(html || ""))?.[1] || "";
  const out = [];
  for (const tr of tbody.split(/<tr[\s>]/i).slice(1)) {
    const cells = [...tr.matchAll(/<td\b([^>]*)>([\s\S]*?)<\/td>/gi)].map(m => ({ attrs: m[1], html: m[2], text: decode(m[2]) }));
    if (cells.length < 9) continue;
    const slug = /href="https:\/\/www\.icicidirect\.com\/stocks\/([a-z0-9-]+)-share-price"/i.exec(cells[0].html)?.[1] || null;
    const when = /data-sort="(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}))?/.exec(cells[6].attrs);
    const pdf = /href=['"](https:\/\/mailcontent\.icicidirect\.com\/[^'"]+\.pdf)['"]/i.exec(tr)?.[1] || null;
    const action = cells[8].text.toUpperCase().match(/\b(BUY|SELL|HOLD|ACCUMULATE|REDUCE)\b/)?.[1] || null;
    const horizon = horizonDays(cells[7].text);
    const row = {
      company: cells[0].text.slice(0, 120), slug, entry: num(cells[2].text), target: num(cells[3].text),
      stopLoss: num(cells[5].text), date: when?.[1] || null, time: when?.[2] || null, durationText: cells[7].text.slice(0, 40),
      horizonDays: horizon, rating: action, report: pdf
    };
    if (row.company && row.date && row.target > 0 && row.entry > 0 && row.rating && row.report) out.push(row);
  }
  return out;
}
/** "12-18 Month" → 365 (the shorter end, as days); "3 Month" → 91; "1 Week" → 7. */
export function horizonDays(t) {
  const m = /(\d+)\s*(?:-\s*\d+\s*)?(day|week|month|year)/i.exec(String(t || ""));
  if (!m) return null;
  const n = Number(m[1]), u = m[2].toLowerCase();
  return Math.round(n * (u === "day" ? 1 : u === "week" ? 7 : u === "month" ? 30.42 : 365));
}

// ---------- company name → NSE symbol (EQUITY_L.csv) ----------

const STOP = new Set(["ltd", "limited", "the", "and", "co", "company", "corp", "corporation", "of", "inc", "pvt", "private"]);
export const nameTokens = s => String(s || "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9. ]/g, " ").split(/\s+/).map(t => t.replace(/\.+$/, "")).filter(t => t && !STOP.has(t));

/** EQUITY_L.csv → [{symbol, name, tokens}] (EQ/BE/BZ series). */
export function parseEquityList(csv) {
  const lines = String(csv || "").split(/\r?\n/).filter(Boolean);
  const head = (lines.shift() || "").split(",").map(h => h.trim().toUpperCase());
  const iS = head.indexOf("SYMBOL"), iN = head.indexOf("NAME OF COMPANY");
  if (iS < 0 || iN < 0) return [];
  return lines.map(l => l.split(",")).map(c => ({ symbol: sym(c[iS]), name: str(c[iN], 160) })).filter(x => x.symbol && x.name).map(x => ({ ...x, tokens: nameTokens(x.name) }));
}

/**
 * Match an abbreviated company name ("HDFC Life Insur.", "Siemens Ener.Ind") to exactly one NSE company:
 * every token must be a prefix of the company's token in the same position. Ambiguous or no match → null.
 */
export function matchSymbol(name, list) {
  const q = nameTokens(String(name || "").replace(/\./g, ". ").replace(/-/g, " "));
  if (!q.length) return null;
  const hits = list.filter(x => q.length <= x.tokens.length && q.every((t, i) => x.tokens[i].startsWith(t)));
  if (hits.length === 1) return hits[0].symbol;
  const exact = hits.filter(x => x.tokens.length === q.length);
  return exact.length === 1 ? exact[0].symbol : null;
}

// ---------- historical bulk / block deals (NSE CSV download) ----------

/** Minimal CSV parser for quoted NSE downloads ("25,11,266" stays one field). */
export function parseCsv(text) {
  const rows = []; let row = [], f = "", q = false;
  const s = String(text || "").replace(/^﻿/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && s[i + 1] === "\n") i++; row.push(f); if (row.some(x => x !== "")) rows.push(row); row = []; f = ""; }
    else f += c;
  }
  row.push(f); if (row.some(x => x !== "")) rows.push(row);
  return rows;
}
/** NSE bulk/block historical CSV → deal rows (same shape as parseLargeDeals). */
export function parseDealsCsv(text, kind) {
  const [head, ...rows] = parseCsv(text);
  if (!head) return [];
  const H = head.map(h => h.trim().toLowerCase());
  const col = re => H.findIndex(h => re.test(h));
  const iD = col(/^date/), iS = col(/^symbol/), iN = col(/security name/), iC = col(/client/), iB = col(/buy/), iQ = col(/quantity/), iP = col(/price/);
  if ([iD, iS, iQ].some(i => i < 0)) return [];
  const out = [];
  for (const r of rows) {
    const symbol = sym(r[iS]), qty = num(r[iQ]), price = num(r[iP]), date = day(r[iD]);
    if (!symbol || !(qty > 0) || !date) continue;
    out.push({ kind, date, symbol, company: str(r[iN], 120), client: str(r[iC], 160), side: /^b/i.test(r[iB] || "") ? "BUY" : /^s/i.test(r[iB] || "") ? "SELL" : null,
      qty, price: price > 0 ? price : null, valueCr: price > 0 ? +(qty * price / 1e7).toFixed(2) : null });
  }
  return out;
}

// ---------- shareholding pattern: named holders ----------

/** Shareholding-pattern filing list → [{symbol, company, quarter, xbrl, recordId}]. */
export function parseShpList(json) {
  const rows = Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : [];
  return rows.map(r => ({ symbol: sym(r?.symbol), company: str(r?.name, 120), quarter: day(r?.date), xbrl: httpsUrl(r?.xbrl), recordId: str(String(r?.recordId ?? ""), 20),
    promoterPct: num(r?.pr_and_prgrp), publicPct: num(r?.public_val), revised: r?.revisedData === "Y" })).filter(r => r.symbol && r.xbrl && r.quarter);
}
const CATEGORY = s => s.replace(/^DetailsOfSharesHeldBy/, "").replace(/HoldingNominalShareCapitalInExcessOfRsTwoLakh/, " (over ₹2 lakh)")
  .replace(/([a-z])([A-Z])/g, "$1 $2").replace(/\bOr\b/g, "or").replace(/\bHUF\b/, "HUF").trim();
/**
 * One shareholding-pattern XBRL → named holders. Names sit in "D_<Category>_ContextN" and the numbers in "<Category>_ContextN".
 * Promoter-group entries carry TypeOfPromoterShareholding. PAN numbers in the filing are never read into the result.
 */
export function parseShpXml(xml) {
  const ctx = {};
  for (const m of String(xml || "").matchAll(/<([A-Za-z-]+):([A-Za-z]+)\b[^>]*contextRef="([^"]+)"[^>]*>([^<]{0,300})<\/\1:\2>/g)) {
    if (/PermanentAccountNumber/i.test(m[2])) continue;
    (ctx[m[3]] ||= {})[m[2]] = m[4].trim();
  }
  const main = Object.entries(ctx).filter(([k]) => /^Main/.test(k)).reduce((a, [, v]) => ({ ...a, ...v }), {});
  const holders = [];
  for (const [k, v] of Object.entries(ctx)) {
    const m = /^D_(.+_Context\d+)$/.exec(k);
    if (!m || !v.NameOfTheShareholder) continue;
    const nums = ctx[m[1]] || {};
    const shares = num(nums.NumberOfShares ?? nums.NumberOfFullyPaidUpEquityShares);
    const frac = num(nums.ShareholdingAsAPercentageOfTotalNumberOfShares);
    const name = str(v.NameOfTheShareholder, 200)?.replace(/\s+\.$/, "");
    if (!name || /^\*+$/.test(name)) continue;
    holders.push({ name, category: CATEGORY(m[1].replace(/_Context\d+$/, "")).slice(0, 80), promoter: "TypeOfPromoterShareholding" in v,
      shares, pct: frac !== null && frac >= 0 && frac <= 1 ? +(frac * 100).toFixed(2) : null });
  }
  return { symbol: sym(main.Symbol), company: str(main.NameOfTheCompany, 120), reportDate: day(main.DateOfReport), holders };
}

// ---------- analyst calls: PL Capital research list ----------

/** PL Capital research page → company reports: headline, date, Bloomberg-style ticker, rating if stated, report PDF. */
export function parsePlReports(html) {
  const out = [];
  const re = /<p>([^<]{10,400})<\/p>\s*<span[^>]*search-date[^>]*>\s*([^<]+?)\s*<\/span>[\s\S]{0,400}?href="(https:\/\/(?:www\.)?plindia\.com\/ResReport\/[^"]+\.pdf)"/gi;
  for (const m of String(html || "").matchAll(re)) {
    const headline = decode(m[1]).replace(/[‘’]/g, "'").replace(/[–—]/g, "-");
    const ticker = /\(([A-Z0-9&-]{2,20}) IN\)/.exec(headline)?.[1] || null;
    if (!ticker) continue; // sector / strategy notes have no company ticker
    const dm = /^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/.exec(decode(m[2]));
    const date = dm ? day(`${dm[1]}-${dm[2].slice(0, 3)}-${dm[3]}`) : null;
    const rating = headline.toUpperCase().match(/'(BUY|SELL|HOLD|ACCUMULATE|REDUCE)'|\b(?:TO|MAINTAIN|RETAIN|REITERATE|INITIATE[A-Z ]*?)\s+'?(BUY|SELL|HOLD|ACCUMULATE|REDUCE)\b/);
    out.push({ headline: headline.slice(0, 240), company: headline.split("(")[0].trim().slice(0, 120), ticker, date, rating: rating ? (rating[1] || rating[2]) : null, report: m[3] });
  }
  return out;
}
