"use client";
import {useEffect,useMemo,useState} from "react";

// "Know your data" + stock screener for AHQ Quant Lab. One row per stock for the chosen date, every field
// computed point in time on the simulator. Filters run in the browser so changing them is instant.
const API="/api/lab";
const field="bg-ink border border-line rounded px-2.5 py-2 text-sm text-body outline-none focus:border-amber/60";
const chip=on=>`rounded-full border px-3 py-1 text-xs ${on?"border-amber/60 bg-amber/15 text-amber":"border-line text-muted hover:text-body"}`;
const GROUPS=["Stock","Price","Liquidity","Volatility","Options","Fundamentals","News"];
const DEFAULT_GROUPS=["Stock","Price","Liquidity","Options"];
const PAGE=100;

// Presets: one click to a common starting universe. Each is a list of [column, op, value].
const PRESETS=[
  {name:"High gamma",tip:"F&O stocks where option hedging is big next to daily trading (gamma ≥ 50% of ADV)",f:[["fno","is",true],["gamma_vs_adv",">=",50]]},
  {name:"Negative dealer gamma",tip:"F&O stocks where hedging may amplify moves",f:[["fno","is",true],["net_gex_cr","<=",0]]},
  {name:"High ADV",tip:"Very liquid: ADV 20d ≥ Rs 500 cr",f:[["adv20_cr",">=",500]]},
  {name:"Low ADV",tip:"Thinly traded: ADV 20d ≤ Rs 5 cr",f:[["adv20_cr","<=",5]]},
  {name:"Liquidity rising",tip:"ADV 20d at least 1.5x its 6-month average",f:[["adv_trend",">=",1.5],["adv20_cr",">=",10]]},
  {name:"Options rich",tip:"Implied vol ≥ 1.3x realised vol",f:[["fno","is",true],["iv_rv",">=",1.3]]},
  {name:"Options cheap",tip:"Implied vol ≤ 0.8x realised vol",f:[["fno","is",true],["iv_rv","<=",0.8]]},
  {name:"Near 52w high",tip:"Within 3% of the 52-week high",f:[["from_52w_high",">=",-3],["adv20_cr",">=",10]]},
  {name:"Strong momentum",tip:"Up 30%+ in 6 months and above the 200-day average",f:[["ret_6m",">=",30],["vs_200dma",">=",0],["adv20_cr",">=",10]]},
  {name:"Value + quality",tip:"P/E ≤ 15 and ROE ≥ 15%",f:[["pe","<=",15],["roe",">=",15]]},
  {name:"Growth",tip:"Sales and profit both up 20%+ a year",f:[["sales_growth",">=",20],["profit_growth",">=",20]]},
  {name:"Low volatility",tip:"60-day realised vol ≤ 20% a year",f:[["rv60","<=",20],["adv20_cr",">=",10]]},
  {name:"High beta",tip:"Beta to Nifty ≥ 1.3",f:[["beta_1y",">=",1.3],["adv20_cr",">=",10]]},
  {name:"Results just out",tip:"Quarterly result in the last 7 days",f:[["days_since_result","<=",7]]},
];

function fmt(v,c){
  if(v===null||v===undefined||v==="")return "";
  if(typeof v==="boolean")return v?"Yes":"";
  if(typeof v!=="number")return String(v);
  const u=c?.unit||"";
  if(u.startsWith("%")||u==="% of mcap"||u==="% / yr"||c?.key==="gamma_vs_adv"||c?.key==="iv_pctile")return v.toFixed(1)+"%";
  if(u==="Rs cr"||u==="Rs cr per 1%")return Math.abs(v)>=100?Math.round(v).toLocaleString("en-IN"):v.toFixed(1);
  if(u==="shares")return Math.round(v).toLocaleString("en-IN");
  if(u==="Rs")return v.toLocaleString("en-IN",{maximumFractionDigits:2});
  if(Number.isInteger(v))return String(v);
  return Math.abs(v)>=100?Math.round(v).toLocaleString("en-IN"):v.toFixed(2);
}
const median=a=>{const b=a.filter(x=>typeof x==="number").sort((x,y)=>x-y);if(!b.length)return null;const m=b.length>>1;return b.length%2?b[m]:(b[m-1]+b[m])/2};

function pass(row,[k,op,v,v2]){
  const x=row[k];
  if(op==="is")return x===v;
  if(op==="has")return String(x??"").toLowerCase().includes(String(v).toLowerCase());
  if(typeof x!=="number")return false;
  const a=parseFloat(v),b=parseFloat(v2);
  if(op===">=")return Number.isNaN(a)||x>=a;
  if(op==="<=")return Number.isNaN(a)||x<=a;
  if(op==="between")return (Number.isNaN(a)||x>=a)&&(Number.isNaN(b)||x<=b);
  return true;
}

export default function Screener({call,onUse}){
  const [catalog,setCatalog]=useState(null);
  const [showCat,setShowCat]=useState(true);
  const [data,setData]=useState(null);
  const [asof,setAsof]=useState("");
  const [loading,setLoading]=useState(false);
  const [err,setErr]=useState("");
  const [q,setQ]=useState("");
  const [sectors,setSectors]=useState([]);
  const [sizes,setSizes]=useState([]);
  const [fnoOnly,setFnoOnly]=useState(false);
  const [btOnly,setBtOnly]=useState(false);
  const [filters,setFilters]=useState([]);
  const [preset,setPreset]=useState("");
  const [groups,setGroups]=useState(DEFAULT_GROUPS);
  const [sort,setSort]=useState({k:"mcap_cr",d:-1});
  const [page,setPage]=useState(0);
  const [view,setView]=useState("stocks");
  const [busy,setBusy]=useState("");

  async function load(d=""){
    setLoading(true);setErr("");
    try{
      const j=await call(`api/screener${d?`?asof=${d}`:""}`);
      setData(j);setAsof(j.asof);setPage(0);
    }catch(e){setErr(e.message)}
    setLoading(false);
  }
  useEffect(()=>{
    call("api/catalog").then(j=>setCatalog(j.datasets)).catch(()=>{});
    load();
  },[]);

  const cols=data?.columns||[];
  const colMap=useMemo(()=>Object.fromEntries(cols.map(c=>[c.key,c])),[cols]);
  const numCols=cols.filter(c=>!["sym","sector","size","fno","backtestable"].includes(c.key));
  const sectorList=useMemo(()=>{
    const m={};(data?.rows||[]).forEach(r=>{m[r.sector]=(m[r.sector]||0)+1});
    return Object.entries(m).sort((a,b)=>b[1]-a[1]);
  },[data]);

  const rows=useMemo(()=>{
    let r=data?.rows||[];
    const s=q.trim().toUpperCase();
    if(s)r=r.filter(x=>x.sym.includes(s));
    if(sectors.length)r=r.filter(x=>sectors.includes(x.sector));
    if(sizes.length)r=r.filter(x=>sizes.includes(x.size));
    if(fnoOnly)r=r.filter(x=>x.fno);
    if(btOnly)r=r.filter(x=>x.backtestable);
    const all=[...(PRESETS.find(p=>p.name===preset)?.f||[]),...filters];
    if(all.length)r=r.filter(x=>all.every(f=>pass(x,f)));
    const {k,d}=sort;
    return [...r].sort((a,b)=>{
      const x=a[k],y=b[k];
      if(x==null&&y==null)return 0;if(x==null)return 1;if(y==null)return -1;
      return (typeof x==="number"?x-y:String(x).localeCompare(String(y)))*d;
    });
  },[data,q,sectors,sizes,fnoOnly,btOnly,filters,preset,sort]);

  const shown=cols.filter(c=>c.key==="sym"||groups.includes(c.group));
  const pageRows=rows.slice(page*PAGE,(page+1)*PAGE);
  const pages=Math.max(1,Math.ceil(rows.length/PAGE));

  const bySector=useMemo(()=>{
    const g={};rows.forEach(r=>{(g[r.sector]??=[]).push(r)});
    return Object.entries(g).map(([s,a])=>({sector:s,n:a.length,fno:a.filter(x=>x.fno).length,
      mcap:a.reduce((t,x)=>t+(x.mcap_cr||0),0),adv:a.reduce((t,x)=>t+(x.adv20_cr||0),0),
      r1m:median(a.map(x=>x.ret_1m)),r3m:median(a.map(x=>x.ret_3m)),r12m:median(a.map(x=>x.ret_12m)),
      rv:median(a.map(x=>x.rv20)),pe:median(a.map(x=>x.pe)),gamma:a.reduce((t,x)=>t+(x.gamma_cr||0),0)}))
      .sort((a,b)=>b.mcap-a.mcap);
  },[rows]);

  function toggle(list,set,v){set(list.includes(v)?list.filter(x=>x!==v):[...list,v]);setPage(0)}
  function addFilter(){const c=numCols[0];if(c)setFilters(f=>[...f,[c.key,">=","",""]])}
  function setF(i,j,v){setFilters(f=>f.map((x,n)=>n===i?x.map((y,m)=>m===j?v:y):x));setPage(0)}
  function reset(){setQ("");setSectors([]);setSizes([]);setFnoOnly(false);setBtOnly(false);setFilters([]);setPreset("");setPage(0)}

  function csv(){
    const keys=shown.map(c=>c.key);
    const esc=v=>{const s=v==null?"":String(v);return /[",\n]/.test(s)?`"${s.replace(/"/g,'""')}"`:s};
    const text=[shown.map(c=>c.unit?`${c.label} (${c.unit})`:c.label).map(esc).join(","),...rows.map(r=>keys.map(k=>esc(r[k])).join(","))].join("\n");
    const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type:"text/csv"}));a.download=`AHQ_screen_${asof}.csv`;a.click();URL.revokeObjectURL(a.href);
  }
  async function excel(){
    setBusy("excel");
    try{
      const r=await fetch(`${API}/api/screener_export`,{method:"POST",headers:{"content-type":"application/json"},
        body:JSON.stringify({asof,symbols:rows.map(r=>r.sym),columns:shown.map(c=>c.key)})});
      if(!r.ok)throw Error((await r.json().catch(()=>({}))).detail||"Export failed");
      const a=document.createElement("a");a.href=URL.createObjectURL(await r.blob());a.download=`AHQ_screen_${asof}.xlsx`;a.click();URL.revokeObjectURL(a.href);
    }catch(e){setErr(e.message)}
    setBusy("");
  }
  const testable=rows.filter(r=>r.backtestable).map(r=>r.sym);
  const label=preset||(sectors.length===1?sectors[0]:"")||"Screener list";

  return <div className="space-y-6">
    <section className="card p-5">
      <button className="flex w-full items-center justify-between text-left" onClick={()=>setShowCat(s=>!s)}>
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">Know your data: what the lab holds</h2>
        <span className="text-xs text-muted">{showCat?"Hide":"Show"}</span>
      </button>
      {showCat&&(catalog?<div className="mt-3 overflow-x-auto"><table className="w-full text-sm">
        <thead><tr className="border-b border-line text-left text-xs text-muted"><th className="py-2 pr-3">Dataset</th><th className="pr-3">What's in it</th><th className="pr-3 text-right">Stocks</th><th className="pr-3">From</th><th className="pr-3">To</th><th>Used for</th></tr></thead>
        <tbody>{catalog.map(d=><tr key={d.dataset} className="border-b border-line/60 align-top">
          <td className="py-2 pr-3 font-semibold text-body">{d.dataset}</td><td className="pr-3 text-muted">{d.what}</td>
          <td className="pr-3 text-right">{d.symbols?.toLocaleString("en-IN")}</td><td className="pr-3 whitespace-nowrap">{d.start}</td>
          <td className="pr-3 whitespace-nowrap">{d.end}</td><td className="text-muted">{d.used_for}</td>
        </tr>)}</tbody></table>
        <p className="mt-2 text-xs text-muted">Everything is point in time: a field shows only what was known at that day's close. Results and announcements count from the moment they were published.</p>
      </div>:<p className="mt-3 text-sm text-muted">Loading…</p>)}
    </section>

    <section className="card p-5">
      <div className="flex flex-wrap items-end gap-3">
        <div><label className="block text-xs text-muted">As of</label>
          <input type="date" className={field+" mt-1"} value={asof} min={data?.first} max={data?.last} onChange={e=>setAsof(e.target.value)}/></div>
        <button className="rounded border border-line px-3 py-2 text-sm text-body hover:border-amber/60 disabled:opacity-50" disabled={loading} onClick={()=>load(asof)}>{loading?"Loading…":"Load date"}</button>
        <div className="min-w-[180px] flex-1"><label className="block text-xs text-muted">Search symbol</label>
          <input className={field+" mt-1 w-full"} value={q} onChange={e=>{setQ(e.target.value);setPage(0)}} placeholder="Type a symbol"/></div>
        <label className="flex items-center gap-2 text-xs text-muted"><input type="checkbox" checked={fnoOnly} onChange={e=>{setFnoOnly(e.target.checked);setPage(0)}}/>F&amp;O only</label>
        <label className="flex items-center gap-2 text-xs text-muted" title="Stocks the backtest engine can trade (Nifty 500 + ETFs)"><input type="checkbox" checked={btOnly} onChange={e=>{setBtOnly(e.target.checked);setPage(0)}}/>Backtestable only</label>
        <button className="text-xs text-muted underline" onClick={reset}>Clear all filters</button>
      </div>
      {err&&<p className="mt-3 text-sm text-loss">{err}</p>}

      <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-muted">Quick screens</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {PRESETS.map(p=><button key={p.name} title={p.tip} className={chip(preset===p.name)} onClick={()=>{setPreset(preset===p.name?"":p.name);setPage(0)}}>{p.name}</button>)}
      </div>

      <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-muted">Size</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {["Large","Mid","Small","Micro"].map(s=><button key={s} className={chip(sizes.includes(s))} onClick={()=>toggle(sizes,setSizes,s)}>{s}</button>)}
      </div>

      <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-muted">Sectors</p>
      <div className="mt-2 flex max-h-28 flex-wrap gap-2 overflow-y-auto">
        {sectorList.map(([s,n])=><button key={s} className={chip(sectors.includes(s))} onClick={()=>toggle(sectors,setSectors,s)}>{s} <span className="opacity-60">{n}</span></button>)}
      </div>

      <div className="mt-4 flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">Your filters</p>
        <button className="text-xs font-semibold text-amber" onClick={addFilter}>+ Add filter</button>
      </div>
      {filters.length===0&&<p className="mt-1 text-xs text-muted">Add a filter on any column, e.g. ADV 20d ≥ 50, gamma / ADV ≥ 30, P/E ≤ 20.</p>}
      {filters.map(([k,op,v,v2],i)=><div key={i} className="mt-2 flex flex-wrap items-center gap-2">
        <select className={field} value={k} onChange={e=>setF(i,0,e.target.value)}>
          {GROUPS.map(g=><optgroup key={g} label={g}>{numCols.filter(c=>c.group===g).map(c=><option key={c.key} value={c.key}>{c.label}{c.unit?` (${c.unit})`:""}</option>)}</optgroup>)}
        </select>
        <select className={field} value={op} onChange={e=>setF(i,1,e.target.value)}><option value=">=">at least</option><option value="<=">at most</option><option value="between">between</option></select>
        <input className={field+" w-28"} type="number" value={v} onChange={e=>setF(i,2,e.target.value)} placeholder="value"/>
        {op==="between"&&<input className={field+" w-28"} type="number" value={v2} onChange={e=>setF(i,3,e.target.value)} placeholder="and"/>}
        <span className="text-xs text-muted">{colMap[k]?.help}</span>
        <button className="ml-auto text-xs text-loss" onClick={()=>setFilters(f=>f.filter((_,n)=>n!==i))}>remove</button>
      </div>)}
    </section>

    <section className="card p-5">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-body"><b>{rows.length.toLocaleString("en-IN")}</b> of {(data?.rows||[]).length.toLocaleString("en-IN")} stocks · as of {asof}{testable.length!==rows.length?` · ${testable.length} backtestable`:""}</p>
        <div className="ml-auto flex gap-2">
          <button className={chip(view==="stocks")} onClick={()=>setView("stocks")}>Stocks</button>
          <button className={chip(view==="sectors")} onClick={()=>setView("sectors")}>By sector</button>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="btn-primary !py-2 disabled:opacity-50" disabled={!testable.length} onClick={()=>onUse(testable,label,"ahq",asof)} title="Run an AHQ strategy on these stocks">Backtest these {testable.length} stocks</button>
        <button className="rounded border border-amber/60 px-3 py-2 text-sm font-semibold text-amber disabled:opacity-50" disabled={!testable.length} onClick={()=>onUse(testable,label,"script",asof)}>Use in my script</button>
        <button className="rounded border border-line px-3 py-2 text-sm text-body hover:border-amber/60 disabled:opacity-50" disabled={busy==="excel"||!rows.length} onClick={excel}>{busy==="excel"?"Preparing…":"Download Excel"}</button>
        <button className="rounded border border-line px-3 py-2 text-sm text-body hover:border-amber/60 disabled:opacity-50" disabled={!rows.length} onClick={csv}>Download CSV</button>
      </div>

      {view==="stocks"&&<>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted">Columns:</span>
          {GROUPS.map(g=><button key={g} className={chip(groups.includes(g))} onClick={()=>toggle(groups,setGroups,g)}>{g}</button>)}
        </div>
        <div className="mt-3 max-h-[640px] overflow-auto rounded border border-line">
          <table className="w-full text-xs">
            <thead className="sticky top-0 z-10 bg-surface"><tr className="border-b border-line text-left text-muted">
              {shown.map(c=><th key={c.key} title={c.help} onClick={()=>setSort(s=>({k:c.key,d:s.k===c.key?-s.d:-1}))}
                className={`cursor-pointer whitespace-nowrap px-2 py-2 hover:text-body ${c.key==="sym"?"sticky left-0 z-10 border-r border-line bg-surface":""} ${["sym","sector","size"].includes(c.key)?"":"text-right"}`}>
                {c.label}{c.unit?<span className="block text-[10px] font-normal opacity-70">{c.unit}</span>:null}{sort.k===c.key?(sort.d<0?" ↓":" ↑"):""}
              </th>)}
            </tr></thead>
            <tbody>{pageRows.map(r=><tr key={r.sym} className="border-b border-line/50 hover:bg-amber/5">
              {shown.map(c=>{const v=r[c.key];const neg=typeof v==="number"&&v<0&&(c.unit?.startsWith("%")||c.key.startsWith("net_"));
                return <td key={c.key} className={`whitespace-nowrap px-2 py-1.5 ${c.key==="sym"?"sticky left-0 z-[1] border-r border-line bg-surface font-semibold text-body":""} ${["sym","sector","size"].includes(c.key)?"":"text-right"} ${neg?"text-loss":""}`}>{fmt(v,c)}</td>})}
            </tr>)}</tbody>
          </table>
        </div>
        {pages>1&&<div className="mt-3 flex items-center gap-3 text-xs text-muted">
          <button disabled={page===0} className="disabled:opacity-40" onClick={()=>setPage(p=>p-1)}>← Prev</button>
          <span>Page {page+1} of {pages}</span>
          <button disabled={page>=pages-1} className="disabled:opacity-40" onClick={()=>setPage(p=>p+1)}>Next →</button>
        </div>}
      </>}

      {view==="sectors"&&<div className="mt-4 overflow-x-auto"><table className="w-full text-xs">
        <thead><tr className="border-b border-line text-left text-muted">
          <th className="py-2 pr-3">Sector</th><th className="pr-3 text-right">Stocks</th><th className="pr-3 text-right">F&amp;O</th><th className="pr-3 text-right">Market cap (Rs cr)</th>
          <th className="pr-3 text-right">ADV 20d (Rs cr)</th><th className="pr-3 text-right">Median 1m</th><th className="pr-3 text-right">Median 3m</th><th className="pr-3 text-right">Median 12m</th>
          <th className="pr-3 text-right">Median vol</th><th className="pr-3 text-right">Median P/E</th><th className="text-right">Gamma (Rs cr / 1%)</th>
        </tr></thead>
        <tbody>{bySector.map(s=><tr key={s.sector} className="cursor-pointer border-b border-line/50 hover:bg-amber/5" onClick={()=>{setSectors([s.sector]);setView("stocks");setPage(0)}}>
          <td className="py-1.5 pr-3 font-semibold text-body">{s.sector}</td><td className="pr-3 text-right">{s.n}</td><td className="pr-3 text-right">{s.fno||""}</td>
          <td className="pr-3 text-right">{Math.round(s.mcap).toLocaleString("en-IN")}</td><td className="pr-3 text-right">{Math.round(s.adv).toLocaleString("en-IN")}</td>
          {[s.r1m,s.r3m,s.r12m].map((x,i)=><td key={i} className={`pr-3 text-right ${x<0?"text-loss":"text-gain"}`}>{x==null?"":x.toFixed(1)+"%"}</td>)}
          <td className="pr-3 text-right">{s.rv==null?"":s.rv.toFixed(1)+"%"}</td><td className="pr-3 text-right">{s.pe==null?"":s.pe.toFixed(1)}</td>
          <td className="text-right">{s.gamma?Math.round(s.gamma).toLocaleString("en-IN"):""}</td>
        </tr>)}</tbody>
      </table><p className="mt-2 text-xs text-muted">Click a sector to see its stocks. Totals and medians use the stocks matching your filters.</p></div>}
    </section>
  </div>;
}
