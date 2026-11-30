// Persistent IPO store (Neon). Written only by the 3-hourly cron, read by /api/ipo.
// ipo_store: key -> JSON value  ("snapshot", "model", "rec:<slug>" for a listed IPO's GMP history + outcome)
// ipo_gmp_obs: our own GMP observations, one per IPO per cron run, so the GMP history keeps growing.
import { neon } from "@neondatabase/serverless";

export function ipoDB() {
  return process.env.NEON_DATABASE_URL ? neon(process.env.NEON_DATABASE_URL) : null;
}

export async function ensureIpoTables(sql) {
  await sql`CREATE TABLE IF NOT EXISTS ipo_store (key TEXT PRIMARY KEY, value JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE TABLE IF NOT EXISTS ipo_gmp_obs (slug TEXT NOT NULL, observed_at DATE NOT NULL, gmp DOUBLE PRECISION, gmp_pct DOUBLE PRECISION, PRIMARY KEY (slug, observed_at))`;
}

export async function getValue(sql, key) {
  const rows = await sql`SELECT value, updated_at FROM ipo_store WHERE key = ${key}`;
  return rows[0] ? { value: rows[0].value, updatedAt: new Date(rows[0].updated_at).toISOString() } : null;
}

export async function putValue(sql, key, value) {
  await sql`INSERT INTO ipo_store (key, value, updated_at) VALUES (${key}, ${JSON.stringify(value)}::jsonb, now())
            ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`;
}

export async function recordKeys(sql) {
  const rows = await sql`SELECT key FROM ipo_store WHERE key LIKE 'rec:%'`;
  return new Set(rows.map((r) => r.key.slice(4)));
}

export async function allRecords(sql) {
  const rows = await sql`SELECT value FROM ipo_store WHERE key LIKE 'rec:%'`;
  return rows.map((r) => r.value);
}

/** Latest GMP observation per IPO per day (re-running the same day overwrites that day's value). */
export async function saveObservation(sql, slug, day, gmp, gmpPct) {
  await sql`INSERT INTO ipo_gmp_obs (slug, observed_at, gmp, gmp_pct) VALUES (${slug}, ${day}, ${gmp}, ${gmpPct})
            ON CONFLICT (slug, observed_at) DO UPDATE SET gmp = EXCLUDED.gmp, gmp_pct = EXCLUDED.gmp_pct`;
}

export async function ownObservations(sql, slug) {
  const rows = await sql`SELECT observed_at, gmp, gmp_pct FROM ipo_gmp_obs WHERE slug = ${slug} ORDER BY observed_at`;
  return rows.map((r) => ({ observedAt: new Date(r.observed_at).toISOString().slice(0, 10), gmp: r.gmp, gmpPct: r.gmp_pct }));
}

/** Merge two GMP histories by day; the provider's value wins on the same day. */
export function mergeHistory(provider, own) {
  const byDay = new Map();
  for (const o of own || []) if (o?.observedAt) byDay.set(o.observedAt.slice(0, 10), o);
  for (const o of provider || []) if (o?.observedAt) byDay.set(o.observedAt.slice(0, 10), o);
  return [...byDay.values()].sort((a, b) => a.observedAt.localeCompare(b.observedAt));
}
