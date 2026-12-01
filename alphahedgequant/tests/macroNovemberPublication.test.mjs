import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=x=>readFileSync(new URL("../"+x,import.meta.url),"utf8");
const path="app/library/series/macro-outlook/november-2026/";
test("November macro report is complete, sourced and free of personal attributions",()=>{
 const doc=read("content/november-2026-india-macro.md");
 assert.ok(doc.length>25000);
 assert.match(doc,/India Is Running Hot, and the RBI Isn't Done/);
 assert.match(doc,/Primary-source and verification register/);
 for(let i=1;i<=35;i++)assert.ok(doc.includes("[S"+String(i).padStart(2,"0")+"]"),"missing source "+i);
 for(const bad of ["Shreyash","Randhe","Damodaran","Shenoy","Chinoy","Venkatesh","Dugal","HOLD — owner approval"])assert.ok(!doc.toLowerCase().includes(bad.toLowerCase()),"unwanted attribution "+bad);
 assert.match(doc,/provisional/i);
 assert.match(doc,/hypothetical/i);
 assert.match(doc,/1 December 2026/);
 assert.match(doc,/What the evidence means/);
});
test("November article reuses the October reader design and gates the full text server-side",()=>{
 const src=read(path+"page.jsx");
 assert.match(src,/import "\.\.\/october-2026\/macro-report\.css"/);
 assert.match(src,/rp-site rp-article ahq-macro-report/);
 assert.match(src,/const \{userId\}=await auth\(\)/);
 assert.match(src,/const blocks=signedIn\?extractBlocks\(readFileSync/);
 assert.match(src,/"november-2026-india-macro\.md"/);
 assert.match(src,/!signedIn&&<UnlockResearch/);
 assert.match(src,/isAccessibleForFree:false/);
 const publicBranch=src.slice(src.indexOf('{!signedIn&&<div className="macro-public-preview"'),src.indexOf('{signedIn&&<>'));
 assert.doesNotMatch(publicBranch,/blocks\.map\(/);
 assert.match(publicBranch,/MacroFigures section="gdp"/);
});
test("November figures use the published numbers",()=>{
 const figures=read(path+"MacroFigures.jsx");
 for(const x of ["GDPChart","IndustryChart","InflationChart","GSTChart","FiscalChart","MarketChart","FlowsChart","FundsChart","ValuationChart"])
  assert.ok(figures.includes("function "+x+"("),"missing "+x);
 for(const x of ["15.3","10.4","13.2","22.5","6.09","5.54","40.7","113.6","57.7","58.3","135884","57760","32160","32994","23500","27800"])
  assert.ok(figures.includes(x),"missing figure "+x);
 assert.doesNotMatch(figures,/Math\.random\(/);
});
test("November report is listed in the Macro Outlook series and sitemap",()=>{
 const landing=read("app/library/series/[series]/page.jsx"),sitemap=read("app/sitemap.js");
 assert.match(landing,/Explore November report/);
 assert.match(landing,/\/library\/series\/macro-outlook\/november-2026/);
 assert.match(sitemap,/\/library\/series\/macro-outlook\/november-2026/);
});
