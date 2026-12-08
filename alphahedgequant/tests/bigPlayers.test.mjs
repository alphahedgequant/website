import test from "node:test";
import assert from "node:assert/strict";
import {day,parseLargeDeals,parseSast,parsePitList,parsePitXml,parseMeets,parseIciciIdeas,horizonDays,parseEquityList,matchSymbol} from "../lib/bigPlayers.mjs";

// Shapes copied from NSE / ICICI Direct responses on 8 Dec 2026.
test("dates", () => {
  assert.equal(day("08-Dec-2026"), "2026-12-08");
  assert.equal(day("16-NOV-2026"), "2026-11-16");
  assert.equal(day("08-Dec-2026 22:56:12"), "2026-12-08");
  assert.equal(day("2026-12-04"), "2026-12-04");
  assert.equal(day("-"), null);
});

test("large deals: side, value in crore, kind", () => {
  const d = parseLargeDeals({as_on_date:"08-Dec-2026",BULK_DEALS_DATA:[{buySell:"BUY",clientName:"KEYA VIMAL SALOT",date:"08-Dec-2026",name:"A J Packaging Limited",qty:"249600",remarks:"-",symbol:"AJPACK",watp:"200"}],
    BLOCK_DEALS_DATA:[{buySell:"SELL",clientName:"X FUND",date:"08-Dec-2026",name:"Y Ltd",qty:"1000000",symbol:"YLTD",watp:"1,234.5"}],SHORT_DEALS_DATA:[{name:"Z",symbol:"ZZ",qty:"500",date:"08-Dec-2026"}]});
  assert.deepEqual(d[0], {kind:"BULK",date:"2026-12-08",symbol:"AJPACK",company:"A J Packaging Limited",client:"KEYA VIMAL SALOT",side:"BUY",qty:249600,price:200,valueCr:4.99});
  assert.equal(d[1].kind, "BLOCK"); assert.equal(d[1].valueCr, 123.45); assert.equal(d[1].side, "SELL");
  assert.equal(d[2].side, "SHORT"); assert.equal(d[2].price, null);
});

test("SAST: sale vs acquisition, % change and after, filing link", () => {
  const [r] = parseSast({data:[{acqSaleType:"Sale",acquirerDate:"16-NOV-2026 to 16-NOV-2026",acquirerName:"Ms. Anandini Goenka, Mr. Vivardhan Goenka and Mr. Udayan Goenka",acquisitionMode:"Inter-se transfer",attachement:"https://nsearchives.nseindia.in/corporate/sast2_12082026113903_54356.zip",company:"INOX India Limited",noOfShareAcq:null,noOfShareAft:"10356967",noOfShareSale:"2727674",promoterType:"N",regType:"Reg29(2)",symbol:"INOXINDIA",timestamp:"08-Dec-2026 11:38",totAcqShare:null,totAftShare:"11.39",totSaleShare:"3"}]});
  assert.equal(r.side, "SELL"); assert.equal(r.shares, 2727674); assert.equal(r.changePct, 3); assert.equal(r.afterPct, 11.39);
  assert.equal(r.from, "2026-11-16"); assert.equal(r.filed, "2026-12-08"); assert.equal(r.promoter, false);
  assert.match(r.filing, /^https:\/\/nsearchives\.nseindia\.in\//);
});

test("insider XBRL: each disclosure becomes a trade; fractions become percentages", () => {
  const xml = `<in-bse-pit:Symbol contextRef="MainI">RUBICON</in-bse-pit:Symbol><in-bse-pit:NameOfTheCompany contextRef="MainI">RUBICON RESEARCH LIMITED</in-bse-pit:NameOfTheCompany><in-bse-pit:DateOfFiling contextRef="MainI">2026-12-08</in-bse-pit:DateOfFiling>
  <in-bse-pit:CategoryOfPerson contextRef="Disclosure1">Employee</in-bse-pit:CategoryOfPerson><in-bse-pit:NameOfThePerson contextRef="Disclosure1">Sagar Pradeep Oak</in-bse-pit:NameOfThePerson>
  <in-bse-pit:SecuritiesHeldPriorToAcquisitionOrDisposalPercentageOfShareholding contextRef="Disclosure1" decimals="INF" unitRef="pure">0.0012</in-bse-pit:SecuritiesHeldPriorToAcquisitionOrDisposalPercentageOfShareholding>
  <in-bse-pit:SecuritiesAcquiredOrDisposedNumberOfSecurity contextRef="Disclosure1" unitRef="shares">8000</in-bse-pit:SecuritiesAcquiredOrDisposedNumberOfSecurity>
  <in-bse-pit:SecuritiesAcquiredOrDisposedValueOfSecurity contextRef="Disclosure1" unitRef="INR">15796119</in-bse-pit:SecuritiesAcquiredOrDisposedValueOfSecurity>
  <in-bse-pit:SecuritiesAcquiredOrDisposedTransactionType contextRef="Disclosure1">Sell</in-bse-pit:SecuritiesAcquiredOrDisposedTransactionType>
  <in-bse-pit:SecuritiesHeldPostAcquistionOrDisposalPercentageOfShareholding contextRef="Disclosure1" unitRef="pure">0.0011</in-bse-pit:SecuritiesHeldPostAcquistionOrDisposalPercentageOfShareholding>
  <in-bse-pit:DateOfAllotmentAdviceOrAcquisitionOfSharesOrSaleOfSharesSpecifyFromDate contextRef="Disclosure1">2026-12-04</in-bse-pit:DateOfAllotmentAdviceOrAcquisitionOfSharesOrSaleOfSharesSpecifyFromDate>
  <in-bse-pit:ModeOfAcquisitionOrDisposal contextRef="Disclosure1">Market Sale</in-bse-pit:ModeOfAcquisitionOrDisposal>`;
  const [t] = parsePitXml(xml, {html:"https://nsearchives.nseindia.in/corporate/ixbrl/IT_1.html"});
  assert.equal(t.symbol, "RUBICON"); assert.equal(t.person, "Sagar Pradeep Oak"); assert.equal(t.side, "SELL");
  assert.equal(t.shares, 8000); assert.equal(t.valueCr, 1.5796); assert.equal(t.avgPrice, 1974.51);
  assert.equal(t.beforePct, 0.12); assert.equal(t.afterPct, 0.11); assert.equal(t.from, "2026-12-04"); assert.equal(t.filed, "2026-12-08");
  const list = parsePitList({data:[{symbol:"RUBICON",companyName:"RUBICON RESEARCH LIMITED",broadcastDateTime:"08-Dec-2026 22:44:52",xmlFileName:"https://nsearchives.nseindia.in/corporate/xbrl/IT_24193_WebXMLFile_20261208_224452751.xml",ixbrl:"https://nsearchives.nseindia.in/corporate/ixbrl/IT_24193.html"},{symbol:"BAD",xmlFileName:"http://evil.example/x.xml"}]});
  assert.equal(list.length, 1); assert.equal(list[0].filed, "2026-12-08");
});

test("investor meets", () => {
  const [m] = parseMeets([{an_dt:"08-Dec-2026 22:56:12",attchmntFile:"https://nsearchives.nseindia.in/corporate/TEXRAIL_x.pdf",attchmntText:"Texmaco Rail & Engineering Limited has informed the Exchange about Schedule of meet",desc:"Analysts/Institutional Investor Meet/Con. Call Updates",sm_name:"Texmaco Rail & Engineering Limited",symbol:"TEXRAIL"}]);
  assert.equal(m.symbol, "TEXRAIL"); assert.equal(m.date, "2026-12-08");
});

const ICICI = `<th>Call Date </th><th>Duration</th><th>Action</th><th> View Report</th></thead><tbody class="padding">
<tr> <td><a target="_blank" href="https://www.icicidirect.com/stocks/chalet-hotels-ltd-share-price"> Chalet Hotels </a></td> <td class="currencyFormat text-right"> 875.90 </td> <td class="currencyFormat text-right"> 884.0 </td> <td class="currencyFormat text-right"> 1,050.00 </td> <td class="returnPercColor text-right"> 18.78 </td> <td class="text-right"> NA </td> <td class="text-center" width="10%" data-sort="2026-12-07T08:33:00">07 Dec 2026 </td> <td class="text-center"> 12-18 Month </td> <td class="text-center"> <a href='https://secure.icicidirect.com/trading/equity/cashbuy/CHAHO'>BUY</a></td> <td><a href='https://mailcontent.icicidirect.com/mailcontent/idirect_chalethotels_shubhnivesh_dec26.pdf'>PDF</a></td></tr>
<tr> <td><a href="https://www.icicidirect.com/stocks/hdfc-life-insurance-company-ltd-share-price"> HDFC Life Insur. </a></td> <td> 586.15 </td> <td> 595.00 </td> <td> 720.00 </td> <td> 21.01 </td> <td> NA </td> <td data-sort="2026-11-30T09:10:00">30 Nov 2026 </td> <td> 12-18 Month </td> <td> <a href='#'>BUY</a></td> <td></td></tr>
</tbody>`;
test("ICICI Direct ideas table: only complete calls with a report link", () => {
  const rows = parseIciciIdeas(ICICI);
  assert.equal(rows.length, 1); // the second row has no report PDF
  assert.deepEqual(rows[0], {company:"Chalet Hotels",slug:"chalet-hotels-ltd",entry:884,target:1050,stopLoss:null,date:"2026-12-07",time:"08:33",durationText:"12-18 Month",horizonDays:365,rating:"BUY",report:"https://mailcontent.icicidirect.com/mailcontent/idirect_chalethotels_shubhnivesh_dec26.pdf"});
  assert.equal(horizonDays("3 Month"), 91); assert.equal(horizonDays("1 Week"), 7); assert.equal(horizonDays("NA"), null);
});

test("company name → NSE symbol only when exactly one company matches", () => {
  const list = parseEquityList(`SYMBOL,NAME OF COMPANY, SERIES, DATE OF LISTING\nCHALET,Chalet Hotels Limited,EQ,07-FEB-2019\nHDFCLIFE,HDFC Life Insurance Company Limited,EQ,17-NOV-2017\nHDFCBANK,HDFC Bank Limited,EQ,08-NOV-1995\nSIEMENS,Siemens Limited,EQ,01-JAN-2000\nENRIN,Siemens Energy India Limited,EQ,19-JUN-2025\nTATASTEEL,Tata Steel Limited,EQ,08-AUG-1998\nTATAMOTORS,Tata Motors Limited,EQ,01-JAN-2000`);
  assert.equal(matchSymbol("chalet hotels ltd", list), "CHALET");
  assert.equal(matchSymbol("HDFC Life Insur.", list), "HDFCLIFE");
  assert.equal(matchSymbol("Siemens Ener.Ind", list), "ENRIN");
  assert.equal(matchSymbol("Tata Steel", list), "TATASTEEL");
  assert.equal(matchSymbol("Tata", list), null); // ambiguous
  assert.equal(matchSymbol("HDFC", list), null);
  assert.equal(matchSymbol("Siemens", list), "SIEMENS"); // exact token count wins
});

import {parseCsv,parseDealsCsv,parseShpList,parseShpXml,parsePlReports} from "../lib/bigPlayers.mjs";
test("historical deals CSV (quoted Indian number grouping)", () => {
  const csv = `"Date ","Symbol ","Security Name ","Client Name ","Buy / Sell ","Quantity Traded ","Trade Price / Wght. Avg. Price ","Remarks "\n"01-DEC-2026","AFCONS","Afcons Infrastructure Ltd","ALPHAGREP SECURITIES PRIVATE LIMITED","SELL","25,11,266","244.10","-"\n`;
  assert.equal(parseCsv(csv).length, 2);
  assert.deepEqual(parseDealsCsv(csv, "BULK")[0], {kind:"BULK",date:"2026-12-01",symbol:"AFCONS",company:"Afcons Infrastructure Ltd",client:"ALPHAGREP SECURITIES PRIVATE LIMITED",side:"SELL",qty:2511266,price:244.1,valueCr:61.3});
});
test("shareholding XBRL: names paired with numbers, promoter flag, PAN never kept", () => {
  const xml = `<in-bse-shp:Symbol contextRef="MainD">PRAXIS</in-bse-shp:Symbol><in-bse-shp:NameOfTheCompany contextRef="MainD">Praxis Home Retail Limited</in-bse-shp:NameOfTheCompany><in-bse-shp:DateOfReport contextRef="MainI">2026-12-07</in-bse-shp:DateOfReport>
  <in-bse-shp:NameOfTheShareholder contextRef="D_IndividualsOrHUF_Context15">Kishore Biyani</in-bse-shp:NameOfTheShareholder><in-bse-shp:PermanentAccountNumberOfShareholder contextRef="D_IndividualsOrHUF_Context15">ABCDE1234F</in-bse-shp:PermanentAccountNumberOfShareholder><in-bse-shp:TypeOfPromoterShareholding contextRef="D_IndividualsOrHUF_Context15">******</in-bse-shp:TypeOfPromoterShareholding>
  <in-bse-shp:NumberOfShares contextRef="IndividualsOrHUF_Context15" unitRef="shares">414</in-bse-shp:NumberOfShares><in-bse-shp:ShareholdingAsAPercentageOfTotalNumberOfShares contextRef="IndividualsOrHUF_Context15" unitRef="pure">0</in-bse-shp:ShareholdingAsAPercentageOfTotalNumberOfShares>
  <in-bse-shp:NameOfTheShareholder contextRef="D_DetailsOfSharesHeldByResidentIndividualShareholdersHoldingNominalShareCapitalInExcessOfRsTwoLakh_Context15">Mathew Cyriac</in-bse-shp:NameOfTheShareholder>
  <in-bse-shp:NumberOfShares contextRef="DetailsOfSharesHeldByResidentIndividualShareholdersHoldingNominalShareCapitalInExcessOfRsTwoLakh_Context15" unitRef="shares">26162966</in-bse-shp:NumberOfShares><in-bse-shp:ShareholdingAsAPercentageOfTotalNumberOfShares contextRef="DetailsOfSharesHeldByResidentIndividualShareholdersHoldingNominalShareCapitalInExcessOfRsTwoLakh_Context15" unitRef="pure">0.0905</in-bse-shp:ShareholdingAsAPercentageOfTotalNumberOfShares>`;
  const r = parseShpXml(xml);
  assert.equal(r.symbol, "PRAXIS"); assert.equal(r.holders.length, 2);
  assert.deepEqual(r.holders[0], {name:"Kishore Biyani",category:"Individuals or HUF",promoter:true,shares:414,pct:0});
  assert.deepEqual(r.holders[1], {name:"Mathew Cyriac",category:"Resident Individual Shareholders (over ₹2 lakh)",promoter:false,shares:26162966,pct:9.05});
  assert.ok(!JSON.stringify(r).includes("ABCDE1234F"));
  const [f] = parseShpList([{date:"30-SEP-2026",name:"Reliance Industries Limited",pr_and_prgrp:"50.44",public_val:"49.56",recordId:"216074",symbol:"RELIANCE",xbrl:"https://nsearchives.nseindia.com/corporate/xbrl/SHP_1.xml"}]);
  assert.equal(f.quarter, "2026-09-30"); assert.equal(f.promoterPct, 50.44);
});
test("PL Capital list: company reports only, ticker, date, rating from headline", () => {
  const html = `<div class="d-flex flex-column"> <p>Tech Mahindra (TECHM IN) &#8211; Analyst Meet Update &#8211; Pivoting to AI-led growth while sustaining margins &#8211; Downgrade to &#8216;HOLD&#8217;</p> <span class="mb-0 search-date">08 December 2026</span> </div> <a href="https://plindia.com/ResReport/TECHM-8-12-26-PL.pdf" target="_blank">Read</a>
  <p>Bajaj Finance (BAF IN) &#8211; Company Update &#8211; Growth steady</p> <span class="search-date">08 December 2026</span> </div> <a href="https://plindia.com/ResReport/BAF-8-12-26-PL.pdf">Read</a>
  <p>Financial Services &#8211; Sector Update &#8211; Q2 review</p> <span class="search-date">04 December 2026</span> <a href="https://plindia.com/ResReport/FinancialServices-4-12-26-PL.pdf">Read</a>`;
  const r = parsePlReports(html);
  assert.equal(r.length, 2);
  assert.deepEqual([r[0].ticker, r[0].date, r[0].rating, r[0].company], ["TECHM", "2026-12-08", "HOLD", "Tech Mahindra"]);
  assert.equal(r[1].rating, null);
});
