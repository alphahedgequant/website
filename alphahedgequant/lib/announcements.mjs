// Helpers for NSE corporate announcements (ahq.announcements.v1). Pure functions, tested in tests/announcements.test.mjs.

export const KIND_LABEL = {
  concall: "Concall", results: "Results", investor_presentation: "Presentation", board_meeting: "Board meeting",
  dividend: "Dividend", corporate_action: "Corporate action", acquisition: "Acquisition", order_win: "Order / contract",
  credit_rating: "Rating", management_change: "Management", shareholder_meeting: "Shareholder meeting",
  press_release: "Press release", regulatory: "Regulatory", routine: "Routine filing", other: "Other",
};
export const CONCALL_LABEL = { transcript: "Transcript", recording: "Recording", presentation: "Presentation", schedule: "Schedule" };

export const TABS = [
  ["key", "Key"], ["concalls", "Concalls"], ["results", "Results"], ["actions", "Dividends & actions"], ["all", "All"],
];

const NSE_LINK = /^https:\/\/(nsearchives\.nseindia\.(com|in)|archives\.nseindia\.com|www\.nseindia\.com)\//i;
/** Only NSE's own archive links are ever rendered. */
export function safeLink(u) { return typeof u === "string" && NSE_LINK.test(u) ? u : null; }

export function filterItems(items, tab) {
  const list = Array.isArray(items) ? items : [];
  switch (tab) {
    case "concalls": return list.filter(i => i.k === "concall" || i.k === "investor_presentation");
    case "results": return list.filter(i => i.k === "results" || i.k === "board_meeting");
    case "actions": return list.filter(i => i.k === "dividend" || i.k === "corporate_action");
    case "all": return list;
    default: return list.filter(i => i.k !== "routine");   // "key": everything except routine compliance filings
  }
}

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2026-10-09T16:01:22+05:30" -> { date: "09 Oct 2026", time: "16:01", month: "Oct 2026" } using the IST wall clock in the string. */
export function parseWhen(t) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(t || ""));
  if (!m) return { date: "—", time: "", month: "Undated" };
  const mon = MON[Number(m[2]) - 1] || "";
  return { date: `${m[3]} ${mon} ${m[1]}`, time: `${m[4]}:${m[5]}`, month: `${mon} ${m[1]}` };
}

/** Concall items grouped by month (newest first), with which documents each month has. */
export function groupConcalls(items) {
  const groups = [];
  for (const i of filterItems(items, "concalls")) {
    const { month } = parseWhen(i.t);
    let g = groups[groups.length - 1];
    if (!g || g.month !== month) { g = { month, items: [], has: {} }; groups.push(g); }
    g.items.push(i);
    g.has[i.c || (i.k === "investor_presentation" ? "presentation" : "schedule")] = true;
  }
  return groups;
}
