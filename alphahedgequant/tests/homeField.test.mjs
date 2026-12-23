import test from "node:test";
import assert from "node:assert/strict";
import {SCENES,STRIDE,MARKET_GEO,sphere,rotation,sceneMix,landPoints,alphaScene} from "../lib/homeField.mjs";
import {SCREENER_MARKETS} from "../lib/intlScreener.mjs";
test("every homepage scene has the same number of finite points, so one can morph into the next",()=>{
 for(const n of [3200,7000])for(const [k,f] of Object.entries(SCENES)){
  const a=f(n);assert.equal(a.length,n*STRIDE,k);assert.ok(a.every(Number.isFinite),k+" has a non-finite value");
  for(let i=0;i<n;i++)assert.ok(Math.abs(a[i*STRIDE])<5&&Math.abs(a[i*STRIDE+1])<5,k+" point out of range");
 }
 assert.ok(alphaScene(500,[]).every(Number.isFinite));
});
test("every covered market has a place on the globe",()=>{for(const c of [...Object.keys(SCREENER_MARKETS),"IN","US"])assert.ok(MARKET_GEO[c],c);});
test("turning the globe to a market brings that market to the front",()=>{
 for(const [lat,lon] of Object.values(MARKET_GEO)){
  const p=sphere(lat,lon),m=rotation(-lon*Math.PI/180,lat*Math.PI/180);
  const z=m[2]*p[0]+m[5]*p[1]+m[8]*p[2];assert.ok(z>0.999,String(z));
 }
});
test("land mask covers a plausible share of the sphere",()=>{const n=landPoints().length;assert.ok(n>3000&&n<4500,String(n));});
test("scenes hand over as the next stage reaches the middle of the screen",()=>{
 assert.deepEqual(sceneMix([0,2,4]),[0,1,0]);assert.equal(sceneMix([-1,0.5,3])[2]>0,true);assert.deepEqual(sceneMix([-3,-1,0]),[2,2,0]);assert.equal(sceneMix([-2,0.1,3])[0],1);
});
