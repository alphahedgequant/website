// IPO alerts: ?run=0 morning note (09:05 IST), ?run=1 evening note (18:05 IST). Our own figures only, no GMP.
import { storedIpos } from "@/lib/ipoSnapshotServer.mjs";
import { allNseSubs } from "@/lib/ipoDemandServer.mjs";
import { subsFromNse } from "@/lib/ipoDemand.mjs";
import { premiumModel, expectedPremium } from "@/lib/ipoPremiumServer.mjs";
import { istToday } from "@/lib/ipoToday.mjs";
import { morningAlert, eveningAlert } from "@/lib/ipoAlerts.mjs";
import { configured, sendToAll } from "@/lib/ipoPushStore.mjs";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== "Bearer " + secret) return Response.json({ error: "Unauthorized" }, { status: 401 });
  if (!configured()) return Response.json({ ok: false, error: "Push not configured" }, { status: 503 });
  const evening = new URL(request.url).searchParams.get("run") === "1";
  const today = istToday();
  const [idx, nse, pm] = await Promise.all([storedIpos(), allNseSubs(), premiumModel()]);
  const all = [...idx.values()].map(x => { const e = x.symbol ? nse[x.symbol] : null; return { ...x, ahqPremium: expectedPremium(pm, x, e ? subsFromNse(e.subs).qib : null) }; });
  const payload = evening ? eveningAlert(all, today) : morningAlert(all, today);
  if (!payload) return Response.json({ ok: true, skipped: "nothing to report", today });
  const r = await sendToAll(payload);
  return Response.json({ ok: true, today, payload, ...r }, { headers: { "Cache-Control": "no-store" } });
}
