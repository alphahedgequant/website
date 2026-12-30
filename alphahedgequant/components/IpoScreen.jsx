"use client";
import IpoSkyline,{CountUp,GmpMeter} from "@/components/IpoSkyline";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {verifiedIpoReference,IPO_REFERENCE_AS_OF} from "@/lib/ipoVerifiedEvents.mjs";
import {buildIpoIcs,icsFileName,ipoCalendarEvents,parseWatchlist,toggleWatch,WATCH_KEY} from "@/lib/ipoCalendar.mjs";

const TABS=[
 {key:"live",label:"GMP board",empty:"No open, upcoming or awaiting-listing IPOs are in the current feed."},
 {key:"open",label:"Open now",empty:"No IPOs with a confirmed active bidding window are in the current feed."},
 {key:"upcoming",label:"Upcoming",empty:"No upcoming IPOs with announced dates are in the current feed."},
 {key:"pipeline",label:"Awaiting dates",empty:"No tracked offers without a confirmed bidding window."},
 {key:"closed",label:"Closed issues",empty:"No closed IPOs are in the current feed."},
 {key:"listed",label:"Recently listed",empty:"No recent listings are available in the current feed."},
 {key:"other",label:"Other statuses",empty:"No issues with an unrecognized source status."}
];
const number=x=>typeof x==="number"&&Number.isFinite(x)?x:null;
const rupees=x=>number(x)===null?"—":"₹"+new Intl.NumberFormat("en-IN",{maximumFractionDigits:2}).format(x);
const plain=x=>number(x)===null?"—":new Intl.NumberFormat("en-IN",{maximumFractionDigits:2}).format(x);
const times=x=>number(x)===null?"—":plain(x)+"×";
const percent=x=>number(x)===null?"—":(x>0?"+":"")+plain(x)+"%";
const day=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)?x:null;
function dateLabel(x){
 if(!day(x))return "—";
 return new Intl.DateTimeFormat("en-IN",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(x+"T00:00:00Z"));
}
function timestamp(x){
 if(!x||Number.isNaN(Date.parse(x)))return null;
 return new Intl.DateTimeFormat("en-IN",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",timeZone:"Asia/Kolkata",hour12:true}).format(new Date(x))+" IST";
}
function todayInIndia(){
 const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
 const value=k=>parts.find(x=>x.type===k)?.value;
 return value("year")+"-"+value("month")+"-"+value("day");
}
function daysBetween(today,next){
 if(!day(next))return null;
 const a=Date.parse(today+"T00:00:00Z"),b=Date.parse(next+"T00:00:00Z");
 return Number.isFinite(a)&&Number.isFinite(b)?Math.round((b-a)/86400000):null;
}
function Delta({value}){
 if(number(value)===null)return <span className="ipo-no-data">Not available</span>;
 const positive=value>0,negative=value<0;
 return <span className={positive?"ipo-positive":negative?"ipo-negative":"ipo-neutral"}>{percent(value)}</span>;
}
function Metric({label,value,note}){
 return <div className="ipo-metric"><span>{label}</span><strong>{typeof value==="number"?<CountUp value={value}/>:value}</strong><small>{note}</small></div>;
}
function Fact({label,children}){
 return <div className="ipo-fact"><span>{label}</span><strong>{children??"—"}</strong></div>;
}
function Gmp({ipo,showPercent=true}){
 if(ipo.gmpDisputed)return <span className="ipo-disputed">Disputed · withheld</span>;
 if(number(ipo.gmp)===null)return <span className="ipo-no-data">Not reported</span>;
 return <><strong className="ipo-gmp-amount">{rupees(ipo.gmp)}</strong>{showPercent&&number(ipo.gmpPct)!==null?<small className="ipo-gmp-percent">{percent(ipo.gmpPct)} implied</small>:null}</>;
}
function Chart({history}){
 const rows=(history||[]).filter(x=>number(x.gmp)!==null&&day(x.observedAt)).slice().sort((a,b)=>a.observedAt.localeCompare(b.observedAt)).slice(-24);
 if(rows.length<2)return null;
 const vals=rows.map(x=>x.gmp),low=Math.min(...vals),high=Math.max(...vals),span=Math.max(1,high-low);
 const points=rows.map((x,i)=>[14+i*(492/Math.max(1,rows.length-1)),102-(x.gmp-low)*80/span].join(",")).join(" ");
 return <div className="ipo-history-chart"><svg viewBox="0 0 520 120" role="img" aria-label="Reported historical grey-market premium, unofficial rupees per share" preserveAspectRatio="none"><path d="M14 25H506M14 64H506M14 102H506" stroke="currentColor" opacity=".12" fill="none"/><polyline points={points} fill="none" stroke="#d7b477" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/></svg><div className="ipo-history-ends"><span>{dateLabel(rows[0].observedAt)} · {rupees(rows[0].gmp)}</span><span>{dateLabel(rows[rows.length-1].observedAt)} · {rupees(rows[rows.length-1].gmp)}</span></div></div>;
}
function IpoDetails({ipo,onClose}){
 const [detail,setDetail]=useState(null),[error,setError]=useState(null),[loading,setLoading]=useState(true);
 const closeRef=useRef(null),panelRef=useRef(null);
 useEffect(()=>{
  let alive=true;const ctrl=new AbortController();
  setDetail(null);setError(null);setLoading(true);
  fetch("/api/ipo?slug="+encodeURIComponent(ipo.id)+(ipo.nseSymbol?"&nse="+encodeURIComponent(ipo.nseSymbol)+(ipo.nseSeries?"&series="+encodeURIComponent(ipo.nseSeries):""):""),{cache:"no-store",signal:ctrl.signal})
   .then(r=>r.json()).then(j=>{if(!alive)return;if(j.ok)setDetail(j);else setError(j.error||"Detail feed unavailable.");})
   .catch(e=>{if(alive&&e.name!=="AbortError")setError("Detailed subscription and historical GMP are temporarily unavailable.");})
   .finally(()=>{if(alive)setLoading(false);});
  return()=>{alive=false;ctrl.abort();};
 },[ipo.id]);
 useEffect(()=>{
  const oldOverflow=document.body.style.overflow;
  document.body.style.overflow="hidden";
  closeRef.current?.focus();
  const handler=e=>{
   if(e.key==="Escape"){e.preventDefault();onClose();return;}
   if(e.key!=="Tab")return;
   const nodes=Array.from(panelRef.current?.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),[tabindex]:not([tabindex="-1"])')||[]);
   if(!nodes.length)return;
   const first=nodes[0],last=nodes[nodes.length-1];
   if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  };
  document.addEventListener("keydown",handler);
  return()=>{document.body.style.overflow=oldOverflow;document.removeEventListener("keydown",handler);};
 },[onClose]);
 const subs=detail?.subscriptions||[];
 const history=(detail?.gmpHistory||[]).filter(x=>number(x.gmp)!==null&&day(x.observedAt)).sort((a,b)=>a.observedAt.localeCompare(b.observedAt));
 const lastGmp=history.at(-1),previousGmp=history.at(-2);
 const gmpChange=lastGmp&&previousGmp?lastGmp.gmp-previousGmp.gmp:null;
 const reference=verifiedIpoReference(ipo.id);
 return <div className="ipo-modal-root">
  <button type="button" className="ipo-modal-scrim" onClick={onClose} aria-label="Close IPO detail panel"/>
  <aside ref={panelRef} className="ipo-detail-panel" role="dialog" aria-modal="true" aria-label={ipo.name+" IPO details"}>
   <div className="ipo-detail-top"><span className="ipo-eyebrow">AHQ / IPO DETAILS</span><button type="button" ref={closeRef} onClick={onClose} className="ipo-detail-close" aria-label="Close details">×</button></div>
   <p className="ipo-detail-segment">{ipo.segment} · {ipo.status.toUpperCase()}</p><h2>{ipo.name}</h2>
   <p className="ipo-detail-sub">Issue details and observed demand. Values may be delayed; reported GMP is not exchange-verified.</p>
    {reference&&<p className="ipo-correction">Source checked {dateLabel(IPO_REFERENCE_AS_OF)}: {reference.note} <a href={reference.sourceUrl} target="_blank" rel="noopener noreferrer">View primary reference ↗</a></p>}
   <div className="ipo-detail-grid">
    <Fact label="Price band">{ipo.priceBand||"—"}</Fact><Fact label="Minimum application">{rupees(ipo.minimumInvestment)}</Fact>
    <Fact label="Issue size">{number(ipo.issueSize)===null?"—":"₹"+plain(ipo.issueSize)+" Cr"}</Fact>
    <Fact label={ipo.nseSymbol&&ipo.subscription!==null?"Overall demand (NSE + BSE)":"Overall demand"}>{times(ipo.subscription)}</Fact>
    <Fact label="Opening date">{dateLabel(ipo.open)}</Fact><Fact label="Closing date">{dateLabel(ipo.close)}</Fact>
    <Fact label="Listing date">{dateLabel(ipo.listingDate)}</Fact><Fact label="Reported GMP"><Gmp ipo={ipo} showPercent={false}/></Fact>
     {number(ipo.listingPrice)!==null&&<Fact label="Actual debut price">{rupees(ipo.listingPrice)}</Fact>}
   </div>
   <CalendarButton ipo={ipo}/>
   <PriceMaths ipo={ipo}/>
   {loading?<p className="ipo-detail-state" role="status">Loading available subscription categories and GMP history…</p>:error?<p className="ipo-detail-state" role="alert">{error}</p>:<>
    <section className="ipo-detail-section"><h3>Subscription by investor category</h3>{subs.length?
      <div className="ipo-subscriptions">{subs.map((s,i)=><div className="ipo-subscription" key={s.category+"-"+i}><span>{s.category}</span><strong>{times(s.timesSub)}</strong></div>)}</div>:
      <p className="ipo-detail-muted">Category-wise subscription was not available from the connected feed.</p>}</section>
    <section className="ipo-detail-section"><h3>Reported GMP history</h3><p className="ipo-detail-muted">Historical grey-market observations, not prices quoted on a regulated exchange.</p>{lastGmp&&<p className="ipo-gmp-latest">Last recorded observation: <b>{dateLabel(lastGmp.observedAt)}</b> · {rupees(lastGmp.gmp)}{gmpChange!==null&&<> · Change vs previous observation: <b>{gmpChange>0?"+":""}{rupees(gmpChange)}</b></>}. The date does not establish intraday quote freshness.</p>}{ipo.gmpDisputed?<p className="ipo-correction">Current GMP is disputed. Historical observations below are not a consensus price.</p>:null}<Chart history={history}/>{history.length===0?<p className="ipo-detail-muted">No reported GMP history available.</p>:null}</section>
   </>}
   <div className="ipo-detail-sources"><p>For authoritative bid and issue information, verify on the exchanges. Issue data from {ipo.source==="NSE"?"NSE":ipo.source==="Xflot + NSE"?"NSE and Xflot":"Xflot"}{ipo.source!=="NSE"&&<> (<a href="https://www.xflot.com/ipo" target="_blank" rel="noopener noreferrer">Xflot</a>)</>}; GMP is unofficial{ipo.gmpSource==="InvestorGain"?<>, from <a href="https://www.investorgain.com/report/ipo-gmp-live/331/" target="_blank" rel="noopener noreferrer">InvestorGain</a></>:number(ipo.gmp)===null?" and not reported for this issue":""}.</p><div><a href="https://www.nseindia.com/market-data/all-upcoming-issues-ipo" target="_blank" rel="noopener noreferrer">NSE issue details ↗</a><a href="https://www.bseindia.com/markets/PublicIssues/IPOIssues_new.aspx?id=1&Type=p" target="_blank" rel="noopener noreferrer">BSE public issues ↗</a></div></div>
  </aside>
 </div>;
}
// ---- Price maths: GMP listing price, AHQ estimate and gain per lot (pure arithmetic on reported figures) ----
function lotMaths(ipo,lots=1){
 const p=number(ipo?.issuePrice),lot=number(ipo?.lotSize);
 if(p===null||lot===null)return null;
 const shares=lot*Math.max(1,lots),g=ipo.gmpDisputed?null:number(ipo.gmp),e=ipo.ahqEstimate||null;
 const gain=price=>number(price)===null?null:(price-p)*shares;
 return {shares,invest:p*shares,gmpPrice:g===null?null:p+g,gmpGain:g===null?null:g*shares,
  est:e,estGain:e?gain(e.price):null,estLow:e?gain(e.lowPrice):null,estHigh:e?gain(e.highPrice):null};
}
function Money({value}){
 if(number(value)===null)return <span className="ipo-no-data">—</span>;
 return <span className={value>0?"ipo-up":value<0?"ipo-down":""}>{value>0?"+":value<0?"−":""}₹{plain(Math.abs(Math.round(value)))}</span>;
}
function Estimate({est}){
 if(!est)return <span className="ipo-no-data">—</span>;
 return <span className="ipo-est"><strong>{rupees(est.price)}</strong><small>{percent(est.gainPct)}{number(est.lowPct)!==null&&number(est.highPct)!==null?<> · likely {percent(est.lowPct)} to {percent(est.highPct)}</>:null}</small></span>;
}
function PriceMaths({ipo}){
 const m=lotMaths(ipo);
 if(!m||ipo.status==="listed")return null;
 return <section className="ipo-detail-section ipo-maths"><h3>Price maths · 1 lot</h3>
  <dl>
   <dt>Investment</dt><dd>{rupees(ipo.issuePrice)} × {plain(m.shares)} shares = <b>{rupees(m.invest)}</b></dd>
   <dt>AHQ Expected Premium</dt><dd>{ipo.ahqPremium?<>{rupees(ipo.issuePrice)} {ipo.ahqPremium.premium>=0?"+":"−"} {rupees(Math.abs(ipo.ahqPremium.premium))} = <b>{rupees(ipo.ahqPremium.price)}</b> · gain <Money value={ipo.ahqPremium.premium*m.shares}/> · likely {percent(ipo.ahqPremium.lowPct)} to {percent(ipo.ahqPremium.highPct)}</>:"Shown for mainboard issues once QIBs have bid"}</dd>
   {m.gmpPrice!==null?<><dt>GMP implied listing · third-party</dt><dd>{rupees(ipo.issuePrice)} + {rupees(ipo.gmp)} = <b>{rupees(m.gmpPrice)}</b> · gain <Money value={m.gmpGain}/></dd></>:null}
   {m.est?<><dt>GMP-based estimate</dt><dd><b>{rupees(m.est.price)}</b> · gain <Money value={m.estGain}/>{number(m.estLow)!==null?<> · likely <Money value={m.estLow}/> to <Money value={m.estHigh}/></>:null}</dd></>:null}
  </dl>
 </section>;
}
function statusText(ipo,today){
 const d=x=>daysBetween(today,x);
 if(ipo.status==="open")return {tag:"Open",note:day(ipo.close)?"Closes "+dateLabel(ipo.close):"Close date pending"};
 if(ipo.status==="upcoming"){const n=d(ipo.open);return {tag:"Upcoming",note:n!==null&&n>=0?(n===0?"Opens today":"Opens in "+n+(n===1?" day":" days")):"Opens "+dateLabel(ipo.open)};}
 if(ipo.status==="closed"){const n=d(ipo.listingDate);return {tag:"Awaiting listing",note:n!==null&&n>=0?(n===0?"Lists today":"Lists "+dateLabel(ipo.listingDate)):"Listing date pending"};}
 if(ipo.status==="pipeline")return {tag:"Awaiting dates",note:"No confirmed bidding window"};
 return {tag:ipo.status,note:""};
}
function WatchStar({ipo,watch}){
 if(!watch)return null;
 const on=watch.ids.includes(ipo.id);
 return <button type="button" className={"ipo-star"+(on?" ipo-star-on":"")} aria-pressed={on} data-ahq-event="ipo_watch_toggled" onClick={()=>watch.toggle(ipo.id)} aria-label={(on?"Remove ":"Add ")+ipo.name+(on?" from":" to")+" watchlist"} title={on?"On your watchlist":"Add to watchlist"}>
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" fill={on?"currentColor":"none"} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/></svg>
 </button>;
}
function CalendarButton({ipo}){
 const events=ipoCalendarEvents(ipo);
 if(!events.length)return null;
 const download=()=>{
  const ics=buildIpoIcs(ipo,{url:typeof window!=="undefined"?window.location.origin+"/ipo":undefined});
  if(!ics)return;
  const blob=new Blob([ics],{type:"text/calendar;charset=utf-8"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=icsFileName(ipo);
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
 };
 return <div className="ipo-cal"><button type="button" className="ipo-row-btn ipo-cal-btn" data-ahq-event="ipo_calendar_added" onClick={download}>Add {events.map(e=>e.kind==="listing"?"listing":e.kind==="open"?"opening":"closing").join(", ")} date{events.length>1?"s":""} to calendar</button><small>Works with Google Calendar, Apple Calendar and Outlook. Dates can change; check the exchange notice.</small></div>;
}
// AHQ demand score (our own calculation from NSE subscription, no GMP input).
function DemandCell({d,status,symbol}){
 if(status==="upcoming")return <span className="ipo-no-data">Opens soon</span>;
 if(!d)return <span className="ipo-no-data">{!symbol?"BSE-only: no NSE bid data":status==="open"?"No bids yet":"Not available"}</span>;
 return <span className="ipo-demand"><strong>{d.score}<small>/100</small></strong> <span className={"ipo-demand-label ipo-demand-"+d.label.toLowerCase()}>{d.label}</span>
  <span className="ipo-demand-bar" aria-hidden="true"><i style={{width:d.score+"%"}}/></span>
  <small>{d.final?"Final":"Live, bidding open"}{d.basis==="total"?" · total only":""}</small></span>;
}
// AHQ Expected Premium: our own listing-premium estimate from NSE QIB subscription (no grey-market input).
function PremiumCell({p,status,segment}){
 if(status==="upcoming")return <span className="ipo-no-data">Opens soon</span>;
 if(!p)return <span className="ipo-no-data">{segment!=="Mainboard"?"No estimate for SME":status==="open"?"After QIB bids":"Not available"}</span>;
 return <span className="ipo-est"><strong className={p.pct<0?"ipo-down":"ipo-premium-up"}>{p.premium>=0?"+":"−"}{rupees(Math.abs(p.premium))}</strong><small>{percent(p.pct)} · likely {percent(p.lowPct)} to {percent(p.highPct)}{p.weak?" · weak signal":""}</small></span>;
}
function GmpTable({rows,today,onOpen,watch}){
 const anyGmp=rows.some(r=>!r.gmpDisputed&&number(r.gmp)!==null);
 return <div className="ipo-table-scroll ipo-board-table"><table className="ipo-score-table ipo-rows-in">
  <thead><tr><th>IPO</th><th>Issue price</th><th>AHQ Expected Premium<br/><small>our estimate, per share</small></th><th>Expected listing</th><th>Gain per lot<br/><small>expected</small></th><th>AHQ demand score<br/><small>from NSE subscription</small></th><th>Subscribed</th>{anyGmp?<><th>GMP · third-party<br/><small>unofficial</small></th><th>GMP-based estimate</th></>:null}<th><span className="sr-only">Details</span></th></tr></thead>
  <tbody>{rows.map((ipo,i)=>{
   const s=statusText(ipo,today),m=lotMaths(ipo),p=ipo.ahqPremium;
   const lot=number(ipo.lotSize),perLot=p&&lot!==null?p.premium*lot*Math.max(1,ipo.minimumLots||1):null;
   return <tr key={ipo.id} style={{"--i":Math.min(i,14)}}>
    <th scope="row"><span className="ipo-name-row"><button type="button" className="ipo-name-btn" data-ahq-event="ipo_issue_opened" onClick={()=>onOpen(ipo)}>{ipo.name}</button><WatchStar ipo={ipo} watch={watch}/></span><small><span className={"ipo-tag ipo-tag-"+ipo.status}>{s.tag}</span> {ipo.segment} · {s.note}</small></th>
    <td data-label="Issue price">{ipo.priceBand||"—"}{lot!==null?<small>{plain(lot)} sh/lot</small>:null}</td>
    <td data-label="AHQ Expected Premium"><PremiumCell p={p} status={ipo.status} segment={ipo.segment}/></td>
    <td data-label="Expected listing">{p?rupees(p.price):"—"}</td>
    <td data-label="Gain per lot (expected)">{perLot!==null?<Money value={perLot}/>:"—"}</td>
    <td data-label="AHQ demand score"><DemandCell symbol={ipo.symbol} d={ipo.ahqDemand} status={ipo.status}/></td>
    <td data-label="Subscribed">{times(ipo.subscription)}</td>
    {anyGmp?<><td data-label="GMP · third-party, unofficial" className="ipo-cell-secondary">{ipo.gmpDisputed?<span className="ipo-disputed">Disputed</span>:number(ipo.gmp)===null?<span className="ipo-no-data">Not reported</span>:<><strong>{rupees(ipo.gmp)}</strong><small>{percent(ipo.gmpPct)}</small></>}</td>
    <td data-label="GMP-based estimate" className="ipo-cell-secondary"><Estimate est={ipo.ahqEstimate}/>{m&&number(m.estGain)!==null?<small>per lot <Money value={m.estGain}/></small>:null}</td></>:null}
    <td data-label="" className="ipo-cell-action"><button type="button" className="ipo-row-btn" data-ahq-event="ipo_issue_opened" onClick={()=>onOpen(ipo)} aria-label={"View details for "+ipo.name}>View details</button></td>
   </tr>;
  })}</tbody></table></div>;
}
function ListedTable({rows,checked,onOpen,watch}){
 return <div className="ipo-table-scroll ipo-board-table"><table className="ipo-score-table">
  <thead><tr><th>IPO</th><th>Listed on</th><th>Issue price</th><th>Listing price</th><th>Actual listing</th><th>GMP implied (day before)</th><th>GMP-based estimate</th><th><span className="sr-only">Details</span></th></tr></thead>
  <tbody>{rows.map(ipo=>{const c=checked[ipo.id];return <tr key={ipo.id}>
   <th scope="row"><span className="ipo-name-row"><button type="button" className="ipo-name-btn" data-ahq-event="ipo_issue_opened" onClick={()=>onOpen(ipo)}>{ipo.name}</button><WatchStar ipo={ipo} watch={watch}/></span><small>{ipo.segment}</small></th>
   <td data-label="Listed on">{dateLabel(ipo.listingDate)}</td><td data-label="Issue price">{rupees(ipo.issuePrice)}</td><td data-label="Listing price">{rupees(ipo.listingPrice)}</td>
   <td data-label="Actual listing"><Delta value={ipo.listingGain}/></td>
   <td data-label="GMP implied (day before)">{c?percent(c.gmpPct):<span className="ipo-no-data">—</span>}</td>
   <td data-label="GMP-based estimate">{c?percent(c.estimatePct):<span className="ipo-no-data">—</span>}</td>
   <td data-label="" className="ipo-cell-action"><button type="button" className="ipo-row-btn" data-ahq-event="ipo_issue_opened" onClick={()=>onOpen(ipo)} aria-label={"View details for "+ipo.name}>View details</button></td>
  </tr>;})}</tbody></table></div>;
}
function Calculator({rows}){
 const options=useMemo(()=>rows.filter(x=>number(x.issuePrice)!==null&&number(x.lotSize)!==null&&x.status!=="listed"),[rows]);
 const [id,setId]=useState(""),[lots,setLots]=useState(1);
 const ipo=options.find(x=>x.id===id)||options.find(x=>number(x.gmp)!==null)||options[0];
 if(!ipo)return null;
 const m=lotMaths(ipo,lots);
 return <section className="ipo-calc" aria-label="IPO gain calculator">
  <div className="ipo-calc-head"><span className="ipo-eyebrow">CALCULATOR</span><h3>What could <em>{lots===1?"one lot":lots+" lots"}</em> make on listing day?</h3></div>
  <div className="ipo-calc-inputs">
   <label className="ipo-filter-label"><span>IPO</span><select value={ipo.id} onChange={e=>setId(e.target.value)} aria-label="Calculator IPO">{options.map(x=><option key={x.id} value={x.id}>{x.name}{number(x.gmp)===null?" (no GMP)":""}</option>)}</select></label>
   <label className="ipo-filter-label"><span>Lots</span><input type="number" min="1" max="200" value={lots} onChange={e=>setLots(Math.max(1,Math.min(200,Math.floor(Number(e.target.value)||1))))} aria-label="Number of lots"/></label>
  </div>
  <div className="ipo-calc-out">
   <div><span>You invest</span><strong>{rupees(m.invest)}</strong><small>{rupees(ipo.issuePrice)} × {plain(m.shares)} shares</small></div>
   <div><span>If it lists at GMP</span><strong><Money value={m.gmpGain}/></strong><small>{m.gmpPrice===null?"No reported GMP":"Listing ₹"+plain(m.gmpPrice)+" ("+percent(ipo.gmpPct)+")"}</small></div>
   <div><span>GMP-based estimate</span><strong><Money value={m.estGain}/></strong><small>{m.est?<>Likely <Money value={m.estLow}/> to <Money value={m.estHigh}/></>:"Needs a GMP and enough past listings"}</small></div>
  </div>
  <p className="ipo-calc-note">Before charges and taxes. Assumes full allotment at the upper price band; most retail applications in busy IPOs get fewer shares or none.</p>
 </section>;
}
function ModelCard({model}){
 const segs=model?.segments||{},ready=Object.values(segs).some(s=>s?.n>=5);
 return <section className="ipo-model" aria-labelledby="ipo-model-title">
  <div className="ipo-model-head"><span className="ipo-eyebrow">02 / HOW GOOD IS GMP?</span>
   <h3 id="ipo-model-title">GMP-based estimate vs <em>what actually happened.</em></h3>
   <p>GMP is a rumour market, so we test it. For every past IPO with a GMP history we take the last GMP before listing and compare it with the real listing-day gain. The GMP-based estimate adjusts GMP by that track record, separately for Mainboard and SME, and is only used where it beat the plain GMP on IPOs it had not seen.</p></div>
  {!ready?<p className="ipo-alert">Building the track record. Each 3-hourly update adds recently listed IPOs; estimates appear once a board has at least 5 past listings with GMP history. {model?.trainedOn?model.trainedOn+" collected so far.":""}</p>:
  <div className="ipo-model-stats">{["Mainboard","SME"].map(k=>{const s=segs[k];if(!s||!s.n)return null;return <div key={k} className="ipo-model-stat">
   <span>{k} · {s.n} past IPOs</span>
   <strong>{plain(s.method==="model"?s.maeModel:s.maeNaive)} pts</strong>
   <small>Average miss of the {s.method==="model"?"GMP-based estimate":"GMP"} vs actual listing{s.method==="model"&&number(s.maeNaive)!==null?" (plain GMP: "+plain(s.maeNaive)+" pts)":" · AHQ calibration not better yet, so GMP is used as is"}</small>
   {s.method==="model"?<small>Formula now: gain % = {plain(s.a)} + {plain(s.b)} × GMP %</small>:null}
   <small>Direction right (gain vs loss): {plain(s.directionHitPct)}%{s.pooled?" · fitted with both boards (small sample)":""}</small>
  </div>;})}</div>}
  {Array.isArray(model?.recent)&&model.recent.length>0&&<div className="ipo-table-scroll"><table className="ipo-score-table">
   <thead><tr><th>IPO</th><th>Listed</th><th>GMP implied</th><th>GMP-based estimate</th><th>Actual listing</th></tr></thead>
   <tbody>{model.recent.slice(0,10).map(r=><tr key={r.slug}><th scope="row">{r.name}<small>{r.segment}</small></th><td>{dateLabel(r.listingDate)}</td><td>{percent(r.gmpPct)}</td><td>{percent(r.estimatePct)}</td><td><Delta value={r.actualPct}/></td></tr>)}</tbody>
  </table></div>}
  <p className="ipo-calc-note">Estimates shown here are out-of-sample: each IPO's estimate comes from a fit that did not include that IPO. A range is the middle 60% of past misses. Past accuracy does not guarantee future listings.</p>
 </section>;
}
const LIVE_ORDER={open:0,closed:1,upcoming:2};
// A closed issue belongs on the live board only while it is genuinely waiting to list: listing date today or later,
// or bidding closed within the last 10 days with no listing date yet. Withdrawn/postponed issues never do.
function awaitingListing(x,today){
 if(/withdrawn|postponed/i.test(x.name))return false;
 if(day(x.listingDate))return x.listingDate>=today;
 const n=daysBetween(today,x.close);
 return n!==null&&n<=0&&n>=-10;
}
export default function IpoScreen(){
 const [tab,setTab]=useState("live"),[segment,setSegment]=useState("all"),[query,setQuery]=useState(""),[sort,setSort]=useState("date");
 const [buckets,setBuckets]=useState(null),[meta,setMeta]=useState(null),[loading,setLoading]=useState(true),[refreshing,setRefreshing]=useState(false),[error,setError]=useState(null);
 const [selected,setSelected]=useState(null),[lastCheck,setLastCheck]=useState(null);
 const [watchIds,setWatchIds]=useState([]),[watchOnly,setWatchOnly]=useState(false);
 useEffect(()=>{try{setWatchIds(parseWatchlist(localStorage.getItem(WATCH_KEY)));}catch{}},[]);
 const watch=useMemo(()=>({ids:watchIds,toggle:id=>setWatchIds(prev=>{const next=toggleWatch(prev,id);try{localStorage.setItem(WATCH_KEY,JSON.stringify(next));}catch{}return next;})}),[watchIds]);
 const closeDetails=useCallback(()=>setSelected(null),[]);
 const load=useCallback(async(initial=false)=>{
  if(!initial)setRefreshing(true);
  try {
   const r=await fetch("/api/ipo",{cache:"no-store"});
   const j=await r.json();
   if(!r.ok||!j.ok||!j.buckets)throw Error(j.error||"IPO feed unavailable");
   setBuckets(j.buckets);setMeta(j);setLastCheck(new Date().toISOString());setError(null);
  }catch(e){setError("The IPO feed is temporarily unavailable. Displayed records, if any, are from an earlier successful check.");}
  finally{setLoading(false);setRefreshing(false);}
 },[]);
 // NSE issue data is refreshed on the server every 10 minutes and GMP every 3 hours; re-checking every 5 minutes is enough.
 useEffect(()=>{
  load(true);
  const timer=setInterval(()=>{if(document.visibilityState==="visible")load();},300000);
  return()=>clearInterval(timer);
 },[load]);
 const today=todayInIndia();
 const model=meta?.model||null;
 const checked=useMemo(()=>Object.fromEntries((model?.recent||[]).map(r=>[r.slug,r])),[model]);
 const awaiting=useMemo(()=>(buckets?.closed||[]).filter(x=>awaitingListing(x,today)),[buckets,today]);
 const live=useMemo(()=>[...(buckets?.open||[]),...awaiting,...(buckets?.upcoming||[])],[buckets,awaiting]);
 const autoTab=useRef(false);
 useEffect(()=>{if(buckets&&!autoTab.current){autoTab.current=true;if(!live.length&&(buckets.listed||[]).length)setTab("listed");}},[buckets,live]);
 const issues=useMemo(()=>{
  let rows=tab==="live"?[...live]:[...(buckets?.[tab]||[])];
  if(segment!=="all")rows=rows.filter(x=>x.segment.toLowerCase()===segment);
  if(watchOnly)rows=rows.filter(x=>watchIds.includes(x.id));
  const q=query.trim().toLowerCase();
  if(q)rows=rows.filter(x=>(x.name+" "+(x.symbol||"")).toLowerCase().includes(q));
  if(sort==="date"&&tab==="live")rows.sort((a,b)=>(LIVE_ORDER[a.status]-LIVE_ORDER[b.status])||String(a.status==="upcoming"?a.open:a.listingDate||"9").localeCompare(String(b.status==="upcoming"?b.open:b.listingDate||"9")));
  if(sort==="date"&&tab==="listed")rows.sort((a,b)=>String(b.listingDate||"").localeCompare(String(a.listingDate||"")));
  if(sort==="name")rows.sort((a,b)=>a.name.localeCompare(b.name));
  if(sort==="demand")rows.sort((a,b)=>(b.subscription??-Infinity)-(a.subscription??-Infinity));
  if(sort==="premium")rows.sort((a,b)=>(b.ahqPremium?.pct??-Infinity)-(a.ahqPremium?.pct??-Infinity));
  if(sort==="ahq")rows.sort((a,b)=>(b.ahqDemand?.score??-Infinity)-(a.ahqDemand?.score??-Infinity));
  if(sort==="gmp")rows.sort((a,b)=>(b.gmpPct??-Infinity)-(a.gmpPct??-Infinity));
  if(sort==="estimate")rows.sort((a,b)=>(b.ahqEstimate?.gainPct??-Infinity)-(a.ahqEstimate?.gainPct??-Infinity));
  if(sort==="gain")rows.sort((a,b)=>(b.listingGain??-Infinity)-(a.listingGain??-Infinity));
  return rows;
 },[buckets,live,tab,segment,query,sort,watchOnly,watchIds]);
 const countFor=k=>k==="live"?live.length:(buckets?.[k]||[]).length;
 const visibleTabs=TABS.filter(t=>t.key==="live"||t.key==="listed"||countFor(t.key)>0||t.key==="open"||t.key==="upcoming");
 return <section className="ahq-ipo-screen" aria-label="IPO market dashboard">
  <div className="ipo-shell">
   <div className="ipo-board-head"><div><span className="ipo-eyebrow">01 / GMP BOARD</span><h2>IPO GMP <em>today.</em></h2><p>Every live IPO with our own expected listing premium, the demand score behind it and what one lot could make. We show no grey-market figure while none is published.</p></div>
    <button type="button" className="ipo-refresh" disabled={refreshing||loading} onClick={()=>load()}>{refreshing?"Checking…":"↻ Refresh"}</button>
   </div>
   <div className="ipo-metrics ipo-metrics-4" aria-label="IPO coverage counts">
    <Metric label="Open now" value={buckets?buckets.open.length:"—"} note="Date-checked status"/>
    <Metric label="Awaiting listing" value={buckets?awaiting.length:"—"} note="Bidding closed, not yet listed"/>
    <Metric label="Upcoming" value={buckets?buckets.upcoming.length:"—"} note="Confirmed opening dates"/>
    <Metric label="Recently listed" value={buckets?buckets.listed.length:"—"} note="With listing results"/>
   </div>
   <div className="ipo-feed-meta" role="status">
    <span className={error?"ipo-feed-dot ipo-feed-error":meta?.freshness==="timestamp_within_48h"?"ipo-feed-dot":"ipo-feed-dot ipo-feed-unknown"}/>
    <strong>{error?"Feed unavailable":meta?.nse?.fetchedAt?(meta.nse.stale?"NSE not reachable just now: showing the last NSE copy":"Issues and subscription from NSE, checked every 10 minutes"):meta?.dataSource==="snapshot"?"Updated every 3 hours":"Upstream quote age unverified"}</strong>
    {meta?.nse?.fetchedAt?<span>NSE checked: {timestamp(meta.nse.fetchedAt)}</span>:null}
    {meta?.gmp?.fetchedAt?<span>GMP (InvestorGain) checked: {timestamp(meta.gmp.fetchedAt)}</span>:meta?.snapshotAt?<span>GMP (Xflot) updated: {timestamp(meta.snapshotAt)}</span>:null}
    {!meta?.snapshotAt&&!meta?.nse?.fetchedAt&&lastCheck?<span>Checked: {timestamp(lastCheck)}</span>:null}
   </div>
   {live.length>0&&<IpoSkyline rows={live.filter(x=>x.status!=="upcoming"||x.gmp!=null)} onOpen={setSelected}/>}
   {error&&<p className="ipo-alert" role="alert">{error}</p>}
   {meta?.priceAlerts>0&&<p className="ipo-alert">{meta.priceAlerts} implausible or inconsistent issue-price values were withheld pending verification.</p>}
   <div className="ipo-controls"><div className="ipo-tabs" role="tablist" aria-label="IPO status">{visibleTabs.map(t=><button type="button" role="tab" aria-selected={tab===t.key} aria-controls="ahq-ipo-results" key={t.key} data-ahq-event="ipo_tab_selected" onClick={()=>{setTab(t.key);if(t.key==="listed"&&sort==="estimate")setSort("date");}}>{t.label}<span>{buckets?countFor(t.key):"—"}</span></button>)}</div>
    <div className="ipo-filters"><label className="ipo-search"><span className="sr-only">Search company or ticker</span><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search company or ticker" aria-label="Search IPOs"/></label>
     <label className="ipo-filter-label"><span>Board</span><select value={segment} data-ahq-event="ipo_filter_changed" onChange={e=>setSegment(e.target.value)} aria-label="IPO board filter"><option value="all">All issues</option><option value="mainboard">Mainboard</option><option value="sme">SME</option></select></label>
     <label className="ipo-filter-label"><span>Sort</span><select value={sort} data-ahq-event="ipo_filter_changed" onChange={e=>setSort(e.target.value)} aria-label="IPO sort order"><option value="date">{tab==="listed"?"Newest listing":"Status / date"}</option><option value="premium">Highest AHQ Expected Premium</option><option value="ahq">Highest AHQ demand score</option><option value="gmp">Highest GMP %</option>{tab!=="listed"&&<option value="estimate">Highest GMP-based estimate</option>}{tab==="listed"&&<option value="gain">Highest listing gain</option>}<option value="demand">Highest subscription</option><option value="name">Company A–Z</option></select></label>
     <button type="button" className={"ipo-watch-toggle"+(watchOnly?" ipo-watch-toggle-on":"")} aria-pressed={watchOnly} data-ahq-event="ipo_watch_filter" onClick={()=>setWatchOnly(v=>!v)}><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" fill={watchOnly?"currentColor":"none"} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/></svg>Watchlist only ({watchIds.length})</button>
    </div>
   </div>
   <div className="ipo-results-label"><span>{loading?"Checking issues…":plain(issues.length)+" shown"}</span><span>Gain per lot assumes full allotment of one lot at the upper price band</span></div>
   <div id="ahq-ipo-results" role="tabpanel" aria-label={TABS.find(t=>t.key===tab)?.label} aria-live="polite">
    {loading&&!buckets?<div className="ipo-empty">Checking the IPO data feed…</div>:null}
    {!loading&&buckets&&issues.length===0?<div className="ipo-empty"><strong>{watchOnly?"Nothing on your watchlist here":query||segment!=="all"?"No matching issues":"No records for this stage"}</strong><p>{watchOnly?"Tap the star next to an IPO to follow it. Your watchlist is saved on this device only.":query||segment!=="all"?"Try clearing the search or selecting all issues.":TABS.find(t=>t.key===tab)?.empty}</p></div>:null}
    {!loading&&!buckets?<div className="ipo-empty"><strong>Issue data currently unavailable</strong><p>Please use NSE and BSE to confirm active offers while the provider is unavailable.</p></div>:null}
    {issues.length>0?(tab==="listed"?<ListedTable rows={issues} checked={checked} onOpen={setSelected} watch={watch}/>:<GmpTable rows={issues} today={today} onOpen={setSelected} watch={watch}/>):null}
   </div>
   {live.length>0&&<Calculator rows={live}/>}
   <ModelCard model={model}/>
   <div className="ipo-methodology ipo-methodology-short"><div><span className="ipo-eyebrow">THE MATHS</span><h3>Three numbers, three meanings.</h3></div><div className="ipo-method-grid">
    <article><b>GMP IMPLIED LISTING</b><p>Upper issue price + reported GMP. If the band is ₹100 and GMP is ₹20, the grey market implies ₹120, i.e. +20%.</p></article>
    <article><b>AHQ ESTIMATE</b><p>Listing gain % = a + b × GMP %, fitted on past IPOs of the same board with a robust regression that ignores freak listings. For example, with b = 0.7 and a = 2, a +20% GMP gives 2 + 0.7 × 20 = +16%. The likely range adds the middle 60% of past misses.</p></article>
    <article><b>ACTUAL LISTING</b><p>The recorded debut price against the issue price. Only this is a real result; GMP and the estimate are expectations.</p></article>
   </div></div>
   <footer className="ipo-source-footer"><p>Issue dates, price bands, status and subscription from <a href="https://www.nseindia.com/market-data/all-upcoming-issues-ipo" target="_blank" rel="noopener noreferrer">NSE</a>, checked every 10 minutes; debut prices for issues missing elsewhere are the NSE opening price on listing day. Any unofficial GMP, when one is published, from <a href="https://www.investorgain.com/report/ipo-gmp-live/331/" target="_blank" rel="noopener noreferrer">InvestorGain</a>, checked hourly; earlier IPO history and GMP from <a href="https://www.xflot.com/api-docs" target="_blank" rel="noopener noreferrer">Xflot</a> (required source attribution). GMP is grey-market talk, not an exchange price. Verify issue terms, subscription and allotment on NSE, BSE and the offer document. Not investment advice.</p></footer>
  </div>
  {selected&&<IpoDetails ipo={selected} onClose={closeDetails}/>}
 </section>;
}
