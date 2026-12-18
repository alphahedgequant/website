// Japan / Hong Kong / China / UK screener rows (signed-in; Yahoo daily bars, cached 10 minutes),
// with fundamentals computed by AHQ from Yahoo reported financials (cached 7 days, filled in the background).
import { after } from "next/server";
import { SCREENER_MARKETS } from "@/lib/intlScreener.mjs";
import { screenerRows } from "@/lib/intlScreenerFetch.mjs";
import { ipoDB } from "@/lib/ipoStore.mjs";
import { withFundamentals, fillFundamentals } from "@/lib/intlFundamentalsFetch.mjs";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request) {
  const market = (new URL(request.url).searchParams.get("market") || "").toUpperCase();
  if (!SCREENER_MARKETS[market]) return Response.json({ success: false, error: "Unknown market" }, { status: 404 });
  try {
    const r = await screenerRows(market);
    let rows = r.rows, fundamentals = 0;
    const sql = ipoDB();
    if (sql) {
      try { const f = await withFundamentals(sql, market, rows); rows = f.rows; fundamentals = f.covered; } catch (e) { console.error("[intl-screener] fundamentals", e instanceof Error ? e.message : e); }
      if (fundamentals < rows.length) after(() => fillFundamentals(sql, market, { budget: 24, seconds: 40 }).catch(() => {}));
    }
    return Response.json({ success: true, data: rows, fetchedAt: r.fetchedAt, stale: r.stale, coverage: r.coverage, fundamentals,
      dataSource: "Yahoo Finance daily bars (delayed); technicals computed by AHQ; fundamentals computed by AHQ from reported financials (Yahoo Finance)" }, { headers: { "Cache-Control": "private, max-age=60" } });
  } catch (e) {
    return Response.json({ success: false, error: "Quotes unavailable right now" }, { status: 503 });
  }
}
