import test from "node:test";
import assert from "node:assert/strict";
import {nseDay,nsePriceBand,nseSlug,nseRows,mergeNse,nseCategorySubs,debutOpen} from "../lib/nseIpo.mjs";
import {buildIpoBuckets} from "../lib/ipoFeed.mjs";

// Shapes copied from NSE responses on 7 Dec 2026.
const current=[
 {companyName:"Encube Ethicals Limited",issueEndDate:"07-Dec-2026",issuePrice:"Rs 625 to Rs.657",issueStartDate:"03-Dec-2026",series:"EQ",status:"Active",symbol:"ENCUBE",category:"Total",noOfTime:"49.63883195220624",noOfTotalMeantcons:"81.83846769322996"},
 {companyName:"Shree Balajee Tapes and Packaging Limited",issueEndDate:"08-Dec-2026",issuePrice:"Rs.114",issueStartDate:"04-Dec-2026",series:"SME",status:"Active",symbol:"SBTAPES"}
];
const upcoming=[{companyName:"Mehta Hitech Industries Limited",issueEndDate:"10-Dec-2026",issuePrice:"Rs.225 to Rs.240",issueStartDate:"08-Dec-2026",series:"Equity",segment:null,status:"Forthcoming",symbol:"MEHTAHITEC"},
 {companyName:"Aditya Creative Ornaments Limited",issueEndDate:"11-Dec-2026",issuePrice:"Rs.101 to Rs.106",issueStartDate:"09-Dec-2026",series:"SME",symbol:"ACOL"}];
const past=[
 {company:"Mahanadi Coalfields Limited",ipoEndDate:"23-NOV-2026",ipoStartDate:"19-NOV-2026",issuePrice:"   272",listingDate:"27-NOV-2026",priceRange:"Rs.129 to Rs.136",securityType:"Equity",symbol:"MAHACOAL"},
 {company:"Monomark Engineering (India) Limited",ipoEndDate:"04-DEC-2026",ipoStartDate:"02-DEC-2026",issuePrice:"-",listingDate:"-",priceRange:"Rs.60 to Rs.65",securityType:"Equity",symbol:"MONOMARK"},
 {companyName:"A J Packaging Limited",company:"A J Packaging Limited",ipoEndDate:"03-DEC-2026",ipoStartDate:"01-DEC-2026",issuePrice:"191",listingDate:"-",priceRange:"Rs.175 to Rs.180",securityType:"SME",symbol:"AJPACK"},
 {company:"Old Co Limited",ipoEndDate:"10-JAN-2025",ipoStartDate:"08-JAN-2025",listingDate:"15-JAN-2025",priceRange:"Rs.10 to Rs.12",securityType:"Equity",symbol:"OLDCO"}
];
const TODAY="2026-12-07";

test("NSE date, price band and slug parsing", () => {
  assert.equal(nseDay("03-Dec-2026"), "2026-12-03");
  assert.equal(nseDay("27-NOV-2026"), "2026-11-27");
  assert.equal(nseDay("-"), null);
  assert.equal(nseDay("31-Feb-2026"), null);
  assert.deepEqual(nsePriceBand("Rs 625 to Rs.657"), {min:625,max:657});
  assert.deepEqual(nsePriceBand("Rs. 611 to Rs. 642"), {min:611,max:642});
  assert.deepEqual(nsePriceBand("Rs.114"), {min:114,max:114});
  assert.deepEqual(nsePriceBand("-"), {min:null,max:null});
  assert.equal(nseSlug("Encube Ethicals Limited"), "encubeethicals-ipo");
});

test("NSE rows: status, board, subscription; past issuePrice column ignored; old issues skipped", () => {
  const rows = nseRows({current, upcoming, past}, TODAY);
  const by = Object.fromEntries(rows.map(r => [r.symbol, r]));
  assert.equal(by.ENCUBE.status, "OPEN"); assert.equal(by.ENCUBE.board, "MAINBOARD"); assert.equal(by.ENCUBE.lastSubX, 81.84);
  assert.equal(by.SBTAPES.board, "SME"); assert.equal(by.SBTAPES.lastSubX, null); assert.equal(by.SBTAPES.priceMax, 114);
  assert.equal(by.MEHTAHITEC.status, "UPCOMING"); assert.equal(by.MEHTAHITEC.board, "MAINBOARD");
  assert.equal(by.ACOL.board, "SME");
  assert.equal(by.MAHACOAL.status, "LISTED"); assert.equal(by.MAHACOAL.listingDate, "2026-11-27");
  assert.equal(by.MAHACOAL.priceMax, 136); // not the misaligned "272"
  assert.equal(by.MONOMARK.status, "CLOSED"); assert.equal(by.MONOMARK.listingDate, null);
  assert.equal(by.AJPACK.board, "SME");
  assert.equal(by.OLDCO, undefined);
});

test("merge keeps the Xflot slug and GMP, NSE wins on dates/status/subscription; NSE-only issues added", () => {
  const xflot = [
    {slug:"mahanadicoalfields-ipo",name:"Mahanadi Coalfields",board:"MAINBOARD",status:"LISTED",priceMin:129,priceMax:136,lotSize:110,lastGmp:0.7,listingPrice:132.5,listingDate:"2026-11-27T00:00:00.000Z",openDate:"2026-11-19T00:00:00.000Z",closeDate:"2026-11-23T00:00:00.000Z"},
    {slug:"encube-ipo",name:"Encube Ethicals",board:"MAINBOARD",status:"UPCOMING",priceMin:null,priceMax:null,lotSize:22,lastGmp:30,openDate:null,closeDate:null}
  ];
  const {rows, matched, added} = mergeNse(xflot, nseRows({current, upcoming, past}, TODAY));
  assert.equal(matched, 2);
  const enc = rows.find(r => r.slug === "encube-ipo");
  assert.equal(enc.status, "OPEN"); assert.equal(enc.openDate, "2026-12-03"); assert.equal(enc.priceMax, 657);
  assert.equal(enc.lastGmp, 30); assert.equal(enc.lotSize, 22); assert.equal(enc.lastSubX, 81.84); assert.equal(enc._nseSymbol, "ENCUBE");
  const mcl = rows.find(r => r.slug === "mahanadicoalfields-ipo");
  assert.equal(mcl.listingPrice, 132.5); assert.equal(mcl.lastGmp, 0.7);
  assert.ok(added >= 4);
  const b = buildIpoBuckets(rows, TODAY).buckets;
  assert.ok(b.open.some(x => x.id === "encube-ipo" && x.gmp === 30 && x.subscription === 81.84 && x.source === "Xflot + NSE"));
  assert.ok(b.open.some(x => x.nseSymbol === "SBTAPES" && x.source === "NSE" && x.segment === "SME"));
  assert.ok(b.upcoming.some(x => x.nseSymbol === "MEHTAHITEC"));
  assert.ok(b.closed.some(x => x.nseSymbol === "MONOMARK"));
});

test("closed over 30 days ago with no listing record leaves the closed list", () => {
  const b = buildIpoBuckets([{slug:"carverroboweld-ipo",name:"Carver Roboweld",board:"SME",status:"CLOSED",priceMax:80,openDate:"2026-10-28T00:00:00.000Z",closeDate:"2026-10-30T00:00:00.000Z"},
    {slug:"recent-ipo",name:"Recent Co",board:"SME",status:"CLOSED",priceMax:80,openDate:"2026-12-01T00:00:00.000Z",closeDate:"2026-12-03T00:00:00.000Z"}], TODAY).buckets;
  assert.deepEqual(b.closed.map(x => x.id), ["recent-ipo"]);
  assert.equal(b.other[0].id, "carverroboweld-ipo");
});

test("NSE category subscription", () => {
  const d = {bidDetails:[{category:"Qualified Institutional Buyers(QIBs)",noOfTime:"134.62479772492938",srNo:"1"},{category:"Foreign Institutional Investors(FIIs)",noOfTime:"",srNo:"1(a)"},
    {category:"Non Institutional Investors",noOfTime:"42.86955055516182",srNo:"2"},{category:"Retail Individual Investors(RIIs)",noOfTime:"4.3968273514224965",srNo:"3"},{category:"Total",noOfTime:"49.63883195220624",srNo:"5"}]};
  assert.deepEqual(nseCategorySubs(d), [{category:"QIB",timesSub:134.62},{category:"NII",timesSub:42.87},{category:"RETAIL",timesSub:4.4},{category:"TOTAL (NSE BIDS ONLY)",timesSub:49.64}]);
  assert.deepEqual(nseCategorySubs({bidDetails:[{category:"Qualified Institutional Buyers(QIBs)",noOfshareBid:"3844000",srNo:"1"}]}), []); // SME shape: no times
});

test("debut price only from the stock's first bar on the listing date", () => {
  const t = d => Date.parse(d + "T03:45:00Z") / 1000;
  const chart = (days, opens, first) => ({chart:{result:[{meta:{gmtoffset:19800, firstTradeDate:first}, timestamp:days.map(t), indicators:{quote:[{open:opens}]}}]}});
  assert.equal(debutOpen(chart(["2026-11-27","2026-11-28"],[132.5,130]), "2026-11-27"), 132.5);
  assert.equal(debutOpen(chart(["2026-11-26","2026-11-27"],[120,132.5]), "2026-11-27"), null); // first bar is not the listing day
  assert.equal(debutOpen(chart(["2026-11-27"],[132.5], t("2026-10-01")), "2026-11-27"), null); // traded before (e.g. relisting)
});

test("BSE-only listing: NSE says closed, Xflot's past listing date makes it listed; fixed price shows one value", () => {
  const nse = nseRows({past:[{company:"National Stock Exchange of India Limited",ipoEndDate:"21-SEP-2026",ipoStartDate:"17-SEP-2026",listingDate:"-",priceRange:"Rs.1700 to Rs.1785",securityType:"Equity",symbol:"NSE"}]}, "2026-12-07");
  const {rows} = mergeNse([{slug:"nationalstockexchangeof-ipo",name:"National Stock Exchange of India",board:"MAINBOARD",status:"UPCOMING",listingDate:"2026-09-24T00:00:00.000Z"}], nse, "2026-12-07");
  assert.equal(rows[0].status, "LISTED");
  const b = buildIpoBuckets([{slug:"fixed-ipo",name:"Fixed Co",board:"SME",status:"OPEN",priceMin:114,priceMax:114,openDate:"2026-12-04",closeDate:"2026-12-08"}], "2026-12-07").buckets;
  assert.equal(b.open[0].priceBand, "₹114");
});

import {isEquityIssue,issueSizeCr,nseIssueInfo} from "../lib/nseIpo.mjs";
import {normalizeIpo,ipoIssuerKey} from "../lib/ipoFeed.mjs";

test("debt (NCD) public issues are not IPOs",()=>{
 assert.equal(isEquityIssue({series:"DEBT",symbol:"AELNCD4"}),false);
 assert.equal(isEquityIssue({series:"EQ",symbol:"AELNCD4"}),false);
 assert.equal(isEquityIssue({series:"EQ",symbol:"INCRDFIN"}),true);
 assert.equal(isEquityIssue({series:"SME",symbol:"ACOL"}),true);
});

test("issue size at the upper band from NSE's issue-size text",()=>{
 assert.equal(issueSizeCr("Initial Public offer comprising of Fresh issue aggregating up to Rs. 7,500 million and Offer for Sale of up to 57,234,563 Equity Shares",130),1494.05);
 assert.equal(issueSizeCr("Initial Public Offer comprising of fresh issue of up to 51,96,000 Equity Shares (including Market Maker portion of 2,64,000 Equity Shares)",106),55.08);
 assert.equal(issueSizeCr("Offer for sale aggregating to Rs 500 crore",100),null); // OFS not in shares: not guessed
 assert.equal(issueSizeCr("Fresh issue as per RHP",100),null);
 assert.equal(issueSizeCr("Fresh issue of up to 1,00,000 Equity Shares",null),null);
});

test("NSE issue info parsed from ipo-detail",()=>{
 const detail={issueInfo:{dataList:[
  {title:"Symbol",value:"ACOL"},{title:"Issue Size",value:"\"Initial Public Offer comprising of fresh issue of up to 51,96,000 Equity Shares\""},
  {title:"Issue Type",value:"Book Building"},{title:"Lot Size",value:"1200 Equity Shares"},{title:"Face Value",value:"Rs.10 per Equity Share"},
  {title:"Book Running Lead Managers",value:"SVK Finvalue Advisors Private Limited "},{title:"Name of the Registrar",value:"Integrated Registry Management Services Private Limited"},
  {title:"Red Herring Prospectus",value:"https://nsearchives.nseindia.com/content/ipo/RHP_ACOL.zip"}]}};
 const i=nseIssueInfo(detail,106);
 assert.deepEqual(i,{lotSize:1200,faceValue:10,issueType:"Book Building",leadManagers:"SVK Finvalue Advisors Private Limited",
  registrar:"Integrated Registry Management Services Private Limited",rhpUrl:"https://nsearchives.nseindia.com/content/ipo/RHP_ACOL.zip",issueSizeCr:55.08});
 assert.equal(nseIssueInfo({issueInfo:{dataList:[{title:"Bid Lot",value:"115 Equity Shares and in multiples thereof"},{title:"Red Herring Prospectus",value:"https://evil.example/x.zip"}]}}).lotSize,115);
 assert.equal(nseIssueInfo({issueInfo:{dataList:[{title:"Red Herring Prospectus",value:"https://evil.example/x.zip"}]}}).rhpUrl,null);
});

test("SME minimum application is two lots for issues from July 2025",()=>{
 const sme=normalizeIpo({slug:"a",name:"A",board:"SME",priceMax:106,lotSize:1200,openDate:"2026-12-09",closeDate:"2026-12-11",status:"OPEN"},"2026-12-10");
 assert.equal(sme.minimumLots,2);assert.equal(sme.minimumInvestment,254400);
 const old=normalizeIpo({slug:"b",name:"B",board:"SME",priceMax:100,lotSize:1200,openDate:"2025-03-01",closeDate:"2025-03-03",status:"LISTED"},"2026-12-10");
 assert.equal(old.minimumLots,1);
 const main=normalizeIpo({slug:"c",name:"C",board:"MAINBOARD",priceMax:130,lotSize:115,openDate:"2026-12-09",closeDate:"2026-12-11",status:"OPEN"},"2026-12-10");
 assert.equal(main.minimumInvestment,14950);
});

test("issuer names with & and 'and' match",()=>{
 assert.equal(ipoIssuerKey("German Green Steel & Power Limited"),ipoIssuerKey("German Green Steel and Power Limited"));
});
