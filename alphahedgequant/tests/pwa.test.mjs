import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import manifest from "../app/manifest.js";
import {morningAlert,eveningAlert} from "../lib/ipoAlerts.mjs";
const T="2026-12-23";
const ipos=[
 {id:"a",name:"Alpha Labs Limited",segment:"Mainboard",status:"closed",open:"2026-12-19",close:T,ahqPremium:{pct:28.8}},
 {id:"b",name:"Beta Ltd",segment:"SME",status:"open",open:T,close:"2026-12-26"},
 {id:"c",name:"Gamma Limited",segment:"Mainboard",status:"listed",listingDate:T,listingGain:12.5},
 {id:"d",name:"Delta Limited",segment:"Mainboard",status:"closed",close:"2026-12-21",listingDate:"2026-12-24",ahqPremium:{pct:-1.2}}];
test("manifest makes the site installable",()=>{
 const m=manifest();
 assert.equal(m.display,"standalone");assert.equal(m.start_url.startsWith("/"),true);
 assert.ok(m.icons.some(i=>i.sizes==="512x512"&&i.purpose==="maskable"));
 for(const i of m.icons)assert.ok(existsSync(new URL("../public"+i.src,import.meta.url)),i.src);
 assert.ok(existsSync(new URL("../public/icons/apple-touch-icon.png",import.meta.url)));
});
test("service worker never stores signed-in areas or API calls",()=>{
 const sw=readFileSync(new URL("../public/sw.js",import.meta.url),"utf8");
 const re=new RegExp(sw.match(/const PUBLIC_PAGES=(\/.*\/);/)[1].slice(1,-1));
 for(const p of ["/","/ipo","/ipo/today","/markets/japan","/dark-pool","/learn/position-sizing"])assert.ok(re.test(p),p);
 for(const p of ["/screener","/stock/RELIANCE","/options","/terminal","/research","/learn/interviews","/api/ipo","/sign-in","/admin"])assert.ok(!re.test(p),p);
 assert.ok(sw.includes('req.method!=="GET"')&&sw.includes('url.searchParams.has("_rsc")'));
 assert.ok(readFileSync(new URL("../middleware.js",import.meta.url),"utf8").includes('"/offline"'));
});
test("morning and evening alert text",()=>{
 const m=morningAlert(ipos,T);
 assert.equal(m.title,"IPOs today: 3 events");
 assert.match(m.body,/Last day to apply: Alpha Labs \(\+28\.8%\)/);
 assert.match(m.body,/Listing today: Gamma/);assert.match(m.body,/Opening today: Beta/);
 assert.equal(m.url,"/ipo/today");
 const e=eveningAlert(ipos,T);
 assert.match(e.body,/Listed today: Gamma \+12\.5%/);assert.match(e.body,/Listing tomorrow: Delta \(-1\.2%\)/);
 assert.equal(morningAlert([],T),null);assert.equal(eveningAlert([],T),null);
 assert.ok(!/gmp/i.test(m.body+e.body));
});
