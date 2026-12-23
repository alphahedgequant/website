// Server-only: Quant Lab phone alerts. Subscriptions belong to signed-in Lab users; at send time code-based access
// is checked again, so a revoked or expired access code stops the alerts. Reuses the site's Web Push sender.
import { neon } from "@neondatabase/serverless";
import { deliverPush } from "./tournamentWebPush.mjs";
import { activeGrant } from "./labCodes.mjs";

export async function labPushDb() {
  if (!process.env.NEON_DATABASE_URL) throw Error("Database unavailable");
  const db = neon(process.env.NEON_DATABASE_URL);
  await db`CREATE TABLE IF NOT EXISTS ahq_lab_push (
    endpoint TEXT PRIMARY KEY, p256dh TEXT NOT NULL, auth TEXT NOT NULL,
    user_id TEXT NOT NULL, email TEXT NOT NULL, via TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), last_sent_at TIMESTAMPTZ NULL)`;
  return db;
}
export async function saveLabSub(sub, access) {
  const db = await labPushDb();
  await db`INSERT INTO ahq_lab_push (endpoint, p256dh, auth, user_id, email, via)
    VALUES (${sub.endpoint}, ${sub.p256dh}, ${sub.auth}, ${access.userId || ""}, ${access.email}, ${access.via || "code"})
    ON CONFLICT (endpoint) DO UPDATE SET p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth, user_id = EXCLUDED.user_id, email = EXCLUDED.email, via = EXCLUDED.via`;
}
export async function removeLabSub(sub) { const db = await labPushDb(); await db`DELETE FROM ahq_lab_push WHERE endpoint = ${sub.endpoint}`; }
export async function hasLabSub(endpoint) { const db = await labPushDb(); return (await db`SELECT 1 FROM ahq_lab_push WHERE endpoint = ${endpoint}`).length === 1; }

/** Send one notification to every subscriber who still has access. */
export async function sendLabAlert(payload) {
  const db = await labPushDb();
  const rows = await db`SELECT endpoint, p256dh, auth, user_id, via FROM ahq_lab_push`;
  let sent = 0, removed = 0, skipped = 0, failed = 0;
  const allowed = new Map();
  for (const r of rows) {
    if (r.via === "code") {
      if (!allowed.has(r.user_id)) { let g = null; try { g = await activeGrant(r.user_id); } catch {} allowed.set(r.user_id, Boolean(g)); }
      if (!allowed.get(r.user_id)) { skipped++; continue; }
    }
    try {
      const res = await deliverPush({ endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } }, payload);
      if (res.ok) sent++; else if (res.invalid) { removed++; await db`DELETE FROM ahq_lab_push WHERE endpoint = ${r.endpoint}`; } else failed++;
    } catch { failed++; }
  }
  if (sent) await db`UPDATE ahq_lab_push SET last_sent_at = NOW()`;
  return { subscribers: rows.length, sent, removed, skipped, failed };
}
