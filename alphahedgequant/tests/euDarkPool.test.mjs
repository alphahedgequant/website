import test from "node:test";
import assert from "node:assert/strict";
import {euBucket,parseEuVenueCsv,summarizeEuDay,euBoard,venueName,marketName} from "../lib/euDarkPool.mjs";
import {euCandidateDays,londonToday} from "../lib/euDarkPoolFetch.mjs";

// Rows as served by Cboe Europe for 2026-12-17 (London, a few venues; notional trimmed to cents).
const CSV=`daterange,market,venue,category,subcategory,subvenue,notional,trade_count,volume
2026-12-17,london,cboe-europe,displayed,displayed-,cboe-europe-bxe-book,361593090.56,96026.0,42251786.0
2026-12-17,london,cboe-europe,non-displayed,non-displayed-,cboe-europe-bxe-book,98748052.35,12717.0,15652596.0
2026-12-17,london,cboe-europe,auctions,auctions-closing,cboe-europe-bxe-book,54273612.92,661.0,7420333.0
2026-12-17,london,cboe-europe,auctions,auctions-periodic,cboe-europe-bxe-book,718878985.18,177194.0,103494801.0
2026-12-17,london,lse-group,displayed,displayed-,lse-group-,3429007317.49,530168.0,450152563.0
2026-12-17,london,lse-group,non-displayed,non-displayed-,lse-group-,23286123.04,2702.0,3297430.0
2026-12-17,london,lse-group,auctions,auctions-closing,lse-group-,2943047572.23,1935.0,407215903.0
2026-12-17,london,lse-group,auctions,auctions-intraday,lse-group-,6792.21,4.0,91820.0
2026-12-17,paris,cboe-europe,non-displayed,non-displayed-cboe-bids-europe,cboe-europe-bids,50000000.00,40.0,900000.0
2026-12-17,paris,euronext,displayed,displayed-,euronext-,1000000000.00,200000.0,30000000.0
2026-12-17,paris,euronext,request-for-quotes,request-for-quotes-,euronext-,10000000.00,10.0,100000.0
2026-12-17,paris,euronext,weird,weird-,euronext-,999.00,1.0,1.0
2026-12-17,paris,euronext,displayed,displayed-,euronext-,notanumber,1.0,1.0
`;

test("book types map to lit / dark / auction / periodic / rfq",()=>{
 assert.equal(euBucket("displayed","displayed-retail"),"lit");
 assert.equal(euBucket("non-displayed","non-displayed-cboe-bids-europe"),"dark");
 assert.equal(euBucket("auctions","auctions-closing"),"auction");
 assert.equal(euBucket("auctions","auctions-periodic"),"periodic");
 assert.equal(euBucket("request-for-quotes","request-for-quotes-"),"rfq");
 assert.equal(euBucket("something-new",""),null);
});

test("parser keeps known rows and drops unknown book types and bad numbers",()=>{
 const rows=parseEuVenueCsv(CSV);
 assert.equal(rows.length,11);
 assert.deepEqual(rows[0],{date:"2026-12-17",market:"london",venue:"cboe-europe",bucket:"lit",notional:361593090.56,trades:96026,volume:42251786});
 assert.throws(()=>parseEuVenueCsv("a,b\n1,2\n"),/Unexpected Cboe Europe columns/);
 assert.deepEqual(parseEuVenueCsv(""),[]);
});

test("day summary totals add up and shares are by notional",()=>{
 const s=summarizeEuDay(parseEuVenueCsv(CSV),"2026-12-17");
 const sum=Object.values(s.buckets).reduce((a,b)=>a+b,0);
 assert.ok(Math.abs(sum-s.total)<=5);
 assert.equal(s.buckets.dark,Math.round(98748052.35+23286123.04+50000000));
 assert.equal(s.buckets.periodic,Math.round(718878985.18));
 assert.equal(s.buckets.rfq,10000000);
 assert.equal(s.venues[0].venue,"lse-group");
 const lon=s.markets.find(m=>m.market==="london");
 assert.equal(lon.primary,"lse-group");
 const lonTotal=361593090.56+98748052.35+54273612.92+718878985.18+3429007317.49+23286123.04+2943047572.23+6792.21;
 assert.ok(Math.abs(lon.primaryShare-((3429007317.49+23286123.04+2943047572.23+6792.21)/lonTotal*100))<0.01);
 assert.equal(summarizeEuDay([], "2026-12-17"),null);
});

test("board: latest day mix, 20-day venue share and series",()=>{
 const d1=summarizeEuDay(parseEuVenueCsv(CSV),"2026-12-17");
 const d0={...d1,date:"2026-12-16"};
 const b=euBoard([d1,d0]);
 assert.equal(b.date,"2026-12-17");
 assert.equal(b.daysStored,2);
 assert.deepEqual(b.series.map(x=>x.date),["2026-12-16","2026-12-17"]);
 const mixSum=Object.values(b.mix).reduce((a,x)=>a+x,0);
 assert.ok(Math.abs(mixSum-100)<0.05);
 const lse=b.venues.find(v=>v.venue==="lse-group");
 assert.equal(lse.name,"London Stock Exchange");
 assert.equal(lse.primary,true);
 assert.equal(lse.share,lse.share20);
 assert.equal(euBoard([]),null);
});

test("names and candidate days",()=>{
 assert.equal(venueName("sigma-x-mtf"),"SIGMA X MTF (Goldman Sachs)");
 assert.equal(venueName("brand-new-venue"),"Brand New Venue");
 assert.equal(marketName("frankfurt-xetr"),"Germany (Xetra)");
 const c=euCandidateDays("2026-12-21",7); // Monday
 assert.deepEqual(c,["2026-12-18","2026-12-17","2026-12-16","2026-12-15","2026-12-14"]);
 assert.equal(londonToday(new Date("2026-12-18T23:30:00Z")),"2026-12-18");
});
