// Daily: refresh reported financials for the Japan / Hong Kong / China / UK screener symbols (each refetched weekly).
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
  const out = {};
  for (const m of Object.keys(SCREENER_MARKETS)) { try { out[m] = await fillFundamentals(sql, m, { budget: 80, seconds: 60 }); } catch (e) { out[m] = { error: String(e.message || e).slice(0, 120) }; } }
  return Response.json({ ok: true, out }, { headers: { "Cache-Control": "no-store" } });
}
