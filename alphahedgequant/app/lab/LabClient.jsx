"use client";
import {useEffect,useRef,useState} from "react";

const API="/api/lab";
const field="w-full bg-ink border border-line rounded px-2.5 py-2 text-sm text-body outline-none focus:border-amber/60";
const pct=x=>x==null||Number.isNaN(+x)?"":(x*100).toFixed(1)+"%";
const num=x=>x==null||Number.isNaN(+x)?"":(+x).toFixed(2);
const MAIN=["cagr","sharpe","mdd","trades","pf","win_days","passes"];

async function call(path,opt){
  const r=await fetch(`${API}/${path}`,{cache:"no-store",...opt});
  const j=await r.json().catch(()=>({}));
  if(!r.ok)throw Error(j.detail||`Error ${r.status}`);
  return j;
}

export default function LabClient({email}){
  const [status,setStatus]=useState("Connecting to the simulator…");
  const [ready,setReady]=useState(false);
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
  const timer=useRef(null);

  useEffect(()=>{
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

  function pick(k,s=strats){
    setSel(k);setGrid([]);
    setVals(Object.fromEntries(Object.entries(s[k]?.params||{}).map(([p,v])=>[p,String(v.default)])));
  }
  async function loadHistory(){try{setHist(await call("api/history"))}catch{}}

  async function run(){
    setErr("");setJob(null);
    const s=strats[sel];if(!s)return;
    const params={};
    for(const [k,v] of Object.entries(vals))if(v!==String(s.params[k].default))params[k]=v;
    try{
      const r=await call("api/run",{method:"POST",headers:{"content-type":"application/json"},
        body:JSON.stringify({strategy:sel,params,grid,start,end,capital})});
      poll(r.job);
    }catch(e){setErr(e.message)}
  }
  async function poll(id){
    try{
      const j=await call(`api/job/${id}`);setJob(j);
      if(j.status==="queued"||j.status==="running")timer.current=setTimeout(()=>poll(id),j.status==="queued"?3000:2000);
      else loadHistory();
    }catch(e){setErr(e.message)}
  }

  const s=strats[sel];
  const metrics=job?.metrics||[];
  const pcols=metrics.length?Object.keys(metrics[0]).filter(k=>!MAIN.includes(k)):[];

  return <main className="mx-auto max-w-6xl px-5 py-10">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber">Private · AHQ team</p>
        <h1 className="mt-2 text-3xl font-semibold text-body">AHQ Quant Lab</h1>
        <p className="mt-2 text-sm text-muted">Backtest AHQ strategies on Indian market data. Last 2 years by default, all costs included. Signed in as {email}.</p>
      </div>
      <span className={`rounded border px-2.5 py-1 text-xs ${ready?"border-gain/50 text-gain":"border-line text-muted"}`}>{status}</span>
    </div>

    <div className="mt-8 grid gap-6 lg:grid-cols-[360px_1fr]">
      <section className="card p-5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">Run a backtest</h2>
        <label className="mt-4 block text-xs text-muted">Strategy</label>
        <select className={field+" mt-1"} value={sel} onChange={e=>pick(e.target.value)}>
          {Object.entries(strats).map(([k,v])=><option key={k} value={k}>{v.name}</option>)}
        </select>
        {s&&Object.entries(s.params).map(([k,p])=><div key={k} className="mt-4 border-t border-line pt-3">
          <label className="block text-xs text-muted">{k}</label>
          <input className={field+" mt-1"} list={`dl-${k}`} value={vals[k]??""} onChange={e=>setVals(v=>({...v,[k]:e.target.value}))}/>
          {p.grid&&<datalist id={`dl-${k}`}>{p.grid.map(g=><option key={String(g)} value={String(g)}/>)}</datalist>}
          <p className="mt-1 text-xs text-muted">{p.help}</p>
          {p.grid&&<label className="mt-1 flex items-center gap-2 text-xs text-muted">
            <input type="checkbox" checked={grid.includes(k)} onChange={e=>setGrid(g=>e.target.checked?[...g,k]:g.filter(x=>x!==k))}/>
            test all values: {p.grid.join(", ")}
          </label>}
        </div>)}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <div><label className="block text-xs text-muted">Start</label><input type="date" className={field+" mt-1"} value={start} onChange={e=>setStart(e.target.value)}/></div>
          <div><label className="block text-xs text-muted">End (blank = latest)</label><input type="date" className={field+" mt-1"} value={end} onChange={e=>setEnd(e.target.value)}/></div>
        </div>
        <label className="mt-4 block text-xs text-muted">Capital (Rs)</label>
        <input type="number" step="50000" className={field+" mt-1"} value={capital} onChange={e=>setCapital(e.target.value)}/>
        <button className="btn-primary mt-5 w-full disabled:opacity-50" disabled={!ready||job?.status==="running"||job?.status==="queued"} onClick={run}>Run backtest</button>
        <p className="mt-3 text-xs text-muted">One backtest runs at a time; others wait in a queue. A grid tests every combination of the ticked values.</p>
      </section>

      <div className="space-y-6">
        {s&&<section className="card p-5 text-sm">
          <h2 className="text-base font-semibold text-body">{s.name}</h2>
          <p className="mt-2 text-muted">{s.description}</p>
          <p className="mt-2"><b className="text-body">Entry:</b> <span className="text-muted">{s.entry_rule}</span></p>
          <p className="mt-1"><b className="text-body">Exit:</b> <span className="text-muted">{s.exit_rule}</span></p>
          <p className="mt-1"><b className="text-body">Maximum risk:</b> <span className="text-muted">{s.risk_note}</span></p>
        </section>}

        <section className="card p-5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">Result</h2>
          {err&&<p className="mt-3 text-sm text-loss">{err}</p>}
          {!job&&!err&&<p className="mt-3 text-sm text-muted">Run a backtest to see results here.</p>}
          {job?.status==="queued"&&<p className="mt-3 text-sm text-muted">Waiting in queue ({job.ahead_in_queue} ahead)…</p>}
          {job?.status==="running"&&<p className="mt-3 text-sm text-muted">Running {job.strategy}…</p>}
          {job?.status==="failed"&&<pre className="mt-3 max-h-60 overflow-auto whitespace-pre-wrap rounded bg-ink p-3 text-xs text-loss">{job.log}</pre>}
          {job?.status==="done"&&<>
            <div className="mt-3 overflow-x-auto"><table className="w-full text-sm">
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
            <div className="mt-3 flex flex-wrap gap-4 text-sm">
              {(job.files||[]).map(f=><a key={f} className="font-semibold text-amber underline" href={`${API}/runs/${job.id}/${f}`}>{f}</a>)}
            </div>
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
    </div>
  </main>;
}
