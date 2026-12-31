// IPO allotment: expected date, registrar page and exchange checks. Pure functions (tested).
// SEBI's T+3 listing timeline: basis of allotment on the first working day after bidding closes (T+1), shares credited
// and blocked money released on T+2, trading on T+3. The date shown is therefore "expected" unless a source gives it.

// NSE weekday trading holidays. 2027: NSE circular of 22 Dec 2026 (Diwali Laxmi Pujan has only a short Muhurat session).
export const NSE_HOLIDAYS = new Set([
  "2026-01-15", "2026-01-26", "2026-03-03", "2026-03-26", "2026-03-31", "2026-04-03", "2026-04-14", "2026-05-01", "2026-05-28", "2026-06-26",
  "2026-09-14", "2026-10-02", "2026-10-20", "2026-11-10", "2026-11-24", "2026-12-25",
  "2027-01-26", "2027-03-10", "2027-03-22", "2027-03-26", "2027-04-14", "2027-04-15", "2027-04-19", "2027-05-17", "2027-06-16", "2027-10-29",
]);
const isDay = d => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);
const add = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
export const isWorkingDay = d => { const w = new Date(d + "T00:00:00Z").getUTCDay(); return w !== 0 && w !== 6 && !NSE_HOLIDAYS.has(d); };
export function nextWorkingDay(d) { let x = add(d, 1); while (!isWorkingDay(x)) x = add(x, 1); return x; }

/** Expected allotment day: the source's date if it has one, else T+1. null for trusts, or when it does not fit the listing date. */
export function allotmentDay(ipo) {
  if (isDay(ipo?.allotmentDate)) return ipo.allotmentDate;
  if (!isDay(ipo?.close) || /\b(invit|reit)\b/i.test(ipo.name || "")) return null;
  const d = nextWorkingDay(ipo.close);
  return isDay(ipo.listingDate) && d >= ipo.listingDate ? null : d;
}

const REGISTRARS = [
  [/mufg|link\s*intime/i, "MUFG Intime (formerly Link Intime)", "https://in.mpms.mufg.com/Initial_Offer/public-issues.html"],
  [/k\s*fin/i, "KFin Technologies", "https://ipostatus.kfintech.com/"],
  [/bigshare/i, "Bigshare Services", "https://ipo.bigshareonline.com/IPO_Status.html"],
  [/cameo/i, "Cameo Corporate Services", "https://ipo.cameoindia.com/"],
  [/skyline/i, "Skyline Financial Services", "https://www.skylinerta.com/ipo.php"],
  [/maashitla/i, "Maashitla Securities", "https://maashitla.com/"],
  [/integrated/i, "Integrated Registry", "https://ipostatus.integratedregistry.in/"],
  [/\bmas\s+serv/i, "MAS Services", "https://www.masserv.com/"],
  [/purva/i, "Purva Sharegistry", "https://www.purvashare.com/"],
  [/alankit/i, "Alankit Assignments", "https://ipo.alankit.com/"],
];
/** {name, url} of the registrar's own site; url null for one we do not know; null when no registrar is given. */
export function registrarInfo(text) {
  const t = typeof text === "string" ? text.trim() : "";
  if (!t) return null;
  const r = REGISTRARS.find(([re]) => re.test(t));
  return r ? { name: r[1], url: r[2] } : { name: t.slice(0, 80), url: null };
}
export const REGISTRAR_LIST = REGISTRARS.map(([, name, url]) => ({ name, url }));
export const NSE_CHECK = "https://www.nseindia.com/invest/check-trades-bids-verify-ipo-bids";
export const BSE_CHECK = "https://www.bseindia.com/investors/appli_check.aspx";

// Registrars checked by hand (31 Dec 2026, two or more broker or news pages each), used only where NSE gives none, such as BSE-only issues.
const CHECKED={
  "utazzoservices-ipo":"MAS Services Limited",
  "translinetechnologies-ipo":"Bigshare Services Private Limited",
  "oswalcables-ipo":"MUFG Intime India Private Limited",
  "shriramfoodindustry-ipo":"MUFG Intime India Private Limited",
  "conceptiatechnologies-ipo":"Integrated Registry Management Services Private Limited",
};
/** The registrar's name for an issue: NSE's, else the hand-checked one, else null. */
export const registrarName=ipo=>ipo?.issue?.registrar||CHECKED[ipo?.id]||null;

/** Issues by allotment stage on an IST day: {today, done (allotted, not listed yet), next (open, date ahead)}. */
export function allotmentGroups(ipos, today) {
  const rows = [...(ipos || [])].filter(x => x?.id && ["open", "closed"].includes(x.status)).map(x => ({ ...x, allotment: allotmentDay(x) })).filter(x => x.allotment);
  const order = (a, b) => (a.segment === "Mainboard" ? 0 : 1) - (b.segment === "Mainboard" ? 0 : 1) || a.allotment.localeCompare(b.allotment) || a.name.localeCompare(b.name);
  return {
    today: rows.filter(x => x.allotment === today).sort(order),
    done: rows.filter(x => x.allotment < today).sort(order),
    next: rows.filter(x => x.allotment > today).sort(order),
  };
}
