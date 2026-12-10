import test from "node:test";
import assert from "node:assert/strict";
import {parseInvestorGain,applyInvestorGain,igDay,decode} from "../lib/gmpInvestorGain.mjs";

const cell=(label,inner)=>`<td style="text-align:left" data-label="${label}" class="bg-2-lightyellow"><div class="report-td "><div class="mono-num">${inner}</div></div></td>`;
const row=({href,title,board,state,gmp,price,lot,open,close,updated})=>`<tr>${[
 cell("Name",`<a href="${href}" title="${title}" target="_parent">${title}</a> <span class="badge rounded-pill bg-secondary d-inline ms-2">${board}</span><span class="badge rounded-pill bg-warning d-inline ms-2">${state}</span>`),
 cell("GMP",`&#8377;<b>${gmp}</b> (4.62%)<br><small style="font-size: 12px; color: #007BFF;""><b>0.60 ↓ / 0.60 ↑</b></small>`),
 cell("&amp;#128293;Rating",`<span style='font-size: 12px;'>&#128293;</span>`),cell("Sub","-"),cell("Price (&#8377;)",price),cell("IPO Size","&#8377;3350.00 Cr"),
 cell("Lot",lot),cell("Open",open),cell("Close",close),cell("BoA Dt","16-Dec"),cell("Listing","18-Dec"),cell("Updated-On",updated),cell("Anchor","✅")].join("")}</tr>`;
const HTML=`<table><thead><tr><th>Name</th></tr></thead><tbody>
${row({href:"/gmp/oyo-ipo/2095/",title:"OYO",board:"IPO",state:"U",gmp:"0.6",price:"13",lot:"1,153",open:"11-Dec",close:"15-Dec",updated:"10-Dec 23:35"})}
${row({href:"/gmp/incred-holdings-ipo/2051/",title:"InCred Holdings",board:"IPO",state:"O",gmp:"1.25",price:"130",lot:"115",open:"9-Dec<br><small>GMP: 2</small>",close:"11-Dec",updated:"10-Dec 23:37"})}
${row({href:"/gmp/dasra/1/",title:"Dasra Healthcare",board:"NSE SME",state:"U",gmp:"--",price:"194",lot:"600",open:"15-Dec",close:"17-Dec",updated:"10-Dec 23:29"})}
${row({href:"/gmp/sbt/1/",title:"Shree Balajee Tapes &amp; Packaging",board:"NSE SME",state:"C",gmp:"--",price:"114",lot:"1,200",open:"4-Dec",close:"8-Dec",updated:"10-Dec 23:30"})}
</tbody></table>`;

test("entities and year inference",()=>{
 assert.equal(decode("&#8377;&amp;"),"₹&");
 assert.equal(igDay("11-Dec","2026-12-11"),"2026-12-11");
 assert.equal(igDay("3-Jan","2026-12-11"),"2027-01-03");
 assert.equal(igDay("28-Nov","2027-01-02"),"2026-11-28");
});

test("parses the live GMP table",()=>{
 const r=parseInvestorGain(HTML,"2026-12-11");
 assert.equal(r.length,4);
 assert.deepEqual(r[0],{name:"OYO",board:"IPO",state:"U",gmp:0.6,price:13,lot:1153,open:"2026-12-11",close:"2026-12-15",updated:"2026-12-10T23:35:00+05:30"});
 assert.equal(r[1].gmp,1.25);assert.equal(r[1].open,"2026-12-09");
 assert.equal(r[2].gmp,null); // "--" is not reported, not zero
 assert.equal(r[3].name,"Shree Balajee Tapes & Packaging");
});

test("GMP goes on unlisted issues by name, or by open date and price; listed issues keep theirs",()=>{
 const ig=parseInvestorGain(HTML,"2026-12-11");
 const rows=[
  {name:"InCred Holdings Limited",status:"OPEN",priceMax:130,openDate:"2026-12-09",lastGmp:null},
  {name:"Oravel Stays Limited",status:"OPEN",priceMax:13,openDate:"2026-12-11",lastGmp:null},
  {name:"Dasra Healthcare Limited",status:"UPCOMING",priceMax:194,openDate:"2026-12-15",lastGmp:7},
  {name:"InCred Holdings Limited",status:"LISTED",priceMax:130,openDate:"2026-12-09",lastGmp:9},
  {name:"Shree Balajee Tapes and Packaging Limited",status:"CLOSED",priceMax:999,openDate:"2026-12-04",lastGmp:3},
 ];
 const {rows:out,matched}=applyInvestorGain(rows,ig);
 assert.equal(out[0].lastGmp,1.25);assert.equal(out[0]._gmpSource,"InvestorGain");
 assert.equal(out[1].lastGmp,0.6); // OYO matched to Oravel Stays by open date + price
 assert.equal(out[2].lastGmp,null); // stale Xflot GMP replaced by "not reported"
 assert.equal(out[3].lastGmp,9); // listed: untouched
 assert.equal(out[4].lastGmp,3); // price differs: not the same issue, untouched
 assert.equal(matched,3);
});
