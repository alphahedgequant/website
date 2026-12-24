// Daily, in two halves (?half=0 and ?half=1): refresh reported financials for the international screener symbols
// (each refetched weekly). Without ?half every market is tried until time runs out.
import { ipoDB, ensureIpoTables } from "@/lib/ipoStore.mjs";
import { SCREENER_MARKETS } from "@/lib/intlScreener.mjs";
import { fillFundamentals } from "@/lib/intlFundamentalsFetch.mjs";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;
export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== "Bearer " + secret) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const sql = ipoDB();
  if (!sql) return Response.json({ ok: false, error: "Database not configured" }, { status: 503 });
  await ensureIpoTables(sql);
  const out = {}, stop = Date.now() + 270000;
  const half = new URL(request.url).searchParams.get("half");
  const markets = [...Object.keys(SCREENER_MARKETS), "US"].filter((_, i) => half === null || String(i % 2) === half);
  for (const m of markets) {
    const left = Math.floor((stop - Date.now()) / 1000);
    if (left < 10) { out[m] = { skipped: "time" }; continue; }
    try { out[m] = await fillFundamentals(sql, m, { budget: 60, seconds: Math.min(25, left) }); } catch (e) { out[m] = { error: String(e.message || e).slice(0, 120) }; }
  }
  return Response.json({ ok: true, out }, { headers: { "Cache-Control": "no-store" } });
}
