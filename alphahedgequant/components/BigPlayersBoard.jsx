"use client";
import {useEffect,useMemo,useState} from "react";

const TABS=[["deals","Bulk & block deals"],["holders","Named holders"],["sast","5% stake changes"],["pit","Insider trades"],["meets","Analyst & investor meets"]];
const n2=(x,dp=2)=>x===null||x===undefined||!Number.isFinite(Number(x))?"—":Number(x).toLocaleString("en-IN",{maximumFractionDigits:dp});
const day=d=>{if(!d||!/^\d{4}-\d{2}-\d{2}/.test(d))return "—";return new Date(d.slice(0,10)+"T00:00:00Z").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});};
const crore=x=>x===null||x===undefined?"—":"₹"+n2(x,2)+" Cr";
const Side=({s})=><span className={"rounded px-1.5 py-0.5 font-mono text-[10px] "+(s==="BUY"?"bg-emerald-500/15 text-emerald-400":s==="SELL"||s==="SHORT"?"bg-rose-500/15 text-rose-400":"bg-surface text-muted")}>{s||"—"}</span>;
const Src=({href})=>href?<a href={href} target="_blank" rel="noopener noreferrer" className="text-amber hover:underline">Filing ↗</a>:<span className="text-muted">—</span>;
const th="whitespace-nowrap px-3 py-2 text-left font-mono text-[10px] uppercase tracking-[.12em] text-muted";
const td="px-3 py-2 align-top text-sm";

export default function BigPlayersBoard(){
 const [tab,setTab]=useState("deals");
 const [q,setQ]=useState("");
 const [kind,setKind]=useState("ALL");
 const [minCr,setMinCr]=useState(0);
 const [data,setData]=useState(null);
 const [err,setErr]=useState(null);
 const [holders,setHolders]=useState(null);
 // Named holders are queried on the server (by symbol or holder name), not filtered in the browser.
 useEffect(()=>{
  if(tab!=="holders")return;
  const term=q.trim();
  if(term.length<2){setHolders({rows:[],note:"Type a stock symbol (e.g. RELIANCE) or 3+ letters of a holder's name."});return;}
  const isSym=/^[A-Za-z0-9&.-]{2,20}$/.test(term);
  const ctrl=new AbortController();
  const t=setTimeout(()=>{
   setHolders(h=>({...(h||{}),loading:true}));
   fetch("/api/big-players?view=holders&"+(isSym?"symbol="+encodeURIComponent(term.toUpperCase()):"q="+encodeURIComponent(term)),{signal:ctrl.signal}).then(r=>r.json())
    .then(j=>{ if(isSym&&j.ok&&!j.rows?.length)return fetch("/api/big-players?view=holders&q="+encodeURIComponent(term),{signal:ctrl.signal}).then(r=>r.json()); return j; })
    .then(j=>setHolders(j.ok?{rows:j.rows||[],quarters:j.quarters,note:j.note,bySymbol:Boolean(j.quarters)}:{rows:[],note:j.error}))
    .catch(e=>{if(e.name!=="AbortError")setHolders({rows:[],note:"Holder data temporarily unavailable"});});
  },350);
  return ()=>{clearTimeout(t);ctrl.abort();};
 },[tab,q]);
 useEffect(()=>{
  const s=new URLSearchParams(location.search);
  if(s.get("symbol"))setQ(s.get("symbol").toUpperCase());
  if(s.get("tab")&&TABS.some(([k])=>k===s.get("tab")))setTab(s.get("tab"));
  fetch("/api/big-players?days=30").then(r=>r.json()).then(j=>j.ok?setData(j):setErr(j.error||"Unavailable")).catch(()=>setErr("Filings temporarily unavailable"));
 },[]);
 // A search goes to the server so it covers all stored days (the default view loads only the latest 30 days).
 const [searched,setSearched]=useState(null);
 useEffect(()=>{
  const term=q.trim();
  if(tab==="holders"||term.length<2){setSearched(null);return;}
  const ctrl=new AbortController();
  const t=setTimeout(()=>{
   const isSym=/^[A-Z0-9&.-]{2,20}$/.test(term);
   fetch("/api/big-players?days=90&"+(isSym?"symbol=":"q=")+encodeURIComponent(term),{signal:ctrl.signal}).then(r=>r.json())
    .then(j=>{if(isSym&&j.ok&&!(j.counts.deals+j.counts.sast+j.counts.pit+j.counts.meets))return fetch("/api/big-players?days=90&q="+encodeURIComponent(term),{signal:ctrl.signal}).then(r=>r.json());return j;})
    .then(j=>{if(j.ok)setSearched({...j,term});}).catch(()=>{});
  },400);
  return ()=>{clearTimeout(t);ctrl.abort();};
 },[q,tab]);
 const match=r=>{if(!q)return true;const Q=q.toLowerCase();return [r.symbol,r.company,r.client,r.acquirer,r.person].some(v=>v&&String(v).toLowerCase().includes(Q));};
 const rows=useMemo(()=>{
  if(!data)return [];
  const src=searched&&searched.term===q.trim()?searched:data;
  if(tab==="deals")return src.deals.filter(r=>match(r)&&(kind==="ALL"||r.kind===kind)&&(!minCr||(r.valueCr||0)>=minCr)).sort((a,b)=>String(b.date).localeCompare(String(a.date))||(b.valueCr||0)-(a.valueCr||0));
  if(tab==="holders")return holders?.rows||[];
  if(tab==="sast")return src.sast.filter(match);
  if(tab==="pit")return src.pit.filter(r=>match(r)&&(!minCr||(r.valueCr||0)>=minCr));
  return src.meets.filter(match);
 },[data,searched,tab,q,kind,minCr,holders]);
 const meta=data?.meta;
 return <div className="rounded-xl border border-line bg-surface/60">
  <div className="flex flex-wrap items-center gap-2 border-b border-line p-3" role="tablist" aria-label="Filing type">
   {TABS.map(([k,l])=><button key={k} role="tab" aria-selected={tab===k} onClick={()=>setTab(k)}
     className={"rounded px-3 py-1.5 text-sm "+(tab===k?"bg-amber/15 text-amber":"text-muted hover:text-ink")}>{l}{data&&k!=="holders"?<span className="ml-1.5 font-mono text-[10px] opacity-70">{data.counts[k]}</span>:null}</button>)}
  </div>
  <div className="flex flex-wrap items-end gap-3 border-b border-line p-3">
   <label className="flex flex-col gap-1 text-xs text-muted">Stock, company, investor or person
    <input value={q} onChange={e=>setQ(e.target.value)} placeholder="e.g. RELIANCE, Goldman, promoter name" className="w-72 rounded border border-line bg-transparent px-3 py-2 text-sm text-ink" aria-label="Search filings"/></label>
   {tab==="deals"&&<label className="flex flex-col gap-1 text-xs text-muted">Deal type
    <select value={kind} onChange={e=>setKind(e.target.value)} className="rounded border border-line bg-transparent px-3 py-2 text-sm text-ink"><option value="ALL">All</option><option value="BULK">Bulk</option><option value="BLOCK">Block</option><option value="SHORT">Short selling</option></select></label>}
   {(tab==="deals"||tab==="pit")&&<label className="flex flex-col gap-1 text-xs text-muted">Minimum value
    <select value={minCr} onChange={e=>setMinCr(Number(e.target.value))} className="rounded border border-line bg-transparent px-3 py-2 text-sm text-ink"><option value={0}>Any</option><option value={1}>₹1 Cr+</option><option value={10}>₹10 Cr+</option><option value={50}>₹50 Cr+</option><option value={100}>₹100 Cr+</option></select></label>}
   <p className="ml-auto text-xs text-muted">{data?`${rows.length.toLocaleString("en-IN")} shown`:""}{meta?.at?` · NSE checked ${new Date(meta.at).toLocaleString("en-IN",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",timeZone:"Asia/Kolkata"})} IST`:""}</p>
  </div>
  {err&&<p className="p-4 text-sm text-rose-400" role="alert">{err}</p>}
  {!data&&!err&&<p className="p-4 text-sm text-muted">Loading filings…</p>}
  {data&&<div className="max-h-[70vh] overflow-auto">
   {tab==="deals"&&<table className="w-full"><thead className="sticky top-0 bg-surface"><tr><th className={th}>Date</th><th className={th}>Stock</th><th className={th}>Client</th><th className={th}>Side</th><th className={th}>Type</th><th className={th+" text-right"}>Quantity</th><th className={th+" text-right"}>Avg price</th><th className={th+" text-right"}>Value</th></tr></thead>
    <tbody>{rows.slice(0,600).map((r,i)=><tr key={i} className="border-t border-line/60"><td className={td+" font-mono"}>{day(r.date)}</td><td className={td}><button onClick={()=>setQ(r.symbol)} className="font-mono text-amber">{r.symbol}</button><div className="text-xs text-muted">{r.company}</div></td><td className={td}>{r.client}</td><td className={td}><Side s={r.side}/></td><td className={td+" font-mono text-xs"}>{r.kind}</td><td className={td+" text-right font-mono"}>{n2(r.qty,0)}</td><td className={td+" text-right font-mono"}>{r.price?"₹"+n2(r.price):"—"}</td><td className={td+" text-right font-mono"}>{crore(r.valueCr)}</td></tr>)}</tbody></table>}
   {tab==="holders"&&<>
    {holders?.note&&!rows.length&&<p className="p-4 text-sm text-muted">{holders.note}</p>}
    {holders?.loading&&<p className="px-4 pt-3 text-xs text-muted">Searching filings…</p>}
    {rows.length>0&&<table className="w-full"><thead className="sticky top-0 bg-surface"><tr><th className={th}>As of</th><th className={th}>Stock</th><th className={th}>Holder</th><th className={th}>Category</th><th className={th+" text-right"}>Shares</th><th className={th+" text-right"}>Holding</th>{!holders?.bySymbol&&<th className={th+" text-right"}>Previous</th>}<th className={th}>Source</th></tr></thead>
    <tbody>{rows.slice(0,600).map((r,i)=><tr key={i} className="border-t border-line/60"><td className={td+" font-mono whitespace-nowrap"}>{day(String(r.quarter).slice(0,10))}</td><td className={td}><button onClick={()=>setQ(r.symbol)} className="font-mono text-amber">{r.symbol}</button><div className="text-xs text-muted">{r.company}</div></td><td className={td}><button onClick={()=>setQ(r.name)} className="text-left hover:text-amber">{r.name}</button>{r.promoter&&<span className="ml-1 text-xs text-muted">(promoter group)</span>}</td><td className={td+" text-xs text-muted"}>{r.category}</td><td className={td+" text-right font-mono"}>{n2(r.shares,0)}</td><td className={td+" text-right font-mono"}>{r.pct!==null?n2(r.pct)+"%":"—"}</td>{!holders?.bySymbol&&<td className={td+" text-right font-mono text-xs"}>{r.prev_pct!==null&&r.prev_pct!==undefined?n2(r.prev_pct)+"%":"—"}</td>}<td className={td}><Src href={r.filing}/></td></tr>)}</tbody></table>}
    <p className="border-t border-line p-3 text-xs text-muted">Named holders as filed in each company's quarterly shareholding pattern: promoter-group members and public holders above 1%. Searching a symbol shows its last two quarters; searching a name shows every stock where that name appears.</p>
   </>}
   {tab==="sast"&&<table className="w-full"><thead className="sticky top-0 bg-surface"><tr><th className={th}>Filed</th><th className={th}>Stock</th><th className={th}>Acquirer / seller</th><th className={th}>Side</th><th className={th+" text-right"}>Change</th><th className={th+" text-right"}>Holding after</th><th className={th}>Mode</th><th className={th}>Source</th></tr></thead>
    <tbody>{rows.slice(0,600).map((r,i)=><tr key={i} className="border-t border-line/60"><td className={td+" font-mono"}>{day(r.filed)}</td><td className={td}><button onClick={()=>setQ(r.symbol)} className="font-mono text-amber">{r.symbol}</button><div className="text-xs text-muted">{r.company}</div></td><td className={td}>{r.acquirer}{r.promoter&&<span className="ml-1 text-xs text-muted">(promoter)</span>}</td><td className={td}><Side s={r.side}/></td><td className={td+" text-right font-mono"}>{r.changePct!==null?n2(r.changePct)+"%":"—"}<div className="text-xs text-muted">{r.shares?n2(r.shares,0)+" sh":""}</div></td><td className={td+" text-right font-mono"}>{r.afterPct!==null?n2(r.afterPct)+"%":"—"}</td><td className={td+" text-xs"}>{r.mode||"—"}<div className="text-muted">{r.from?day(r.from):""}</div></td><td className={td}><Src href={r.filing}/></td></tr>)}</tbody></table>}
   {tab==="pit"&&<table className="w-full"><thead className="sticky top-0 bg-surface"><tr><th className={th}>Filed</th><th className={th}>Stock</th><th className={th}>Person</th><th className={th}>Side</th><th className={th+" text-right"}>Shares</th><th className={th+" text-right"}>Value</th><th className={th+" text-right"}>Avg price</th><th className={th+" text-right"}>Holding</th><th className={th}>Source</th></tr></thead>
    <tbody>{rows.slice(0,600).map((r,i)=><tr key={i} className="border-t border-line/60"><td className={td+" font-mono"}>{day(r.filed)}<div className="text-xs text-muted">{r.from&&r.from!==r.filed?"traded "+day(r.from):""}</div></td><td className={td}><button onClick={()=>setQ(r.symbol)} className="font-mono text-amber">{r.symbol}</button></td><td className={td}>{r.person}<div className="text-xs text-muted">{r.category}{r.mode?" · "+r.mode:""}</div></td><td className={td}><Side s={r.side}/></td><td className={td+" text-right font-mono"}>{n2(r.shares,0)}</td><td className={td+" text-right font-mono"}>{crore(r.valueCr)}</td><td className={td+" text-right font-mono"}>{r.avgPrice?"₹"+n2(r.avgPrice):"—"}</td><td className={td+" text-right font-mono text-xs"}>{r.beforePct!==null?n2(r.beforePct,3)+"%":"—"} → {r.afterPct!==null?n2(r.afterPct,3)+"%":"—"}</td><td className={td}><Src href={r.filing}/></td></tr>)}</tbody></table>}
   {tab==="meets"&&<table className="w-full"><thead className="sticky top-0 bg-surface"><tr><th className={th}>Filed</th><th className={th}>Stock</th><th className={th}>Notice</th><th className={th}>Source</th></tr></thead>
    <tbody>{rows.slice(0,600).map((r,i)=><tr key={i} className="border-t border-line/60"><td className={td+" font-mono whitespace-nowrap"}>{day(r.date)}</td><td className={td}><button onClick={()=>setQ(r.symbol)} className="font-mono text-amber">{r.symbol}</button><div className="text-xs text-muted">{r.company}</div></td><td className={td+" text-muted"}>{r.text}</td><td className={td}><Src href={r.filing}/></td></tr>)}</tbody></table>}
   {rows.length===0&&tab!=="holders"&&<p className="p-4 text-sm text-muted">No filings match. Bulk and block deals build up from the day this tracker started; insider filings are added in batches after each refresh.</p>}
   {rows.length>600&&<p className="p-3 text-xs text-muted">Showing the first 600. Narrow the search to see more.</p>}
  </div>}
  {meta?.pit?.backlog>0&&tab==="pit"&&<p className="border-t border-line p-3 text-xs text-muted">{meta.pit.backlog.toLocaleString("en-IN")} older insider filings are still being read and will appear over the next refreshes.</p>}
 </div>;
}
