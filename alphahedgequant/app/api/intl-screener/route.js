// Japan / Hong Kong / China / UK screener rows (signed-in; Yahoo daily bars, cached 10 minutes).
import { SCREENER_MARKETS } from "@/lib/intlScreener.mjs";
import { screenerRows } from "@/lib/intlScreenerFetch.mjs";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request) {
  const market = (new URL(request.url).searchParams.get("market") || "").toUpperCase();
  if (!SCREENER_MARKETS[market]) return Response.json({ success: false, error: "Unknown market" }, { status: 404 });
  try {
    const r = await screenerRows(market);
    return Response.json({ success: true, data: r.rows, fetchedAt: r.fetchedAt, stale: r.stale, coverage: r.coverage,
      dataSource: "Yahoo Finance daily bars (delayed); technicals computed by AHQ" }, { headers: { "Cache-Control": "private, max-age=60" } });
  } catch (e) {
    return Response.json({ success: false, error: "Quotes unavailable right now" }, { status: 503 });
  }
}
