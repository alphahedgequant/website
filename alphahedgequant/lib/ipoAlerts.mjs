// IPO alerts text: what a morning and an evening push say, from the day's IPO groups. Pure (tested).
import { todayGroups, addDays } from "./ipoToday.mjs";

const short = n => String(n || "").replace(/\s+(Limited|Ltd\.?)$/i, "").trim();
const sp = x => (x > 0 ? "+" : "") + (Math.round(x * 10) / 10) + "%";
const withPremium = x => short(x.name) + (x.ahqPremium ? ` (${sp(x.ahqPremium.pct)})` : "");
const list = (xs, f = withPremium, max = 3) => xs.slice(0, max).map(f).join(", ") + (xs.length > max ? ` and ${xs.length - max} more` : "");

/** Morning: closing today (with our expected premium), opening and listing today. null when nothing happens. */
export function morningAlert(ipos, today) {
  const g = todayGroups(ipos, today);
  const lines = [];
  if (g.closingToday.length) lines.push("Last day to apply: " + list(g.closingToday));
  if (g.listingToday.length) lines.push("Listing today: " + list(g.listingToday));
  if (g.openingToday.length) lines.push("Opening today: " + list(g.openingToday, x => short(x.name)));
  if (!lines.length) return null;
  const n = g.closingToday.length + g.listingToday.length + g.openingToday.length;
  return { title: `IPOs today: ${n} ${n === 1 ? "event" : "events"}`, body: lines.join(" · ").slice(0, 280), url: "/ipo/today", tag: "ahq-ipo-" + today + "-am" };
}

/** Evening: how today's listings opened (debut vs issue) and what lists tomorrow. null when nothing to say. */
export function eveningAlert(ipos, today) {
  const g = todayGroups(ipos, today), next = todayGroups(ipos, addDays(today, 1));
  const listed = (ipos || []).filter(x => x?.status === "listed" && x.listingDate === today && typeof x.listingGain === "number");
  const lines = [];
  const allot = g.allotmentToday.filter(x => x.status !== "listed");
  if (listed.length) lines.push("Listed today: " + list(listed, x => `${short(x.name)} ${sp(x.listingGain)}`));
  if (allot.length) lines.push("Allotment due: " + list(allot, x => short(x.name)));
  if (next.listingToday.length) lines.push("Listing tomorrow: " + list(next.listingToday));
  if (next.closingToday.length) lines.push("Closing tomorrow: " + list(next.closingToday));
  if (!lines.length) return null;
  return { title: listed.length ? "Today's IPO listings" : allot.length ? "IPO allotment today" : "IPOs tomorrow", body: lines.join(" · ").slice(0, 280), url: listed.length ? "/ipo" : allot.length ? "/ipo/allotment-status" : "/ipo/today", tag: "ahq-ipo-" + today + "-pm" };
}
