// Server-only: the stored IPO provider snapshot, cached for 30 minutes (the cron refreshes it every ~3 h).
import { unstable_cache } from "next/cache";
import { ipoDB, getValue } from "./ipoStore.mjs";
import { ipoIndex } from "./ipoSeo.mjs";

const loadRows = unstable_cache(async () => {
  const sql = ipoDB();
  if (!sql) return [];
  try { const snap = await getValue(sql, "snapshot"); return Array.isArray(snap?.value?.ipos) ? snap.value.ipos : []; }
  catch { return []; }
}, ["ipo-snapshot-rows"], { revalidate: 1800 });

export async function storedIpos() { return ipoIndex(await loadRows()); }
