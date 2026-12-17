"use client";
import {useEffect,useRef,useState} from "react";
import Screener from "./Screener";

const API="/api/lab";
const field="w-full bg-ink border border-line rounded px-2.5 py-2 text-sm text-body outline-none focus:border-amber/60";
const pct=x=>x==null||Number.isNaN(+x)?"":(x*100).toFixed(1)+"%";
const num=x=>x==null||Number.isNaN(+x)?"":(+x).toFixed(2);
const MAIN=["cagr","sharpe","mdd","trades","pf","win_days","passes"];
const DRAFT_KEY="ahq-lab-script-draft";

const BLANK=`"""My strategy: one line on the idea."""
from ahq import OvernightStrategy, Param


class MyStrategy(OvernightStrategy):
    name = 'My strategy'
    family = 'my_strategy'
    description = 'What it does, in plain words.'
    entry_rule = 'When we buy.'
    exit_rule = 'When we sell.'
    risk_note = 'What can go wrong.'
    universe = 'ETF_PSU'              # or ETF_SMALLMID, ETF_SECTOR, ETF_ALL, FO, or a list of symbols
    cost_model = 'etf_btst'           # etf_btst, delivery, delivery_small, futures
    params = dict(
        theta=Param(0.6, [0.5, 0.6, 0.7], 'close-strength threshold'),
    )

    def signal(self, d, p):
        # d has one row per symbol per day with what is known at 15:25:
        # sym, date, open, h25, l25, c25, c0920, c0945, prev_close, prev_turnover
        theta = (d.c25 - d.l25) / (d.h25 - d.l25)
        return (theta > p.theta).fillna(False)
`;

async function call(path,opt){
  const r=await fetch(`${API}/${path}`,{cache:"no-store",...opt});
  const j=await r.json().catch(()=>({}));
  if(!r.ok)throw Error(j.detail||j.error||`Error ${r.status}`);
  return j;
}
const post=(path,body)=>call(path,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});

function Params({params,vals,setVals,grid,setGrid}){
  return Object.entries(params||{}).map(([k,p])=><div key={k} className="mt-4 border-t border-line pt-3">
    <label className="block text-xs text-muted">{k}</label>
    <input className={field+" mt-1"} list={`dl-${k}`} value={vals[k]??""} onChange={e=>setVals(v=>({...v,[k]:e.target.value}))}/>
    {p.grid&&<datalist id={`dl-${k}`}>{p.grid.map(g=><option key={String(g)} value={String(g)}/>)}</datalist>}
    {p.help&&<p className="mt-1 text-xs text-muted">{p.help}</p>}
    {p.grid&&<label className="mt-1 flex items-center gap-2 text-xs text-muted">
      <input type="checkbox" checked={grid.includes(k)} onChange={e=>setGrid(g=>e.target.checked?[...g,k]:g.filter(x=>x!==k))}/>
      test all values: {p.grid.join(", ")}
    </label>}
  </div>);
}

export default function LabClient({email,expiresAt}){
  const [status,setStatus]=useState("Connecting to the simulator…");
  const [ready,setReady]=useState(false);
  const [tab,setTab]=useState("data");
  const [uni,setUni]=useState(null);   // {syms,label} from the screener
  const [strats,setStrats]=useState({});
  const [sel,setSel]=useState("");
  const [vals,setVals]=useState({});
  const [grid,setGrid]=useState([]);
  const [start,setStart]=useState("2024-12-01");
  const [end,setEnd]=useState("");
  const [capital,setCapital]=useState(500000);
  const [job,setJob]=useState(null);
  const [err,setErr]=useState("");
  const [hist,setHist]=useState([]);
  const [code,setCode]=useState(BLANK);
  const [check,setCheck]=useState(null);
  const [cVals,setCVals]=useState({});
  const [cGrid,setCGrid]=useState([]);
  const [guide,setGuide]=useState("");
  const timer=useRef(null);
  const fileRef=useRef(null);

  useEffect(()=>{
    try{const d=localStorage.getItem(DRAFT_KEY);if(d)setCode(d)}catch{}
    let stop=false;
    async function health(){
      try{
        const h=await call("health");
        if(stop)return;
        setReady(!!h.ready);
        setStatus(h.ready?"Ready":`${h.msg}${h.files_total?` (${h.files}/${h.files_total})`:""}`);
        if(!h.ready)setTimeout(health,4000);
        else{
          const s=await call("api/strategies");setStrats(s);
          const first=Object.keys(s)[0];if(first)pick(first,s);
          loadHistory();
        }
      }catch(e){if(!stop){setStatus(e.message);setTimeout(health,6000)}}
    }
    health();
    return()=>{stop=true;clearTimeout(timer.current)};
  },[]);
  useEffect(()=>{try{localStorage.setItem(DRAFT_KEY,code)}catch{}},[code]);

  function pick(k,s=strats){
    setSel(k);setGrid([]);
    setVals(Object.fromEntries(Object.entries(s[k]?.params||{}).map(([p,v])=>[p,String(v.default)])));
  }
  async function loadHistory(){try{setHist(await call("api/history"))}catch{}}
  const running=job&&(job.status==="queued"||job.status==="running");

  async function runAhq(){
    setErr("");setJob(null);
    const s=strats[sel];if(!s)return;
    const params={};
    for(const [k,v] of Object.entries(vals))if(v!==String(s.params[k].default))params[k]=v;
    try{poll((await post("api/run",{strategy:sel,params,grid,start,end,capital,universe:uni?.syms})).job)}catch(e){setErr(e.message)}
  }
  async function checkScript(){
    setErr("");setCheck(null);
    try{
      const c=await post("api/check_custom",{code});
      setCheck(c);
      if(c.ok){setCVals(Object.fromEntries(Object.entries(c.params||{}).map(([k,v])=>[k,String(v.default)])));setCGrid([])}
      return c;
    }catch(e){setErr(e.message);return null}
  }
  async function runScript(){
    setErr("");setJob(null);
    const c=check?.ok?check:await checkScript();
    if(!c?.ok)return;
    const params={};
    for(const [k,v] of Object.entries(cVals))if(v!==String(c.params[k]?.default))params[k]=v;
    try{poll((await post("api/run_custom",{code,name:c.name,params,grid:cGrid,start,end,capital,universe:uni?.syms})).job)}catch(e){setErr(e.message)}
  }
  async function poll(id){
    try{
      const j=await call(`api/job/${id}`);setJob(j);
      if(j.status==="queued"||j.status==="running")timer.current=setTimeout(()=>poll(id),j.status==="queued"?3000:2000);
      else loadHistory();
    }catch(e){setErr(e.message)}
  }
  async function loadTemplate(k){
    if(!k)return;
    if(k==="blank"){setCode(BLANK);setCheck(null);return}
    try{const t=await call(`api/source/${k}`);setCode(t.code);setCheck(null)}catch(e){setErr(e.message)}
  }
  function openFile(e){
    const f=e.target.files?.[0];if(!f)return;
    if(f.size>200000){setErr("That file is over 200 KB.");return}
    f.text().then(t=>{setCode(t);setCheck(null)});e.target.value="";
  }
  function saveFile(){
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([code],{type:"text/x-python"}));
    a.download=((check?.name||"my_strategy").toLowerCase().replace(/[^a-z0-9]+/g,"_")||"my_strategy")+".py";
    a.click();URL.revokeObjectURL(a.href);
  }
  async function showGuide(){
    if(guide){setGuide("");return}
    try{setGuide((await call("api/guide")).markdown||"")}catch(e){setErr(e.message)}
  }

  const s=strats[sel];
  const metrics=job?.metrics||[];
  const pcols=metrics.length?Object.keys(metrics[0]).filter(k=>!MAIN.includes(k)):[];
  const files=job?.files||[];
  function applyList(syms,label,where,asof){setUni({syms,label,asof});setTab(where);setJob(null);setErr("");window.scrollTo({top:0,behavior:"smooth"})}
  const uniBanner=uni&&<div className="mt-4 rounded border border-amber/50 bg-amber/10 p-3 text-xs text-body">
    <b>Universe: {uni.label}</b> · {uni.syms.length} stocks from the screener ({uni.syms.slice(0,8).join(", ")}{uni.syms.length>8?"…":""}).
    The strategy trades only these. <button className="ml-1 underline" onClick={()=>setUni(null)}>Use the strategy's own universe</button>
    <span className="mt-1 block text-muted">Careful: this list was picked with data up to {uni.asof}. Testing it on earlier dates uses hindsight (it already knows which stocks did well), so results look better than they would have been. Use it to explore; for a fair test, let the strategy pick stocks by its own rule each day.</span>
  </div>;
  const tabBtn=(k,label)=><button onClick={()=>setTab(k)}
    className={`rounded-md px-4 py-2 text-sm font-semibold ${tab===k?"bg-amber/15 text-amber border border-amber/50":"text-muted border border-line hover:text-body"}`}>{label}</button>;
  const dates=<>
    <div className="mt-4 grid grid-cols-2 gap-2">
      <div><label className="block text-xs text-muted">Start</label><input type="date" className={field+" mt-1"} value={start} onChange={e=>setStart(e.target.value)}/></div>
      <div><label className="block text-xs text-muted">End (blank = latest)</label><input type="date" className={field+" mt-1"} value={end} onChange={e=>setEnd(e.target.value)}/></div>
    </div>
    <label className="mt-4 block text-xs text-muted">Capital (Rs)</label>
    <input type="number" step="50000" className={field+" mt-1"} value={capital} onChange={e=>setCapital(e.target.value)}/>
  </>;

  return <main className="mx-auto max-w-6xl px-5 py-10">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber">AHQ Quant Lab</p>
        <h1 className="mt-2 text-3xl font-semibold text-body">Backtest lab</h1>
        <p className="mt-2 text-sm text-muted">Indian market data, last 2 years by default, all costs included. Signed in as {email}{expiresAt?` · access until ${String(expiresAt).slice(0,10)}`:""}.</p>
      </div>
      <span className={`rounded border px-2.5 py-1 text-xs ${ready?"border-gain/50 text-gain":"border-line text-muted"}`}>{status}</span>
    </div>

    <div className="mt-6 flex flex-wrap gap-2">{tabBtn("data","Data & screener")}{tabBtn("ahq","AHQ strategies")}{tabBtn("script","My Python script")}</div>

    {tab==="data"&&<div className="mt-6">{ready?<Screener call={call} onUse={applyList}/>:<p className="card p-5 text-sm text-muted">The data engine is starting ({status}). The screener appears when it shows Ready.</p>}</div>}

    {tab!=="data"&&

    <div className="mt-6 grid gap-6 lg:grid-cols-[380px_1fr]">
      {tab==="ahq"?<section className="card p-5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">Run an AHQ strategy</h2>
        {uniBanner}
        <label className="mt-4 block text-xs text-muted">Strategy</label>
        <select className={field+" mt-1"} value={sel} onChange={e=>pick(e.target.value)}>
          {Object.entries(strats).map(([k,v])=><option key={k} value={k}>{v.name}</option>)}
        </select>
        {s&&<Params params={s.params} vals={vals} setVals={setVals} grid={grid} setGrid={setGrid}/>}
        {dates}
        <button className="btn-primary mt-5 w-full disabled:opacity-50" disabled={!ready||running} onClick={runAhq}>Run backtest</button>
        <p className="mt-3 text-xs text-muted">One backtest runs at a time; others wait in a queue. Ticking "test all values" runs every combination.</p>
      </section>:
      <section className="card p-5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">Your script's settings</h2>
        {uniBanner}
        {!check&&<p className="mt-3 text-sm text-muted">Write or open a strategy on the right, then click Check script. Its parameters appear here.</p>}
        {check&&!check.ok&&<p className="mt-3 text-sm text-loss">Fix the error shown on the right, then check again.</p>}
        {check?.ok&&<>
          <p className="mt-3 text-sm text-body">{check.name} <span className="text-xs text-muted">({check.kind})</span></p>
          <Params params={check.params} vals={cVals} setVals={setCVals} grid={cGrid} setGrid={setCGrid}/>
        </>}
        {dates}
        <button className="btn-primary mt-5 w-full disabled:opacity-50" disabled={!ready||running} onClick={runScript}>Run my script</button>
        <p className="mt-3 text-xs text-muted">Your script runs in a locked sandbox with no keys or passwords, using the same data, costs and report engine as AHQ's own strategies.</p>
      </section>}

      <div className="min-w-0 space-y-6">
        {tab==="ahq"&&s&&<section className="card p-5 text-sm">
          <h2 className="text-base font-semibold text-body">{s.name}</h2>
          <p className="mt-2 text-muted">{s.description}</p>
          <p className="mt-2"><b className="text-body">Entry:</b> <span className="text-muted">{s.entry_rule}</span></p>
          <p className="mt-1"><b className="text-body">Exit:</b> <span className="text-muted">{s.exit_rule}</span></p>
          <p className="mt-1"><b className="text-body">Maximum risk:</b> <span className="text-muted">{s.risk_note}</span></p>
        </section>}

        {tab==="script"&&<section className="card p-5">
          <div className="flex flex-wrap items-center gap-2">
            <select className={field+" !w-auto"} defaultValue="" onChange={e=>{loadTemplate(e.target.value);e.target.value=""}}>
              <option value="" disabled>Start from a template…</option>
              <option value="blank">Blank overnight strategy</option>
              {Object.entries(strats).map(([k,v])=><option key={k} value={k}>{v.name}</option>)}
            </select>
            <button className="rounded border border-line px-3 py-2 text-sm text-body hover:border-amber/60" onClick={()=>fileRef.current?.click()}>Open .py file</button>
            <input ref={fileRef} type="file" accept=".py,text/x-python,text/plain" className="hidden" onChange={openFile}/>
            <button className="rounded border border-line px-3 py-2 text-sm text-body hover:border-amber/60" onClick={saveFile}>Download .py</button>
            <button className="rounded border border-line px-3 py-2 text-sm text-body hover:border-amber/60" onClick={showGuide}>{guide?"Hide guide":"How to write a strategy"}</button>
            <button className="btn-primary ml-auto !py-2 disabled:opacity-50" disabled={!ready} onClick={checkScript}>Check script</button>
          </div>
          {guide&&<pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap rounded bg-ink p-3 text-xs text-muted">{guide}</pre>}
          <textarea value={code} onChange={e=>{setCode(e.target.value);setCheck(null)}} spellCheck={false}
            className="mt-3 h-[460px] w-full resize-y rounded border border-line bg-ink p-3 font-mono text-[13px] leading-5 text-body outline-none focus:border-amber/60"/>
          {check&&!check.ok&&<pre className="mt-3 max-h-60 overflow-auto whitespace-pre-wrap rounded bg-ink p-3 text-xs text-loss">{check.error}</pre>}
          {check?.ok&&<p className="mt-2 text-xs text-gain">Script loads fine: {check.name}, {Object.keys(check.params||{}).length} parameters.</p>}
          <p className="mt-2 text-xs text-muted">Your draft is kept in this browser. Use Download .py to keep a copy.</p>
        </section>}

        <section className="card p-5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">Result</h2>
          {err&&<p className="mt-3 text-sm text-loss">{err}</p>}
          {!job&&!err&&<p className="mt-3 text-sm text-muted">Run a backtest to see results here.</p>}
          {job?.status==="queued"&&<p className="mt-3 text-sm text-muted">Waiting in queue ({job.ahead_in_queue} ahead)…</p>}
          {job?.status==="running"&&<p className="mt-3 text-sm text-muted">Running {job.strategy}…</p>}
          {job?.status==="failed"&&<pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap rounded bg-ink p-3 text-xs text-loss">{job.log}</pre>}
          {job?.dropped>0&&<p className="mt-2 text-xs text-muted">{job.dropped} stocks from your list are outside the backtest panel and were left out.</p>}
          {job?.status==="done"&&<>
            <div className="mt-3 flex flex-wrap gap-3">
              {files.includes("report.pdf")&&<a className="btn-primary !py-2" href={`${API}/runs/${job.id}/report.pdf`}>Download PDF report</a>}
              {files.includes("report.xlsx")&&<a className="rounded border border-amber/60 px-4 py-2 text-sm font-semibold text-amber" href={`${API}/runs/${job.id}/report.xlsx`}>Download Excel</a>}
              {files.filter(f=>f.endsWith(".csv")).map(f=><a key={f} className="self-center text-xs text-muted underline" href={`${API}/runs/${job.id}/${f}`}>{f}</a>)}
            </div>
            <div className="mt-4 overflow-x-auto"><table className="w-full text-sm">
              <thead><tr className="border-b border-line text-left text-xs text-muted">
                {pcols.map(k=><th key={k} className="py-2 pr-3">{k}</th>)}
                <th className="py-2 pr-3 text-right">CAGR</th><th className="py-2 pr-3 text-right">Sharpe</th><th className="py-2 pr-3 text-right">Max DD</th><th className="py-2 pr-3 text-right">Trades</th><th className="py-2 text-right">Rule</th>
              </tr></thead>
              <tbody>{metrics.map((r,i)=><tr key={i} className="border-b border-line/60">
                {pcols.map(k=><td key={k} className="py-1.5 pr-3 text-body">{typeof r[k]==="number"?num(r[k]):String(r[k]??"")}</td>)}
                <td className="py-1.5 pr-3 text-right">{pct(r.cagr)}</td><td className="py-1.5 pr-3 text-right">{num(r.sharpe)}</td>
                <td className="py-1.5 pr-3 text-right">{pct(r.mdd)}</td><td className="py-1.5 pr-3 text-right">{r.trades??""}</td>
                <td className={`py-1.5 text-right font-semibold ${r.passes?"text-gain":"text-loss"}`}>{r.passes?"KEEP":"no"}</td>
              </tr>)}</tbody>
            </table></div>
            <p className="mt-2 text-xs text-muted">KEEP = max drawdown under 20% with Sharpe above 1, or drawdown 20–30% with Sharpe above 1.3.</p>
          </>}
        </section>

        <section className="card p-5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">Recent runs (team)</h2>
          {hist.length?<div className="mt-3 overflow-x-auto"><table className="w-full text-sm">
            <thead><tr className="border-b border-line text-left text-xs text-muted"><th className="py-2">When</th><th>Who</th><th>Strategy</th><th className="text-right">CAGR</th><th className="text-right">Sharpe</th><th className="text-right">Max DD</th><th className="text-right">Rule</th></tr></thead>
            <tbody>{hist.slice(0,30).map((r,i)=><tr key={i} className="border-b border-line/60">
              <td className="py-1.5 text-muted">{(r.ts||"").replace("T"," ").slice(0,16)}</td><td>{r.user}</td><td>{r.strategy}</td>
              <td className="text-right">{pct(r.cagr)}</td><td className="text-right">{num(r.sharpe)}</td><td className="text-right">{pct(r.mdd)}</td>
              <td className={`text-right font-semibold ${r.passes?"text-gain":"text-loss"}`}>{r.passes?"KEEP":"no"}</td>
            </tr>)}</tbody>
          </table></div>:<p className="mt-3 text-sm text-muted">No runs yet.</p>}
        </section>
      </div>
    </div>}
  </main>;
}
