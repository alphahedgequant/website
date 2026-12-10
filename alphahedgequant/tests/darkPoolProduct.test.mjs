import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const root = new URL("../", import.meta.url);
const read = path => readFileSync(new URL(path, root), "utf8");

test("Dark Pool and ECN Tracker is a public, indexable product with its data API public", () => {
  const page = read("app/dark-pool/page.jsx");
  const nav = read("components/Nav.jsx");
  const middleware = read("middleware.js");
  const sitemap = read("app/sitemap.js");
  assert.match(page, /Dark Pool & ECN Tracker/);
  assert.match(page, /canonical: "\/dark-pool"/);
  assert.match(page, /isAccessibleForFree: true/);
  assert.match(page, /<DarkPoolBoard \/>/);
  assert.match(nav, /href: "\/dark-pool", label: "Dark Pool & ECN Tracker"/);
  assert.match(middleware, /"\/dark-pool\(\.\*\)"/);
  assert.match(middleware, /"\/api\/dark-pool"/);
  assert.match(sitemap, /"\/dark-pool"/);
});

test("Publication lags and update schedule are stated", () => {
  const page = read("app/dark-pool/page.jsx");
  assert.match(page, /~2 weeks/);
  assert.match(page, /~4 weeks/);
  assert.match(page, /by 6pm ET same day/);
  assert.match(page, /not a live scanner/i);
});

test("FINRA is credited as owner and source, free use only, no redistribution", () => {
  const page = read("app/dark-pool/page.jsx");
  const lib = read("lib/darkPool.mjs");
  const board = read("components/DarkPoolBoard.jsx");
  for (const s of [page, lib]) {
    assert.match(s, /FINRA is the owner and source/);
    assert.match(s, /may not be redistributed/);
  }
  assert.match(page, /non-commercial personal or professional use/);
  assert.match(board, /sources\.notice/);
  assert.match(page, /Cboe Global Markets/);
});

test("Tracker does not overstate what the data shows", () => {
  const page = read("app/dark-pool/page.jsx");
  const board = read("components/DarkPoolBoard.jsx");
  assert.match(page, /None of the data shows who bought or sold/);
  assert.match(page, /ATS \(dark pool\) and non-ATS OTC \(wholesaler\) volume stay in separate categories/);
  assert.match(page, /not short interest/);
  assert.match(board, /lower bound/);
  assert.match(page, /nothing is estimated or filled in/);
});

test("The data layer uses the FINRA Query API, not the FINRA website files", () => {
  const f = read("lib/darkPoolFetch.mjs");
  assert.match(f, /api\.finra\.org\/data\/group\/otcMarket\/name\//);
  assert.doesNotMatch(f, /cdn\.finra\.org/);
  assert.match(read("vercel.json"), /\/api\/cron\/dark-pool/);
});
