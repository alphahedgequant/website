// Pure rules for the IPO sweep (lib/ipoSweep.mjs): what is due, and which prices and tickers to trust. Tested.
import { ipoIssuerKey } from "./ipoFeed.mjs";

const NSE_SYM = s => typeof s === "string" && /^[A-Z0-9&-]{1,20}$/.test(s);
const DAY = 86400000;
const istOf = iso => (typeof iso === "string" && Number.isFinite(Date.parse(iso)) ? new Date(Date.parse(iso) + 19800000).toISOString().slice(0, 16) : "");

/** Combined figures updated by NSE after bidding ended (5 pm IST on the closing day). */
export const settled = (x, e) => Boolean(e?.basis === "combined" && x?.close && istOf(e.at) >= x.close + "T17:00");

/** Category bids to read: open issues every 10 minutes, closed ones until the final table is held. */
export function subsDue(x, held, triedAt, now = Date.now()) {
  if (x?.segment !== "Mainboard" || !NSE_SYM(x.symbol) || !["open", "closed", "listed"].includes(x.status) || !x.close) return false;
  if (x.status !== "open" && settled(x, held) && now - Date.parse(held.at) > 3 * 3600000) return false;
  const age = now - Date.parse(x.close + "T00:00:00Z");
  const wait = x.status === "open" || age < 2 * DAY ? 9 * 60000 : age < 10 * DAY ? 3600000 : 7 * DAY;
  const tried = Date.parse(triedAt || "");
  return !(now - tried < wait);
}

/**
 * Debut prices to look up: listed, trading has started, and no price from any source. SME prices from the older provider
 * are looked up too: some are first-day closes (an SME debut is capped at 90% over issue, yet a few showed +99.5%).
 */
export function debutDue(x, stored, istNow, now = Date.now()) {
  if (x?.status !== "listed" || (x.listingPrice > 0 && (x.listingSource || x.segment !== "SME")) || !(x.issuePrice > 0) || !x.listingDate) return false;
  const today = istNow.slice(0, 10), days = (Date.parse(today) - Date.parse(x.listingDate)) / DAY;
  if (days < 0 || days > 500 || (days === 0 && istNow.slice(11, 16) < "10:15")) return false;
  if (stored?.price > 0 && stored.listingDate === x.listingDate) return false;
  const checked = Date.parse(stored?.checkedAt || "");
  return !(now - checked < (days <= 5 ? 30 * 60000 : 7 * DAY));
}

/** A debut far outside what an IPO can open at means the ticker or the bar is wrong. */
export const debutPlausible = (p, x) => typeof p === "number" && Number.isFinite(p) && p >= x.issuePrice * 0.3 && p <= x.issuePrice * 4;

/** The BSE ticker whose company name is the issuer (or starts the same), from a Yahoo search; null when unsure. */
export function matchTicker(quotes, key) {
  if (!key || key.length < 4) return null;
  const hits = (Array.isArray(quotes) ? quotes : []).filter(q => /^[A-Z0-9&-]{1,20}\.BO$/.test(q?.symbol || "")).filter(q => [q.longname, q.shortname].some(n => {
    const k = ipoIssuerKey(n);
    return k === key || (k.length >= 8 && key.length >= 8 && (k.startsWith(key) || key.startsWith(k)));
  }));
  return hits.length === 1 ? hits[0].symbol : null;
}
