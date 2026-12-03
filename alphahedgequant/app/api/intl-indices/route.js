// Index levels shown above the Japan / Hong Kong / China / UK screeners.
import { SCREENER_MARKETS } from "@/lib/intlScreener.mjs";
import { indexLevels } from "@/lib/intlScreenerFetch.mjs";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request) {
  const market = (new URL(request.url).searchParams.get("market") || "").toUpperCase();
  if (!SCREENER_MARKETS[market]) return Response.json({ success: false, error: "Unknown market" }, { status: 404 });
  const data = await indexLevels(market);
  return Response.json({ success: Object.keys(data).length > 0, data, fetchedAt: new Date().toISOString() }, { headers: { "Cache-Control": "private, max-age=60" } });
}
