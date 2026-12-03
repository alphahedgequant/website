// End-of-day option chain for HKEX / JPX / CFFEX index options (signed-in only via middleware).
import { marketOfSymbol, chainPayload } from "@/lib/intlOptions.mjs";
import { latestSnapshot } from "@/lib/intlFetch.mjs";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request, { params }) {
  const symbol = String((await params).symbol || "").toUpperCase();
  const market = marketOfSymbol(symbol);
  if (!market) return Response.json({ success: false, error: "Unknown symbol", code: "NOT_LISTED" }, { status: 404 });
  const expiry = new URL(request.url).searchParams.get("expiry");
  const { snap, error } = await latestSnapshot(symbol, market);
  if (!snap) return Response.json({ success: false, code: "SOURCE_UNAVAILABLE", error: error ? `Exchange file not available yet: ${error}` : "Exchange file not available yet" }, { status: 503 });
  const data = chainPayload(snap, /^\d{4}-\d{2}-\d{2}$/.test(expiry || "") ? expiry : null);
  return Response.json({ success: true, data, live: false, eod: true, refreshError: error || undefined,
    dataSource: `${snap.exchange} end-of-day settlement (${snap.tradeDate})` }, { headers: { "Cache-Control": "private, max-age=300" } });
}
