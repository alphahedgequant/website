import test from "node:test";
import assert from "node:assert/strict";
import { ipoCalendarEvents, buildIpoIcs, icsFileName, parseWatchlist, toggleWatch } from "../lib/ipoCalendar.mjs";

const ipo = { id: "acme-ipo", name: "Acme, Ltd; India", segment: "Mainboard", priceBand: "₹100 - ₹105", open: "2026-12-08", close: "2026-12-10", listingDate: "2026-12-15" };

test("events only for valid dates", () => {
  assert.equal(ipoCalendarEvents(ipo).length, 3);
  assert.deepEqual(ipoCalendarEvents({ ...ipo, close: "2026-02-30", listingDate: null }).map(e => e.kind), ["open"]);
  assert.equal(ipoCalendarEvents({ name: "X" }).length, 0);
  assert.equal(buildIpoIcs({ name: "X" }), null);
});

test("ics is well formed with all-day events", () => {
  const ics = buildIpoIcs(ipo, { now: new Date("2026-12-03T10:00:00Z") });
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n") && ics.endsWith("END:VCALENDAR\r\n"));
  assert.equal(ics.match(/BEGIN:VEVENT/g).length, 3);
  assert.match(ics, /DTSTART;VALUE=DATE:20261208\r\nDTEND;VALUE=DATE:20261209/);
  assert.match(ics, /DTSTART;VALUE=DATE:20261231|DTSTART;VALUE=DATE:20261215/);
  assert.match(ics, /SUMMARY:Acme\\, Ltd\\; India IPO opens/);
  assert.match(ics, /DTSTAMP:20261203T100000Z/);
  for (const line of ics.split("\r\n")) assert.ok(new TextEncoder().encode(line).length <= 75, line);
});

test("month-end rolls over", () => {
  const ics = buildIpoIcs({ name: "Y", listingDate: "2026-12-31" });
  assert.match(ics, /DTEND;VALUE=DATE:20270101/);
});

test("file name and watchlist helpers", () => {
  assert.equal(icsFileName(ipo), "acme-ltd-india-ipo-dates.ics");
  assert.deepEqual(parseWatchlist("not json"), []);
  assert.deepEqual(parseWatchlist('["a","a",3,"b"]'), ["a", "b"]);
  assert.deepEqual(toggleWatch(["a"], "b"), ["a", "b"]);
  assert.deepEqual(toggleWatch(["a", "b"], "a"), ["b"]);
});
