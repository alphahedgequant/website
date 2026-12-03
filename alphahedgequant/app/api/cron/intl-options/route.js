// Weekday evening (UTC): pull HKEX, JPX and CFFEX end-of-day option files into the store.
import { refreshMarket } from "@/lib/intlFetch.mjs";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== "Bearer " + secret) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const out = {};
  for (const m of ["HK", "JP", "CN"]) {
    try { out[m] = await refreshMarket(m); } catch (e) { out[m] = { error: String(e.message || e).slice(0, 200) }; }
  }
  return Response.json({ ok: true, out }, { headers: { "Cache-Control": "no-store" } });
}
