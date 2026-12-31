// Search metadata for public IPO pages, built only from the stored provider snapshot (written by the
// 3-hourly cron). Pages are indexable when the IPO has enough real data to be useful; otherwise noindex.
import { buildIpoBuckets, istToday } from "./ipoFeed.mjs";

const num = (x) => (typeof x === "number" && Number.isFinite(x) ? x : null);
const rs = (x) => (num(x) === null ? null : "₹" + x.toLocaleString("en-IN", { maximumFractionDigits: 2 }));
const pct = (x) => (num(x) === null ? null : (x > 0 ? "+" : "") + x.toFixed(2).replace(/\.?0+$/, "") + "%");
const day = (d) => (typeof d === "string" && /^\d{4}-\d{2}-\d{2}/.test(d)
  ? new Date(d.slice(0, 10) + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
  : null);

/** All normalised IPOs from a snapshot's raw rows, by id. */
export function ipoIndex(rawRows, today = istToday()) {
  const { buckets } = buildIpoBuckets(Array.isArray(rawRows) ? rawRows : [], today);
  const out = new Map();
  for (const rows of Object.values(buckets)) for (const x of rows) if (x?.id) out.set(x.id, x);
  return out;
}

/** Worth indexing: a real issue with a price and a bidding window, not withdrawn or postponed. */
export function indexable(ipo) {
  return Boolean(ipo && !/withdrawn|postponed/i.test(ipo.name || "") && num(ipo.issuePrice) !== null && ipo.open && ipo.close);
}

const STATUS = { open: "open for bidding", upcoming: "upcoming", closed: "closed, awaiting listing", listed: "listed", pipeline: "awaiting dates" };

/** Title, description and FAQ entries, using only values present in the record. */
export function ipoSeo(ipo) {
  if (!ipo) return null;
  const name = ipo.name;
  const listed = ipo.status === "listed";
  // Real figures lead the title: they are what people search for and what makes a result worth opening.
  const short = String(name || "").replace(/\s+(limited|ltd\.?)$/i, "");
  const times = num(ipo.subscription) > 0 ? ` ${ipo.subscription.toLocaleString("en-IN", { maximumFractionDigits: 2 })}×` : "";
  const title = listed
    ? num(ipo.listingPrice) !== null && num(ipo.listingGain) !== null
      ? `${short} IPO Listing Price ${rs(ipo.listingPrice)} (${pct(ipo.listingGain)} Listing Gain), Dates & Performance`
      : `${short} IPO Listing Date, Issue Price, Subscription${times} & Performance`
    : ipo.status === "closed" ? `${short} IPO Allotment Status, Subscription${times}, Listing Date & Expected Premium`
    : ipo.status === "open" ? `${short} IPO Subscription${times}, Expected Listing Premium, Price & Dates`
    : `${short} IPO Date, Price Band, Lot Size & Expected Listing Premium`;
  const bits = [];
  if (ipo.priceBand) bits.push(`price band ${ipo.priceBand}`);
  if (num(ipo.lotSize) !== null) bits.push(`lot ${ipo.lotSize.toLocaleString("en-IN")} shares`);
  if (day(ipo.open) && day(ipo.close)) bits.push(`bidding ${day(ipo.open)}–${day(ipo.close)}`);
  if (day(ipo.listingDate)) bits.push(`${listed ? "listed" : "listing"} ${day(ipo.listingDate)}`);
  let lead = `${name} ${ipo.segment || ""} IPO (${STATUS[ipo.status] || ipo.status})`.replace("  ", " ");
  if (listed && num(ipo.listingGain) !== null) lead += `: listed at ${rs(ipo.listingPrice) || "—"}, ${pct(ipo.listingGain)} vs issue price`;
  else if (!ipo.gmpDisputed && num(ipo.gmp) !== null) lead += `: reported GMP ${rs(ipo.gmp)} (${pct(ipo.gmpPct) || "—"}), implying about ${rs(ipo.estimatedListingPrice) || "—"}`;
  const facts = bits.join(", ");
  const description = `${lead}. ${facts ? facts[0].toUpperCase() + facts.slice(1) + ". " : ""}${!ipo.gmpDisputed && num(ipo.gmp) !== null ? "GMP is unofficial; " : ""}Dates and price checked against NSE and the provider feed.`.replace(/\.\./g, ".");

  const faq = [];
  if (ipo.priceBand) faq.push([`What is the ${name} IPO price band?`, `The price band is ${ipo.priceBand}${num(ipo.lotSize) !== null ? `, with a lot size of ${ipo.lotSize.toLocaleString("en-IN")} shares` : ""}${num(ipo.minimumInvestment) !== null ? ` (minimum ${rs(ipo.minimumInvestment)}${ipo.minimumLots > 1 ? ` for ${ipo.minimumLots} lots` : ""} at the upper band)` : ""}.`]);
  if (day(ipo.open) && day(ipo.close)) faq.push([`When does the ${name} IPO open and close?`, `Bidding ${listed || ipo.status === "closed" ? "ran" : "runs"} from ${day(ipo.open)} to ${day(ipo.close)}.`]);
  if (day(ipo.listingDate)) faq.push([`What is the ${name} IPO listing date?`, `${listed ? "It listed on" : "The scheduled listing date is"} ${day(ipo.listingDate)}.`]);
  if (!listed && !ipo.gmpDisputed && num(ipo.gmp) !== null) faq.push([`What is the ${name} IPO GMP today?`, `The latest reported grey market premium is ${rs(ipo.gmp)} (${pct(ipo.gmpPct)}), implying a listing price of about ${rs(ipo.estimatedListingPrice)}. GMP is an unofficial indication, not published by any exchange, and listings often differ from it.`]);
  if (!listed && num(ipo.gmp) === null) faq.push([`What is the ${name} IPO GMP today?`, `We do not show a grey market premium. SEBI advised exchanges and regulated firms on 16 December 2026 not to publish GMP, and no exchange verifies it. This page shows subscription and demand figures instead and, for mainboard issues with enough data, our own estimate of the listing premium.`]);
  if (!listed && day(ipo.allotmentDate)) faq.push([`When is the ${name} IPO allotment?`, `Allotment is expected on ${day(ipo.allotmentDate)}, the first working day after bidding closes. Check the result on the registrar's page or on the NSE or BSE website; links are on our IPO allotment status page.`]);
  if (listed && num(ipo.listingGain) !== null) faq.push([`How did the ${name} IPO list?`, `It listed at ${rs(ipo.listingPrice)} against an issue price of ${rs(ipo.issuePrice)}, a ${pct(ipo.listingGain)} listing ${ipo.listingGain >= 0 ? "gain" : "loss"}.`]);
  return { title, description, faq };
}

export function faqJsonLd(faq, url) {
  if (!faq?.length) return null;
  return { "@context": "https://schema.org", "@type": "FAQPage", url, mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) };
}
