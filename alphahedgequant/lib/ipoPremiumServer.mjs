// Server-only: fits the AHQ Expected Premium model on our own stored history — listed mainboard IPOs (listing gain
// from the NSE debut open where we hold it) and the QIB subscription NSE gave for them — refitted hourly.
import { unstable_cache } from "next/cache";
import { storedIpos } from "./ipoSnapshotServer.mjs";
import { allNseSubs } from "./ipoDemandServer.mjs";
import { subsFromNse } from "./ipoDemand.mjs";
import { fitPremium, premiumFor } from "./ipoPremium.mjs";

const istDay = iso => (typeof iso === "string" && Number.isFinite(Date.parse(iso)) ? new Date(Date.parse(iso) + 19800000).toISOString().slice(0, 10) : null);

/** Training points [{qib, gain}]: figures captured on or after the closing day, so early-bidding QIB is not used. */
export function premiumPoints(listed, nse) {
  const out = [];
  for (const r of listed || []) {
    if (r?.segment !== "Mainboard" || r.status !== "listed" || !r.symbol || typeof r.listingGain !== "number") continue;
    const e = nse?.[r.symbol];
    const at = istDay(e?.at);
    if (!e || !at || !r.close || at < r.close) continue;
    const q = subsFromNse(e.subs).qib;
    if (q !== null) out.push({ qib: q, gain: r.listingGain });
  }
  return out;
}

/** The fitted model with when it was fitted, or null when history is too thin. Cached one hour. */
export const premiumModel = unstable_cache(async () => {
  try {
    const [idx, nse] = await Promise.all([storedIpos(), allNseSubs()]);
    const m = fitPremium(premiumPoints([...idx.values()], nse));
    return m ? { ...m, fittedAt: new Date().toISOString() } : null;
  } catch { return null; }
}, ["ipo-premium-model"], { revalidate: 3600 });

/** Expected premium for one issue from a QIB figure (null for SME, listed issues or missing QIB). */
export function expectedPremium(model, ipo, qib) {
  if (!model || !ipo || ipo.status === "listed" || ipo.status === "upcoming" || ipo.status === "pipeline") return null;
  // While bidding is open, institutions usually bid on the last day; until QIBs reach 1× the estimate would only
  // reflect missing bids, so it waits.
  if (ipo.status === "open" && !(typeof qib === "number" && qib >= 1)) return null;
  return premiumFor(model, { issuePrice: ipo.issuePrice, qib, segment: ipo.segment ?? ipo.type });
}
