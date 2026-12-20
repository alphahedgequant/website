// Search titles and descriptions for /competitions/<slug>, built only from the event record.
// Search Console (Dec 2026): these pages rank 5–11 for searches such as "istc 2027", "traders@mit" and
// "stevens high frequency trading competition 2027" but the old titles lacked those words.

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const parts = d => (typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d.split("-").map(Number) : null);
const fmt = d => { const p = parts(d); return p ? `${p[2]} ${MONTHS[p[1]-1]} ${p[0]}` : null; };

/** "18 Jan – 14 Mar 2027", "6–7 Mar 2027", "23 Nov 2026" (no end), null if no start. */
export function dateRange(start, end) {
  const a = parts(start), b = parts(end);
  if (!a) return null;
  if (!b || end === start) return fmt(start);
  if (a[0] === b[0] && a[1] === b[1]) return `${a[2]}–${b[2]} ${MONTHS[b[1]-1]} ${b[0]}`;
  if (a[0] === b[0]) return `${a[2]} ${MONTHS[a[1]-1]} – ${b[2]} ${MONTHS[b[1]-1]} ${b[0]}`;
  return `${fmt(start)} – ${fmt(end)}`;
}

/** True when the note says registration is open and was checked within the last 21 days ("... · checked 20 Dec 2026"). */
export function registrationRecentlyOpen(note, today) {
  const n = String(note || "");
  if (!/registrations? (?:is |are )?open/i.test(n)) return false;
  const m = n.match(/checked (\d{1,2}) ([A-Z][a-z]{2}) (\d{4})/);
  if (!m) return false;
  const mi = MONTHS.indexOf(m[2]);
  if (mi < 0) return false;
  const checked = Date.UTC(+m[3], mi, +m[1]), now = Date.parse(today + "T00:00:00Z");
  return now - checked >= 0 && now - checked <= 21 * 86400000;
}

/** Name as people search it: the organiser's short name when the title lacks it, and the year. */
export function searchName(e) {
  let name = String(e.title || "").trim();
  const year = String(e.start || "").slice(0, 4);
  if (/^\d{4}$/.test(year) && !/\b20\d{2}\b/.test(name)) name += ` ${year}`;
  const org = String(e.organiser || "").trim();
  // An acronym organiser (ISTC) is what people type ("istc 2027"), so it leads: "ISTC 2027 (Indian Strategy & Trading Conclave)".
  if (/^[A-Z][A-Z0-9]{1,6}$/.test(org) && !name.toUpperCase().startsWith(org) && /^\d{4}$/.test(year)) {
    return `${org} ${year} (${name.replace(new RegExp(`\\s*\\b${year}\\b`), "").trim()})`;
  }
  const firstWord = org.split(/\s+/)[0]?.toLowerCase();
  if (org && org.length <= 20 && firstWord && !name.toLowerCase().includes(firstWord)) name += ` (${org})`;
  return name;
}

export function competitionSeo(e, today = new Date().toISOString().slice(0, 10)) {
  const name = searchName(e);
  const deadline = parts(e.registrationDeadline) ? e.registrationDeadline : null;
  let tail;
  if (e.category === "Chess") tail = e.broadcastURL ? "Dates & Live Broadcast" : "Dates & Venue";
  else if (deadline && deadline >= today) tail = "Dates & Deadline";
  // Registration stated open on the organiser page (and the event has not started): the most useful fact for a searcher.
  else if (!deadline && registrationRecentlyOpen(e.registrationNote, today) && (e.start || "") > today) tail = "Registration Open & Dates";
  else tail = "Dates & Format";
  const title = `${name}: ${tail}`;

  const where = e.mode === "Online" ? "online" : [e.city, e.country].filter(Boolean).join(", ");
  const when = dateRange(e.start, e.end);
  const lead = [when, where].filter(Boolean).join(", ");
  // With a known deadline, our own dated sentence replaces any deadline wording in the description.
  const sentences = String(e.description || "").trim().split(/(?<=\.)\s+/).filter(Boolean);
  const desc = (deadline ? sentences.filter(x => !/deadline|applications? close|closes/i.test(x)) : sentences).join(" ");
  const dl = deadline ? `Applications ${deadline >= today ? "close" : "closed"} ${fmt(deadline)}. ` : "";
  let description = `${lead ? lead + ". " : ""}${dl}${desc}`;
  if (description.length > 165) {
    // Cut at the last sentence end that fits; otherwise at a word boundary.
    const cut = description.slice(0, 165);
    const dot = cut.lastIndexOf(". ");
    description = dot > 80 ? cut.slice(0, dot + 1) : cut.slice(0, cut.lastIndexOf(" ")) + "…";
  }
  return { title, description };
}
