// "IPO today": what happens in the Indian IPO market on a given IST day, from the stored issue records.
// Pure functions (tested); the page adds our own figures (AHQ Expected Premium, demand score) on top.

const isDay = d => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);
export const istToday = (now = Date.now()) => new Date(now + 19800000).toISOString().slice(0, 10);
export const addDays = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
const byName = (a, b) => String(a.name).localeCompare(String(b.name));

/**
 * Groups for one day. Each group is a list of issue records, sorted mainboard first, then by name.
 * {closingToday, openingToday, open, listingToday, listedYesterday, allotmentToday, comingWeek, nextListings}
 */
export function todayGroups(ipos, today = istToday()) {
  const all = [...(ipos || [])].filter(x => x && x.id && x.name);
  const order = list => list.sort((a, b) => (a.segment === "Mainboard" ? 0 : 1) - (b.segment === "Mainboard" ? 0 : 1) || byName(a, b));
  const week = addDays(today, 7), yesterday = addDays(today, -1);
  const lastWorking = (() => { let d = yesterday; for (let i = 0; i < 3; i++) { const w = new Date(d + "T00:00:00Z").getUTCDay(); if (w !== 0 && w !== 6) return d; d = addDays(d, -1); } return yesterday; })();
  return {
    closingToday: order(all.filter(x => x.close === today && x.status !== "listed")),
    openingToday: order(all.filter(x => x.open === today)),
    open: order(all.filter(x => x.status === "open" && x.close !== today && x.open !== today)),
    allotmentToday: order(all.filter(x => isDay(x.allotmentDate) && x.allotmentDate === today)),
    listingToday: order(all.filter(x => x.listingDate === today)),
    listedYesterday: order(all.filter(x => x.status === "listed" && isDay(x.listingDate) && x.listingDate >= lastWorking && x.listingDate < today)),
    comingWeek: order(all.filter(x => isDay(x.open) && x.open > today && x.open <= week)),
    nextListings: order(all.filter(x => isDay(x.listingDate) && x.listingDate > today && x.listingDate <= week && x.status !== "listed"))
  };
}

/** One-line summary for the title and description, e.g. "2 closing, 1 listing, 3 opening this week". */
export function todayHeadline(g) {
  const parts = [];
  const add = (n, s) => { if (n) parts.push(`${n} ${s}`); };
  add(g.closingToday.length, "closing today");
  add(g.openingToday.length, "opening today");
  add(g.listingToday.length, "listing today");
  if (g.allotmentToday?.length) add(g.allotmentToday.length, g.allotmentToday.length === 1 ? "allotment due today" : "allotments due today");
  add(g.open.length, "open for bidding");
  add(g.comingWeek.length, "opening this week");
  return parts.length ? parts.join(", ") : "no bidding or listings today";
}
