"use client";
// Visual building blocks for the Dark Pool & ECN Tracker.
// Colour carries meaning: gold = lit exchanges, cyan = dark pools (ATS), steel = wholesalers / other off-exchange.
import {useEffect,useRef,useState} from "react";

export const C={lit:"rgb(var(--ahq-gold-rgb))",ats:"#22c3d6",otc:"#5b84b1",short:"var(--ahq-loss)"};
export const litShade=a=>`rgb(var(--ahq-gold-rgb) / ${a})`;

export const DP_CSS=`
.dp-seg{transition:flex-basis 1.15s cubic-bezier(.2,.8,.15,1),opacity .4s ease;min-width:0}
.dp-pool{position:relative;overflow:hidden;background:linear-gradient(180deg,rgba(34,195,214,.16),rgba(34,195,214,.03) 70%),#070b12;box-shadow:inset 0 0 0 1px rgba(34,195,214,.35),inset 0 18px 40px -20px rgba(34,195,214,.45)}
.dp-pool::before,.dp-pool::after{content:"";position:absolute;inset:-40px;pointer-events:none;
 background-image:radial-gradient(circle,rgba(34,195,214,.9) 0 1px,transparent 1.6px),radial-gradient(circle,rgba(160,235,245,.6) 0 .8px,transparent 1.4px);
 background-size:38px 31px,23px 19px;background-position:0 0,11px 7px;opacity:.55;animation:dp-drift 26s linear infinite}
.dp-pool::after{background-size:61px 47px,47px 53px;opacity:.35;animation-duration:41s;animation-direction:reverse;filter:blur(.4px)}
@keyframes dp-drift{to{transform:translate3d(-120px,18px,0)}}
.dp-pool .dp-sheen{position:absolute;inset:0;background:linear-gradient(100deg,transparent 30%,rgba(34,195,214,.16) 48%,transparent 62%);transform:translateX(-100%);animation:dp-sheen 7s ease-in-out 1.4s infinite}
@keyframes dp-sheen{0%{transform:translateX(-100%)}55%,100%{transform:translateX(100%)}}
.dp-lit{position:relative;overflow:hidden}
.dp-lit::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(255,255,255,.22),transparent 45%);mix-blend-mode:overlay}
.dp-bar{transform-origin:left;transform:scaleX(0);transition:transform .9s cubic-bezier(.2,.8,.15,1)}
.dp-on .dp-bar{transform:scaleX(1)}
.dp-panel{animation:dp-in .45s cubic-bezier(.2,.8,.2,1)}
@keyframes dp-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.dp-seg:focus-visible,.dp-row:focus-visible{outline:2px solid rgb(var(--ahq-gold-rgb));outline-offset:2px}
@media (prefers-reduced-motion:reduce){
 .dp-seg,.dp-bar{transition:none}.dp-bar{transform:none}
 .dp-pool::before,.dp-pool::after,.dp-pool .dp-sheen,.dp-panel{animation:none}
}`;

export function useReducedMotion(){
 const [r,setR]=useState(false);
 useEffect(()=>{const q=window.matchMedia("(prefers-reduced-motion: reduce)");setR(q.matches);const f=e=>setR(e.matches);q.addEventListener?.("change",f);return ()=>q.removeEventListener?.("change",f);},[]);
 return r;
}
/** true one frame after mount (so CSS transitions run), or when the element scrolls into view. */
export function useReveal(){
 const ref=useRef(null);const [on,setOn]=useState(false);
 useEffect(()=>{
  const el=ref.current;if(!el)return;
  if(!("IntersectionObserver" in window)){setOn(true);return;}
  const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){requestAnimationFrame(()=>setOn(true));io.disconnect();}},{threshold:.15});
  io.observe(el);return ()=>io.disconnect();
 },[]);
 return [ref,on];
}
/** Counts up to `value` once when it first appears. */
export function CountUp({value,format=v=>v,duration=1300}){
 const reduced=useReducedMotion();const [ref,on]=useReveal();const [v,setV]=useState(null);
 useEffect(()=>{
  if(!on||value===null||value===undefined||!Number.isFinite(value))return;
  if(reduced){setV(value);return;}
  let raf;const t0=performance.now();
  const step=t=>{const k=Math.min(1,(t-t0)/duration);setV(value*(1-Math.pow(1-k,3)));if(k<1)raf=requestAnimationFrame(step);};
  raf=requestAnimationFrame(step);return ()=>cancelAnimationFrame(raf);
 },[on,value,reduced,duration]);
 return <span ref={ref} className="tabular-nums">{value===null||value===undefined?"—":format(v??0)}</span>;
}

/**
 * The split: one band that is 100% of the volume, cut into segments.
 * segments: [{key,label,value,kind:"lit"|"pool"|"otc",shade,detail}]; `under` (optional) splits the pool segment underneath.
 */
export function Split({segments,height=96,under=null,fmt,ariaLabel,unit=" shares",legendColor=null}){
 const [ref,on]=useReveal();const [active,setActive]=useState(null);
 const total=segments.reduce((s,x)=>s+(x.value||0),0)||1;
 const poolIdx=segments.findIndex(s=>s.kind==="pool");
 const before=segments.slice(0,poolIdx<0?segments.length:poolIdx).reduce((s,x)=>s+x.value,0)/total*100;
 const poolPct=poolIdx<0?0:segments[poolIdx].value/total*100;
 const act=active!==null?segments[active]:null;
 return <div ref={ref} aria-label={ariaLabel} role="group">
  <div className="flex w-full gap-[3px] overflow-hidden rounded-lg" style={{height}}>
   {segments.map((s,i)=>{const pct=s.value/total*100;
    const bg=s.kind==="lit"?litShade(s.shade??1):s.kind==="otc"?`linear-gradient(180deg,rgba(91,132,177,.55),rgba(91,132,177,.22))`:undefined;
    return <button key={s.key} type="button" onMouseEnter={()=>setActive(i)} onMouseLeave={()=>setActive(null)} onFocus={()=>setActive(i)} onBlur={()=>setActive(null)}
     aria-label={`${s.label}: ${pct.toFixed(1)}%`}
     className={"dp-seg relative flex flex-col justify-end overflow-hidden px-2 pb-2 text-left first:rounded-l-lg last:rounded-r-lg "+(s.kind==="pool"?"dp-pool":"dp-lit")}
     style={{flexBasis:on?pct+"%":"0%",flexGrow:0,flexShrink:1,background:bg,opacity:active===null||active===i?1:.45,transitionDelay:on?`${i*70}ms`:"0ms"}}>
     {s.kind==="pool"&&<span className="dp-sheen" aria-hidden="true"/>}
     {pct>=7&&<span className={"relative z-[1] truncate text-[11px] font-semibold leading-tight "+(s.kind==="lit"?"text-[#141006]":"text-[#bff3fa]")}>{s.label}<span className="block font-normal opacity-80">{pct.toFixed(1)}%</span></span>}
    </button>;})}
  </div>
  {under&&poolIdx>=0&&<div className={"relative mt-1.5 h-2 "+(on?"dp-on":"")} aria-hidden="true">
   <div className="absolute top-0 flex h-2 overflow-hidden rounded-full" style={{left:before+"%",width:poolPct+"%"}}>
    {under.map((u,i)=><div key={u.key} className="dp-bar h-full" style={{width:u.pct+"%",background:u.kind==="ats"?C.ats:C.otc,transitionDelay:(900+i*120)+"ms"}}/>)}
   </div>
  </div>}
  <div className="mt-3 min-h-[2.5rem] text-sm" aria-live="polite">
   {act?<p><span className="font-semibold text-body">{act.label}</span> <span className="text-muted">{(act.value/total*100).toFixed(2)}% of volume, {fmt?fmt(act.value):act.value}{unit}{act.detail?". "+act.detail:""}</span></p>
    :<div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">{segments.map(s=><span key={s.key} className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-sm" style={{background:legendColor?.(s)||(s.kind==="lit"?litShade(s.shade??1):s.kind==="pool"?C.ats:C.otc)}}/>{s.label} {(s.value/total*100).toFixed(1)}%</span>)}</div>}
  </div>
 </div>;
}

/** Ranked horizontal bars that grow when shown. rows: [{key,label,sub,value,share,cells:[...]}] */
export function RankBars({rows,color,fmt,head,max=null}){
 const [ref,on]=useReveal();
 const top=max??Math.max(...rows.map(r=>r.value||0),1);
 return <div ref={ref} className={on?"dp-on":""}>
  {head&&<div className="grid grid-cols-[2rem_minmax(0,1fr)_repeat(3,minmax(4.5rem,6rem))] gap-3 px-3 pb-2 text-[11px] text-muted"><span/>{head.map((h,i)=><span key={i} className={i?"text-right":""}>{h}</span>)}</div>}
  <ol>{rows.map((r,i)=><li key={r.key} className="dp-row grid grid-cols-[2rem_minmax(0,1fr)_repeat(3,minmax(4.5rem,6rem))] items-center gap-3 border-t border-line px-3 py-2.5">
   <span className="font-mono text-xs text-muted tabular-nums">{i+1}</span>
   <div className="min-w-0">
    <div className="flex items-baseline gap-2"><span className="truncate text-sm text-body">{r.label}</span>{r.sub&&<span className="shrink-0 font-mono text-[10px] text-muted">{r.sub}</span>}</div>
    <div className="mt-1.5 h-1.5 w-full rounded-full bg-[var(--ahq-line)]"><div className="dp-bar h-full rounded-full" style={{width:Math.max(1.5,(r.value/top)*100)+"%",background:`linear-gradient(90deg,${r.color||color},${r.color||color}99)`,boxShadow:`0 0 12px -2px ${r.color||color}`,transitionDelay:Math.min(i,14)*45+"ms"}}/></div>
   </div>
   {r.cells.map((c,k)=><span key={k} className="text-right font-mono text-sm tabular-nums">{c}</span>)}
  </li>)}</ol>
 </div>;
}

/** A small inline bar for table cells (0..1). */
export function Inline({frac,color=C.ats}){
 return <span className="ml-2 inline-block h-1 w-14 rounded-full bg-[var(--ahq-line)] align-middle"><span className="block h-full rounded-full" style={{width:Math.max(2,Math.min(1,frac)*100)+"%",background:color}}/></span>;
}
/** Short ratio meter, 50% marked. */
export function Meter({pct}){
 if(pct===null||pct===undefined)return <span className="text-muted">—</span>;
 return <span className="inline-flex items-center gap-2"><span className="tabular-nums">{pct.toFixed(1)}%</span><span className="relative inline-block h-1.5 w-12 rounded-full bg-[var(--ahq-line)]"><span className="absolute inset-y-0 left-0 rounded-full" style={{width:Math.min(100,pct)+"%",background:C.short,opacity:.75}}/><span className="absolute -top-0.5 h-2.5 w-px bg-muted" style={{left:"50%"}}/></span></span>;
}
