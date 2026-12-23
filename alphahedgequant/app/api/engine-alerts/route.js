// Quant Lab phone alerts.
//  - The Lab on Shrey's Mac POSTs new paper-engine alerts here with the same secret the website uses to reach it
//    (x-ahq-key = AHQ_LAB_KEY). They are sent as one push notification per batch to subscribed Lab users.
//  - A signed-in Lab user's browser POSTs {action:"subscribe"|"unsubscribe"|"status", subscription} (same origin).
import { timingSafeEqual } from "node:crypto";
import { labAccess } from "@/lib/labAccess.mjs";
import { configured, validateSubscription, deliverPush, getPublicKey } from "@/lib/tournamentWebPush.mjs";
import { saveLabSub, removeLabSub, hasLabSub, sendLabAlert } from "@/lib/labPushStore.mjs";
import { labNotification, cleanAlerts } from "@/lib/labAlertText.mjs";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (b, s = 200) => Response.json(b, { status: s, headers: { "Cache-Control": "no-store" } });
const keyOk = req => {
  const want = process.env.AHQ_LAB_KEY || "", got = req.headers.get("x-ahq-key") || "";
  if (!want || got.length !== want.length) return false;
  try { return timingSafeEqual(Buffer.from(got), Buffer.from(want)); } catch { return false; }
};
const sameOrigin = req => { const o = req.headers.get("origin"); try { return Boolean(o) && new URL(o).host === new URL(req.url).host; } catch { return false; } };

export async function GET() {
  const a = await labAccess();
  if (!a.ok) return json({ error: "No access" }, a.reason === "signin" ? 401 : 403);
  return json({ enabled: configured(), publicKey: getPublicKey() });
}
export async function POST(req) {
  if (!configured()) return json({ error: "Push is not configured" }, 503);
  if (req.headers.get("x-ahq-key") !== null) {
    if (!keyOk(req)) return json({ error: "Unauthorized" }, 401);
    let body; try { body = await req.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
    const alerts = cleanAlerts(body?.alerts);
    const payload = labNotification(alerts);
    if (!payload) return json({ ok: true, sent: 0, note: "nothing to send" });
    return json({ ok: true, alerts: alerts.length, ...(await sendLabAlert(payload)) });
  }
  if (!sameOrigin(req)) return json({ error: "Same-origin request required" }, 403);
  const a = await labAccess();
  if (!a.ok) return json({ error: "No access to AHQ Quant Lab" }, a.reason === "signin" ? 401 : 403);
  let input; try { input = await req.json(); } catch { return json({ error: "Invalid request" }, 400); }
  const sub = validateSubscription(input?.subscription);
  if (!sub) return json({ error: "This browser's push subscription is not supported" }, 400);
  try {
    if (input.action === "status") return json({ subscribed: await hasLabSub(sub.endpoint) });
    if (input.action === "unsubscribe") { await removeLabSub(sub); return json({ ok: true }); }
    if (input.action === "subscribe") {
      await saveLabSub(sub, a);
      const r = await deliverPush({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        { title: "AHQ Lab alerts are on", body: "You will get paper-trade orders, exits, risk warnings and errors from the AHQ Quant Lab, grouped into one note per batch.", url: "/lab/app", tag: "ahq-lab-test" });
      return json({ ok: true, confirmation: r.ok });
    }
    return json({ error: "Unknown action" }, 400);
  } catch { return json({ error: "Could not save the alert setting. Try again shortly." }, 500); }
}
