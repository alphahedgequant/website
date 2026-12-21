// Calendar (.ics) export for an IPO's key dates, plus a small device-local watchlist helper.
// Dates are all-day events (Indian IPO windows are date-based), so no time zone maths is needed.

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

function validDay(x) {
  if (typeof x !== "string" || !ISO_DAY.test(x)) return null;
  const t = Date.parse(x + "T00:00:00Z");
  if (!Number.isFinite(t)) return null;
  return new Date(t).toISOString().slice(0, 10) === x ? x : null;
}

const compact = d => d.replace(/-/g, "");
function nextDay(d) {
  const t = Date.parse(d + "T00:00:00Z") + 86400000;
  return new Date(t).toISOString().slice(0, 10);
}

// RFC 5545 text escaping
function esc(s) {
  return String(s ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

// Lines longer than 75 octets must be folded (continuation lines start with a space).
function fold(line) {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const out = []; let cur = ""; let curLen = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    const limit = out.length ? 74 : 75;
    if (curLen + n > limit) { out.push(cur); cur = ""; curLen = 0; }
    cur += ch; curLen += n;
  }
  out.push(cur);
  return out.map((l, i) => (i ? " " + l : l)).join("\r\n");
}

export function ipoCalendarEvents(ipo) {
  if (!ipo || !ipo.name) return [];
  const name = String(ipo.name).trim();
  const band = ipo.priceBand ? ` Price band ${ipo.priceBand}.` : "";
  const list = [
    ["open", validDay(ipo.open), `${name} IPO opens`, `Bidding opens for the ${name} IPO (${ipo.segment || "IPO"}).${band}`],
    ["close", validDay(ipo.close), `${name} IPO closes`, `Last day to bid for the ${name} IPO.${band}`],
    ["listing", validDay(ipo.listingDate), `${name} lists`, `Expected listing day for ${name}.`]
  ];
  const seen = new Set();
  return list.filter(([, d]) => d).map(([kind, date, title, description]) => ({ kind, date, title, description }))
    .filter(e => { const k = e.kind + e.date; if (seen.has(k)) return false; seen.add(k); return true; });
}

export function buildIpoIcs(ipo, { now = new Date(), url = "https://alphahedgequant.com/ipo" } = {}) {
  const events = ipoCalendarEvents(ipo);
  if (!events.length) return null;
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const idBase = String(ipo.id || ipo.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//AlphaHedgeQuant//IPO dates//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const e of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${idBase}-${e.kind}-${compact(e.date)}@alphahedgequant.com`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(e.date)}`,
      `DTEND;VALUE=DATE:${compact(nextDay(e.date))}`,
      `SUMMARY:${esc(e.title)}`,
      `DESCRIPTION:${esc(e.description + " Dates can change; check the exchange notice. " + url)}`,
      `URL:${url}`,
      "TRANSP:TRANSPARENT",
      "END:VEVENT"
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

export function icsFileName(ipo) {
  const base = String(ipo?.name || "ipo").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "ipo";
  return `${base}-ipo-dates.ics`;
}

// ---- Watchlist (stored only in the visitor's browser) ----
export const WATCH_KEY = "ahq_ipo_watchlist_v1";
export function parseWatchlist(raw) {
  try {
    const v = JSON.parse(raw || "[]");
    return Array.isArray(v) ? [...new Set(v.filter(x => typeof x === "string" && x.length > 0 && x.length < 200))].slice(0, 200) : [];
  } catch { return []; }
}
export function toggleWatch(list, id) {
  const s = new Set(list);
  if (s.has(id)) s.delete(id); else s.add(id);
  return [...s];
}

/**
 * A subscribable calendar (many events, one feed). events: [{uid, date, end?, title, description, url}]
 * All-day events; `end` is the last day (inclusive). Calendar apps re-fetch the feed every few hours.
 */
export function buildCalendarFeed(events, { name, description, now = new Date() } = {}) {
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//AlphaHedgeQuant//Calendar feed//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    `X-WR-CALNAME:${esc(name || "AlphaHedgeQuant")}`, ...(description ? [`X-WR-CALDESC:${esc(description)}`] : []),
    "REFRESH-INTERVAL;VALUE=DURATION:PT6H", "X-PUBLISHED-TTL:PT6H"];
  for (const e of events || []) {
    const start = validDay(e.date);
    if (!start) continue;
    const last = validDay(e.end) && e.end >= start ? e.end : start;
    lines.push("BEGIN:VEVENT", `UID:${String(e.uid).replace(/[^A-Za-z0-9._-]/g, "-")}@alphahedgequant.com`, `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(start)}`, `DTEND;VALUE=DATE:${compact(nextDay(last))}`, `SUMMARY:${esc(e.title)}`,
      `DESCRIPTION:${esc((e.description || "") + (e.url ? " " + e.url : ""))}`, ...(e.url ? [`URL:${e.url}`] : []), "TRANSP:TRANSPARENT", "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

/** IPO feed events: open / close / listing dates from 14 days ago to 120 days ahead, each linking to the IPO page. */
export function ipoFeedEvents(ipos, { today = new Date().toISOString().slice(0, 10), base = "https://www.alphahedgequant.com" } = {}) {
  const t = Date.parse(today + "T00:00:00Z"), lo = new Date(t - 14 * 864e5).toISOString().slice(0, 10), hi = new Date(t + 120 * 864e5).toISOString().slice(0, 10);
  const out = [];
  for (const ipo of ipos || []) {
    if (!ipo?.id || /withdrawn|postponed/i.test(ipo.name || "")) continue;
    for (const e of ipoCalendarEvents(ipo)) {
      if (e.date < lo || e.date > hi) continue;
      out.push({ uid: `ipo-${ipo.id}-${e.kind}`, date: e.date, title: e.title, description: e.description + " Dates can change; check the exchange notice.", url: `${base}/ipo/${encodeURIComponent(ipo.id)}` });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
