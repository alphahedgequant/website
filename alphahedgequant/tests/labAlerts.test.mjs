import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {labNotification,cleanAlerts} from "../lib/labAlertText.mjs";
const A=(level,strategy,title,body,ts="2026-12-23T15:25:00")=>({ts,level,strategy,title,body});
test("only real events are sent",()=>{
 assert.equal(labNotification([A("SIGNAL","X","entry","no trade"),A("INFO","ENGINE","started","")]),null);
 assert.equal(cleanAlerts([A("ORDER","X","t","b"),A("SIGNAL","Y","t","b"),null,{level:"EXIT"}]).length,2);
});
test("one alert reads as a ticket",()=>{
 const n=labNotification([A("ORDER","ONMOM_TOP5_SECTOR","MANUAL TICKET — place this yourself if trading live","BUY 350 APLAPOLLO FUT 29 DEC 26 @ LIMIT 1611.10 (1 lot × 350) | paper fill 1611.10")]);
 assert.equal(n.title,"AHQ Lab · Buy · ONMOM_TOP5_SECTOR");
 assert.equal(n.body,"BUY 350 APLAPOLLO FUT 29 DEC 26 @ 1611.10");
 assert.equal(n.url,"/lab/app");
});
test("a batch becomes one note with errors first",()=>{
 const batch=[A("ORDER","S1","t","BUY 10 AAA @ LIMIT 1.00"),A("ORDER","S2","t","BUY 10 AAA @ LIMIT 1.00"),A("EXIT","S3","t","SELL 5 BBB @ LIMIT 2.00"),
  A("ERROR","STOCK_STRANGLE_3DTE","entry failed (giving up for today)","daily candles ..."),A("RISK","ETF_PSU","entry blocked","kill switch")];
 const n=labNotification(batch);
 assert.equal(n.title,"AHQ Lab: 2 orders, 1 exit, 1 risk, 1 error");
 assert.match(n.body,/^Error STOCK_STRANGLE_3DTE: entry failed/);
 assert.ok(n.body.includes("BUY 10 AAA @ 1.00")&&n.body.includes("SELL 5 BBB @ 2.00"));
 assert.equal((n.body.match(/BUY 10 AAA/g)||[]).length,1,"duplicate tickets are shown once");
});
test("endpoint is reachable by the Mac and checks the key or Lab access",()=>{
 assert.ok(readFileSync(new URL("../middleware.js",import.meta.url),"utf8").includes('"/api/engine-alerts"'));
 const r=readFileSync(new URL("../app/api/engine-alerts/route.js",import.meta.url),"utf8");
 assert.ok(r.includes("timingSafeEqual")&&r.includes("labAccess()")&&r.includes("sameOrigin(req)"));
});
