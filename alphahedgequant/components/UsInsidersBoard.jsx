"use client";
// US insider open-market trades from SEC Form 4 filings: biggest buys, biggest sells, cluster buying, latest filings, ticker lookup.
import {useEffect,useMemo,useState} from "react";

const TABS=[["buys","Biggest buys"],["clusters","Cluster buying"],["sells","Biggest sells"],["latest","Latest filings"]];
const usd=x=>{if(x===null||x===undefined||!Number.isFinite(Number(x)))return "—";const a=Math.abs(x);
 return "$"+(a>=1e9?(x/1e9).toFixed(2)+"B":a>=1e6?(x/1e6).toFixed(2)+"M":a>=1e3?(x/1e3).toFixed(1)+"K":Math.round(x));};
const int=x=>x===null||x===undefined?"—":Math.round(x).toLocaleString("en-US");
const px=x=>x===null||x===undefined?"—":"$"+(x>=100?x.toFixed(2):x>=1?x.toFixed(2):x.toFixed(4));
const day=d=>{if(!d||!/^\d{4}-\d{2}-\d{2}/.test(d))return "—";return new Date(d.slice(0,10)+"T00:00:00Z").toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"});};
const filing=(cik,adsh)=>`https://www.sec.gov/Archives/edgar/data/${Number(cik)}/${String(adsh).replace(/-/g,"")}/${adsh}-index.htm`;
const th="whitespace-nowrap px-3 py-2 text-left font-mono text-[10px] uppercase tracking-[.12em] text-muted";
const thr=th+" text-right";
const td="px-3 py-2 align-top text-sm";
const tdr=td+" text-right font-mono tabular-nums";
const Ret=({x,title})=>x===null||x===undefined?<span className="text-muted">—</span>:<span title={title} className={x>0?"text-amber":x<0?"text-rose-400":"text-muted"}>{x>0?"+":""}{x.toFixed(1)}%</span>;
const Side=({s})=><span className={"rounded px-1.5 py-0.5 font-mono text-[10px] "+(s==="BUY"?"bg-amber/15 text-amber":"bg-rose-500/15 text-rose-400")}>{s}</span>;

function Kpi({label,value,sub}){return <div className="rounded-lg border border-line bg-surface/70 p-4"><p className="text-xs text-muted">{label}</p><p className="mt-1.5 font-display text-2xl font-semibold text-body tabular-nums">{value}</p>{sub&&<p className="mt-1 text-xs text-muted">{sub}</p>}</div>;}

function Tags({r}){
 const t=[];
 if(r.plan10b51)t.push(["10b5-1 plan","Trade made under a pre-arranged Rule 10b5-1 trading plan"]);
 if(r.withExercise)t.push(["after option exercise","The filing also reports exercising options; the sale may fund the exercise or taxes"]);
 if(r.tenPct&&!r.insider)t.push(["10% holder",""]);
 if(r.jointFilers)t.push([`+${r.jointFilers} joint filer${r.jointFilers>1?"s":""}`,"Other reporting owners on the same filing (funds, trusts or related entities)"]);
 return t.length?<div className="mt-1 flex flex-wrap gap-1">{t.map(([x,h])=><span key={x} title={h||undefined} className="rounded border border-line px-1.5 py-0.5 text-[10px] text-muted">{x}</span>)}</div>:null;
}

function TradeTable({rows,pick,showSide}){
 if(!rows?.length)return <p className="p-4 text-sm text-muted">No trades in this window yet. The filings are read continuously, so this fills in as EDGAR publishes them.</p>;
 return <div className="max-h-[75vh] overflow-auto"><table className="w-full min-w-[1060px]"><thead className="sticky top-0 bg-surface"><tr>
  {showSide&&<th className={th}>Side</th>}<th className={th}>Company</th><th className={th}>Insider</th><th className={thr}>Value</th><th className={thr}>Shares</th><th className={thr}>Avg price</th><th className={thr}>Holding change</th><th className={thr} title="Latest close vs the close on the day the filing was published">Since filed</th><th className={thr} title="Latest close vs the price the insider traded at">vs insider price</th><th className={th}>Traded</th><th className={th}>Filed</th><th className={th}>Source</th></tr></thead>
  <tbody>{rows.map(r=><tr key={r.adsh} className="border-t border-line/60">
   {showSide&&<td className={td}><Side s={r.side}/></td>}
   <td className={td}><button onClick={()=>pick(r.symbol)} className="font-mono text-amber hover:underline">{r.symbol||"—"}</button><div className="max-w-[15rem] truncate text-xs text-muted">{r.issuer}</div></td>
   <td className={td}><div className="max-w-[16rem] truncate">{r.owner}</div><div className="text-xs text-muted">{r.role||"—"}</div><Tags r={r}/></td>
   <td className={tdr}>{usd(r.value)}</td><td className={tdr}>{int(r.shares)}</td><td className={tdr}>{px(r.price)}</td>
   <td className={tdr}>{r.holdingChangePct===null||r.holdingChangePct===undefined?"—":(r.side==="BUY"?"+":"−")+r.holdingChangePct.toFixed(r.holdingChangePct<10?1:0)+"%"}</td>
   <td className={tdr}><Ret x={r.sinceFiledPct} title={r.filedClose?`Close ${px(r.filedClose)} on ${day(r.filed)} → ${px(r.lastClose)} on ${day(r.lastDate)}`:undefined}/></td>
   <td className={tdr}><Ret x={r.vsInsiderPct} title={r.lastClose?`Insider ${px(r.price)} → ${px(r.lastClose)} on ${day(r.lastDate)}`:undefined}/></td>
   <td className={td+" whitespace-nowrap text-xs"}>{day(r.tradeDate)}{r.tradeDateEnd&&r.tradeDateEnd!==r.tradeDate?" – "+day(r.tradeDateEnd):""}</td>
   <td className={td+" whitespace-nowrap text-xs"}>{day(r.filed)}</td>
   <td className={td}><a href={filing(r.issuerCik,r.adsh)} target="_blank" rel="noopener noreferrer" className="text-amber hover:underline">Form 4 ↗</a></td>
  </tr>)}</tbody></table></div>;
}

export default function UsInsidersBoard(){
 const [days,setDays]=useState(7);
 const [tab,setTab]=useState("buys");
 const [data,setData]=useState(null);
 const [err,setErr]=useState(null);
 const [q,setQ]=useState("");
 const [sym,setSym]=useState(null);
 const [sd,setSd]=useState(null);
 const [hidePlan,setHidePlan]=useState(false);
 useEffect(()=>{
  const ctrl=new AbortController();setData(null);setErr(null);
  fetch("/api/us-insiders?days="+days,{signal:ctrl.signal}).then(r=>r.json()).then(j=>j.ok?setData(j):setErr(j.error||"Unavailable"))
   .catch(e=>{if(e.name!=="AbortError")setErr("Insider filings temporarily unavailable");});
  return ()=>ctrl.abort();
 },[days]);
 useEffect(()=>{
  if(!sym)return;
  const ctrl=new AbortController();setSd({loading:true});
  fetch("/api/us-insiders?symbol="+encodeURIComponent(sym),{signal:ctrl.signal}).then(r=>r.json()).then(j=>setSd(j.ok?j:{error:j.error||"Unavailable"}))
   .catch(e=>{if(e.name!=="AbortError")setSd({error:"Lookup temporarily unavailable"});});
  return ()=>ctrl.abort();
 },[sym]);
 const pick=s=>{if(!s)return;setQ(s);setSym(s);};
 const sells=useMemo(()=>data?(hidePlan?data.topSells.filter(r=>!r.plan10b51):data.topSells):[],[data,hidePlan]);
 const t=data?.totals;
 return <div className="rounded-xl border border-line bg-surface/60">
  <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
   <div role="tablist" aria-label="Insider view" className="flex flex-wrap gap-2">
    {TABS.map(([k,l])=><button key={k} role="tab" aria-selected={tab===k&&!sym} onClick={()=>{setTab(k);setSym(null);}} className={"rounded px-3 py-1.5 text-sm "+(tab===k&&!sym?"bg-amber/15 text-amber":"text-muted hover:text-body")}>{l}</button>)}
   </div>
   <div className="flex rounded border border-line text-xs" role="group" aria-label="Window">
    {[7,30].map(d=><button key={d} onClick={()=>setDays(d)} aria-pressed={days===d} className={"px-2.5 py-1.5 "+(days===d?"bg-amber/10 text-amber":"text-muted hover:text-body")}>{d} days</button>)}
   </div>
   <form className="ml-auto flex gap-2" onSubmit={e=>{e.preventDefault();const s=q.trim().toUpperCase();if(/^[A-Z][A-Z0-9.\-]{0,9}$/.test(s))pick(s);}}>
    <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Ticker, e.g. AAPL" aria-label="Look up a US ticker" className="ahq-lookup w-40 rounded border border-line bg-transparent px-3 py-1.5 font-mono text-sm uppercase text-body"/>
    <button className="rounded border border-amber/40 px-3 py-1.5 text-sm text-amber">Look up</button>
   </form>
  </div>
  {err&&<p className="p-4 text-sm text-rose-400" role="alert">{err}</p>}
  {!data&&!err&&<p className="p-4 text-sm text-muted">Loading SEC Form 4 filings…</p>}
  {data&&<div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
   <Kpi label="Open-market buys" value={int(t.buys)} sub={usd(t.buyValue)+" bought, last "+days+" days"}/>
   <Kpi label="Open-market sells" value={int(t.sells)} sub={usd(t.sellValue)+" sold, "+int(t.plannedSells)+" under 10b5-1 plans"}/>
   <Kpi label="Cluster buys" value={int(data.clusters.length)} sub="companies where 2+ insiders bought"/>
   <Kpi label="Form 4 filings read" value={int(data.filingsRead)} sub={data.firstDay?"filed "+day(data.firstDay)+" – "+day(data.lastDay):"loading"}/>
  </div>}
  {data?.returns?.buys?.n>=5&&<div className="mx-4 mb-3 rounded-lg border border-amber/30 bg-amber/5 p-4 text-sm leading-6">
   <span className="font-semibold text-body">Did insider buying pay off?</span>{" "}
   <span className="text-muted">Since their filings went public, the {int(data.returns.buys.n)} priced buys in this window have moved </span>
   <Ret x={data.returns.buys.avg}/><span className="text-muted"> on average (median </span><Ret x={data.returns.buys.median}/><span className="text-muted">), and {int(data.returns.buys.up)} of {int(data.returns.buys.n)} are up. Over the same filings, sales moved </span><Ret x={data.returns.sells.avg}/><span className="text-muted"> on average. Short windows are noisy; read this as a scoreboard, not a forecast.</span>
  </div>}
  {data&&data.backlog>0&&<p className="px-4 pb-2 text-xs text-muted">Still reading {int(data.backlog)} recent filings from EDGAR; totals will rise as they are added.</p>}

  {sym?<div className="border-t border-line">
   <div className="flex items-center gap-3 p-4"><h3 className="font-semibold">Insider trades in <span className="font-mono text-amber">{sym}</span>, last 45 days</h3><button onClick={()=>setSym(null)} className="text-xs text-muted hover:text-body">Close</button></div>
   {sd?.loading&&<p className="px-4 pb-4 text-sm text-muted">Loading…</p>}
   {sd?.error&&<p className="px-4 pb-4 text-sm text-rose-400">{sd.error}</p>}
   {sd?.rows&&(sd.rows.length?<TradeTable rows={sd.rows} pick={pick} showSide/>:<p className="px-4 pb-4 text-sm text-muted">No open-market insider buys or sells for {sym} in the stored 45 days of Form 4 filings.</p>)}
  </div>:data&&<div className="border-t border-line">
   {tab==="buys"&&<><p className="p-4 pb-2 text-xs text-muted">Purchases in the open market (Form 4 code P), largest first. A purchase with their own money is usually a bet that the shares are cheap.</p><TradeTable rows={data.topBuys} pick={pick}/></>}
   {tab==="sells"&&<><div className="flex flex-wrap items-center gap-3 p-4 pb-2 text-xs text-muted"><span>Open-market sales (code S), largest first. Insiders sell for many reasons (taxes, diversification, planned sales), so a single sale says less than a buy.</span>
     <label className="ml-auto inline-flex items-center gap-2"><input type="checkbox" checked={hidePlan} onChange={e=>setHidePlan(e.target.checked)}/>Hide 10b5-1 plan sales</label></div><TradeTable rows={sells} pick={pick}/></>}
   {tab==="latest"&&<><p className="p-4 pb-2 text-xs text-muted">The newest filings with an open-market buy or sell of $10K or more.</p><TradeTable rows={data.latest} pick={pick} showSide/></>}
   {tab==="clusters"&&<>
    <p className="p-4 pb-2 text-xs text-muted">Companies where two or more different insiders bought in the open market in the last {days} days. Several people with inside knowledge buying at once is a stronger signal than one purchase.</p>
    {data.clusters.length?<div className="overflow-x-auto"><table className="w-full min-w-[720px]"><thead><tr><th className={th}>Company</th><th className={thr}>Insiders buying</th><th className={thr}>Total bought</th><th className={thr}>Filings</th><th className={th}>Who</th><th className={th}>Last filed</th></tr></thead>
     <tbody>{data.clusters.map(c=><tr key={c.symbol} className="border-t border-line/60"><td className={td}><button onClick={()=>pick(c.symbol)} className="font-mono text-amber hover:underline">{c.symbol}</button><div className="max-w-[16rem] truncate text-xs text-muted">{c.issuer}</div></td>
      <td className={tdr}>{c.insiders}</td><td className={tdr}>{usd(c.value)}</td><td className={tdr}>{c.filings}</td><td className={td+" text-xs text-muted"}>{c.roles.join(" · ")||"—"}</td><td className={td+" whitespace-nowrap text-xs"}>{day(c.last)}</td></tr>)}</tbody></table></div>
     :<p className="p-4 text-sm text-muted">No company had two or more insiders buying in this window.</p>}
   </>}
  </div>}
  <p className="border-t border-line p-3 text-[11px] leading-5 text-muted">Source: U.S. Securities and Exchange Commission, EDGAR Form 4 filings, read as EDGAR publishes them (insiders must file within two business days of a trade). Only open-market purchases (P) and sales (S) of common stock with a reported price are counted; grants, option exercises, tax withholding and gifts are left out. Values are shares × the reported average price. Holding change is shown only when the filing contains nothing but these trades. Since filed compares the latest close with the close on the filing date (Yahoo Finance daily bars, delayed); vs insider price compares it with the price in the filing. A filing reports a past trade, not a recommendation.</p>
 </div>;
}
