import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

process.env.AHQ_LAB_CODE_SECRET = "test-secret-for-hashing-only";
const {normalizeCode,newCode,hashCode} = await import("../lib/labCodes.mjs");

const read = p => readFileSync(new URL(p, import.meta.url), "utf8");
const middleware = read("../middleware.js");
const access = read("../lib/labAccess.mjs");
const bridge = read("../app/api/lab/[...path]/route.js");
const page = read("../app/lab/page.jsx");
const redeem = read("../app/api/lab-access/redeem/route.js");
const admin = read("../app/api/admin/lab-codes/route.js");
const adminPage = read("../app/admin/lab-codes/page.jsx");

test("only the /lab landing is public; the bridge, redemption and admin stay protected", () => {
  assert.match(middleware, /"\/lab",/);
  assert.doesNotMatch(middleware, /"\/lab\(/);
  assert.doesNotMatch(middleware, /["']\/api\/lab/);
  assert.doesNotMatch(middleware, /["']\/admin/);
});

test("the lab UI is only rendered for unlocked accounts", () => {
  assert.match(page, /await labAccess\(\)/);
  assert.match(page, /if\(a\.ok\)return <LabClient/);
  assert.doesNotMatch(page, /^"use client"/);
});

test("access fails closed: verified email plus a grant, code, metadata flag or owner", () => {
  assert.match(access, /verification\?\.status==="verified"/);
  assert.match(access, /activeGrant\(userId\)/);
  assert.match(access, /reason:"noaccess"/);
  assert.match(access, /catch\{return \{ok:false,reason:"error"/);
});

test("codes: readable alphabet, normalised input, only hashes stored", () => {
  for (let i = 0; i < 50; i++) assert.match(newCode(), /^AHQ-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
  assert.equal(normalizeCode(" ahq 7k3p q9xd "), "AHQ-7K3P-Q9XD");
  assert.equal(normalizeCode("7K3P-Q9XD"), "AHQ-7K3P-Q9XD");
  assert.equal(normalizeCode("AHQ-0O1I-Q9XD"), null);
  assert.equal(normalizeCode("short"), null);
  const h = hashCode("AHQ-7K3P-Q9XD");
  assert.match(h, /^[0-9a-f]{64}$/);
  assert.equal(h, hashCode("AHQ-7K3P-Q9XD"));
  assert.ok(!h.includes("7K3P"));
});

test("redemption is rate-limited per account and admin is owner-only", () => {
  assert.match(redeem, /namespace:"lab-redeem",identity:userId,limit:5,windowSeconds:600/);
  assert.match(admin, /if\(!await isInsightsOwner\(\)\)return reply\(\{error:"Not found"\},404\)/);
  assert.match(adminPage, /if\(!await isInsightsOwner\(\)\)notFound\(\)/);
});

test("bridge re-checks access, allow-lists paths and never exposes the key", () => {
  assert.match(bridge, /await labAccess\(\)/);
  assert.match(bridge, /ALLOWED\.some/);
  assert.match(bridge, /"x-ahq-key":key/);
  assert.doesNotMatch(bridge, /NEXT_PUBLIC_/);
  const re = /^runs\/[0-9a-f_]{8,40}\/(report\.pdf|report\.xlsx|trades\.csv|daily\.csv|metrics\.csv|grid\.csv)$/;
  assert.ok(re.test("runs/20261215_174843_c83aef/report.pdf"));
  assert.ok(!re.test("runs/../../etc/passwd"));
  assert.match(bridge, /\^api\\\/screener\$/);
  assert.match(bridge, /\^\\d\{4\}-\\d\{2\}-\\d\{2\}\$\/\.test\(qs\)/);
});
