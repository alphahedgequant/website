// Unofficial IPO grey market premium (GMP) from InvestorGain's public live GMP table
// (https://www.investorgain.com/report/ipo-gmp-live/331/; robots.txt allows crawling, content signal ai-input=yes).
// Pure helpers: parse the server-rendered table and overlay GMP onto the merged NSE/Xflot rows.
import {ipoIssuerKey} from "./ipoFeed.mjs";

export const IG_URL="https://www.investorgain.com/report/ipo-gmp-live/331/";
export const IG_SOURCE="InvestorGain";

const ENT={amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:" "};
export function decode(s){
 return String(s||"").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi,(_,h)=>String.fromCodePoint(parseInt(h,16)))
  .replace(/&([a-z]+);/gi,(m,e)=>ENT[e.toLowerCase()]??m);
}
const text=html=>decode(String(html||"").replace(/<br\s*\/?>/gi," ").replace(/<[^>]*>/g," ")).replace(/\s+/g," ").trim();
const MON={jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11};
/** "11-Dec" → ISO date, choosing the year that puts it closest to `today`. */
export function igDay(s,today){
 const m=String(s||"").match(/^(\d{1,2})-([A-Za-z]{3})/);
 if(!m||!(m[2].toLowerCase() in MON)||!today)return null;
 const ty=Number(today.slice(0,4)),t=Date.parse(today+"T00:00:00Z");
 let best=null;
 for(const y of [ty-1,ty,ty+1]){
  const d=Date.UTC(y,MON[m[2].toLowerCase()],Number(m[1]));
  if(!best||Math.abs(d-t)<Math.abs(best-t))best=d;
 }
 return new Date(best).toISOString().slice(0,10);
}
const num=s=>{const m=String(s||"").replace(/,/g,"").match(/-?\d+(?:\.\d+)?/);return m?Number(m[0]):null;};

/** Live GMP table HTML → [{name, board, state, gmp, price, lot, open, close, updated}]. GMP "--" → null (not reported). */
export function parseInvestorGain(html,today){
 const out=[];
 const rows=String(html||"").match(/<tr[^>]*>(?:(?!<\/tr>)[\s\S])*?data-label="Name"[\s\S]*?<\/tr>/g)||[];
 for(const tr of rows){
  const cells={};
  for(const m of tr.matchAll(/<td[^>]*data-label="([^"]*)"[^>]*>([\s\S]*?)<\/td>/g)){
   const label=text(m[1]).replace(/[^A-Za-z -]/g,"").trim().toLowerCase();
   cells[label]=m[2];
  }
  const nameCell=cells.name||"";
  const title=(nameCell.match(/<a[^>]*title="([^"]+)"/)||[])[1];
  const name=title?decode(title).trim():null;
  if(!name)continue;
  const badges=[...nameCell.matchAll(/<span[^>]*class="[^"]*badge[^"]*"[^>]*>([\s\S]*?)<\/span>/g)].map(b=>text(b[1]));
  const board=badges.find(b=>/SME|IPO/i.test(b))||null;
  const state=badges.find(b=>/^[UOC]$/.test(b))||null;
  const g=text(cells.gmp).match(/₹\s*(--|-?\d+(?:\.\d+)?)/);
  const gmp=g&&g[1]!=="--"?Number(g[1]):null;
  const upd=text(cells["updated-on"]).match(/^(\d{1,2}-[A-Za-z]{3})\s+(\d{1,2}):(\d{2})/);
  out.push({
   name,board,state,gmp:Number.isFinite(gmp)?gmp:null,
   price:num(text(cells["price"])),lot:num(text(cells.lot)),
   open:igDay(text(cells.open),today),close:igDay(text(cells.close),today),
   updated:upd?`${igDay(upd[1],today)}T${upd[2].padStart(2,"0")}:${upd[3]}:00+05:30`:null
  });
 }
 return out;
}

/**
 * Put InvestorGain GMP on rows that have not listed yet (Xflot stopped updating in late Nov 2026, so its
 * GMP for live issues is stale). Match on the issuer name; otherwise on the same open date and upper price,
 * when exactly one row fits. Rows are in the Xflot raw shape (name, priceMax, openDate, status...).
 */
export function applyInvestorGain(rows,ig){
 if(!Array.isArray(rows)||!Array.isArray(ig)||!ig.length)return {rows,matched:0};
 const byKey=new Map(),byDate=new Map();
 for(const g of ig){
  const k=ipoIssuerKey(g.name);if(k&&!byKey.has(k))byKey.set(k,g);
  if(g.open&&g.price){const d=g.open+"|"+g.price;byDate.set(d,byDate.has(d)?null:g);}
 }
 let matched=0;
 const out=rows.map(r=>{
  if(String(r?.status||"").toUpperCase()==="LISTED")return r;
  const g=byKey.get(ipoIssuerKey(r?.name))||(r?.openDate&&r?.priceMax?byDate.get(String(r.openDate).slice(0,10)+"|"+Number(r.priceMax)):null);
  if(!g)return r;
  // Same issue? A different upper price means a different issue (or a changed band): keep the row as it is.
  if(g.price&&r.priceMax&&Number(g.price)!==Number(r.priceMax))return r;
  matched++;
  return {...r,lastGmp:g.gmp,gmpDisputed:false,gmpSources:g.gmp===null?null:1,gmpSpread:null,_gmpSource:IG_SOURCE,_gmpAt:g.updated};
 });
 return {rows:out,matched};
}
