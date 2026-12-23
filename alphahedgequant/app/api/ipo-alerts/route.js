// IPO alerts: GET tells the page whether alerts are available (and the public push key); POST subscribes,
// unsubscribes or sends one confirmation. Same-origin requests only.
import { configured, validateSubscription, saveSubscription, removeSubscription, sendTest } from "@/lib/ipoPushStore.mjs";
import { getPublicKey } from "@/lib/tournamentWebPush.mjs";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const sameOrigin = req => { const o = req.headers.get("origin"); try { return Boolean(o) && new URL(o).host === new URL(req.url).host; } catch { return false; } };
export async function GET() {
  return Response.json({ enabled: configured(), publicKey: getPublicKey() }, { headers: { "Cache-Control": "no-store" } });
}
export async function POST(req) {
  if (!sameOrigin(req)) return Response.json({ error: "Same-origin request required" }, { status: 403 });
  if (!configured()) return Response.json({ error: "Alerts are not available right now" }, { status: 503 });
  let input; try { input = await req.json(); } catch { return Response.json({ error: "Invalid request" }, { status: 400 }); }
  const sub = validateSubscription(input?.subscription);
  if (!sub) return Response.json({ error: "This browser's push subscription is not supported" }, { status: 400 });
  try {
    if (input.action === "subscribe") { await saveSubscription(sub); const t = await sendTest(sub); return Response.json({ ok: true, confirmation: t.ok }); }
    if (input.action === "unsubscribe") { await removeSubscription(sub); return Response.json({ ok: true }); }
    return Response.json({ error: "Unknown action" }, { status: 400 });
  } catch { return Response.json({ error: "Could not save the alert setting. Try again shortly." }, { status: 500 }); }
}
