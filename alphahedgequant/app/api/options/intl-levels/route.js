// Index closes for the end-of-day markets' symbol strip, from the stored snapshots (no upstream calls).
import { INTL_MARKETS } from "@/lib/intlOptions.mjs";
import { ipoDB, ensureIpoTables, getValue } from "@/lib/ipoStore.mjs";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request) {
  const market = (new URL(request.url).searchParams.get("market") || "").toUpperCase();
  if (!INTL_MARKETS[market]) return Response.json({ success: false, error: "Unknown market" }, { status: 404 });
  const sql = ipoDB();
  if (!sql) return Response.json({ success: false, error: "Database not configured" }, { status: 503 });
  await ensureIpoTables(sql);
  const data = {};
  for (const symbol of Object.keys(INTL_MARKETS[market].symbols)) {
    const s = (await getValue(sql, `intl:${symbol}`))?.value;
    if (!s) continue;
    const v = s.indexClose, p = s.indexPrevClose;
    data[symbol] = { value: v, prevClose: p, change: v != null && p ? +(v - p).toFixed(2) : null, changePct: v != null && p ? +((v - p) / p * 100).toFixed(2) : null, tradeDate: s.tradeDate };
  }
  return Response.json({ success: true, data, fetchedAt: new Date().toISOString() }, { headers: { "Cache-Control": "private, max-age=300" } });
}
