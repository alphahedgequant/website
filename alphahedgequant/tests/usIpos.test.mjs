import test from "node:test";
import assert from "node:assert/strict";
import {htmlText,parseIpoProspectus,ipoPerformance,yahooDaily,usIpoBoard} from "../lib/usIpos.mjs";

// Cover-page text as it appears in 424B4s filed on EDGAR (LIS Technologies, Windward Bio, a SPAC, and a follow-on).
const LIS="424B4 PROSPECTUS Filed pursuant to Rule 424(b)(4) 3,100,000 Shares of Common Stock This is the initial public offering of 3,100,000 shares of common stock, par value $0.0001 per share, of LIS Technologies Inc., a Nevada corporation, on a firm commitment basis. Prior to this offering, there has been no public market for our common stock. The initial public offering price of our common stock is $6.00 per share. Our common stock has been approved for listing on the Nasdaq Capital Market under the symbol “LIS.”";
const WWB="PROSPECTUS 10,294,117 Shares Common Shares We are offering 10,294,117 common shares. This is our initial public offering and no public market currently exists for our common shares. The initial public offering price per common share is $17.00. We have been approved to list our common shares on the Nasdaq Global Select Market, or Nasdaq, under the symbol “WWB.” options with a weighted-average exercise price of $0.02 per share";
const SPAC="PROSPECTUS $62,000,000 Research Alliance Corporation V 6,200,000 Ordinary Shares Research Alliance Corporation V is a newly organized blank check company. This is an initial public offering of our ordinary shares, par value $0.0001 per share, at an initial public offering price of $10.00 per share. We have been approved to list on the Nasdaq Global Market under the symbol “RACV.”";
const FOLLOW="7,000,000 Shares Liftoff Mobile, Inc. Common Stock $23.50 per share The selling stockholder is offering 7,000,000 shares. Our shares are listed on the Nasdaq Global Select Market under the trading symbol “LFTO.” There is no public market for the pre-funded warrants.";

test("HTML to text decodes entities and drops markup",()=>{
 assert.equal(htmlText("<p>A&nbsp;&amp;&#160;B</p><script>x</script><b>“C”</b>&#8217;s"),"A & B “C” ’s");
});
test("IPO prospectus facts are read from the cover; par and exercise prices are ignored",()=>{
 assert.deepEqual(parseIpoProspectus(LIS,{displayName:"LIS Technologies Inc  (LIS)  (CIK 0001973276)"}),{ipo:true,spac:false,unit:"share",price:6,shares:3100000,dealSize:18600000,exchange:"Nasdaq CM",symbol:"LIS",company:"LIS Technologies Inc"});
 const w=parseIpoProspectus(WWB);assert.equal(w.price,17);assert.equal(w.shares,10294117);assert.equal(w.exchange,"Nasdaq GS");assert.equal(w.symbol,"WWB");
 const s=parseIpoProspectus(SPAC,{sic:"6770"});assert.equal(s.spac,true);assert.equal(s.price,10);assert.equal(s.dealSize,62000000);
});
test("follow-on offerings are not IPOs",()=>{
 assert.equal(parseIpoProspectus(FOLLOW).ipo,false);
});
test("missing facts stay null",()=>{
 const x=parseIpoProspectus("Prior to this offering, there has been no public market for our ordinary shares.");
 assert.equal(x.ipo,true);assert.equal(x.price,null);assert.equal(x.shares,null);assert.equal(x.symbol,null);assert.equal(x.dealSize,null);
});
test("debut and since-IPO returns",()=>{
 const bars=yahooDaily({chart:{result:[{meta:{gmtoffset:-18000},timestamp:[1797609600,1797696000,1797782400],indicators:{quote:[{open:[7.5,null,8],close:[9,null,6.6]}]}}]}});
 assert.equal(bars.length,2);
 const p=ipoPerformance(bars,6,"2026-12-15");
 assert.equal(p.firstClose,9);assert.equal(p.firstDayPct,50);assert.equal(p.openPct,25);assert.equal(p.sincePct,10);assert.equal(p.last,6.6);
 assert.equal(ipoPerformance([],6,"2026-12-15").firstDayPct,null);
});
test("board stats exclude SPACs",()=>{
 const b=usIpoBoard([{ipo:true,adsh:"a",filed:"2026-12-17",dealSize:1e8,firstDayPct:20,sincePct:5},{ipo:true,adsh:"b",filed:"2026-12-10",dealSize:5e7,firstDayPct:-10,sincePct:-20},{ipo:true,spac:true,adsh:"c",filed:"2026-12-01",dealSize:6e7},{ipo:false}]);
 assert.equal(b.rows.length,3);assert.equal(b.rows[0].adsh,"a");
 assert.deepEqual(b.stats,{ipos:2,spacs:1,raised:1.5e8,avgFirstDay:5,medianFirstDay:5,upFirstDay:1,withDebut:2,aboveIssue:1,withPrice:2});
});

import {parsePriceRange,ipoPipeline} from "../lib/usIpos.mjs";
test("price range from a preliminary prospectus",()=>{
 assert.deepEqual(parsePriceRange("We currently estimate that the initial public offering price will be between $14.00 and $16.00 per share."),{low:14,high:16});
 assert.deepEqual(parsePriceRange("the initial public offering price per ADS is expected to be between US$9.50 and US$11.50."),{low:9.5,high:11.5});
 assert.equal(parsePriceRange("The initial public offering price is $6.00 per share."),null);
 assert.equal(parsePriceRange("exercise prices between $0.01 and $2.00 per share"),null);
});
test("pipeline groups a company's filings, drops priced ones, ranks priced-range first",()=>{
 const f=(cik,filed,form,extra={})=>({ipo:true,cik,filed,form,company:"Co"+cik,doc:"https://www.sec.gov/"+cik+filed,...extra});
 const p=ipoPipeline([f("1","2026-10-01","S-1"),f("1","2026-12-10","S-1/A",{range:{low:14,high:16},symbol:"AAA",exchange:"Nasdaq GS"}),f("2","2026-12-15","S-1"),f("3","2026-11-01","F-1"),{ipo:false,cik:"4",filed:"2026-12-01"}],new Set(["3"]));
 assert.equal(p.length,2);
 assert.deepEqual([p[0].cik,p[0].firstFiled,p[0].lastFiled,p[0].lastForm,p[0].amendments,p[0].symbol],["1","2026-10-01","2026-12-10","S-1/A",1,"AAA"]);
 assert.deepEqual(p[0].range,{low:14,high:16});
 assert.equal(p[1].cik,"2");assert.equal(p[1].range,null);
});
