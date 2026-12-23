"use client";
import {useEffect,useMemo,useState} from "react";
import {ResponsiveContainer,LineChart,Line,AreaChart,Area,BarChart,Bar,XAxis,YAxis,CartesianGrid,Tooltip,Legend} from "recharts";
import {C,DP_CSS,Split,RankBars,CountUp,Inline,Meter} from "@/components/DarkPoolVisuals";
import EuropeDarkPool from "@/components/EuropeDarkPool";

const TABS=[["market","Exchanges & ECNs"],["daily","Daily off-exchange"],["ats","Dark pools (ATS)"],["otc","Internalizers"],["europe","Europe"],["symbol","Stock lookup"]];
const GOLD="var(--ahq-gold)",CYAN=C.ats,STEEL=C.otc,LOSS="var(--ahq-loss)";
const tip={background:"var(--ahq-surface)",border:"1px solid var(--ahq-line)",color:"#fff",fontSize:12};
const big=x=>{if(x===null||x===undefined||!Number.isFinite(Number(x)))return "—";const a=Math.abs(x);
 return a>=1e9?(x/1e9).toFixed(2)+"B":a>=1e6?(x/1e6).toFixed(2)+"M":a>=1e3?(x/1e3).toFixed(1)+"K":String(Math.round(x));};
const usd=x=>x===null||x===undefined?"—":"$"+big(x);
const pct=(x,dp=1)=>x===null||x===undefined||!Number.isFinite(Number(x))?"—":Number(x).toFixed(dp)+"%";
const int=x=>x===null||x===undefined?"—":Math.round(x).toLocaleString("en-US");
const day=d=>!d?"—":new Date(d+"T00:00:00Z").toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"});
const sday=d=>!d?"":new Date(d+"T00:00:00Z").toLocaleDateString("en-US",{month:"short",day:"numeric",timeZone:"UTC"});
const th="whitespace-nowrap px-3 py-2 text-left font-mono text-[10px] uppercase tracking-[.12em] text-muted";
const thr=th+" text-right";
const td="px-3 py-2 align-top text-sm";
const tdr=td+" text-right font-mono";

function Kpi({label,value,sub}){return <div className="rounded-lg border border-line bg-surface/70 p-4"><p className="text-xs text-muted">{label}</p><p className="mt-1.5 font-display text-2xl font-semibold text-body">{value}</p>{sub&&<p className="mt-1 text-xs text-muted">{sub}</p>}</div>;}
function Note({children}){return <p className="border-t border-line p-3 text-xs leading-6 text-muted">{children}</p>;}
function Chart({children,h=240}){return <div className="h-[240px] w-full px-2 py-3" style={{height:h}}><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div>;}
const Sym=({s,go})=><button onClick={()=>go(s)} className="font-mono text-amber hover:underline">{s}</button>;
const Rel=({x})=>x===null||x===undefined?<span className="text-muted">—</span>:<span className={x>=2?"text-amber":x<0.6?"text-muted":""}>{x.toFixed(2)}×</span>;

export default function DarkPoolBoard(){
 const [tab,setTab]=useState("market");
 const [data,setData]=useState(null);
 const [err,setErr]=useState(null);
 const [view,setView]=useState("volume");
 const [q,setQ]=useState("");
 const [sym,setSym]=useState(null);
 const [sd,setSd]=useState(null);
 useEffect(()=>{
  const s=new URLSearchParams(location.search);
  const t=s.get("tab"),k=s.get("symbol");
  if(k){setQ(k.toUpperCase());setSym(k.toUpperCase());setTab("symbol");}else if(t&&TABS.some(([x])=>x===t))setTab(t);
  fetch("/api/dark-pool").then(r=>r.json()).then(j=>j.ok?setData(j):setErr(j.error||"Unavailable")).catch(()=>setErr("Off-exchange data temporarily unavailable"));
 },[]);
 useEffect(()=>{
  if(!sym)return;
  const ctrl=new AbortController();
  setSd({loading:true,sym});
  fetch("/api/dark-pool?symbol="+encodeURIComponent(sym),{signal:ctrl.signal}).then(r=>r.json())
   .then(j=>setSd(j.ok?j:{error:j.error||"Unavailable",sym})).catch(e=>{if(e.name!=="AbortError")setSd({error:"Lookup temporarily unavailable",sym});});
  return ()=>ctrl.abort();
 },[sym]);
 const go=s=>{setQ(s);setSym(s);setTab("symbol");try{history.replaceState(null,"","?symbol="+encodeURIComponent(s));}catch{}};
 const m=data?.market,d=data?.daily,w=data?.weekly;
 const dailyRows=useMemo(()=>!d?[]:view==="rising"?d.rising:view==="short"?d.shortHeavy:d.leaders,[d,view]);

 const litGroups=m?(()=>{const by=Object.fromEntries(m.groups.map(g=>[g.group,g.vol]));const main=["NYSE","Nasdaq","Cboe","IEX"];const shades=[1,.78,.58,.42];
  const segs=main.filter(g=>by[g]).map((g,i)=>({key:g,label:g,value:by[g],kind:"lit",shade:shades[i],detail:"exchange group"}));
  const other=m.groups.filter(g=>g.group!=="FINRA TRF"&&!main.includes(g.group)).reduce((s,g)=>s+g.vol,0);
  if(other)segs.push({key:"other",label:"Other exchanges",value:other,kind:"lit",shade:.28,detail:"MEMX, MIAX, TXSE, 24X, LTSE"});
  segs.push({key:"off",label:"Off-exchange",value:m.off,kind:"pool",detail:"dark pools and wholesalers, reported to FINRA"});return segs;})():null;
 const inside=w?{ats:w.atsTotal/(w.atsTotal+w.otcTotal)*100}:null;
 return <div className="rounded-xl border border-line bg-surface/60">
  <style>{DP_CSS}</style>
  {m&&<section className="border-b border-line p-5 md:p-7" aria-labelledby="dp-split-title">
   <h2 id="dp-split-title" className="max-w-4xl font-display text-2xl font-semibold leading-tight tracking-tight text-body md:text-4xl">
    <span className="text-[#22c3d6]"><CountUp value={m.offPct} format={v=>v.toFixed(1)+"%"}/></span> of US shares traded on {day(m.date)} never touched a stock exchange.
   </h2>
   <p className="mt-3 max-w-3xl text-sm leading-6 text-muted">Each band is all {big(m.total)} shares traded that day. Gold is the exchanges, where orders are shown before they trade. The dark part was traded off-exchange and reported to FINRA afterwards. Point at a segment for its numbers.</p>
   <div className="mt-6"><Split segments={litGroups} height={104} fmt={big} ariaLabel="Share of US volume by venue"
    under={inside?[{key:"ats",kind:"ats",pct:inside.ats},{key:"otc",kind:"otc",pct:100-inside.ats}]:null}/></div>
   {inside&&<p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted"><span>Inside the dark, week of {sday(w.week)} (FINRA, Tier 1 stocks):</span>
    <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2 w-4 rounded-full" style={{background:CYAN}}/>dark pools {pct(inside.ats)}</span>
    <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2 w-4 rounded-full" style={{background:STEEL}}/>wholesalers and other OTC {pct(100-inside.ats)}</span></p>}
  </section>}
  <div className="flex flex-wrap items-center gap-2 border-b border-line p-3" role="tablist" aria-label="Tracker view">
   {TABS.map(([k,l])=><button key={k} role="tab" aria-selected={tab===k} onClick={()=>setTab(k)}
    className={"rounded px-3 py-1.5 text-sm "+(tab===k?"bg-amber/15 text-amber":"text-muted hover:text-body")}>{l}</button>)}
   <form className="ml-auto flex gap-2" onSubmit={e=>{e.preventDefault();const s=q.trim().toUpperCase();if(/^[A-Z][A-Z0-9.\/-]{0,9}$/.test(s))go(s);}}>
    <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Ticker, e.g. NVDA" aria-label="Look up a US ticker" className="ahq-lookup w-40 rounded border border-line bg-transparent px-3 py-1.5 font-mono text-sm uppercase text-body"/>
    <button className="rounded border border-amber/40 px-3 py-1.5 text-sm text-amber">Look up</button>
   </form>
  </div>
  {err&&tab!=="europe"&&<p className="p-4 text-sm text-rose-400" role="alert">{err}</p>}
  {!data&&!err&&tab!=="europe"&&<p className="p-4 text-sm text-muted">Loading FINRA and exchange volume…</p>}

  {data&&tab==="market"&&(m?<div key="market" className="dp-panel">
   <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
    <Kpi label="Off-exchange share" value={<CountUp value={m.offPct} format={v=>v.toFixed(2)+"%"}/>} sub={"of all US equity volume, "+day(m.date)}/>
    <Kpi label="On exchanges" value={<CountUp value={100-m.offPct} format={v=>v.toFixed(2)+"%"}/>} sub={big(m.lit)+" shares matched"}/>
    <Kpi label="Reported off-exchange" value={<CountUp value={m.off} format={big}/>} sub="shares, to FINRA trade reporting facilities"/>
    <Kpi label="Total traded" value={<CountUp value={m.total} format={big}/>} sub="shares, all venues"/>
   </div>
   <h3 className="px-4 pt-2 text-sm font-semibold">Off-exchange share of US volume, by day</h3>
   <Chart><AreaChart data={m.series}><defs><linearGradient id="dpOff" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={CYAN} stopOpacity={.45}/><stop offset="100%" stopColor={CYAN} stopOpacity={0}/></linearGradient></defs>
    <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.09}/><XAxis dataKey="date" tickFormatter={sday} tick={{fontSize:11}} minTickGap={30}/><YAxis tick={{fontSize:11}} width={45} domain={["dataMin - 1","dataMax + 1"]} tickFormatter={v=>Math.round(v)+"%"}/><Tooltip contentStyle={tip} labelFormatter={day} formatter={v=>[pct(v,2),"Off-exchange"]}/>
    <Area type="monotone" dataKey="offPct" stroke={CYAN} strokeWidth={2} fill="url(#dpOff)" animationDuration={1200}/></AreaChart></Chart>
   <div className="p-4"><h3 className="text-sm font-semibold">Every venue</h3>
     <div className="max-h-[520px] overflow-auto"><table className="mt-2 w-full"><thead className="sticky top-0 bg-surface"><tr><th className={th}>Venue</th><th className={th}>Type</th><th className={thr}>Shares</th><th className={thr}>Share</th></tr></thead>
      <tbody>{m.venues.map(v=><tr key={v.name} className="border-t border-line/60"><td className={td}>{v.name}{v.ecn&&<div className="text-xs text-muted">Began as an ECN: {v.ecn}</div>}</td><td className={td+" text-xs text-muted"}>{v.kind==="off"?"Off-exchange reporting":"Exchange ("+v.group+")"}</td><td className={tdr}>{big(v.vol)}</td><td className={tdr+" whitespace-nowrap"}>{pct(v.share,2)}<Inline frac={v.share/m.venues[0].share} color={v.kind==="off"?CYAN:GOLD}/></td></tr>)}</tbody></table></div>
   </div>
   <Note>Source: Cboe Global Markets, U.S. Equities Market Volume Summary (all trades, including auctions, odd lots and sub-dollar stocks). The big US ECNs of the 2000s (Archipelago, Island/INET, BATS, Direct Edge) all became or were folded into registered exchanges, so today's ECN volume is part of the exchange rows; off-exchange volume (dark pools and wholesalers) is reported to FINRA's trade reporting facilities.</Note>
  </div>:<p className="p-4 text-sm text-muted">Exchange volume has not been loaded yet. It refreshes every few hours.</p>)}

  {data&&tab==="daily"&&(d?<div key="daily" className="dp-panel">
   <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
    <Kpi label="FINRA off-exchange volume" value={<CountUp value={d.totals.off} format={big}/>} sub={"shares, regular hours, "+day(d.date)}/>
    <Kpi label="Off-exchange short ratio" value={<CountUp value={d.totals.shortRatio} format={v=>v.toFixed(1)+"%"}/>} sub="short-sale share of that volume"/>
    <Kpi label="Stocks traded" value={<CountUp value={d.totals.symbols} format={int}/>} sub="exchange-listed symbols"/>
    <Kpi label="History" value={d.daysStored+" days"} sub="kept for the 20-day comparison"/>
   </div>
   <h3 className="px-4 pt-2 text-sm font-semibold">Market-wide off-exchange volume and short ratio</h3>
   <Chart><LineChart data={d.series}><CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.09}/><XAxis dataKey="date" tickFormatter={sday} tick={{fontSize:11}} minTickGap={30}/>
    <YAxis yAxisId="v" tick={{fontSize:11}} width={50} tickFormatter={big}/><YAxis yAxisId="s" orientation="right" tick={{fontSize:11}} width={45} domain={["auto","auto"]} tickFormatter={v=>v+"%"}/>
    <Tooltip contentStyle={tip} labelFormatter={day} formatter={(v,n)=>n==="Short ratio"?[pct(v),n]:[big(v)+" shares",n]}/><Legend wrapperStyle={{fontSize:12}}/>
    <Line yAxisId="v" type="monotone" dataKey="off" name="Off-exchange volume" stroke={CYAN} strokeWidth={2} dot={false} animationDuration={1100}/>
    <Line yAxisId="s" type="monotone" dataKey="shortRatio" name="Short ratio" stroke={LOSS} dot={false} animationDuration={1100}/></LineChart></Chart>
   <div className="flex flex-wrap gap-2 border-t border-line p-3">
    {[["volume","Most off-exchange volume"],["rising","Unusual vs 20-day average"],["short","Highest short ratio"]].map(([k,l])=><button key={k} onClick={()=>setView(k)} className={"rounded border px-3 py-1 text-xs "+(view===k?"border-amber/40 bg-amber/10 text-amber":"border-line text-muted hover:text-body")}>{l}</button>)}
   </div>
   <div className="max-h-[70vh] overflow-auto"><table className="w-full"><thead className="sticky top-0 bg-surface"><tr><th className={th}>Stock</th><th className={thr}>Off-exchange</th><th className={thr}>vs 20-day avg</th><th className={thr}>Short ratio</th><th className={thr}>Of total volume</th><th className={thr}>Close</th><th className={thr}>Day</th></tr></thead>
    <tbody>{dailyRows.map(r=><tr key={r.sym} className="border-t border-line/60"><td className={td}><Sym s={r.sym} go={go}/></td><td className={tdr+" whitespace-nowrap"}>{big(r.off)}<Inline frac={r.off/(dailyRows[0]?.off||1)}/></td><td className={tdr}><Rel x={r.rel}/></td><td className={tdr}><Meter pct={r.shortRatio}/></td><td className={tdr}>{r.offPct!==null?"≥ "+pct(r.offPct):"—"}</td><td className={tdr}>{r.close?"$"+r.close.toFixed(2):"—"}</td><td className={tdr+(r.chg>0?" text-amber":r.chg<0?" text-rose-400":"")}>{r.chg!==null?(r.chg>0?"+":"")+pct(r.chg,2):"—"}</td></tr>)}</tbody></table>
    {!dailyRows.length&&<p className="p-4 text-sm text-muted">Not enough stored days yet for this view; it fills in as the daily history builds.</p>}</div>
   <Note>Source: FINRA daily short sale volume (regShoDaily) for trades reported to the FINRA TRFs and ADF in regular hours, published after each US session. "Off-exchange" includes dark pools and wholesalers (internalizers) together; the daily files do not split them. "Of total volume" divides by Yahoo Finance consolidated volume, which includes pre- and post-market trading, so it understates the true share and is shown as a lower bound. The short ratio counts trades marked short at execution, including market makers' hedges; it is not short interest.</Note>
  </div>:<p className="p-4 text-sm text-muted">Daily FINRA volume has not been loaded yet.</p>)}

  {data&&tab==="ats"&&(w?<div key="ats" className="dp-panel">
   <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
    <Kpi label="Week" value={sday(w.week)+" – "+sday(w.weekEnd)} sub={"FINRA published "+day(w.published)}/>
    <Kpi label="Dark pool (ATS) volume" value={<CountUp value={w.atsTotal} format={big}/>} sub={"shares in Tier 1 stocks, "+w.atsFirms.length+" ATSs"}/>
    <Kpi label="Non-ATS OTC volume" value={<CountUp value={w.otcTotal} format={big}/>} sub="wholesalers and other OTC trading"/>
    <Kpi label="ATS share of off-exchange" value={<CountUp value={w.atsTotal/(w.atsTotal+w.otcTotal)*100} format={v=>v.toFixed(1)+"%"}/>} sub="ATS ÷ (ATS + non-ATS)"/>
   </div>
   <h3 className="px-4 pt-2 text-sm font-semibold">Weekly volume: dark pools vs other off-exchange</h3>
   <Chart h={220}><BarChart data={w.history}><CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.09}/><XAxis dataKey="week" tickFormatter={sday} tick={{fontSize:11}}/><YAxis tick={{fontSize:11}} width={50} tickFormatter={big}/><Tooltip contentStyle={tip} labelFormatter={x=>"Week of "+day(x)} formatter={(v,n)=>[big(v)+" shares",n]}/><Legend wrapperStyle={{fontSize:12}}/><Bar dataKey="ats" name="ATS (dark pools)" stackId="a" fill={CYAN} animationDuration={900}/><Bar dataKey="otc" name="Non-ATS OTC" stackId="a" fill={STEEL} radius={[3,3,0,0]} animationDuration={900}/></BarChart></Chart>
   <h3 className="px-4 pt-4 text-sm font-semibold">Dark pools ranked by shares traded</h3>
   <div className="mt-2 max-h-[620px] overflow-auto pb-2"><RankBars color={CYAN} head={["ATS","Shares","Share","Avg $ / trade"]}
    rows={w.atsFirms.map(f=>({key:f.mpid||f.name,label:f.name,sub:f.mpid,value:f.shares,cells:[big(f.shares),pct(f.share),usd(f.avgValue)]}))}/></div>
   <div className="grid gap-4 p-4 xl:grid-cols-2">
    <div><h3 className="text-sm font-semibold">Most dark pool volume by stock</h3>
     <div className="mt-2 max-h-[520px] overflow-auto"><table className="w-full"><thead className="sticky top-0 bg-surface"><tr><th className={th}>Stock</th><th className={thr}>ATS shares</th><th className={thr}>ATS % of volume</th><th className={thr}>All off-exch %</th><th className={thr}>Avg trade</th></tr></thead>
      <tbody>{w.symbols.map(r=><tr key={r.sym} className="border-t border-line/60"><td className={td}><Sym s={r.sym} go={go}/><div className="max-w-[14rem] truncate text-xs text-muted">{r.name}</div></td><td className={tdr}>{big(r.ats)}</td><td className={tdr}>{pct(r.atsPct)}</td><td className={tdr}>{pct(r.offPct)}</td><td className={tdr}>{int(r.avgSize)}</td></tr>)}</tbody></table></div></div>
    <div><h3 className="text-sm font-semibold">Unusual dark pool weeks</h3>
     <p className="mt-1 text-xs text-muted">This week's ATS volume vs the stock's average of up to 6 earlier weeks (at least 3), 500K+ shares.</p>
     <div className="mt-2 max-h-[240px] overflow-auto"><table className="w-full"><thead className="sticky top-0 bg-surface"><tr><th className={th}>Stock</th><th className={thr}>ATS shares</th><th className={thr}>vs avg</th><th className={thr}>Avg trade vs usual</th></tr></thead>
      <tbody>{w.unusual.map(r=><tr key={r.sym} className="border-t border-line/60"><td className={td}><Sym s={r.sym} go={go}/></td><td className={tdr}>{big(r.shares)}</td><td className={tdr}><Rel x={r.ratio}/></td><td className={tdr}><Rel x={r.sizeRatio}/></td></tr>)}</tbody></table>
      {!w.unusual.length&&<p className="p-3 text-xs text-muted">Needs at least four stored weeks; fills in as weeks are added.</p>}</div>
     <h3 className="mt-4 text-sm font-semibold">Largest average trades in dark pools</h3>
     <p className="mt-1 text-xs text-muted">Average dollar value per ATS trade, stocks with 1M+ ATS shares. Larger averages suggest block-style trading.</p>
     <div className="mt-2 max-h-[240px] overflow-auto"><table className="w-full"><thead className="sticky top-0 bg-surface"><tr><th className={th}>Stock</th><th className={thr}>ATS shares</th><th className={thr}>Avg trade</th><th className={thr}>Avg $ / trade</th></tr></thead>
      <tbody>{w.blocky.map(r=><tr key={r.sym} className="border-t border-line/60"><td className={td}><Sym s={r.sym} go={go}/></td><td className={tdr}>{big(r.ats)}</td><td className={tdr}>{int(r.avgSize)}</td><td className={tdr}>{usd(r.avgValue)}</td></tr>)}</tbody></table></div></div>
   </div>
   <Note>Source: FINRA OTC (ATS and non-ATS) transparency data, NMS Tier 1 stocks, week of {day(w.week)}, first published {day(w.published)}. FINRA publishes Tier 1 about two weeks after the week ends and other NMS stocks about four weeks after, so this is never the current week. "ATS % of volume" divides by Yahoo Finance weekly consolidated volume where available. FINRA hides volume for any ATS or firm below its de minimis threshold, so totals can be slightly below actual.</Note>
  </div>:<p className="p-4 text-sm text-muted">Weekly FINRA ATS data has not been loaded yet.</p>)}

  {data&&tab==="otc"&&(w?<div key="otc" className="dp-panel">
   <div className="grid gap-3 p-4 sm:grid-cols-3">
    <Kpi label="Non-ATS OTC volume" value={<CountUp value={w.otcTotal} format={big}/>} sub={"Tier 1 stocks, week of "+day(w.week)}/>
    <Kpi label="Firms reporting" value={<CountUp value={w.otcFirmCount} format={int}/>} sub="broker-dealers trading off-exchange outside an ATS"/>
    <Kpi label="Top 5 share" value={<CountUp value={w.otcFirms.slice(0,5).reduce((s,f)=>s+(f.share||0),0)} format={v=>v.toFixed(1)+"%"}/>} sub="of non-ATS OTC volume"/>
   </div>
   <div className="max-h-[70vh] overflow-auto pb-2"><RankBars color={STEEL} head={["Firm","Shares","Share","Avg $ / trade"]}
    rows={w.otcFirms.map((f,i)=>({key:f.name+i,label:f.name,value:f.shares,cells:[big(f.shares),pct(f.share),usd(f.avgValue)]}))}/></div>
   <Note>Non-ATS OTC volume is trading that broker-dealers report to FINRA outside an ATS: mostly wholesalers filling retail orders (internalization), plus single-dealer platforms and other principal trading. Source: FINRA OTC transparency data, NMS Tier 1, week of {day(w.week)}. Small firms below FINRA's threshold are aggregated and not named.</Note>
  </div>:<p className="p-4 text-sm text-muted">Weekly FINRA data has not been loaded yet.</p>)}

  {tab==="europe"&&<div key="europe" className="dp-panel"><EuropeDarkPool/></div>}

  {tab==="symbol"&&<div key={"s"+sym} className="dp-panel"><SymbolView sd={sd} sym={sym}/></div>}

  {data?.sources?.notice&&<p className="border-t border-line p-3 text-[11px] leading-5 text-muted">{data.sources.notice} Exchange market-share data: Cboe Global Markets.</p>}
 </div>;
}

function SymbolView({sd,sym}){
 if(!sym)return <p className="p-4 text-sm text-muted">Enter a US ticker above to see its daily off-exchange volume and short ratio, weekly dark pool share and which dark pools and wholesalers traded it.</p>;
 if(!sd||sd.loading)return <p className="p-4 text-sm text-muted">Loading {sym}…</p>;
 if(sd.error)return <p className="p-4 text-sm text-rose-400">{sd.error}</p>;
 if(!sd.hasData)return <p className="p-4 text-sm text-muted">No FINRA off-exchange data stored for {sd.sym}. The daily history keeps US-listed stocks with at least 20,000 shares traded off-exchange in a day.</p>;
 const last=sd.days[sd.days.length-1];
 const wk=[...(sd.weekly||[])].reverse().find(x=>x.cons&&(x.ats||x.otc)&&x.cons>=x.ats+x.otc);
 const v=sd.venues;
 return <div>
  <div className="p-4"><p className="font-mono text-xs text-muted">US LISTED · FINRA OFF-EXCHANGE</p><h3 className="mt-1 font-display text-2xl font-semibold">{sd.sym}{sd.name&&<span className="ml-2 text-base font-normal text-muted">{sd.name}</span>}</h3></div>
  {wk&&<div className="px-4 pb-4"><p className="mb-3 text-sm text-muted">Where {sd.sym}'s {big(wk.cons)} shares traded in the week of {day(wk.week)}</p>
   <Split height={72} fmt={big} ariaLabel={"Where "+sd.sym+" traded"} segments={[
    {key:"lit",label:"Exchanges",value:Math.max(0,wk.cons-wk.ats-wk.otc),kind:"lit",shade:1,detail:"lit venues and auctions"},
    {key:"ats",label:"Dark pools",value:wk.ats,kind:"pool",detail:"ATS volume reported to FINRA"},
    {key:"otc",label:"Wholesalers and other OTC",value:wk.otc,kind:"otc",detail:"non-ATS volume reported to FINRA"}]}/></div>}
  {last&&<div className="grid gap-3 px-4 sm:grid-cols-2 lg:grid-cols-4">
   <Kpi label="Off-exchange" value={<CountUp value={last.off} format={big}/>} sub={"shares, "+day(last.date)}/>
   <Kpi label="Of total volume" value={last.offPct!==null?<>≥ <CountUp value={last.offPct} format={v=>v.toFixed(1)+"%"}/></>:"—"} sub="lower bound (see note)"/>
   <Kpi label="Short ratio" value={<CountUp value={last.shortRatio} format={v=>v.toFixed(1)+"%"}/>} sub="of off-exchange volume"/>
   <Kpi label="Days stored" value={sd.days.length} sub="daily history"/>
  </div>}
  {sd.days.length>1&&<><h3 className="px-4 pt-4 text-sm font-semibold">Daily off-exchange share and short ratio</h3>
   <Chart><LineChart data={sd.days}><CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.09}/><XAxis dataKey="date" tickFormatter={sday} tick={{fontSize:11}} minTickGap={30}/><YAxis tick={{fontSize:11}} width={45} tickFormatter={v=>v+"%"} domain={[0,"auto"]}/><Tooltip contentStyle={tip} labelFormatter={day} formatter={(x,n)=>[pct(x),n]}/><Legend wrapperStyle={{fontSize:12}}/>
    <Line type="monotone" dataKey="offPct" name="Off-exchange % of volume (lower bound)" stroke={CYAN} strokeWidth={2} dot={false} animationDuration={1100} connectNulls/>
    <Line type="monotone" dataKey="shortRatio" name="Short ratio" stroke={LOSS} dot={false} animationDuration={1100}/></LineChart></Chart></>}
  {sd.weekly.some(x=>x.ats||x.otc)&&<><h3 className="px-4 pt-4 text-sm font-semibold">Weekly: dark pools (ATS) and other off-exchange</h3>
   <Chart h={220}><BarChart data={sd.weekly}><CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.09}/><XAxis dataKey="week" tickFormatter={sday} tick={{fontSize:11}}/><YAxis tick={{fontSize:11}} width={50} tickFormatter={big}/><Tooltip contentStyle={tip} labelFormatter={x=>"Week of "+day(x)} formatter={(x,n)=>[big(x)+" shares",n]}/><Legend wrapperStyle={{fontSize:12}}/><Bar dataKey="ats" name="ATS" stackId="a" fill={CYAN} animationDuration={900}/><Bar dataKey="otc" name="Non-ATS OTC" stackId="a" fill={STEEL} radius={[3,3,0,0]} animationDuration={900}/></BarChart></Chart></>}
  {v&&!v.error&&(v.ats.length>0||v.otc.length>0)&&<div className="grid gap-4 p-4 xl:grid-cols-2">
   <div><h3 className="px-3 text-sm font-semibold">Dark pools that traded {sd.sym}, week of {day(v.week)}</h3>
    <div className="mt-2"><RankBars color={CYAN} head={["ATS","Shares","Share","Avg trade"]} rows={v.ats.map(f=>({key:f.mpid||f.name,label:f.name,sub:f.mpid,value:f.shares,cells:[big(f.shares),pct(f.share),int(f.avgSize)]}))}/></div></div>
   <div><h3 className="px-3 text-sm font-semibold">Wholesalers and other OTC firms</h3>
    <div className="mt-2"><RankBars color={STEEL} head={["Firm","Shares","Share","Avg trade"]} rows={v.otc.map((f,i)=>({key:f.name+i,label:f.name,value:f.shares,cells:[big(f.shares),pct(f.share),int(f.avgSize)]}))}/></div></div>
  </div>}
  {v?.error&&<p className="px-4 pt-3 text-xs text-muted">{v.error}</p>}
  <Note>{v&&v.tier==="T2"?"This stock is in FINRA's NMS Tier 2, published about four weeks after the week. ":""}Daily: FINRA short sale volume files (TRF and ADF, regular hours). "Of total volume" divides by Yahoo Finance consolidated volume, which includes extended hours, so it is a lower bound. Weekly and per-venue: FINRA OTC transparency data. None of this identifies who bought or sold, or in which direction.</Note>
 </div>;
}
