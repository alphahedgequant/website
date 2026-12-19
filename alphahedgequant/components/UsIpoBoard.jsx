"use client";
// US IPOs from SEC EDGAR final prospectuses: price, deal size, exchange, first-day return and since-IPO return.
import {useEffect,useMemo,useState} from "react";

const usd=x=>{if(x===null||x===undefined||!Number.isFinite(Number(x)))return "—";const a=Math.abs(x);
 return "$"+(a>=1e9?(x/1e9).toFixed(2)+"B":a>=1e6?(x/1e6).toFixed(1)+"M":a>=1e3?(x/1e3).toFixed(0)+"K":x.toFixed(2));};
const px=x=>x===null||x===undefined?"—":"$"+Number(x).toFixed(2);
const int=x=>x===null||x===undefined?"—":Math.round(x).toLocaleString("en-US");
const day=d=>{if(!d||!/^\d{4}-\d{2}-\d{2}/.test(d))return "—";return new Date(d.slice(0,10)+"T00:00:00Z").toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"});};
const Pct=({x})=>x===null||x===undefined?<span className="text-[var(--ipo-muted)]">—</span>:<span style={{color:x>0?"var(--ipo-gold)":x<0?"#f07a7a":undefined}}>{x>0?"+":""}{x.toFixed(1)}%</span>;
const th={padding:"10px 12px",textAlign:"left",font:"600 10px/1.4 'JetBrains Mono',monospace",letterSpacing:".1em",textTransform:"uppercase",color:"var(--ipo-muted)",whiteSpace:"nowrap"};
const thr={...th,textAlign:"right"};
const td={padding:"11px 12px",verticalAlign:"top",fontSize:14,borderTop:"1px solid var(--ipo-line)"};
const tdr={...td,textAlign:"right",fontFamily:"'JetBrains Mono',monospace",fontVariantNumeric:"tabular-nums"};
const card={border:"1px solid var(--ipo-line)",background:"var(--ipo-panel)",borderRadius:10,padding:"16px 18px"};

function Stat({label,value,sub}){return <div style={card}><p style={{fontSize:12,color:"var(--ipo-muted)"}}>{label}</p><p style={{marginTop:6,font:"650 26px/1.1 Manrope,sans-serif",color:"var(--ipo-text)"}}>{value}</p>{sub&&<p style={{marginTop:6,fontSize:12,color:"var(--ipo-muted)"}}>{sub}</p>}</div>;}

/** Each IPO as a bar from its IPO price: height = first-day return. */
function DebutStrip({rows}){
 const xs=rows.filter(r=>r.firstDayPct!==null&&r.firstDayPct!==undefined).slice(0,40).reverse();
 if(xs.length<3)return null;
 const max=Math.max(20,...xs.map(r=>Math.abs(r.firstDayPct)));
 return <div style={{...card,marginTop:16}}>
  <p style={{fontSize:13,fontWeight:600,color:"var(--ipo-text)"}}>First-day return of each IPO, oldest to newest</p>
  <p style={{fontSize:12,color:"var(--ipo-muted)",marginTop:4}}>Close on the first trading day vs the IPO price. Point at a bar for the company.</p>
  <div role="img" aria-label="First-day returns" style={{display:"flex",alignItems:"center",gap:4,height:180,marginTop:14,position:"relative"}}>
   <div style={{position:"absolute",left:0,right:0,top:"50%",borderTop:"1px dashed var(--ipo-line)"}}/>
   {xs.map(r=>{const h=Math.abs(r.firstDayPct)/max*50;return <div key={r.adsh} title={`${r.symbol} ${r.firstDayPct>0?"+":""}${r.firstDayPct.toFixed(1)}% · IPO ${px(r.price)}`} style={{flex:1,minWidth:4,height:"100%",position:"relative"}}>
    <div style={{position:"absolute",left:0,right:0,[r.firstDayPct>=0?"bottom":"top"]:"50%",height:Math.max(1,h)+"%",borderRadius:2,background:r.firstDayPct>=0?"linear-gradient(0deg,rgba(215,180,119,.35),var(--ipo-gold))":"linear-gradient(180deg,rgba(240,122,122,.3),#f07a7a)"}}/>
   </div>;})}
  </div>
 </div>;
}

/** Companies that have filed to go public and not priced yet. */
function Pipeline({rows,spacs,backlog}){
 const xs=(rows||[]).filter(r=>spacs?r.spac:!r.spac);
 const ranged=xs.filter(r=>r.range).length;
 return <div style={{...card,marginTop:16,padding:0,overflow:"hidden"}}>
  <div style={{padding:"16px 18px"}}>
   <p style={{fontSize:15,fontWeight:650,color:"var(--ipo-text)"}}>Coming up: filed to go public, not priced yet <span style={{color:"var(--ipo-gold)",fontFamily:"'JetBrains Mono',monospace",fontSize:13,marginLeft:6}}>{xs.length}</span></p>
   <p style={{fontSize:12,color:"var(--ipo-muted)",marginTop:4,lineHeight:1.6}}>Registration statements (S-1 or F-1) filed in the last five months that say the shares have no public market yet, with no final prospectus so far. {ranged?`${ranged} have set a price range, which usually means pricing is days or weeks away.`:"A price range appears once the company files an amendment with one."}{backlog>0?` Still reading ${backlog} filings.`:""}</p>
  </div>
  {xs.length?<div style={{overflowX:"auto",maxHeight:520}}><table style={{width:"100%",minWidth:860,borderCollapse:"collapse"}}><thead style={{position:"sticky",top:0,background:"var(--ipo-panel)"}}><tr>
   <th style={th}>Company</th><th style={thr}>Price range</th><th style={th}>Proposed listing</th><th style={th}>First filed</th><th style={th}>Latest filing</th><th style={thr}>Amendments</th><th style={th}>Filing</th></tr></thead>
   <tbody>{xs.slice(0,80).map(r=><tr key={r.cik}>
    <td style={td}><span style={{color:"var(--ipo-text)"}}>{r.company||"—"}</span>{r.unit==="ADS"&&<span style={{fontSize:11,color:"var(--ipo-muted)"}}> · ADS</span>}</td>
    <td style={tdr}>{r.range?<span style={{color:"var(--ipo-gold)"}}>{px(r.range.low)}–{px(r.range.high)}</span>:<span style={{color:"var(--ipo-muted)"}}>not set</span>}</td>
    <td style={{...td,fontSize:12,whiteSpace:"nowrap"}}><span style={{fontFamily:"'JetBrains Mono',monospace",color:"var(--ipo-gold)"}}>{r.symbol||""}</span>{r.symbol&&r.exchange?" · ":""}<span style={{color:"var(--ipo-muted)"}}>{r.exchange||(r.symbol?"":"—")}</span></td>
    <td style={{...td,fontSize:12,whiteSpace:"nowrap"}}>{day(r.firstFiled)}</td>
    <td style={{...td,fontSize:12,whiteSpace:"nowrap"}}>{r.lastForm} · {day(r.lastFiled)}</td>
    <td style={tdr}>{r.amendments}</td>
    <td style={td}><a href={r.doc} target="_blank" rel="noopener noreferrer" style={{color:"var(--ipo-gold)",fontSize:13}}>{r.lastForm} ↗</a></td>
   </tr>)}</tbody></table></div>:<p style={{padding:"0 18px 16px",fontSize:14,color:"var(--ipo-muted)"}}>{backlog>0?"Reading registration statements from EDGAR…":"No pending filings in this window."}</p>}
 </div>;
}

export default function UsIpoBoard(){
 const [d,setD]=useState(null);const [err,setErr]=useState(null);const [spacs,setSpacs]=useState(false);const [sort,setSort]=useState("filed");
 useEffect(()=>{const c=new AbortController();fetch("/api/us-ipos",{signal:c.signal}).then(r=>r.json()).then(j=>j.ok?setD(j):setErr(j.error||"Unavailable")).catch(e=>{if(e.name!=="AbortError")setErr("US IPO data temporarily unavailable");});return ()=>c.abort();},[]);
 const rows=useMemo(()=>{if(!d)return [];const xs=d.rows.filter(r=>spacs?r.spac:!r.spac);
  const k={filed:r=>r.filed||"",deal:r=>r.dealSize||0,first:r=>r.firstDayPct??-1e9,since:r=>r.sincePct??-1e9}[sort];
  return [...xs].sort((a,b)=>{const x=k(a),y=k(b);return x<y?1:x>y?-1:0;});},[d,spacs,sort]);
 if(err)return <p role="alert" style={{color:"#f07a7a"}}>{err}</p>;
 if(!d)return <p style={{color:"var(--ipo-muted)"}}>Loading SEC prospectuses…</p>;
 const s=d.stats;
 return <div>
  <div style={{display:"grid",gap:12,gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))"}}>
   <Stat label="Operating-company IPOs" value={int(s.ipos)} sub={`last ${Math.round(d.windowDays/30.5)} months, plus ${int(s.spacs)} SPAC${s.spacs===1?"":"s"}`}/>
   <Stat label="Raised (base deals)" value={usd(s.raised)} sub="IPO price × shares offered, before any over-allotment"/>
   <Stat label="Average first-day return" value={s.avgFirstDay===null?"—":(s.avgFirstDay>0?"+":"")+s.avgFirstDay.toFixed(1)+"%"} sub={s.withDebut?`median ${s.medianFirstDay>0?"+":""}${s.medianFirstDay?.toFixed(1)}% · ${s.upFirstDay} of ${s.withDebut} closed above the IPO price`:"waiting for trading data"}/>
   <Stat label="Trading above IPO price" value={s.withPrice?`${s.aboveIssue} of ${s.withPrice}`:"—"} sub="at the latest close"/>
  </div>
  {!spacs&&<DebutStrip rows={d.rows.filter(r=>!r.spac)}/>}
  <div style={{display:"flex",flexWrap:"wrap",alignItems:"center",gap:10,marginTop:22}}>
   {[[false,"Operating companies"],[true,"SPACs"]].map(([v,l])=><button key={l} onClick={()=>setSpacs(v)} aria-pressed={spacs===v} style={{padding:"7px 14px",borderRadius:6,fontSize:13,border:"1px solid "+(spacs===v?"var(--ipo-gold)":"var(--ipo-line)"),color:spacs===v?"var(--ipo-gold)":"var(--ipo-muted)",background:"transparent"}}>{l}</button>)}
   <label style={{marginLeft:"auto",fontSize:12,color:"var(--ipo-muted)"}}>Sort <select value={sort} onChange={e=>setSort(e.target.value)} style={{marginLeft:6,background:"var(--ipo-panel)",color:"var(--ipo-text)",border:"1px solid var(--ipo-line)",borderRadius:6,padding:"5px 8px"}}>
    <option value="filed">Newest</option><option value="deal">Deal size</option><option value="first">First-day return</option><option value="since">Since IPO</option></select></label>
  </div>
  <Pipeline rows={d.pipeline} spacs={spacs} backlog={d.regBacklog}/>
  <p style={{fontSize:15,fontWeight:650,color:"var(--ipo-text)",marginTop:24}}>Priced and trading</p>
  {d.backlog>0&&<p style={{fontSize:12,color:"var(--ipo-muted)",marginTop:10}}>Still reading {d.backlog} prospectuses from EDGAR; the list fills in over the next few refreshes.</p>}
  <div style={{overflowX:"auto",marginTop:12,border:"1px solid var(--ipo-line)",borderRadius:10,background:"var(--ipo-panel)"}}>
   <table style={{width:"100%",minWidth:960,borderCollapse:"collapse"}}><thead><tr>
    <th style={th}>Company</th><th style={th}>Exchange</th><th style={th}>Prospectus</th><th style={thr}>IPO price</th><th style={thr}>Shares offered</th><th style={thr}>Deal size</th><th style={th}>First trade</th><th style={thr}>Day 1 open</th><th style={thr}>Day 1 close</th><th style={thr}>Latest</th><th style={thr}>Since IPO</th><th style={th}>Filing</th></tr></thead>
    <tbody>{rows.map(r=><tr key={r.adsh}>
     <td style={td}><span style={{fontFamily:"'JetBrains Mono',monospace",color:"var(--ipo-gold)"}}>{r.symbol||"—"}</span><div style={{fontSize:12,color:"var(--ipo-muted)",maxWidth:240,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{r.company||"—"}{r.unit==="ADS"?" · ADS":""}</div></td>
     <td style={{...td,fontSize:12,color:"var(--ipo-muted)",whiteSpace:"nowrap"}}>{r.exchange||"—"}</td>
     <td style={{...td,fontSize:12,whiteSpace:"nowrap"}}>{day(r.filed)}</td>
     <td style={tdr}>{px(r.price)}</td><td style={tdr}>{int(r.shares)}</td><td style={tdr}>{usd(r.dealSize)}</td>
     <td style={{...td,fontSize:12,whiteSpace:"nowrap"}}>{day(r.listed)}</td>
     <td style={tdr}><Pct x={r.openPct}/></td><td style={tdr}><Pct x={r.firstDayPct}/></td><td style={tdr}>{px(r.last)}</td><td style={tdr}><Pct x={r.sincePct}/></td>
     <td style={td}><a href={r.doc} target="_blank" rel="noopener noreferrer" style={{color:"var(--ipo-gold)",fontSize:13}}>424B4 ↗</a></td>
    </tr>)}</tbody></table>
   {!rows.length&&<p style={{padding:16,color:"var(--ipo-muted)",fontSize:14}}>None in this window yet.</p>}
  </div>
  <p style={{fontSize:12,lineHeight:1.7,color:"var(--ipo-muted)",marginTop:16}}>Source: U.S. Securities and Exchange Commission, EDGAR. Priced IPOs come from final prospectuses (Rule 424(b)(4)) that state there was no public market for the shares before the offering; follow-on offerings are left out. The pipeline comes from registration statements (S-1, F-1 and amendments) with the same statement and no final prospectus yet; a filing can be delayed or withdrawn, so a listing is not certain. IPO price, shares offered and exchange are read from each prospectus cover and are shown as "—" when not stated there. Deal size is the base offering before any over-allotment option. Trading data: Yahoo Finance daily bars (delayed). SPACs are listed separately because they trade near their $10 trust value. Research and education only; not investment advice.</p>
 </div>;
}
