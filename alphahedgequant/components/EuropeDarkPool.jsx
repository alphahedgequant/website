"use client";
// Europe tab of the Dark Pool & ECN Tracker: where European equities trade, by venue and order-book type.
// Source: Cboe Global Markets, European Equities Market Share (EUR notional, completed sessions only).
import {useEffect,useState} from "react";
import {ResponsiveContainer,AreaChart,Area,XAxis,YAxis,CartesianGrid,Tooltip,Legend} from "recharts";
import {C,Split,RankBars,CountUp,Inline,litShade} from "@/components/DarkPoolVisuals";

const PERIODIC="#8a7fd1",RFQ="#5b84b1";
const COLOR={lit:litShade(1),auction:litShade(.55),periodic:PERIODIC,rfq:RFQ,dark:C.ats};
const LABEL={lit:"Lit order books",auction:"Exchange auctions",periodic:"Periodic auctions",rfq:"Request for quote",dark:"Dark books"};
const ORDER=["lit","auction","periodic","rfq","dark"];
const tip={background:"var(--ahq-surface)",border:"1px solid var(--ahq-line)",color:"#fff",fontSize:12};
const eur=x=>{if(x===null||x===undefined||!Number.isFinite(Number(x)))return "—";const a=Math.abs(x);
 return "€"+(a>=1e9?(x/1e9).toFixed(2)+"B":a>=1e6?(x/1e6).toFixed(1)+"M":a>=1e3?(x/1e3).toFixed(1)+"K":Math.round(x));};
const pct=(x,dp=1)=>x===null||x===undefined||!Number.isFinite(Number(x))?"—":Number(x).toFixed(dp)+"%";
const day=d=>!d?"—":new Date(d+"T00:00:00Z").toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"});
const sday=d=>!d?"":new Date(d+"T00:00:00Z").toLocaleDateString("en-US",{month:"short",day:"numeric",timeZone:"UTC"});
const th="whitespace-nowrap px-3 py-2 text-left font-mono text-[10px] uppercase tracking-[.12em] text-muted";
const thr=th+" text-right";
const td="px-3 py-2 align-top text-sm";
const tdr=td+" text-right font-mono";

function Kpi({label,value,sub}){return <div className="rounded-lg border border-line bg-surface/70 p-4"><p className="text-xs text-muted">{label}</p><p className="mt-1.5 font-display text-2xl font-semibold text-body">{value}</p>{sub&&<p className="mt-1 text-xs text-muted">{sub}</p>}</div>;}

/** A thin 100% bar of a row's book-type mix. */
function MixBar({mix}){
 return <span className="inline-flex h-2 w-28 overflow-hidden rounded-full bg-[var(--ahq-line)] align-middle" aria-hidden="true">
  {ORDER.map(k=>mix?.[k]>0?<span key={k} style={{width:mix[k]+"%",background:COLOR[k]}}/>:null)}
 </span>;
}

export default function EuropeDarkPool(){
 const [d,setD]=useState(null);const [err,setErr]=useState(null);
 useEffect(()=>{
  const ctrl=new AbortController();
  fetch("/api/dark-pool/europe",{signal:ctrl.signal}).then(r=>r.json()).then(j=>j.ok?setD(j):setErr(j.error||"Unavailable"))
   .catch(e=>{if(e.name!=="AbortError")setErr("European venue data temporarily unavailable");});
  return ()=>ctrl.abort();
 },[]);
 if(err)return <p className="p-4 text-sm text-rose-400" role="alert">{err}</p>;
 if(!d)return <p className="p-4 text-sm text-muted">Loading Cboe Europe venue data…</p>;
 const segs=ORDER.filter(k=>d.mix[k]>0).map(k=>({key:k,label:LABEL[k],value:d.mix[k]/100*d.total,kind:k==="dark"?"pool":k==="lit"||k==="auction"?"lit":"otc",shade:k==="auction"?.55:1}));
 const offBook=(d.mix.dark||0)+(d.mix.periodic||0);
 const maxShare=d.venues[0]?.share||1;
 return <div>
  <section className="border-b border-line p-5 md:p-7" aria-labelledby="eu-split-title">
   <h2 id="eu-split-title" className="max-w-4xl font-display text-2xl font-semibold leading-tight tracking-tight text-body md:text-3xl">
    <span className="text-[#22c3d6]"><CountUp value={d.mix.dark} format={v=>v.toFixed(1)+"%"}/></span> of European on-book equity trading on {day(d.date)} matched in dark books, and <CountUp value={d.mix.auction} format={v=>v.toFixed(1)+"%"}/> in the exchanges' auctions.
   </h2>
   <p className="mt-3 max-w-3xl text-sm leading-6 text-muted">The band is all {eur(d.total)} traded across the venues Cboe Europe tracks. Europe works differently from the US: the closing auction is large, dark trading is capped by MiFID II, and MTFs run periodic auctions as an alternative to dark books. Point at a segment for its numbers.</p>
   <div className="mt-6"><Split segments={segs} height={96} fmt={eur} unit="" ariaLabel="Share of European volume by order-book type" legendColor={s=>COLOR[s.key]}/></div>
  </section>
  <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
   <Kpi label="Traded on tracked venues" value={<CountUp value={d.total} format={eur}/>} sub={day(d.date)+", euro notional"}/>
   <Kpi label="Lit order books" value={<CountUp value={d.mix.lit} format={v=>v.toFixed(1)+"%"}/>} sub={"20-day average "+pct(d.mix20.lit)}/>
   <Kpi label="Dark books" value={<CountUp value={d.mix.dark} format={v=>v.toFixed(1)+"%"}/>} sub={"20-day average "+pct(d.mix20.dark)}/>
   <Kpi label="Dark plus periodic auctions" value={<CountUp value={offBook} format={v=>v.toFixed(1)+"%"}/>} sub="trading that is not continuous lit matching or an exchange auction"/>
  </div>
  {d.series.length>1&&<>
   <h3 className="px-4 pt-2 text-sm font-semibold">How the mix changes day to day</h3>
   <div className="h-[260px] w-full px-2 py-3"><ResponsiveContainer width="100%" height="100%">
    <AreaChart data={d.series} stackOffset="expand"><CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.09}/>
     <XAxis dataKey="date" tickFormatter={sday} tick={{fontSize:11}} minTickGap={30}/><YAxis tick={{fontSize:11}} width={45} tickFormatter={v=>Math.round(v*100)+"%"}/>
     <Tooltip contentStyle={tip} labelFormatter={day} formatter={(v,n)=>[pct(v),n]}/><Legend wrapperStyle={{fontSize:12}}/>
     {ORDER.map(k=><Area key={k} type="monotone" dataKey={k} name={LABEL[k]} stackId="1" stroke={COLOR[k]} fill={COLOR[k]} fillOpacity={k==="dark"?.55:.35} animationDuration={1000}/>)}
    </AreaChart></ResponsiveContainer></div>
  </>}
  <h3 className="px-4 pt-4 text-sm font-semibold">Venues ranked by value traded</h3>
  <p className="px-4 pt-1 text-xs text-muted">Gold bars are listing exchanges; cyan bars are MTFs and dark venues that compete with them.</p>
  <div className="mt-2 pb-2"><RankBars color="#E3BE4F" max={maxShare} head={["Venue","Value","Share","20-day share"]}
   rows={d.venues.map(v=>({key:v.venue,label:v.name,sub:v.primary?"exchange":"MTF",value:v.share,color:v.primary?"#E3BE4F":C.ats,cells:[eur(v.total),pct(v.share),pct(v.share20)]}))}/></div>
  <div className="overflow-x-auto p-4"><h3 className="text-sm font-semibold">How each venue trades</h3>
   <table className="mt-2 w-full min-w-[720px]"><thead><tr><th className={th}>Venue</th><th className={th}>Book mix</th><th className={thr}>Lit</th><th className={thr}>Auctions</th><th className={thr}>Periodic</th><th className={thr}>Dark</th><th className={thr}>Avg trade</th></tr></thead>
    <tbody>{d.venues.map(v=><tr key={v.venue} className="border-t border-line/60"><td className={td}>{v.name}</td><td className={td}><MixBar mix={v.mix}/></td><td className={tdr}>{pct(v.mix.lit)}</td><td className={tdr}>{pct(v.mix.auction)}</td><td className={tdr}>{pct(v.mix.periodic)}</td><td className={tdr}>{pct(v.mix.dark)}</td><td className={tdr}>{eur(v.avgTrade)}</td></tr>)}</tbody></table></div>
  <div className="overflow-x-auto p-4"><h3 className="text-sm font-semibold">By market</h3>
   <p className="mt-1 text-xs text-muted">Where shares listed in each market traded, and how much stayed on the home exchange.</p>
   <table className="mt-2 w-full min-w-[760px]"><thead><tr><th className={th}>Market</th><th className={thr}>Value</th><th className={th}>Book mix</th><th className={thr}>Dark</th><th className={thr}>Auctions</th><th className={th}>Home exchange</th><th className={thr}>Its share</th></tr></thead>
    <tbody>{d.markets.map(m=><tr key={m.market} className="border-t border-line/60"><td className={td}>{m.name}</td><td className={tdr}>{eur(m.total)}</td><td className={td}><MixBar mix={m.mix}/></td><td className={tdr}>{pct(m.mix.dark)}</td><td className={tdr}>{pct(m.mix.auction)}</td><td className={td+" text-xs text-muted"}>{m.primary||"—"}</td><td className={tdr+" whitespace-nowrap"}>{pct(m.primaryShare)}{m.primaryShare!=null&&<Inline frac={m.primaryShare/100} color={C.lit}/>}</td></tr>)}</tbody></table></div>
  <p className="border-t border-line p-3 text-xs leading-6 text-muted">Source: Cboe Global Markets, European Equities Market Share, on-book trading by market and venue, {day(d.date)} ({d.daysStored} sessions stored). Values are euro notional for completed sessions; today's intraday figures are not shown. "Dark books" are non-displayed order books, including large-in-scale block venues such as Cboe BIDS. Off-book trading (OTC and systematic internaliser trades reported to APAs) is not included. Totals cover the venues Cboe tracks, not every European trading venue.</p>
 </div>;
}
