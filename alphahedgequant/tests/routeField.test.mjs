import test from "node:test";
import assert from "node:assert/strict";
import {existsSync,readdirSync} from "node:fs";
import {ROUTE_SCENES,ROUTE_LOOK,fieldFor} from "../lib/routeField.mjs";
import {STRIDE} from "../lib/homeField.mjs";
test("every page scene has the same number of finite points and a camera",()=>{
 for(const n of [2600,6000])for(const [k,f] of Object.entries(ROUTE_SCENES)){const a=f(n);assert.equal(a.length,n*STRIDE,k);assert.ok(a.every(Number.isFinite),k);assert.ok(ROUTE_LOOK[k],k);for(let i=0;i<n;i++)assert.ok(Math.abs(a[i*STRIDE])<6&&Math.abs(a[i*STRIDE+1])<6,k);}
});
test("every top-level section gets a scene, and full-screen tools get none",()=>{
 for(const d of readdirSync("app",{withFileTypes:true}).filter(x=>x.isDirectory()&&x.name!=="api").map(x=>"/"+x.name)){const f=fieldFor(d);if(f)assert.ok(ROUTE_SCENES[f.scene],d);}
 for(const p of ["/","/terminal","/terminal/import","/lab/app","/admin/analytics"])assert.equal(fieldFor(p),null,p);
 assert.equal(fieldFor("/markets/japan").face,"JP");assert.equal(fieldFor("/markets/nowhere").face,null);assert.equal(fieldFor("/ipo/us").face,"US");assert.equal(fieldFor("/ipo/usha-martin").scene,"towers");
});
