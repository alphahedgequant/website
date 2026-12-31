import test from "node:test";
import assert from "node:assert/strict";
import { ipoSeo, indexable, faqJsonLd } from "../lib/ipoSeo.mjs";

const live = { id: "carver-ipo", name: "Carver Roboweld", segment: "SME", status: "closed", issuePrice: 80, priceBand: "₹76–₹80", lotSize: 1600, minimumInvestment: 128000, open: "2026-10-28", close: "2026-10-30", listingDate: "2026-11-04", gmp: 5, gmpPct: 6.25, estimatedListingPrice: 85, gmpDisputed: false };

test("titles and FAQ use only values present in the record", () => {
  const s = ipoSeo(live);
  assert.equal(s.title, "Carver Roboweld IPO Allotment Status, Subscription, Listing Date & Expected Premium");
  assert.match(s.description, /reported GMP ₹5 \(\+6\.25%\), implying about ₹85/);
  assert.match(s.description, /lot 1,600 shares/); assert.match(s.description, /\. Price band ₹76–₹80/);
  const qs = s.faq.map(([q]) => q);
  assert.ok(qs.includes("What is the Carver Roboweld IPO GMP today?"));
  const noGmp = ipoSeo({ ...live, gmp: null, gmpPct: null, estimatedListingPrice: null });
  assert.match(noGmp.faq.find(([q]) => /GMP/.test(q))[1], /^We do not show a grey market premium/);
  assert.match(ipoSeo({ ...live, name: "Transline Technologies Limited", subscription: 12.2, allotmentDate: "2026-12-31" }).title, /^Transline Technologies IPO Allotment Status, Subscription 12\.2×/);
  assert.doesNotMatch(noGmp.description, /GMP ₹/);
});

test("listed IPOs report the actual listing, not GMP", () => {
  const s = ipoSeo({ ...live, status: "listed", listingPrice: 89.3, listingGain: -5 });
  assert.equal(s.title, "Carver Roboweld IPO Listing Price ₹89.3 (-5% Listing Gain), Dates & Performance");
  assert.match(s.description, /listed at ₹89\.3, -5% vs issue price/);
  assert.ok(s.faq.some(([q, a]) => /How did/.test(q) && /listing loss/.test(a)));
});

test("thin or withdrawn issues are not indexed; FAQ JSON-LD shape", () => {
  assert.equal(indexable(live), true);
  assert.equal(indexable({ ...live, issuePrice: null }), false);
  assert.equal(indexable({ ...live, name: "X Limited-Issue Withdrawn" }), false);
  const ld = faqJsonLd(ipoSeo(live).faq, "https://www.alphahedgequant.com/ipo/carver-ipo");
  assert.equal(ld["@type"], "FAQPage");
  assert.equal(ld.mainEntity[0]["@type"], "Question");
});
