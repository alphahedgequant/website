// US insider trades from SEC Form 4 (ownershipDocument XML on EDGAR). Pure functions only.
// Only open-market purchases (code P) and sales (code S) of non-derivative securities are kept:
// grants, option exercises, tax withholding, gifts and conversions are not market trades.

export const SEC_SOURCE = "U.S. Securities and Exchange Commission, EDGAR Form 4 filings (Statement of Changes in Beneficial Ownership)";

const unesc = s => String(s ?? "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&amp;/g, "&");
const blocks = (xml, tag) => [...String(xml).matchAll(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, "g"))].map(m => m[1]);
const first = (xml, tag) => blocks(xml, tag)[0] ?? null;
/** Text of <tag>…</tag>, or of <tag><value>…</value></tag>. */
function text(xml, tag) {
  const b = first(xml, tag);
  if (b === null) return null;
  const v = first(b, "value");
  const t = unesc((v ?? b).replace(/<[^>]+>/g, "")).trim();
  return t === "" ? null : t;
}
const num = (xml, tag) => { const t = text(xml, tag); if (t === null) return null; const n = Number(t.replace(/,/g, "")); return Number.isFinite(n) ? n : null; };
const flag = (xml, tag) => { const t = (text(xml, tag) || "").toLowerCase(); return t === "1" || t === "true"; };

/**
 * Issuer ticker as filed -> a clean exchange ticker, or null for unlisted issuers.
 * Filers write "NONE" / "N/A" for unlisted companies, "NASDAQ:SVC" with an exchange prefix, or "BIO, BIO.B" for two classes.
 */
export function normalizeTicker(raw) {
  let t = String(raw || "").toUpperCase().trim();
  if (!t) return null;
  t = t.replace(/^(NASDAQ|NYSE(?: AMERICAN| ARCA)?|AMEX|OTC(?:QB|QX)?|CBOE|NYSEAMERICAN)\s*[:\-]\s*/, "");
  if (/^(NONE|N\s*\/\s*A|NA|NOT\s*APPLICABLE|NULL|TBD|-+)$/.test(t)) return null;
  t = t.split(/[\s,;/]+/).filter(Boolean)[0] || "";
  if (/^(NONE|N\/?A|NA|NOTAPPLICABLE|NOT|NULL|TBD|-+)$/.test(t)) return null;
  return /^[A-Z][A-Z0-9.\-]{0,6}$/.test(t) ? t : null;
}

export function parseForm4(xml) {
  const s = String(xml || "");
  if (!/<ownershipDocument\b/.test(s)) throw new Error("Not a Form 4 ownership document");
  const issuer = first(s, "issuer") || "";
  const owners = blocks(s, "reportingOwner").map(o => {
    const rel = first(o, "reportingOwnerRelationship") || "";
    return {
      cik: text(o, "rptOwnerCik"), name: text(o, "rptOwnerName"),
      director: flag(rel, "isDirector"), officer: flag(rel, "isOfficer"), tenPct: flag(rel, "isTenPercentOwner"), other: flag(rel, "isOther"),
      title: text(rel, "officerTitle"), otherText: text(rel, "otherText"),
    };
  });
  const txns = blocks(first(s, "nonDerivativeTable") || "", "nonDerivativeTransaction").map(t => ({
    security: text(t, "securityTitle"),
    date: (text(t, "transactionDate") || "").slice(0, 10) || null,
    code: text(first(t, "transactionCoding") || "", "transactionCode"),
    shares: num(t, "transactionShares"),
    price: num(t, "transactionPricePerShare"),
    ad: text(t, "transactionAcquiredDisposedCode"),
    after: num(t, "sharesOwnedFollowingTransaction"),
    direct: text(t, "directOrIndirectOwnership"),
  }));
  return {
    type: text(s, "documentType"),
    period: text(s, "periodOfReport"),
    issuer: { cik: text(issuer, "issuerCik"), name: text(issuer, "issuerName"), symbol: normalizeTicker(text(issuer, "issuerTradingSymbol")) },
    owners,
    plan10b51: flag(s, "aff10b5One"),
    txns,
    exercised: /<derivativeTransaction\b[\s\S]*?<transactionCode>\s*[MX]\s*</.test(s),
  };
}

/** "CEO", "Director", "10% owner"... for the first reporting owner (joint filers share the trade). */
export function roleOf(o) {
  if (!o) return null;
  const parts = [];
  if (o.officer) parts.push(cleanTitle(o.title) || "Officer");
  if (o.director) parts.push("Director");
  if (o.tenPct) parts.push("10% owner");
  if (!parts.length && o.other) parts.push(o.otherText || "Other");
  return parts.join(", ") || null;
}
function cleanTitle(t) {
  if (!t) return null;
  const x = t.replace(/\s+/g, " ").trim();
  if (/^(chief executive officer|ceo)\b/i.test(x)) return "CEO";
  if (/^(chief financial officer|cfo)\b/i.test(x)) return "CFO";
  if (/^(chief operating officer|coo)\b/i.test(x)) return "COO";
  return x.length > 40 ? x.slice(0, 38) + "…" : x;
}

/**
 * One filing -> its open-market trade summary, or null when it has no P/S trade with a price.
 * Buys and sells in one filing are netted per side; the record is classed by the larger side.
 */
export function summarizeForm4(doc, { adsh, filed } = {}) {
  const ps = doc.txns.filter(t => (t.code === "P" || t.code === "S") && t.shares > 0 && t.price > 0);
  if (!ps.length) return null;
  const side = code => {
    const xs = ps.filter(t => t.code === code);
    const shares = xs.reduce((a, t) => a + t.shares, 0), value = xs.reduce((a, t) => a + t.shares * t.price, 0);
    return { shares, value, n: xs.length };
  };
  const buy = side("P"), sell = side("S");
  const isBuy = buy.value >= sell.value;
  const main = isBuy ? buy : sell, code = isBuy ? "P" : "S";
  const xs = ps.filter(t => t.code === code);
  const last = xs[xs.length - 1];
  const after = last.after;
  // Holding change: shares traded vs holding before (after - bought, or after + sold) in that ownership line.
  // Only when the filing holds nothing but these trades (exercises or grants in between would distort it).
  const pure = doc.txns.every(t => t.code === code);
  const before = after === null || !pure ? null : isBuy ? after - main.shares : after + main.shares;
  const owner = doc.owners[0] || {};
  const dates = xs.map(t => t.date).filter(Boolean).sort();
  return {
    adsh, filed: filed || null,
    side: isBuy ? "BUY" : "SELL",
    symbol: doc.issuer.symbol, issuer: doc.issuer.name, issuerCik: doc.issuer.cik,
    owner: owner.name || null, ownerCik: owner.cik || null, role: roleOf(owner),
    insider: !!(owner.officer || owner.director), tenPct: !!owner.tenPct,
    jointFilers: Math.max(0, doc.owners.length - 1),
    tradeDate: dates[0] || doc.period || null, tradeDateEnd: dates[dates.length - 1] || null,
    shares: Math.round(main.shares), value: Math.round(main.value), price: main.shares > 0 ? Math.round(main.value / main.shares * 10000) / 10000 : null,
    trades: main.n,
    sharesAfter: after === null ? null : Math.round(after),
    holdingChangePct: before && before > 0 ? Math.round(main.shares / before * 10000) / 100 : null,
    plan10b51: doc.plan10b51,
    withExercise: !!doc.exercised || doc.txns.some(t => t.code === "M" || t.code === "X"),
    otherSide: isBuy ? (sell.value > 0 ? Math.round(sell.value) : 0) : (buy.value > 0 ? Math.round(buy.value) : 0),
  };
}

export function filingUrl(cik, adsh) {
  const c = String(Number(cik));
  return `https://www.sec.gov/Archives/edgar/data/${c}/${String(adsh).replace(/-/g, "")}/${adsh}-index.htm`;
}

/** EDGAR full-text search hit -> {adsh, file, cik, filed}. */
export function eftsHit(h) {
  const [adsh, file] = String(h?._id || "").split(":");
  const src = h?._source || {};
  if (!/^\d{10}-\d{2}-\d{6}$/.test(adsh) || !file || !/\.xml$/i.test(file)) return null;
  return { adsh, file, cik: (src.ciks || [])[0] || null, filed: src.file_date || null };
}
export const form4XmlUrl = hit => `https://www.sec.gov/Archives/edgar/data/${Number(hit.cik)}/${hit.adsh.replace(/-/g, "")}/${hit.file}`;

/**
 * Board from stored trade records (any order). Window is by filing date.
 * clusters: issuers where 2+ different insiders bought in the window.
 */
export function insiderBoard(rows, { minValue = 0 } = {}) {
  // Unlisted issuers are not market trades; tickers stored before normalisation are cleaned here too.
  const list = (rows || []).map(r => (r ? { ...r, symbol: normalizeTicker(r.symbol) } : r)).filter(r => r && r.symbol && r.value >= minValue);
  const buys = list.filter(r => r.side === "BUY"), sells = list.filter(r => r.side === "SELL");
  const byValue = (a, b) => b.value - a.value;
  const clusters = new Map();
  for (const r of buys) {
    if (!r.symbol) continue;
    const c = clusters.get(r.symbol) || { symbol: r.symbol, issuer: r.issuer, issuerCik: r.issuerCik, owners: new Set(), value: 0, filings: 0, last: null, roles: new Set() };
    c.owners.add(r.ownerCik || r.owner); c.value += r.value; c.filings++; if (r.role) c.roles.add(r.role);
    if (!c.last || r.filed > c.last) c.last = r.filed;
    clusters.set(r.symbol, c);
  }
  const clusterRows = [...clusters.values()].filter(c => c.owners.size >= 2)
    .map(c => ({ symbol: c.symbol, issuer: c.issuer, issuerCik: c.issuerCik, insiders: c.owners.size, value: c.value, filings: c.filings, last: c.last, roles: [...c.roles].slice(0, 4) }))
    .sort((a, b) => b.insiders - a.insiders || b.value - a.value);
  const sum = xs => xs.reduce((a, r) => a + r.value, 0);
  return {
    totals: { buys: buys.length, sells: sells.length, buyValue: sum(buys), sellValue: sum(sells), plannedSells: sells.filter(r => r.plan10b51).length },
    topBuys: [...buys].sort(byValue).slice(0, 100),
    topSells: [...sells].sort(byValue).slice(0, 100),
    clusters: clusterRows.slice(0, 50),
    latest: [...list].sort((a, b) => (b.filed || "").localeCompare(a.filed || "") || b.value - a.value).slice(0, 150),
  };
}

/** Yahoo symbol for a US ticker (class shares use a dash: BRK.B -> BRK-B). */
export const yahooSymbol = s => String(s || "").trim().toUpperCase().replace(/\./g, "-");

/** Last close on or before `date` from [[date, close], ...] sorted ascending. */
export function closeOnOrBefore(series, date) {
  let hit = null;
  for (const [d, c] of series || []) { if (d <= date) hit = [d, c]; else break; }
  return hit;
}

/**
 * Adds returns to trade records from cached daily closes (pxMap: symbol -> [[date, close], ...]).
 * sinceFiledPct: latest close vs the close on the filing date (what someone acting on the public filing got).
 * vsInsiderPct: latest close vs the insider's own average price.
 */
export function attachReturns(rows, pxMap) {
  const pct = (a, b) => (a > 0 && b > 0 ? Math.round((a / b - 1) * 10000) / 100 : null);
  return (rows || []).map(r => {
    const s = pxMap?.[yahooSymbol(r.symbol)];
    if (!s || !s.length || !r.filed) return r;
    const at = closeOnOrBefore(s, r.filed), last = s[s.length - 1];
    if (!at || last[0] < r.filed) return { ...r, lastClose: last[1], lastDate: last[0], vsInsiderPct: pct(last[1], r.price) };
    return { ...r, filedClose: at[1], lastClose: last[1], lastDate: last[0], sinceFiledPct: last[0] > at[0] ? pct(last[1], at[1]) : 0, vsInsiderPct: pct(last[1], r.price) };
  });
}

/** Average and hit rate of since-filing returns for a side. */
export function returnStats(rows) {
  const xs = (rows || []).map(r => r.sinceFiledPct).filter(x => x !== null && x !== undefined);
  if (!xs.length) return { n: 0, avg: null, median: null, up: 0 };
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return { n: xs.length, avg: Math.round(xs.reduce((a, b) => a + b, 0) / xs.length * 100) / 100, median: s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2 * 100) / 100, up: xs.filter(x => x > 0).length };
}
