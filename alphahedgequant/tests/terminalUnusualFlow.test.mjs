import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {rankOptionActivity} from "../lib/unusualOptionsActivity.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const shellSrc=()=>read("components/terminal/TerminalShell.jsx");
const panesSrc=()=>read("components/terminal/panes.jsx");
const commandsSrc=()=>read("components/terminal/commands.js");
test("volume/open-interest activity ranks actual available strikes, not invented flow prints",()=>{
 const chain={strikes:[
  {strike_price:100,call:{volume:600,oi:200,oi_change:80,ltp:7},put:{volume:300,oi:1000,oi_change:-20,ltp:5}},
  {strike_price:105,call:{volume:100,oi:20,oi_change:5,ltp:4},put:{volume:50,oi:null,oi_change:null,ltp:null}}
 ]};
 const rows=rankOptionActivity(chain);
 assert.equal(rows.length,4);
 assert.equal(rows[0].strike,105);
 assert.equal(rows[0].type,"CE");
 assert.equal(rows[0].ratio,5);
 assert.equal(rows[0].change,5);
 assert.equal(rows.find(r=>r.type==="PE"&&r.strike===105).ratio,null);
 assert.equal(rows.find(r=>r.type==="PE"&&r.strike===105).ltp,null);
});
test("empty, invalid or non-option contracts do not fabricate activity",()=>{
 assert.deepEqual(rankOptionActivity(null),[]);
 assert.deepEqual(rankOptionActivity({strikes:[{strike_price:100,call:{volume:0,oi:0},put:{volume:-1}}]}).map(x=>x.ratio),[null]);
});
test("flow screen explicitly separates observed option changes from buyer-initiated prints",()=>{
 const screen=read("components/UnusualOptionsMonitor.jsx");
 const box=read("components/UnusualOptionsFlowBox.jsx");
 const quant=read("lib/unusualOptions.mjs");
 assert.match(screen,/stockOptions/);
 assert.match(screen,/selectedTicker/);
 assert.match(screen,/compareSnapshots/);
 assert.match(screen,/not projected profits or order-book trade prints/);
 assert.match(box,/not signed trade flow/);
 assert.match(box,/rankOptionActivity/);
 assert.match(quant,/Never infer real trades/);
 assert.match(box,/NSE cash stocks without active F&O contracts/);
});
test("terminal links the 12-window floor and full FLOW monitor without changing global navigation",()=>{
 const panes=panesSrc(),shell=shellSrc();
 const floor=read("app/terminal/TerminalTradingFloor.jsx");
 const route=read("app/api/terminal/route.js");
 assert.match(panes,/UnusualOptionsMonitor/);
 assert.match(panes,/case "FLOW": return <FlowPane/);
 assert.match(panes,/onOpenFlow=\{\(\) => onOpen\?\.\("FLOW"\)\}/);
 assert.match(panes,/useFno\(\)/);
 assert.match(panes,/setOptionSymbol=\{setOptionSymbol\}/);
 assert.match(route,/terminal\/fno-universe/);
 assert.match(floor,/id:"flow",title:"Unusual Options Flow/);
 assert.match(floor,/UnusualOptionsFlowBox/);
 assert.match(floor,/DEFAULT_WINDOWS.length/);
 assert.match(floor,/onOpenOptions/);
 assert.doesNotMatch(shell,/<header[^>]*site-header/);
});
test("terminal retains all NSE cash equity search and avoids quote race",()=>{
 const data=read("components/terminal/useTerminalData.js");
 const route=read("app/api/terminal/route.js");
 assert.match(data,/view=search/);
 assert.match(data,/view=quote/);
 assert.match(data,/view=history/);
 // One request per URL at a time; a stale response never overwrites a newer ticker.
 assert.match(data,/inflight/);
 assert.match(data,/current\.current === url/);
 assert.match(data,/AbortController/);
 assert.match(route,/MARKET_DATA_API_URL/);
});
test("terminal uses the site theme (navy / champagne gold) across floor, FLOW and research",()=>{
 const css=read("app/terminal/terminal.css");
 const floor=read("app/terminal/terminal-floor.css");
 const shell=read("components/terminal/terminal2.css");
 // The terminal is always dark: it pins the site's dark tokens locally.
 for(const t of ["--ahq-ink:#090c13","--ahq-surface:#131924","--ahq-body:#f2efe9","--ahq-gold:#d7b477","--ahq-gain:#2dd482","--ahq-loss:#f0564f","color-scheme:dark"]) assert.ok(shell.includes(t),t);
 assert.match(css,/AHQ TERMINAL · SITE THEME/);
 assert.match(css,/\.qt-shell\.qt-shell\{--qt-gold:var\(--ahq-gold\);--qt-cyan:var\(--ahq-body\);--qt-border:var\(--ahq-line\);--qt-green:var\(--ahq-gain\);--qt-red:var\(--ahq-loss\)/);
 assert.match(floor,/\.qt-shell\.qt-shell \.floor-terminal\.floor-terminal\{[\s\S]*?--floor-green:var\(--ahq-gain\);--floor-red:var\(--ahq-loss\)/);
 assert.match(css,/\.qt-shell:has\(> \.qt-reading-clean\)/);
 assert.match(css,/background:var\(--ahq-ink\)!important;color:var\(--ahq-body\)!important;border-color:var\(--ahq-line\)!important/);
 assert.match(css,/\.qt-flow-workspace \[data-testid="unusual-options-monitor"\]/);
 assert.match(css,/\.qt-unusual-box/);
 assert.match(css,/\.qt-shell \.positive/);
 assert.match(css,/\.qt-shell \.negative/);
 // No off-theme literals left: old greens, cyan/blue accents, true black/white surfaces.
 for(const bad of ["#3de48c","#ff6577","#8fcaff","#5ba6db","#d9a958","#faf7ef","#07192f","#0b223f"]) assert.ok(!(css+floor).includes(bad),bad);
});

test("terminal displays an actionable brokerage reauthorization link only on a quote error",()=>{
 const page=shellSrc();
 const css=read("app/terminal/terminal.css");
 assert.match(page,/quoteError&&<div className="qt-provider-alert[^"]*" role="alert">/);
 assert.match(page,/q\.error && !q\.data \? q\.error : ""/);
 assert.match(page,/zerohedgequant-backend\.onrender\.com\/auth\/login/);
 assert.match(page,/Quotes and options analytics are not confirmed live/);
 assert.match(css,/\.qt-provider-alert/);
});
