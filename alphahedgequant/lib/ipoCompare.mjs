// Per-IPO comparison against its peers (same board, listed within a window of the same date), built only
// from the stored snapshot. Gives each IPO page analysis that is specific to that issue, and related links.
// Pure functions only.

const num = x => (typeof x === "number" && Number.isFinite(x) ? x : null);
const dayNum = d => (typeof d === "string" && /^\d{4}-\d{2}-\d{2}/.test(d) ? Date.parse(d.slice(0, 10) + "T00:00:00Z") / 86400000 : null);
const median = xs => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const r1 = x => (x === null ? null : Math.round(x * 10) / 10);
const board = ipo => (/sme/i.test(ipo?.segment || "") ? "SME" : "Mainboard");
const anchor = ipo => dayNum(ipo.listingDate) ?? dayNum(ipo.close) ?? dayNum(ipo.open);

/**
 * ipo: the record; all: iterable of every stored record. Returns null when there is nothing to compare.
 * Peers are same-board IPOs whose listing (or bidding) date is within `windowDays` of this one.
 */
export function ipoComparison(ipo, all, { windowDays = 90 } = {}) {
  if (!ipo) return null;
  const a = anchor(ipo);
  if (a === null) return null;
  const b = board(ipo);
  const list = [...(all || [])].filter(x => x && x.id && board(x) === b && anchor(x) !== null && Math.abs(anchor(x) - a) <= windowDays);
  const listed = list.filter(x => x.status === "listed" && num(x.listingGain) !== null);
  const out = { board: b, windowDays, peers: list.length - 1, listedPeers: listed.filter(x => x.id !== ipo.id).length };

  if (ipo.status === "listed" && num(ipo.listingGain) !== null && listed.length >= 4) {
    const sorted = [...listed].sort((x, y) => y.listingGain - x.listingGain);
    out.gainRank = sorted.findIndex(x => x.id === ipo.id) + 1;
    out.gainOf = sorted.length;
    out.gainMedian = r1(median(listed.map(x => x.listingGain)));
    out.gainPositive = listed.filter(x => x.listingGain > 0).length;
  }
  const subs = list.filter(x => num(x.subscription) !== null);
  if (num(ipo.subscription) !== null && subs.length >= 4) {
    const sorted = [...subs].sort((x, y) => y.subscription - x.subscription);
    out.subRank = sorted.findIndex(x => x.id === ipo.id) + 1;
    out.subOf = sorted.length;
    out.subMedian = r1(median(subs.map(x => x.subscription)));
  }
  // GMP vs actual: only for a listed issue with an undisputed reported GMP and an issue price.
  if (ipo.status === "listed" && !ipo.gmpDisputed && num(ipo.gmp) !== null && num(ipo.issuePrice) > 0 && num(ipo.listingPrice) !== null) {
    out.gmpImplied = Math.round((ipo.issuePrice + ipo.gmp) * 100) / 100;
    out.gmpImpliedPct = r1(ipo.gmp / ipo.issuePrice * 100);
    out.gmpMissPct = r1((ipo.listingPrice / out.gmpImplied - 1) * 100);
  }
  // Related: nearest same-board issues by date (indexable ones only are linked by the caller).
  out.related = list.filter(x => x.id !== ipo.id).sort((x, y) => Math.abs(anchor(x) - a) - Math.abs(anchor(y) - a)).slice(0, 8)
    .map(x => ({ id: x.id, name: x.name, status: x.status, listingGain: num(x.listingGain), listingDate: x.listingDate || null, open: x.open || null }));
  return out;
}

const pct = x => (x > 0 ? "+" : "") + x.toFixed(1).replace(/\.0$/, "") + "%";
const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");

/** Plain-language sentences from a comparison, only for facts that exist. */
export function comparisonSentences(ipo, c) {
  if (!c) return [];
  const s = [];
  const w = `${c.board} IPOs listed within ${c.windowDays} days either side`;
  if (c.gainRank) s.push(`Its ${pct(ipo.listingGain)} listing gain ranks ${ord(c.gainRank)} of ${c.gainOf} ${w}. The median listing gain in that group was ${pct(c.gainMedian)}, and ${c.gainPositive} of ${c.gainOf} listed above their issue price.`);
  if (c.subRank) s.push(`Demand: subscribed ${ipo.subscription.toLocaleString("en-IN", { maximumFractionDigits: 2 })}× overall, ${ord(c.subRank)} of ${c.subOf} comparable ${c.board} issues (median ${c.subMedian.toLocaleString("en-IN")}×).`);
  if (c.gmpMissPct !== null && c.gmpMissPct !== undefined) {
    const dir = Math.abs(c.gmpMissPct) < 1 ? "close to" : c.gmpMissPct > 0 ? `${pct(c.gmpMissPct)} above` : `${pct(c.gmpMissPct).replace("-", "")} below`;
    s.push(`The last reported grey market premium implied a listing near ₹${c.gmpImplied.toLocaleString("en-IN")} (${pct(c.gmpImpliedPct)}); the actual listing price came in ${dir} that.`);
  }
  return s;
}
