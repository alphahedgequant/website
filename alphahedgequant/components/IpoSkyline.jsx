"use client";
// Premium skyline: every live IPO as a column rising from its issue price (0%) to the AHQ Expected Premium (our own
// estimate from NSE QIB subscription, no grey-market input), with its likely range as a band.
// Colour: champagne = premium, rose = discount.
import {useEffect,useMemo,useRef,useState} from "react";

const n=x=>typeof x==="number"&&Number.isFinite(x)?x:null;
const pct=x=>n(x)===null?"—":(x>0?"+":"")+x.toFixed(1)+"%";
const rs=x=>n(x)===null?"—":"₹"+x.toLocaleString("en-IN",{maximumFractionDigits:2});
const short=name=>String(name||"").replace(/\b(limited|ltd\.?|technologies|industries|holdings|india|private)\b/gi,"").replace(/\(.*?\)/g,"").replace(/\s+/g," ").trim().split(" ").slice(0,2).join(" ");

export function useInView(){
 const ref=useRef(null);const [on,setOn]=useState(false);
 useEffect(()=>{const el=ref.current;if(!el)return;
  if(!("IntersectionObserver" in window)){setOn(true);return;}
  const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){requestAnimationFrame(()=>setOn(true));io.disconnect();}},{threshold:.2});
  io.observe(el);return ()=>io.disconnect();},[]);
 return [ref,on];
}
/** Counts up once when it comes into view; plain text when motion is reduced. */
export function CountUp({value,format=v=>Math.round(v).toLocaleString("en-IN"),duration=1100}){
 const [ref,on]=useInView();const [v,setV]=useState(null);
 useEffect(()=>{
  if(!on||n(value)===null)return;
  if(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches){setV(value);return;}
  let raf;const t0=performance.now();
  const step=t=>{const k=Math.min(1,(t-t0)/duration);setV(value*(1-Math.pow(1-k,3)));if(k<1)raf=requestAnimationFrame(step);};
  raf=requestAnimationFrame(step);return ()=>cancelAnimationFrame(raf);
 },[on,value,duration]);
 return <span ref={ref} className="ipo-countup">{n(value)===null?"—":format(v??0)}</span>;
}

/** Small premium meter for a table cell: centred at 0, ±40% full scale. */
export function GmpMeter({value}){
 const v=n(value);if(v===null)return null;
 const w=Math.min(50,Math.abs(v)/40*50);
 return <span className={"ipo-gmp-meter "+(v>=0?"is-up":"is-down")} aria-hidden="true"><i style={{width:w+"%",[v>=0?"left":"right"]:"50%"}}/></span>;
}

export default function IpoSkyline({rows,onOpen}){
 const [ref,on]=useInView();
 const [active,setActive]=useState(null);
 const cols=useMemo(()=>rows.map(r=>({ipo:r,g:n(r.ahqPremium?.pct),lo:n(r.ahqPremium?.lowPct),hi:n(r.ahqPremium?.highPct),est:null})),[rows]);
 const top=Math.max(10,...cols.flatMap(c=>[c.g,c.hi].filter(x=>x!==null&&x>0)));
 const bottom=Math.min(0,...cols.flatMap(c=>[c.g,c.lo].filter(x=>x!==null&&x<0)));
 const span=top-bottom||1,zero=top/span*100; // baseline position from the top, in %
 const y=v=>(top-v)/span*100;
 const priced=cols.filter(c=>c.g!==null);
 const hottest=[...priced].sort((a,b)=>b.g-a.g)[0];
 const a=active!==null?cols[active]:null;
 if(!cols.length)return null;
 return <section className={"ipo-skyline"+(on?" is-on":"")} ref={ref} aria-labelledby="ipo-skyline-title">
  <div className="ipo-skyline-head">
   <div><h3 id="ipo-skyline-title">AHQ Expected Premium, issue by issue</h3>
    <p>Each column rises from the issue price to our own estimated listing premium, worked out from how much institutions (QIBs) bid on NSE and BSE combined. The faint band is the likely range. Mainboard issues, once QIBs have bid.</p></div>
   {hottest&&<p className="ipo-skyline-hot"><span>Highest expected premium</span><strong>{short(hottest.ipo.name)}</strong><em>{pct(hottest.g)}</em></p>}
  </div>
  <div className="ipo-skyline-scroll"><div className="ipo-skyline-plot" role="list" style={{"--zero":zero+"%","--cols":cols.length}}>
   <div className="ipo-skyline-zero" style={{top:zero+"%"}}><span>Issue price</span></div>
   {[top,top/2].filter(v=>v>0).map(v=><div key={v} className="ipo-skyline-grid" style={{top:y(v)+"%"}}><span>+{Math.round(v)}%</span></div>)}
   {cols.map((c,i)=>{
    const up=c.g!==null&&c.g>=0;
    const barTop=c.g===null?zero:up?y(c.g):zero,barH=c.g===null?0:Math.abs(c.g)/span*100;
    return <div role="listitem" key={c.ipo.id} className={"ipo-sky-col"+(active===i?" is-active":"")+(active!==null&&active!==i?" is-dim":"")}>
     <button type="button" className="ipo-sky-hit" onClick={()=>onOpen(c.ipo)} onMouseEnter={()=>setActive(i)} onMouseLeave={()=>setActive(null)} onFocus={()=>setActive(i)} onBlur={()=>setActive(null)}
      aria-label={`${c.ipo.name}: AHQ Expected Premium ${c.g===null?"not available yet":pct(c.g)}${c.lo!==null?", likely "+pct(c.lo)+" to "+pct(c.hi):""}. Open details`}>
      {c.lo!==null&&c.hi!==null&&<span className="ipo-sky-band" style={{top:y(c.hi)+"%",height:(c.hi-c.lo)/span*100+"%",transitionDelay:(300+i*60)+"ms"}}/>}
      {c.g!==null?<span className={"ipo-sky-bar "+(up?"is-up":"is-down")} style={{top:barTop+"%",height:Math.max(.8,barH)+"%",transformOrigin:up?"bottom":"top",transitionDelay:i*60+"ms"}}>
        <b className="ipo-sky-value" style={{[up?"bottom":"top"]:"100%"}}>{pct(c.g)}</b></span>
       :<span className="ipo-sky-none" style={{top:zero+"%"}}>{c.ipo.status==="upcoming"?"Opens soon":c.ipo.segment!=="Mainboard"?"No estimate for SME":c.ipo.status==="open"?"Awaiting QIB bids":"No QIB figure"}</span>}
      {c.est!==null&&<span className="ipo-sky-est" style={{top:y(c.est)+"%",transitionDelay:(500+i*60)+"ms"}}/>}
     </button>
     <span className="ipo-sky-label"><i className={"ipo-sky-dot is-"+c.ipo.status}/>{short(c.ipo.name)}</span>
    </div>;})}
  </div></div>
  <div className="ipo-skyline-read" aria-live="polite">
   {a?<p><strong>{a.ipo.name}</strong> <span>AHQ Expected Premium {a.g===null?"not available yet":rs(a.ipo.ahqPremium.premium)+" ("+pct(a.g)+")"}</span>{a.g!==null&&<span>expected listing {rs(a.ipo.ahqPremium.price)} (likely {pct(a.lo)} to {pct(a.hi)})</span>}{a.ipo.ahqDemand&&<span>demand score {a.ipo.ahqDemand.score}/100</span>}{n(a.ipo.subscription)!==null&&<span>subscribed {a.ipo.subscription}×</span>}</p>
    :<p className="ipo-skyline-legend"><span><i className="ipo-sky-dot is-open"/>Open</span><span><i className="ipo-sky-dot is-closed"/>Awaiting listing</span><span><i className="ipo-sky-dot is-upcoming"/>Upcoming</span><span>Pick a column for its numbers, click for details</span></p>}
  </div>
 </section>;
}
