import test from "node:test";
import assert from "node:assert/strict";
import {fitPremium,premiumFor,huberLine,MIN_POINTS} from "../lib/ipoPremium.mjs";
// The 63 past mainboard listings used to design the model (gain %, QIB ×), 22 Dec 2026.
const DATA=[[30.71,76.33],[25.6,77.51],[3.85,1.22],[-7.41,1.48],[-0.59,3.9],[-0.15,4.78],[12.5,23.34],[1.48,1.07],[0,0.65],[2.25,1.11],[9.03,0.81],[43.84,134.62],[0.99,0.85],[-0.63,0.86],[18.46,71.82],[0,86.9],[0.52,1.3],[2.21,7.47],[-1.47,1.61],[7.61,5.8],[65.33,127.39],[10.98,16.43],[0.63,10.08],[21.36,37.22],[3.9,2.86],[7.89,6.09],[5.46,1.87],[65.71,208.58],[23.62,156.82],[0,81.29],[5.54,2.98],[-2.27,1.2],[6.67,0.78],[2.4,25.92],[13.85,60.87],[-11.5,1.99],[2.16,16.1],[65.44,115.71],[0.99,1.06],[61.76,163.36],[12.35,0.65],[8.11,2.63],[0,0.94],[-1.91,1.88],[4.73,1.71],[-2.38,0.78],[3.34,0.88],[47.17,138.61],[29.03,101.89],[0,9.71],[10,15.18],[16.67,17.33],[-2.65,0.82],[25.98,90.77],[29.45,47.6],[19.42,133.61],[0,27.87],[-9.76,2.45],[8.47,158.84],[6.59,110.11],[33.06,194.73],[24.86,32.85],[-6.96,1.27]].map(([gain,qib])=>({gain,qib}));
test("robust line fit recovers a clean line",()=>{
 const xs=Array.from({length:20},(_,i)=>i/4),ys=xs.map(x=>2+3*x);ys[7]+=40;
 const {a,b}=huberLine(xs,ys,{lambda:0});
 assert.ok(Math.abs(a-2)<0.5&&Math.abs(b-3)<0.5);
});
test("fit on the design data matches the offline check",()=>{
 const m=fitPremium(DATA);
 assert.equal(m.n,63);
 assert.ok(Math.abs(m.a-(-5.96))<0.1&&Math.abs(m.b-6.65)<0.1,`a=${m.a} b=${m.b}`);
 assert.ok(m.mae<m.naiveMae,"beats the naive guess out of sample");
 assert.ok(m.mae>8.5&&m.mae<9.6,`mae=${m.mae}`);
 assert.ok(m.bands.high[1]-m.bands.high[0]>m.bands.low[1]-m.bands.low[0],"high demand has the wider range");
 assert.ok(m.inRangePct>=50&&m.inRangePct<=70);
});
test("needs enough history",()=>{assert.equal(fitPremium(DATA.slice(0,MIN_POINTS-1)),null);});
test("premium for an issue",()=>{
 const m=fitPremium(DATA);
 const p=premiumFor(m,{issuePrice:200,qib:100,segment:"Mainboard"});
 assert.ok(p.pct>23&&p.pct<26);assert.ok(Math.abs(p.price-200*(1+p.pct/100))<0.2);
 assert.ok(p.lowPct<p.pct&&p.highPct>p.pct);assert.equal(p.weak,false);
 assert.equal(premiumFor(m,{issuePrice:200,qib:2,segment:"Mainboard"}).weak,true);
 assert.equal(premiumFor(m,{issuePrice:200,qib:100,segment:"SME"}),null);
 assert.equal(premiumFor(m,{issuePrice:200,qib:null,segment:"Mainboard"}),null);
});
