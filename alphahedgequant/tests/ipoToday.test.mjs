import test from "node:test";
import assert from "node:assert/strict";
import {todayGroups,todayHeadline,istToday,addDays} from "../lib/ipoToday.mjs";
test("IST day and day arithmetic",()=>{
 assert.equal(istToday(Date.parse("2026-12-22T19:00:00Z")),"2026-12-23");
 assert.equal(addDays("2026-12-31",1),"2027-01-01");
});
test("groups for a day",()=>{
 const T="2026-12-23"; // Wednesday
 const ipos=[
  {id:"a",name:"Alpha",segment:"Mainboard",status:"open",open:"2026-12-21",close:"2026-12-23"},
  {id:"b",name:"Beta",segment:"SME",status:"open",open:"2026-12-23",close:"2026-12-26"},
  {id:"c",name:"Gamma",segment:"Mainboard",status:"open",open:"2026-12-22",close:"2026-12-24"},
  {id:"d",name:"Delta",segment:"Mainboard",status:"closed",open:"2026-12-17",close:"2026-12-19",allotmentDate:"2026-12-23",listingDate:"2026-12-26"},
  {id:"e",name:"Eps",segment:"Mainboard",status:"listed",listingDate:"2026-12-22"},
  {id:"f",name:"Zeta",segment:"Mainboard",status:"closed",listingDate:"2026-12-23"},
  {id:"g",name:"Eta",segment:"Mainboard",status:"upcoming",open:"2026-12-28",close:"2026-12-30"},
  {id:"h",name:"Old",segment:"Mainboard",status:"listed",listingDate:"2026-12-10"}];
 const g=todayGroups(ipos,T);
 assert.deepEqual(g.closingToday.map(x=>x.id),["a"]);
 assert.deepEqual(g.openingToday.map(x=>x.id),["b"]);
 assert.deepEqual(g.open.map(x=>x.id),["c"]);
 assert.deepEqual(g.allotmentToday.map(x=>x.id),["d"]);
 assert.deepEqual(g.listingToday.map(x=>x.id),["f"]);
 assert.deepEqual(g.listedYesterday.map(x=>x.id),["e"]);
 assert.deepEqual(g.comingWeek.map(x=>x.id),["g"]);
 assert.deepEqual(g.nextListings.map(x=>x.id),["d"]);
 assert.equal(todayHeadline(g),"1 closing today, 1 opening today, 1 listing today, 1 allotment due today, 1 open for bidding, 1 opening this week");
});
test("Monday looks back to Friday's listings",()=>{
 const g=todayGroups([{id:"x",name:"X",segment:"Mainboard",status:"listed",listingDate:"2026-12-18"}],"2026-12-21");
 assert.deepEqual(g.listedYesterday.map(x=>x.id),["x"]);
 assert.equal(todayHeadline(todayGroups([],"2026-12-21")),"no bidding or listings today");
});
import {readFileSync} from "node:fs";
import {indexNowBody,INDEXNOW_KEY} from "../lib/indexNow.mjs";
test("IndexNow key file is public and the body only carries our own URLs",()=>{
 assert.equal(readFileSync(new URL("../public/"+INDEXNOW_KEY+".txt",import.meta.url),"utf8"),INDEXNOW_KEY);
 assert.ok(readFileSync(new URL("../middleware.js",import.meta.url),"utf8").includes('"/'+INDEXNOW_KEY+'.txt"'));
 const b=indexNowBody(["https://www.alphahedgequant.com/ipo","https://evil.example/x","https://www.alphahedgequant.com/ipo"]);
 assert.deepEqual(b.urlList,["https://www.alphahedgequant.com/ipo"]);
 assert.equal(b.keyLocation,"https://www.alphahedgequant.com/"+INDEXNOW_KEY+".txt");
});
