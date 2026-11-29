import test from "node:test";
import assert from "node:assert/strict";
import { filterItems, groupConcalls, parseWhen, safeLink, TABS, KIND_LABEL } from "../lib/announcements.mjs";
import { BY_CODE, TICKER_SECTIONS } from "../components/terminal/commands.js";

const items = [
  { t: "2026-11-20T18:05:00+05:30", k: "concall", c: "transcript", s: "Transcript", u: "https://nsearchives.nseindia.com/a.pdf" },
  { t: "2026-11-10T09:00:00+05:30", k: "concall", c: "recording", s: "Audio" },
  { t: "2026-11-02T16:01:00+05:30", k: "investor_presentation", s: "Presentation" },
  { t: "2026-10-30T16:00:00+05:30", k: "results", s: "Q2 results" },
  { t: "2026-10-25T10:00:00+05:30", k: "dividend", s: "Interim dividend" },
  { t: "2026-10-20T10:00:00+05:30", k: "routine", s: "Newspaper publication" },
  { t: "2026-08-12T11:00:00+05:30", k: "concall", c: "schedule", s: "Call on Aug 14" },
];

test("tabs filter announcements by kind; routine filings are hidden from Key", () => {
  assert.equal(filterItems(items, "all").length, 7);
  assert.equal(filterItems(items, "key").length, 6);
  assert.deepEqual(filterItems(items, "concalls").map(i => i.s), ["Transcript", "Audio", "Presentation", "Call on Aug 14"]);
  assert.deepEqual(filterItems(items, "results").map(i => i.s), ["Q2 results"]);
  assert.deepEqual(filterItems(items, "actions").map(i => i.s), ["Interim dividend"]);
  assert.deepEqual(filterItems(null, "key"), []);
  assert.ok(TABS.every(([k]) => Array.isArray(filterItems(items, k))));
});

test("concalls are grouped by month with the documents each month has", () => {
  const g = groupConcalls(items);
  assert.deepEqual(g.map(x => x.month), ["Nov 2026", "Aug 2026"]);
  assert.deepEqual(g[0].has, { transcript: true, recording: true, presentation: true });
  assert.deepEqual(g[1].has, { schedule: true });
});

test("times are read as IST wall-clock from the string, not converted", () => {
  assert.deepEqual(parseWhen("2026-10-09T16:01:22+05:30"), { date: "09 Oct 2026", time: "16:01", month: "Oct 2026" });
  assert.equal(parseWhen("garbage").date, "—");
});

test("only NSE archive links are rendered", () => {
  assert.equal(safeLink("https://nsearchives.nseindia.com/corporate/x.pdf"), "https://nsearchives.nseindia.com/corporate/x.pdf");
  assert.equal(safeLink("https://archives.nseindia.com/x.pdf"), "https://archives.nseindia.com/x.pdf");
  assert.equal(safeLink("https://evil.example/nseindia.com/x.pdf"), null);
  assert.equal(safeLink("javascript:alert(1)"), null);
  assert.equal(safeLink("http://nsearchives.nseindia.com/x.pdf"), null);
});

test("terminal exposes CN, CALL and TOP", () => {
  for (const c of ["CN", "CALL", "TOP"]) assert.ok(BY_CODE[c], c);
  assert.ok(TICKER_SECTIONS.some(([c]) => c === "CN") && TICKER_SECTIONS.some(([c]) => c === "CALL"));
  assert.ok(KIND_LABEL.concall && KIND_LABEL.routine);
});
