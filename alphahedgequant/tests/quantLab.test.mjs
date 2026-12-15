import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const read = p => readFileSync(new URL(p, import.meta.url), "utf8");
const middleware = read("../middleware.js");
const access = read("../lib/labAccess.mjs");
const bridge = read("../app/api/lab/[...path]/route.js");
const page = read("../app/lab/page.jsx");

test("Quant Lab is never a public route", () => {
  assert.doesNotMatch(middleware, /["']\/lab/);
  assert.doesNotMatch(middleware, /["']\/api\/lab/);
});

test("access fails closed and needs a verified email plus an explicit grant", () => {
  assert.match(access, /verification\?\.status==="verified"/);
  assert.match(access, /publicMetadata\?\.labAccess===true/);
  assert.match(access, /AHQ_LAB_EMAILS/);
  assert.match(access, /reason:"noaccess"/);
});

test("bridge re-checks access, allow-lists paths and never exposes the key", () => {
  assert.match(bridge, /await labAccess\(\)/);
  assert.match(bridge, /ALLOWED\.some/);
  assert.match(bridge, /"x-ahq-key":key/);
  assert.doesNotMatch(bridge, /NEXT_PUBLIC_/);
  const re = /^runs\/[0-9a-f_]{8,40}\/(report\.pdf|report\.xlsx|trades\.csv|daily\.csv|metrics\.csv|grid\.csv)$/;
  assert.ok(re.test("runs/20261215_174843_c83aef/report.pdf"));
  assert.ok(!re.test("runs/../../etc/passwd"));
});

test("page is a server-side gate and not indexed", () => {
  assert.match(page, /await labAccess\(\)/);
  assert.match(page, /index:false/);
  assert.doesNotMatch(page, /^"use client"/);
});
