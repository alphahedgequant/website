// Server-only: NSE category subscription for every issue we hold (saved while each issue was open), the AHQ demand
// score per issue, and how past listings did by demand label. All from ipo_store; no request waits on NSE.
import { unstable_cache } from "next/cache";
import { ipoDB } from "./ipoStore.mjs";
import { demandScore, subsFromNse, demandTrack } from "./ipoDemand.mjs";

/** {SYMBOL: {at, subs}} for every stored nse-subs entry. Cached 10 minutes. */
export const allNseSubs = unstable_cache(async () => {
  const sql = ipoDB();
  if (!sql) return {};
  try {
    const rows = await sql`SELECT key, value FROM ipo_store WHERE key LIKE 'nse-subs:%'`;
    const out = {};
    for (const r of rows) if (Array.isArray(r.value?.subs) && r.value.subs.length) out[r.key.slice(9)] = { at: r.value.at || null, subs: r.value.subs };
    return out;
  } catch { return {}; }
}, ["ipo-all-nse-subs"], { revalidate: 600 });

// IST "YYYY-MM-DDTHH:MM" of a capture time, comparable with the close date.
const ist = iso => (typeof iso === "string" && Number.isFinite(Date.parse(iso)) ? new Date(Date.parse(iso) + 19800000).toISOString().slice(0, 16) : null);
/** True when the stored figures were captured after bidding ended (5 pm IST on the closing day). */
export const subsFinal = (ipo, entry) => Boolean(entry?.at && ipo?.close && ipo.status !== "open" && ipo.status !== "upcoming" && ist(entry.at) >= ipo.close + "T17:00");

/**
 * Demand score for one issue: NSE categories where stored, else the reported total subscription.
 * Adds {final, at} so the page can say whether bidding was still open.
 */
export function demandFor(ipo, nseMap) {
  const sym = ipo?.symbol || ipo?.nseSymbol;
  const e = sym ? nseMap?.[sym] : null;
  const total = typeof ipo?.subscription === "number" ? ipo.subscription : (ipo?.subscription?.total ?? null);
  const sub = e ? subsFromNse(e.subs) : { qib: null, nii: null, retail: null, total: null };
  if (sub.total === null && typeof total === "number") sub.total = total;
  const d = demandScore(sub, ipo?.segment ?? ipo?.type);
  if (!d) return null;
  return { ...d, at: e?.at || null, final: e ? subsFinal(ipo, e) : ipo?.status === "listed" };
}

/**
 * How listed issues did by demand label, from final NSE figures only. {Mainboard:[...], SME:[...]}.
 * listed: normalized listed rows (listing gain already corrected to the debut open where known).
 */
export async function demandTrackRecord(listed) {
  const nse = await allNseSubs();
  const by = { Mainboard: [], SME: [] };
  for (const r of listed || []) {
    const e = r?.symbol ? nse[r.symbol] : null;
    if (!e || !subsFinal({ ...r, status: "closed" }, e) || typeof r.listingGain !== "number") continue;
    const d = demandScore(subsFromNse(e.subs), r.segment);
    if (d) by[d.segment].push({ label: d.label, listingGain: r.listingGain });
  }
  return { Mainboard: demandTrack(by.Mainboard), SME: demandTrack(by.SME), counts: { Mainboard: by.Mainboard.length, SME: by.SME.length } };
}
