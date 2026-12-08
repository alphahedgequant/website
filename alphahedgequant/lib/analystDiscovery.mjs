// Server-only: find new brokerage calls and add them to the Trust Tracker review queue (analyst_source_queue).
// Nothing here is published: every candidate stays "pending" until an editor checks it against the original report.
import {getValue,putValue} from "./ipoStore.mjs";
import {parseIciciIdeas,parsePlReports,parseEquityList,matchSymbol,nameTokens} from "./bigPlayers.mjs";

const UA="Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const get=async(url,accept="text/html")=>{const r=await fetch(url,{cache:"no-store",signal:AbortSignal.timeout(15000),headers:{"User-Agent":UA,Accept:accept,"Accept-Language":"en-IN,en;q=0.9"}});if(!r.ok)throw Error(url.split("/")[2]+" HTTP "+r.status);return r.text();};

/** NSE listed-company list (symbol ↔ name), refreshed weekly. */
async function equityList(sql){
 const stored=await getValue(sql,"nse-equity-list");
 if(stored&&Date.now()-Date.parse(stored.value.at)<7*86400000&&stored.value.rows?.length>1000)return stored.value.rows;
 try{
  const rows=parseEquityList(await get("https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv","text/csv,*/*")).map(({symbol,name})=>({symbol,name}));
  if(rows.length>1000){await putValue(sql,"nse-equity-list",{at:new Date().toISOString(),rows});return rows;}
 }catch(e){console.error("[analyst discovery] equity list",e.message);}
 return stored?.value?.rows||[];
}

async function ensureQueue(sql){
 await sql`CREATE TABLE IF NOT EXISTS analyst_source_queue (
   id BIGSERIAL PRIMARY KEY, publisher_id TEXT NOT NULL, source_url TEXT NOT NULL,
   headline TEXT NOT NULL, published_on DATE, symbol TEXT, analyst_name TEXT, rating TEXT,
   target_price NUMERIC, entry_price NUMERIC, horizon_days INTEGER,
   notes TEXT NOT NULL DEFAULT '', review_status TEXT NOT NULL DEFAULT 'pending',
   submitted_by TEXT NOT NULL, reviewed_by TEXT,
   created_at TIMESTAMPTZ NOT NULL DEFAULT now(), reviewed_at TIMESTAMPTZ,
   UNIQUE(publisher_id,source_url))`;
 await sql`ALTER TABLE analyst_source_queue ADD COLUMN IF NOT EXISTS analyst_name TEXT`;
}

const inr=n=>"₹"+Number(n).toLocaleString("en-IN",{maximumFractionDigits:2});

export async function discoverAnalystCalls(sql){
 await ensureQueue(sql);
 const list=await equityList(sql);
 const withTokens=list.map(x=>({...x,tokens:nameTokens(x.name)}));
 const report={icici:{found:0,added:0,matched:0,errors:null}};
 try{
  const ideas=parseIciciIdeas(await get("https://www.icicidirect.com/research/equity/investing-ideas"));
  report.icici.found=ideas.length;
  const today=new Date(Date.now()+19800000).toISOString().slice(0,10);
  for(const c of ideas){
   if(c.date>today)continue;
   const symbol=withTokens.length?(matchSymbol((c.slug||"").replace(/-/g," "),withTokens)||matchSymbol(c.company,withTokens)):null;
   if(symbol)report.icici.matched++;
   const headline=`ICICI Direct ${c.rating} ${c.company}: target ${inr(c.target)}, entry ${inr(c.entry)} (${c.durationText})`.slice(0,240);
   const notes=[`Auto-discovered from the ICICI Direct Investing Ideas table${c.time?` (call time ${c.time} IST)`:""}.`,
    c.stopLoss?`Stop loss ${inr(c.stopLoss)}.`:"Stop loss: not given.",
    symbol?`NSE symbol matched by company name: ${symbol}; confirm.`:"NSE symbol not matched; set it from the report.",
    "Verify rating, target, entry and date against the report before approving."].join(" ");
   const rows=await sql`INSERT INTO analyst_source_queue
    (publisher_id,source_url,headline,published_on,symbol,analyst_name,rating,target_price,entry_price,horizon_days,notes,submitted_by)
    VALUES ('icici-direct',${c.report},${headline},${c.date},${symbol},${null},${c.rating},${c.target},${c.entry},${c.horizonDays},${notes},'auto:icici-direct')
    ON CONFLICT (publisher_id,source_url) DO NOTHING RETURNING id`;
   if(rows.length)report.icici.added++;
  }
 }catch(e){report.icici.errors=e.message;}
 // PL Capital: company reports from the research list. Target and entry are in the PDF, so they are left for the editor.
 report.pl={found:0,added:0,matched:0,errors:null};
 try{
  const reports=parsePlReports(await get("https://www.plindia.com/research/"));
  report.pl.found=reports.length;
  const symbols=new Set(list.map(x=>x.symbol));
  for(const r of reports){
   if(!r.date)continue;
   const symbol=symbols.has(r.ticker)?r.ticker:(withTokens.length?matchSymbol(r.company,withTokens):null);
   if(symbol)report.pl.matched++;
   const notes=["Auto-discovered from the PL Capital research list.",
    r.rating?`Rating taken from the headline: ${r.rating}.`:"Rating not in the headline; read it from the report.",
    "Target price and price at call are in the report PDF; enter them before approving.",
    symbol?`NSE symbol ${symbol} (PL ticker ${r.ticker}); confirm.`:`PL ticker ${r.ticker} not matched to an NSE symbol; set it from the report.`].join(" ");
   const rows=await sql`INSERT INTO analyst_source_queue
    (publisher_id,source_url,headline,published_on,symbol,analyst_name,rating,target_price,entry_price,horizon_days,notes,submitted_by)
    VALUES ('pl-capital',${r.report},${r.headline},${r.date},${symbol},${null},${r.rating},${null},${null},${null},${notes},'auto:pl-capital')
    ON CONFLICT (publisher_id,source_url) DO NOTHING RETURNING id`;
   if(rows.length)report.pl.added++;
  }
 }catch(e){report.pl.errors=e.message;}
 report.hdfc={skipped:"HDFC Securities' public research lists were empty (only a July 2024 SIP idea) on 8 Dec 2026."};
 report.motilal={skipped:"Motilal Oswal calls come from a locked third-party service (api.riseapp.in)."};
 await putValue(sql,"analyst-discovery-meta",{at:new Date().toISOString(),report});
 return report;
}
