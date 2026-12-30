// Extra analysis for each IPO page, built only from data we hold: the issue terms (lot size, upper price),
// NSE's category-wise subscription captured while the issue was open, and daily prices after listing.
// Pure functions only (no network), so they can be tested. Nothing is estimated where the data is missing.

const num = x => (typeof x === "number" && Number.isFinite(x) ? x : null);
const r2 = x => Math.round(x * 100) / 100;
const r1 = x => Math.round(x * 10) / 10;
const median = xs => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
// InvIT and REIT issues have their own investor categories (no ₹2 lakh retail band), so they are left out.
const isTrust = ipo => /invit|\breit\b|investment trust/i.test(String(ipo?.name || ""));
const isMain = ipo => ipo?.segment === "Mainboard" && !isTrust(ipo);
const dayNum = d => (typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) ? Date.parse(d + "T00:00:00Z") / 86400000 : null);

// SEBI ICDR investor categories for mainboard issues: retail individuals bid up to ₹2 lakh; small non-institutional
// investors (sNII) more than ₹2 lakh and up to ₹10 lakh; big non-institutional investors (bNII) more than ₹10 lakh.
const RETAIL_MAX = 200000, SNII_MAX = 1000000;

/**
 * Application sizes per category at the upper price, for a mainboard issue with a lot size and price.
 * [{category, minLots, minShares, minAmount, maxLots, maxShares, maxAmount}] (max null = no upper limit). null when not computable.
 */
export function applicationSizes(ipo) {
  const lot = num(ipo?.lotSize), price = num(ipo?.issuePrice);
  if (!isMain(ipo) || !(lot > 0) || !(price > 0)) return null;
  const lotValue = lot * price;
  const retailMax = Math.floor(RETAIL_MAX / lotValue);
  if (retailMax < 1) return null;
  const sniiMin = retailMax + 1, sniiMax = Math.floor(SNII_MAX / lotValue);
  const row = (category, a, b) => ({ category, minLots: a, minShares: a * lot, minAmount: r2(a * lotValue), maxLots: b, maxShares: b === null ? null : b * lot, maxAmount: b === null ? null : r2(b * lotValue) });
  const out = [row("Retail (up to ₹2 lakh)", 1, retailMax)];
  if (sniiMax >= sniiMin) {
    out.push(row("Small NII (₹2–10 lakh)", sniiMin, sniiMax));
    out.push(row("Big NII (above ₹10 lakh)", sniiMax + 1, null));
  }
  return out;
}

/**
 * Chance that a minimum-size application gets shares, from the category's times-subscribed figure.
 * Retail and sNII allot the minimum application size by lottery when oversubscribed, so with every applicant
 * bidding the minimum the chance is about 1 / times-subscribed. Bigger bids raise the figure without adding
 * applicants, so the real chance per application is usually somewhat better. Mainboard only.
 */
export function allotmentOdds(ipo, subs) {
  if (!isMain(ipo) || !Array.isArray(subs)) return [];
  const pick = re => subs.find(s => re.test(String(s?.category || "")) && num(s?.timesSub) !== null);
  const out = [];
  for (const [label, re] of [["Retail", /^RETAIL$/i], ["Small NII (₹2–10 lakh)", /^SNII/i]]) {
    const s = pick(re);
    if (!s) continue;
    const t = s.timesSub;
    if (t <= 0) continue;
    out.push({ category: label, timesSub: t, full: t <= 1, chancePct: t <= 1 ? 100 : r1(100 / t), oneIn: t >= 2 ? Math.round(t) : null });
  }
  return out;
}

/**
 * Summary of trading after listing from daily bars [[YYYY-MM-DD, open, close], ...] (oldest first).
 * Accepted only when the first bar is the listing day itself, which also confirms the symbol is this company.
 */
export function summarizeAftermarket(bars, { issuePrice, listingDate } = {}) {
  const ip = num(issuePrice);
  const rows = (Array.isArray(bars) ? bars : []).filter(b => Array.isArray(b) && typeof b[0] === "string" && num(b[2]) > 0);
  if (!(ip > 0) || !rows.length || !listingDate || rows[0][0] !== listingDate) return null;
  const firstOpen = num(rows[0][1]) > 0 ? rows[0][1] : null;
  // Guard against a wrong symbol: a debut far outside any plausible range of the issue price is rejected.
  const ref = firstOpen ?? rows[0][2];
  if (ref < ip * 0.3 || ref > ip * 5) return null;
  const firstClose = rows[0][2];
  const last = rows[rows.length - 1];
  let hi = rows[0], lo = rows[0];
  for (const b of rows) { if (b[2] > hi[2]) hi = b; if (b[2] < lo[2]) lo = b; }
  const pct = (a, b) => r2((a / b - 1) * 100);
  const step = Math.max(1, Math.ceil(rows.length / 60));
  const spark = rows.filter((_, i) => i % step === 0 || i === rows.length - 1).map(b => r2(b[2]));
  return {
    listingDate, issuePrice: ip, sessions: rows.length,
    firstOpen: firstOpen === null ? null : r2(firstOpen), firstClose: r2(firstClose),
    openPct: firstOpen === null ? null : pct(firstOpen, ip), day1Pct: pct(firstClose, ip),
    lastDay: last[0], lastClose: r2(last[2]), sinceIssuePct: pct(last[2], ip), sinceDay1Pct: pct(last[2], firstClose),
    high: { day: hi[0], close: r2(hi[2]), pct: pct(hi[2], ip) }, low: { day: lo[0], close: r2(lo[2]), pct: pct(lo[2], ip) },
    spark
  };
}

const sp = x => (x > 0 ? "+" : "") + x.toFixed(1).replace(/\.0$/, "") + "%";
const rs = x => "₹" + x.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const day = d => new Date(d + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Plain sentences about trading after listing. */
export function aftermarketSentences(name, s) {
  if (!s) return [];
  const out = [];
  const first = s.firstOpen !== null
    ? `On its first day (${day(s.listingDate)}) ${name} opened at ${rs(s.firstOpen)} (${sp(s.openPct)} vs the ${rs(s.issuePrice)} issue price) and closed at ${rs(s.firstClose)} (${sp(s.day1Pct)}).`
    : `On its first day (${day(s.listingDate)}) ${name} closed at ${rs(s.firstClose)}, ${sp(s.day1Pct)} vs the ${rs(s.issuePrice)} issue price.`;
  out.push(first);
  if (s.sessions > 1) {
    const held = s.sinceIssuePct >= 0 ? "above" : "below";
    out.push(`After ${s.sessions} trading sessions, the last close was ${rs(s.lastClose)} on ${day(s.lastDay)}: ${sp(s.sinceIssuePct)} vs the issue price (${held} it) and ${sp(s.sinceDay1Pct)} vs the first-day close.`);
    if (s.high.day !== s.listingDate || s.low.day !== s.listingDate)
      out.push(`Its highest close since listing was ${rs(s.high.close)} (${sp(s.high.pct)}) on ${day(s.high.day)}, and its lowest was ${rs(s.low.close)} (${sp(s.low.pct)}) on ${day(s.low.day)}.`);
  }
  return out;
}

/**
 * How this IPO's return since issue compares with other mainboard IPOs listed within `windowDays` that we have prices for.
 * store: {SYMBOL: summary}. Returns null with fewer than 5 such IPOs.
 */
export function aftermarketPeers(ipo, all, store, { windowDays = 180 } = {}) {
  const a = dayNum(ipo?.listingDate);
  if (a === null || !store) return null;
  const peers = [...(all || [])].filter(x => isMain(x) && x.status === "listed" && x.symbol && store[x.symbol] && dayNum(x.listingDate) !== null && Math.abs(dayNum(x.listingDate) - a) <= windowDays);
  if (peers.length < 5) return null;
  const rets = peers.map(x => ({ id: x.id, r: store[x.symbol].sinceIssuePct }));
  const sorted = [...rets].sort((p, q) => q.r - p.r);
  const rank = sorted.findIndex(x => x.id === ipo.id) + 1;
  return { count: peers.length, above: rets.filter(x => x.r > 0).length, median: r1(median(rets.map(x => x.r))), rank: rank || null, windowDays };
}

const AFTER_KEEP_DAYS = 400;
const NSE_SYM = s => (typeof s === "string" && /^[A-Z0-9&-]{1,20}$/.test(s) ? s : null);
/** Mainboard IPOs listed in the last AFTER_KEEP_DAYS days with an NSE symbol and an issue price. */
export function aftermarketTargets(ipos, today = new Date().toISOString().slice(0, 10)) {
  const since = new Date(Date.parse(today + "T00:00:00Z") - AFTER_KEEP_DAYS * 86400000).toISOString().slice(0, 10);
  return [...(ipos || [])].filter(x => x?.segment === "Mainboard" && x.status === "listed" && NSE_SYM(x.symbol) && x.issuePrice > 0 && x.listingDate && x.listingDate >= since && x.listingDate <= today);
}


/** Listing prices from the debut store {ipoId: {price, listingDate, source}}: fills gaps, and replaces an SME price no exchange data backs. */
export function applyDebuts(rows, debuts) {
  let changed = 0;
  for (const r of rows || []) {
    const d = r?.status === "listed" && (!(r.listingPrice > 0) || (r.segment === "SME" && !r.listingSource)) && r.issuePrice > 0 ? debuts?.[r.id] : null;
    if (!d || !(d.price > 0) || d.listingDate !== r.listingDate) continue;
    r.listingPrice = d.price;
    r.listingGain = Math.round((d.price / r.issuePrice - 1) * 10000) / 100;
    r.listingGainComputed = true;
    r.listingSource = d.source;
    changed++;
  }
  return changed;
}

/**
 * Listing price = the open of the first trading session (NSE debut), where we hold it from daily bars.
 * Some provider records give the first-day close as the listing price; this replaces it and recomputes the gain.
 * afterMap: {SYMBOL: summary from summarizeAftermarket}. Returns the number of rows changed.
 */
export function applyDebutOpens(rows, afterMap) {
  let changed = 0;
  if (!afterMap) return 0;
  for (const r of rows || []) {
    if (r?.status !== "listed" || !r.symbol || !(r.issuePrice > 0)) continue;
    const s = afterMap[r.symbol];
    if (!s || !(s.firstOpen > 0) || s.listingDate !== r.listingDate) continue;
    if (r.listingPrice === s.firstOpen && r.listingSource) continue;
    r.listingPrice = s.firstOpen;
    r.listingGain = Math.round((s.firstOpen / r.issuePrice - 1) * 10000) / 100;
    r.listingGainComputed = true;
    r.listingSource = s.src === "NSE" ? "NSE debut-session open (NSE historical data)" : "NSE debut-session open (Yahoo daily bar)";
    changed++;
  }
  return changed;
}
