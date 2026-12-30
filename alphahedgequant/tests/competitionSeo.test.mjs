import test from "node:test";
import assert from "node:assert/strict";
import {competitionSeo,dateRange,searchName,registrationRecentlyOpen} from "../lib/competitionSeo.mjs";
import {COMPETITIONS} from "../lib/competitionEvents.mjs";
const ev = s => COMPETITIONS.find(e => e.slug === s);

test("date ranges", () => {
  assert.equal(dateRange("2027-01-18","2027-03-14"), "18 Jan – 14 Mar 2027");
  assert.equal(dateRange("2027-03-06","2027-03-07"), "6–7 Mar 2027");
  assert.equal(dateRange("2026-11-23",null), "23 Nov 2026");
  assert.equal(dateRange("2026-12-25","2027-01-02"), "25 Dec 2026 – 2 Jan 2027");
});

test("titles carry the words people search: short organiser name and year", () => {
  assert.equal(searchName(ev("istc-2027")), "ISTC 2027 (Indian Strategy & Trading Conclave)");
  assert.equal(searchName(ev("mit-trading-competition-2027")), "MIT Trading Competition 2027 (Traders@MIT)");
  assert.equal(searchName(ev("stevens-hft-competition-2027")), "Stevens High-Frequency Trading Competition 2027");
  assert.equal(searchName(ev("fide-world-chess-championship-2026")), "FIDE World Chess Championship 2026");
});

test("descriptions: dates, place, dated deadline; open vs closed wording; length", () => {
  const st = competitionSeo(ev("stevens-hft-competition-2027"), "2026-12-08");
  assert.match(st.title, /Dates & Deadline$/);
  assert.match(st.description, /^2 Apr – 7 May 2027, online\. Applications close 15 Feb 2027\./);
  const mit = competitionSeo(ev("mit-trading-competition-2027"), "2026-12-08");
  assert.match(mit.description, /Applications closed 6 Dec 2026\./);
  assert.doesNotMatch(mit.description, /lists an application deadline/);
  for (const e of COMPETITIONS) {
    const s = competitionSeo(e, "2026-12-08");
    assert.ok(s.description.length <= 166, e.slug + " " + s.description.length);
    assert.ok(s.title.length <= 80, e.slug);
  }
});

test("registration open in the title only when recently checked", () => {
  assert.equal(registrationRecentlyOpen("Registration open on organiser page · checked 20 Dec 2026", "2026-12-20"), true);
  assert.equal(registrationRecentlyOpen("Registration open on organiser page · checked 14 Nov 2026", "2026-12-20"), false);
  assert.equal(registrationRecentlyOpen("Registration closed · checked 20 Dec 2026", "2026-12-20"), false);
  assert.equal(registrationRecentlyOpen("Registration open", "2026-12-20"), false);
  const istc = competitionSeo(ev("istc-2027"), "2026-12-30");
  assert.equal(istc.title, "ISTC 2027 (Indian Strategy & Trading Conclave): Registration Open & Dates");
  assert.match(istc.description, /^18 Jan – 14 Mar 2027, Mumbai, India\. Prelims: Pokerbots 18–24 Jan and Trading League 26 Jan; qualifiers 13 Feb; the top 60/);
  assert.match(competitionSeo(ev("rotman-trading-competition-2027"), "2027-02-01").title, /Dates & Format$/);
});
