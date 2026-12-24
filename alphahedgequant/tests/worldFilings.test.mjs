import test from "node:test";
import assert from "node:assert/strict";
import {deflateRawSync} from "node:zlib";
import {parseDelimited,decodeText,unzipEntry,odsRows} from "../lib/csv.mjs";
import {parseAfm,parseAmf,parseFi,parseNo,openPositions,shortBoards,holderKey,issuerKey,slugOf} from "../lib/shorts.mjs";
import {parsePdmr,pdmrTrades,pdmrBoard} from "../lib/seInsiders.mjs";
import {twDate,twMonth,twNames,twSales,twSalesBoard,twListings} from "../lib/taiwan.mjs";

test("readers: quotes, UTF-16 without a mark, zip and spreadsheet cells",()=>{
 assert.deepEqual(parseDelimited('"a;1";"b ""x"""\r\nc;d\n'),[["a;1",'b "x"'],["c","d"]]);
 assert.equal(decodeText(Buffer.from("Publ","utf16le")),"Publ");assert.equal(decodeText(Buffer.from("é")),"é");
 const data=deflateRawSync(Buffer.from("<x/>")),name=Buffer.from("content.xml"),lh=Buffer.alloc(30),ch=Buffer.alloc(46),end=Buffer.alloc(22);
 lh.writeUInt32LE(0x04034b50,0);lh.writeUInt16LE(name.length,26);ch.writeUInt32LE(0x02014b50,0);ch.writeUInt16LE(8,10);ch.writeUInt32LE(data.length,20);ch.writeUInt16LE(name.length,28);
 end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(1,10);end.writeUInt32LE(30+name.length+data.length,16);
 assert.equal(unzipEntry(Buffer.concat([lh,name,data,ch,name,end]),n=>n==="content.xml").toString(),"<x/>");assert.equal(unzipEntry(Buffer.from("nope"),()=>true),null);
 assert.deepEqual(odsRows('<table:table-row a="1"><table:table-cell table:number-columns-repeated="2"/><table:table-cell><text:p>A &amp; B</text:p></table:table-cell></table:table-row>'),[["","","A & B"]]);
});
test("short positions: the three registers, only open positions of 0.5% or more",()=>{
 const nl=parseAfm('"Position holder";"Name of the issuer";"ISIN";"Net short position";"Position date"\n"Citadel Advisors LLC";"Fugro N.V.";"NL00150003E1";"1.09";"2026-12-22 00:00:00"\n"Old Fund";"Fugro N.V.";"NL00150003E1";"0.40";"2026-12-20 00:00:00"');
 assert.equal(nl.length,2);assert.equal(nl[0].pct,1.09);
 const fr=parseAmf("Detenteur de la position courte nette;Legal Entity Identifier detenteur;Emetteur / issuer;Ratio;code ISIN;Date de debut de publication position;Date de position;Date de fin de publication position\nCITADEL ADVISORS LLC;X;ALSTOM;0,80;FR0010220475;2026-12-01;2026-11-30;2026-12-10\nCITADEL ADVISORS LLC;X;ALSTOM;0,95;FR0010220475;2026-12-10;2026-12-09;");
 const o=openPositions(fr);assert.equal(o.open.length,1);assert.deepEqual([o.open[0].pct,o.open[0].prev,o.open[0].prevDate],[0.95,0.8,"2026-11-30"]);
 const cell=v=>`<table:table-cell><text:p>${v}</text:p></table:table-cell>`,row=a=>`<table:table-row>${a.map(cell).join("")}</table:table-row>`;
 const se=parseFi(row(["Aktuella positioner"])+row(["Innehavare av positionen","Namn på emittent","ISIN","Position i procent","Datum för positionen"])+row(["Citadel Advisors LLC","Intrum AB","SE0000936478","1,13","2026-12-23"]));
 assert.equal(se[0].pct,1.13);
 assert.equal(parseAfm('"Positie houder";"Naam van de emittent";"ISIN";"Netto Shortpositie";"Positiedatum"\n"X Fund";"Fugro N.V.";"NL00150003E1";"1,30";"2026-12-23 00:00:00"')[0].pct,1.3);
 assert.equal(parseAmf("Detenteur de la position courte nette;LEI;Emetteur / issuer;Ratio;code ISIN;Date de debut position;Date de debut de publication position;Date de fin de publication position\nX;L;ALSTOM;0,95;FR0010220475;2026-12-09;2026-12-10;")[0].date,"2026-12-09");
 const later=openPositions(parseAfm('"Position holder";"Name of the issuer";"ISIN";"Net short position";"Position date"\n"Citadel Advisors LLC";"Fugro N.V.";"NL00150003E1";"1.30";"2026-12-23"'),openPositions(nl).history);
 assert.equal(later.open[0].prev,1.09);
 const b=shortBoards([...o.open.map(x=>({...x,cc:"FR"})),...openPositions(nl).open.map(x=>({...x,cc:"NL"})),...openPositions(se).open.map(x=>({...x,cc:"SE"}))]);
 assert.equal(b.funds.length,1);assert.equal(b.funds[0].n,3);assert.equal(b.funds[0].holder,"Citadel Advisors LLC");assert.equal(b.companies[0].issuer,"Intrum AB");
 const no=openPositions(parseNo([{isin:"NO0010955917",issuerName:"3030 DVD AS",events:[{date:"2026-12-17T00:00:00",activePositions:[{date:"2026-12-17T00:00:00",shortPercent:.61,positionHolder:"GSA CAPITAL PARTNERS LLP"}]},{date:"2026-12-15T00:00:00",activePositions:[{date:"2026-12-15T00:00:00",shortPercent:.5,positionHolder:"GSA CAPITAL PARTNERS LLP"},{date:"2026-12-10T00:00:00",shortPercent:.7,positionHolder:"GONE LTD"}]}]}])).open;
 assert.deepEqual(no.map(x=>[x.holder,x.pct,x.prev]),[["GSA CAPITAL PARTNERS LLP",.61,.5]]);
 assert.throws(()=>parseAfm("a;b\n1;2"),/column not found/);
 assert.equal(slugOf("Point72 Asset Management, L.P."),"point72-asset-management");assert.equal(holderKey("CAPITAL FUND MANAGEMENT S.A."),holderKey("Capital Fund Management SA"));
 assert.equal(issuerKey("Koninklijke Philips N.V."),issuerKey("KONINKLIJKE PHILIPS NV"));assert.equal(issuerKey("AB Volvo (publ)"),issuerKey("Volvo AB"));assert.equal(issuerKey("L'Oréal S.A."),issuerKey("L'OREAL"));
});
test("Swedish insiders: only priced market trades, typing errors dropped, clusters counted",()=>{
 const h="Publication date;Issuer;LEI-code;Notifier;Person discharging managerial responsibilities;Position;Closely associated;Amendment;Details of amendment;Initial notification;Linked to share option programme;Nature of transaction;Intrument type;Instrument name;ISIN;Transaction date;Volume;Unit;Price;Currency;Trading venue;Status;\n";
 const r=(p,k,v,px,x={})=>["24/12/2026 09:01:13","Acme AB","L",p,p,"CEO",x.assoc||"","","","Yes",x.opt||"",k,x.type||"Share","Acme","SE0000000001","23/12/2026 00:00:00",v,"Quantity",px,"SEK",x.venue||"NASDAQ STOCKHOLM AB",x.st||"Current",""].join(";");
 const rows=parsePdmr(h+[r("Ann","Acquisition","100.0","10"),r("Ann","Acquisition","100.0","12"),r("Bo","Acquisition","50","11"),r("Cy","Acquisition","5","110000"),r("Di","Disposal","9","10"),r("Ed","Dividend received","9","10"),r("Fy","Acquisition","9","10",{opt:"Yes"}),r("Gu","Acquisition","9","10",{st:"Cancelled"}),r("Hy","Acquisition","9","0")].join("\n"));
 assert.equal(rows.length,5);
 const t=pdmrTrades(rows),b=pdmrBoard(t);
 assert.equal(t.length,3);assert.deepEqual([b.buys[0].person,b.buys[0].value,b.buys[0].price],["Ann",2200,11]);assert.equal(b.clusters[0].people,2);assert.equal(b.totals.sells,1);
});
test("Taiwan: calendar, names, growth worked out from the amounts, shifted columns, listings",()=>{
 assert.equal(twDate("1151222"),"2026-12-22");assert.equal(twDate("990105"),"2010-01-05");assert.equal(twDate(""),null);assert.equal(twMonth("11511"),"2026-11");
 const names=twNames([{"公司代號":"2330","英文簡稱":"TSMC","公司簡稱":"台積電"}]);
 const s=twSales([{"公司代號":"2330","公司名稱":"台積電","資料年月":"11511","營業收入-當月營收":"1200","營業收入-上月營收":"1000","營業收入-去年當月營收":"800","累計營業收入-當月累計營收":"9","累計營業收入-去年累計營收":"6"},{"公司代號":"1101","公司名稱":"台泥","資料年月":"11510","營業收入-當月營收":"5"}],names);
 assert.equal(s.month,"2026-11");assert.equal(s.rows.length,1);assert.deepEqual([s.rows[0].name,s.rows[0].sales,s.rows[0].mom,s.rows[0].yoy,s.rows[0].ytdYoy],["TSMC",1200000,20,50,50]);
 assert.equal(twSalesBoard(s.rows).totalYoy,50);
 const l=twListings({today:"2026-12-24",names,closes:{7874:120.16},listed:[{Code:"7874",Company:"禾碩康-KY",ApplicationDate:"1150429",ListingDate:"",ApprovedListingDate:"1151222",UnderwritingPrice:"96.13"}],
  local:[{Code:"1",Company:"3644",ApplicationDate:"凌嘉科",Chairman:"1151217","AmountofCapital ":"梁瑞芳",CommitteeDate:"833000",ApprovedDate:"",AgreementDate:"",ListingDate:"",ApprovedListingDate:"",Underwriter:"",UnderwritingPrice:"凱基",Note:""}],foreign:[{No:"1",Code:"7924",Company:"TLC-KY",ApplicationDate:"1151118"},{No:"2",Code:"7874",Company:"禾碩康-KY",ApplicationDate:"1150429"}]});
 assert.deepEqual(l.recent.map(x=>[x.code,x.listed,x.since]),[["7874","2026-12-22",25]]);
 assert.deepEqual(l.pipeline.map(x=>[x.code,x.zh,x.applied]),[["3644","凌嘉科","2026-12-17"],["7924","TLC-KY","2026-11-18"]]);
});
