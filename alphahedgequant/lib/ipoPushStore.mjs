// Server-only: IPO alert subscriptions (browser push endpoints only, no personal data). Signing and encryption reuse
// the site's existing Web Push sender (lib/tournamentWebPush.mjs) and its VAPID keys.
import { neon } from "@neondatabase/serverless";
import { configured, deliverPush, validateSubscription } from "./tournamentWebPush.mjs";
export { configured, validateSubscription };

export async function ipoPushDb() {
  if (!process.env.NEON_DATABASE_URL) throw Error("Database unavailable");
  const db = neon(process.env.NEON_DATABASE_URL);
  await db`CREATE TABLE IF NOT EXISTS ahq_ipo_push (
    endpoint TEXT PRIMARY KEY, p256dh TEXT NOT NULL, auth TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), last_sent_at TIMESTAMPTZ NULL, last_test_at TIMESTAMPTZ NULL)`;
  return db;
}
export async function saveSubscription(sub) {
  const db = await ipoPushDb();
  await db`INSERT INTO ahq_ipo_push (endpoint, p256dh, auth) VALUES (${sub.endpoint}, ${sub.p256dh}, ${sub.auth})
    ON CONFLICT (endpoint) DO UPDATE SET p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth`;
}
export async function removeSubscription(sub) {
  const db = await ipoPushDb();
  await db`DELETE FROM ahq_ipo_push WHERE endpoint = ${sub.endpoint}`;
}
/** Send one payload to every subscriber; drops endpoints the push service says are gone. */
export async function sendToAll(payload, { seconds = 50 } = {}) {
  const db = await ipoPushDb();
  const rows = await db`SELECT endpoint, p256dh, auth FROM ahq_ipo_push`;
  const stop = Date.now() + seconds * 1000;
  let sent = 0, removed = 0, failed = 0, i = 0;
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (i < rows.length && Date.now() < stop) {
      const r = rows[i++];
      try {
        const res = await deliverPush({ endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } }, payload);
        if (res.ok) sent++;
        else if (res.invalid) { removed++; await db`DELETE FROM ahq_ipo_push WHERE endpoint = ${r.endpoint}`; }
        else failed++;
      } catch { failed++; }
    }
  }));
  if (sent) await db`UPDATE ahq_ipo_push SET last_sent_at = NOW()`;
  return { subscribers: rows.length, sent, removed, failed };
}
export async function sendTest(sub) {
  const db = await ipoPushDb();
  const rows = await db`UPDATE ahq_ipo_push SET last_test_at = NOW()
    WHERE endpoint = ${sub.endpoint} AND p256dh = ${sub.p256dh} AND auth = ${sub.auth}
      AND (last_test_at IS NULL OR last_test_at < NOW() - INTERVAL '10 minutes') RETURNING endpoint`;
  if (rows.length !== 1) return { ok: false, status: 429 };
  const res = await deliverPush({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
    { title: "AHQ IPO alerts are on", body: "You will get a short note each morning on IPOs closing, opening and listing, and an evening note on how listings went.", url: "/ipo/today", tag: "ahq-ipo-test" });
  return { ok: res.ok, status: res.status };
}
