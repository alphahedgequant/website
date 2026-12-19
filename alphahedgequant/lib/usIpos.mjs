// US IPOs from SEC EDGAR final prospectuses (Form 424B4). Pure functions only.
// A 424B4 is the final prospectus filed after pricing; follow-on offerings use it too, so each one is
// checked for IPO language about the shares themselves before it counts.

export const US_IPO_SOURCE = "U.S. Securities and Exchange Commission, EDGAR final prospectuses (Rule 424(b)(4))";

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", ndash: "–", mdash: "—", bull: "•", reg: "®", trade: "™", hellip: "…" };
/** HTML -> plain text with single spaces. */
export function htmlText(html) {
  return String(html || "")
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&([a-z]+);/gi, (m, e) => ENT[e.toLowerCase()] ?? m)
    .replace(/[\u00a0\u2007\u202f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const SECURITY = "(?:class [a-z] )?(?:common stock|common shares|ordinary shares|shares|american depositary shares|ADSs|units|securities)";
const IPO_RES = [
  new RegExp(`(?:prior to|before) (?:this|the) offering,? (?:there has been|there was|there is) no (?:established )?public (?:trading )?market for (?:our|the|its) ${SECURITY}`, "i"),
  new RegExp(`there (?:is|has been) (?:currently )?no (?:established )?public (?:trading )?market for (?:our|the) ${SECURITY}[^.]{0,80}(?:prior to|before) this offering`, "i"),
  /this is (?:our|the|an) initial public offering/i,
  /this is (?:the )?initial public offering of (?:our|the)/i,
];
const EXCHANGES = [
  ["Nasdaq Global Select Market", "Nasdaq GS"], ["Nasdaq Global Market", "Nasdaq GM"], ["Nasdaq Capital Market", "Nasdaq CM"],
  ["NYSE American", "NYSE American"], ["NYSE Texas", "NYSE Texas"], ["NYSE Arca", "NYSE Arca"], ["New York Stock Exchange", "NYSE"], ["Cboe BZX", "Cboe BZX"], ["Nasdaq", "Nasdaq"],
];
const money = s => { const n = Number(String(s).replace(/,/g, "")); return Number.isFinite(n) && n > 0 ? n : null; };

/**
 * Plain text of a 424B4 (the first part is enough) -> IPO facts, or {ipo:false}.
 * Everything not found is null; nothing is guessed.
 */
export function parseIpoProspectus(text, { sic = null, displayName = "" } = {}) {
  const t = String(text || "").slice(0, 400000);
  const head = t.slice(0, 12000); // cover page
  const ipo = IPO_RES.some(re => re.test(t.slice(0, 200000)));
  const spac = sic === "6770" || /\bblank check company\b/i.test(head);
  if (!ipo) return { ipo: false, spac };
  const unit = /american depositary shares|\bADSs?\b/i.test(head.slice(0, 3000)) ? "ADS" : spac && /\bunits?\b/i.test(head.slice(0, 3000)) ? "unit" : "share";
  let price = null;
  const UNIT = "(?:share|common share|ordinary share|ADS|American Depositary Share|unit)";
  const PRICE_RES = [
    new RegExp(`initial public offering price (?:of (?:our |the )?[a-z ]{0,40}?)?(?:per ${UNIT} )?(?:is|of|will be|was) (?:US)?\\$ ?([\\d,]+(?:\\.\\d+)?)`, "i"),
    new RegExp(`at an initial public offering price of (?:US)?\\$ ?([\\d,]+(?:\\.\\d+)?)`, "i"),
    new RegExp(`(?:public )?offering price (?:per ${UNIT} )?(?:is|of) (?:US)?\\$ ?([\\d,]+(?:\\.\\d+)?)(?: per ${UNIT})?`, "i"),
  ];
  for (const re of PRICE_RES) { const m = head.match(re) || t.slice(0, 80000).match(re); if (m) { const v = money(m[1]); if (v && v >= 0.5) { price = v; break; } } }
  if (price === null) {
    // Last resort: a "$X per share" on the cover that is not a par value or an exercise price.
    for (const m of head.matchAll(/(par value|exercise price of|exercise price)?[^$]{0,25}(?:US)?\$ ?([\d,]+(?:\.\d+)?) per (?:share|ADS|unit)\b/gi)) {
      if (m[1]) continue; const v = money(m[2]); if (v && v >= 0.5) { price = v; break; }
    }
  }
  let shares = null;
  const sm = head.slice(0, 4000).match(/([\d]{1,3}(?:,\d{3}){1,4})\s+(?:Shares|Units|American Depositary Shares|ADSs|Ordinary Shares|Class [A-Z] (?:Common Stock|Ordinary Shares)|shares of (?:Class [A-Z] )?(?:common stock|ordinary shares))/i);
  if (sm) shares = money(sm[1]);
  let exchange = null;
  const listing = t.slice(0, 60000);
  for (const [name, short] of EXCHANGES) { const i = listing.search(new RegExp(name.replace(/ /g, "\\s+"), "i")); if (i >= 0) { exchange = short; break; } }
  let symbol = null;
  const sym = listing.match(/under the (?:trading )?symbols? [“"']([A-Z][A-Z.]{0,5})[”"']/);
  if (sym) symbol = sym[1].replace(/\.$/, "");
  if (!symbol) { const d = String(displayName).match(/\(([A-Z][A-Z.\-]{0,6})(?:,[^)]*)?\)/); if (d) symbol = d[1]; }
  const company = String(displayName).replace(/\s+\(CIK.*$/, "").replace(/\s+\([A-Z.,\s-]+\)\s*$/, "").trim() || null;
  return { ipo: true, spac, unit, price, shares, dealSize: price && shares ? Math.round(price * shares) : null, exchange, symbol, company };
}

/** Yahoo daily bars after pricing -> debut and since-IPO performance vs the IPO price. */
export function ipoPerformance(bars, price, pricedOn) {
  const after = (bars || []).filter(b => b.date >= pricedOn && b.close > 0);
  if (!after.length || !(price > 0)) return { listed: null, open: null, firstClose: null, firstDayPct: null, openPct: null, last: null, lastDate: null, sincePct: null };
  const d1 = after[0], last = after[after.length - 1];
  const pct = x => (x > 0 ? Math.round((x / price - 1) * 10000) / 100 : null);
  return { listed: d1.date, open: d1.open ?? null, firstClose: d1.close, firstDayPct: pct(d1.close), openPct: pct(d1.open), last: last.close, lastDate: last.date, sincePct: pct(last.close) };
}

export function yahooDaily(json) {
  const r = json?.chart?.result?.[0];
  if (!r) return [];
  const off = (r.meta?.gmtoffset || 0) * 1000, ts = r.timestamp || [], q = r.indicators?.quote?.[0] || {};
  return ts.map((t, i) => ({ date: new Date(t * 1000 + off).toISOString().slice(0, 10), open: q.open?.[i] ?? null, close: q.close?.[i] ?? null })).filter(b => b.close > 0);
}

export function usIpoBoard(list) {
  const rows = (list || []).filter(r => r && r.ipo).sort((a, b) => (b.filed || "").localeCompare(a.filed || ""));
  const ops = rows.filter(r => !r.spac);
  const withDebut = ops.filter(r => r.firstDayPct !== null && r.firstDayPct !== undefined);
  const avg = xs => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length * 100) / 100 : null);
  const med = xs => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2 * 100) / 100; };
  return {
    rows,
    stats: {
      ipos: ops.length, spacs: rows.length - ops.length,
      raised: ops.reduce((a, r) => a + (r.dealSize || 0), 0),
      avgFirstDay: avg(withDebut.map(r => r.firstDayPct)), medianFirstDay: med(withDebut.map(r => r.firstDayPct)),
      upFirstDay: withDebut.filter(r => r.firstDayPct > 0).length, withDebut: withDebut.length,
      aboveIssue: ops.filter(r => r.sincePct > 0).length, withPrice: ops.filter(r => r.sincePct !== null && r.sincePct !== undefined).length,
    },
  };
}

/** "...initial public offering price will be between $14.00 and $16.00 per share" -> {low, high}; null if not stated. */
export function parsePriceRange(text) {
  const t = String(text || "").slice(0, 120000);
  const m = t.match(/(?:initial public offering price|public offering price|offering price)[^.]{0,120}?between (?:US)?\$ ?([\d,]+(?:\.\d+)?) and (?:US)?\$ ?([\d,]+(?:\.\d+)?)/i)
    || t.match(/price range of (?:US)?\$ ?([\d,]+(?:\.\d+)?) (?:to|and) (?:US)?\$ ?([\d,]+(?:\.\d+)?)/i);
  if (!m) return null;
  const low = Number(m[1].replace(/,/g, "")), high = Number(m[2].replace(/,/g, ""));
  return low > 0 && high >= low && high < 10000 ? { low, high } : null;
}

/**
 * Registration filings (S-1, F-1 and amendments) grouped by company -> the pipeline: companies that filed with
 * IPO language and have not filed a final prospectus. pricedCiks: CIKs that already have an IPO 424B4.
 */
export function ipoPipeline(filings, pricedCiks = new Set()) {
  const byCik = new Map();
  for (const f of filings || []) {
    if (!f || !f.cik || !f.ipo) continue;
    const g = byCik.get(f.cik) || { cik: f.cik, company: f.company, filings: [] };
    g.filings.push(f); if (f.company) g.company = f.company;
    byCik.set(f.cik, g);
  }
  const out = [];
  for (const g of byCik.values()) {
    if (pricedCiks.has(String(Number(g.cik)))) continue;
    const fs = g.filings.sort((a, b) => (a.filed || "").localeCompare(b.filed || ""));
    const latest = fs[fs.length - 1], withRange = [...fs].reverse().find(f => f.range);
    const withSym = [...fs].reverse().find(f => f.symbol), withEx = [...fs].reverse().find(f => f.exchange);
    out.push({
      cik: g.cik, company: g.company, spac: fs.some(f => f.spac), unit: latest.unit || "share",
      firstFiled: fs[0].filed, lastFiled: latest.filed, lastForm: latest.form, amendments: fs.filter(f => /\/A$/.test(f.form || "")).length,
      range: withRange ? withRange.range : null, symbol: withSym ? withSym.symbol : null, exchange: withEx ? withEx.exchange : null,
      shares: withRange?.shares ?? null, doc: latest.doc,
    });
  }
  // Companies with a price range are closest to pricing; then the most recently active.
  return out.sort((a, b) => (b.range ? 1 : 0) - (a.range ? 1 : 0) || (b.lastFiled || "").localeCompare(a.lastFiled || ""));
}
