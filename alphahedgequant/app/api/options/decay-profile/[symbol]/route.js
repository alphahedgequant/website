// Historical short-straddle decay profiles (ratios only, no prices) for the Options Intelligence panel.
// Protected by the Clerk middleware like every /api/options route.
import { readFile } from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";
const DIR = path.join(process.cwd(), "data", "straddle-decay");
const cache = new Map();
async function load(name) {
  if (cache.has(name)) return cache.get(name);
  let doc = null;
  try { doc = JSON.parse(await readFile(path.join(DIR, name + ".json"), "utf8")); } catch { doc = null; }
  cache.set(name, doc);
  return doc;
}

export async function GET(_req, { params }) {
  const raw = String((await params).symbol || "").toUpperCase();
  if (!/^[A-Z0-9&-]{1,20}$/.test(raw) || raw === "ALL") return Response.json({ ok: false, error: "Unknown symbol" }, { status: 400 });
  const [symbol, pooled] = await Promise.all([load(raw), load("ALL")]);
  if (!pooled) return Response.json({ ok: false, error: "Decay profiles unavailable" }, { status: 503 });
  return Response.json({ ok: true, symbol, pooled }, { headers: { "Cache-Control": "private, max-age=3600" } });
}
