// Server-only: the stored IPO provider snapshot, merged with the stored NSE copy, cached for 10 minutes.
import { allotmentDay, registrarName } from "./ipoAllotment.mjs";
import { unstable_cache } from "next/cache";
import { ipoDB, getValue } from "./ipoStore.mjs";
import { ipoIndex } from "./ipoSeo.mjs";
import { mergeNse } from "./nseIpo.mjs";
import { istToday } from "./ipoFeed.mjs";
import { applyInvestorGain } from "./gmpInvestorGain.mjs";
import { storedInvestorGainGmp } from "./gmpFetch.mjs";
import { applyDebutOpens, applyDebuts } from "./ipoInsights.mjs";
import { storedAftermarket } from "./ipoAftermarketFetch.mjs";
import { storedDebuts } from "./ipoSweep.mjs";
import { allNseSubs, fillSubscription } from "./ipoDemandServer.mjs";

const loadRows = unstable_cache(async () => {
  const sql = ipoDB();
  if (!sql) return [];
  try {
    const snap = await getValue(sql, "snapshot");
    const rows = Array.isArray(snap?.value?.ipos) ? snap.value.ipos : [];
    // Same merge as /api/ipo: NSE's stored copy adds December-onward issues and current dates/status.
    const nse = await getValue(sql, "nse-ipo").catch(() => null);
    const nseRows = Array.isArray(nse?.value?.rows) ? nse.value.rows : [];
    const merged = nseRows.length ? mergeNse(rows, nseRows, istToday()).rows : rows;
    const ig = await storedInvestorGainGmp(sql).catch(() => ({ rows: [] }));
    return ig.rows.length ? applyInvestorGain(merged, ig.rows).rows : merged;
  }
  catch { return []; }
}, ["ipo-snapshot-rows"], { revalidate: 600 });

export async function storedIpos() {
  const idx = ipoIndex(await loadRows());
  // Listing price = NSE debut-session open where we hold the daily bars (some provider records give the first-day close).
  try { applyDebutOpens([...idx.values()], (await storedAftermarket()).map); } catch {}
  try { applyDebuts([...idx.values()], await storedDebuts()); } catch {}
  try { fillSubscription([...idx.values()], await allNseSubs()); } catch {}
  for (const x of idx.values()) {
    x.allotmentDate = allotmentDay(x);
    const registrar = registrarName(x);
    if (registrar && !x.issue?.registrar) x.issue = { ...x.issue, registrar };
  }
  return idx;
}
