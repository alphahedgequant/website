import {test} from "node:test";
import assert from "node:assert/strict";
import {allotmentDay,allotmentGroups,registrarInfo,registrarName,nextWorkingDay,NSE_HOLIDAYS,isWorkingDay} from "../lib/ipoAllotment.mjs";
import {issueInfoRows} from "../lib/nseIpo.mjs";
const t={id:"t",name:"Transline Technologies Limited",segment:"Mainboard",status:"closed",close:"2026-12-30",listingDate:"2027-01-04"};
test("allotment is the next working day after bidding closes",()=>{
 assert.equal(allotmentDay(t),"2026-12-31");
 assert.equal(allotmentDay({...t,close:"2026-12-24",listingDate:"2026-12-30"}),"2026-12-28"); // Christmas and a weekend
 assert.equal(nextWorkingDay("2027-04-13"),"2027-04-16");                                     // two holidays in a row
 assert.equal(allotmentDay({...t,allotmentDate:"2027-01-01"}),"2027-01-01");
});
test("no date for trusts, or when it would not come before the listing",()=>{
 assert.equal(allotmentDay({...t,name:"NDR InvIT Trust"}),null);
 assert.equal(allotmentDay({...t,listingDate:"2026-12-31"}),null);
 assert.equal(allotmentDay({name:"X"}),null);
});
test("registrar names map to their own sites; unknown ones get no link",()=>{
 assert.match(registrarInfo("MUFG Intime India Private Limited").url,/^https:\/\/in\.mpms\.mufg\.com\//);
 assert.match(registrarInfo("Bigshare Services Private Limited").url,/bigshareonline/);
 assert.deepEqual(registrarInfo("Some New RTA Ltd"),{name:"Some New RTA Ltd",url:null});
 assert.equal(registrarInfo(null),null);
});
test("groups by stage",()=>{
 const g=allotmentGroups([t,{...t,id:"o",status:"open",close:"2027-01-11",listingDate:null},{...t,id:"d",close:"2026-12-29",listingDate:"2027-01-01"},{...t,id:"l",status:"listed"}],"2026-12-31");
 assert.deepEqual([g.today,g.done,g.next].map(r=>r.map(x=>x.id)),[["t"],["d"],["o"]]);
});
test("holidays are weekdays",()=>{for(const d of NSE_HOLIDAYS)assert.ok(![0,6].includes(new Date(d+"T00:00:00Z").getUTCDay()),d);assert.equal(isWorkingDay("2027-01-01"),true);});

test("registrar: NSE's name first, then the hand-checked one",()=>{
 assert.equal(registrarName({id:"utazzoservices-ipo",issue:null}),"MAS Services Limited");
 assert.equal(registrarName({id:"utazzoservices-ipo",issue:{registrar:"X"}}),"X");
 assert.equal(registrarName({id:"other-ipo"}),null);
 for(const id of ["utazzoservices-ipo","translinetechnologies-ipo","oswalcables-ipo","shriramfoodindustry-ipo","conceptiatechnologies-ipo"])assert.ok(registrarInfo(registrarName({id})).url,id);
});
test("closed issues keep their NSE details until they list",()=>{
 const r=(symbol,status,closeDate)=>({symbol,status,closeDate});
 assert.deepEqual(issueInfoRows([r("L","LISTED"),r("U","UPCOMING"),r("C","CLOSED","2026-12-30"),r("O","OPEN"),r(null,"CLOSED")]).map(x=>x.symbol),["O","C","U"]);
});
