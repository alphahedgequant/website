"use client";
// Search box for companies in every covered market outside India.
import {useEffect,useId,useRef,useState} from "react";
import {useRouter} from "next/navigation";
import Flag from "@/components/Flag";
import {MARKET_TITLE} from "@/lib/marketSummary.mjs";
import "./company-search.css";
export default function CompanySearch({label="Find a company",compact=false}){
 const [q,setQ]=useState(""),[rows,setRows]=useState([]),[state,setState]=useState("idle"),[open,setOpen]=useState(false),[at,setAt]=useState(0),router=useRouter(),id=useId(),box=useRef(null);
 useEffect(()=>{
  const t=q.trim();if(t.length<2){setRows([]);setState("idle");return undefined;}
  const c=new AbortController(),h=setTimeout(()=>{fetch("/api/company-search?q="+encodeURIComponent(t),{signal:c.signal}).then(r=>r.json()).then(j=>{setRows(j.ok?j.results:[]);setState(j.ok?"done":"error");setAt(0);setOpen(true);}).catch(e=>{if(e.name!=="AbortError")setState("error");});},180);
  return()=>{clearTimeout(h);c.abort();};
 },[q]);
 useEffect(()=>{const f=e=>{if(!box.current?.contains(e.target))setOpen(false);};document.addEventListener("pointerdown",f);return()=>document.removeEventListener("pointerdown",f);},[]);
 const go=r=>{if(!r)return;window.dispatchEvent(new CustomEvent("ahq:analytics",{detail:{name:"company_search_opened"}}));setOpen(false);setQ("");router.push(`/stock/${encodeURIComponent(r.symbol)}?market=${r.market}`);};
 const key=e=>{if(e.key==="ArrowDown"){e.preventDefault();setAt(i=>Math.min(rows.length-1,i+1));}else if(e.key==="ArrowUp"){e.preventDefault();setAt(i=>Math.max(0,i-1));}else if(e.key==="Enter"&&open){e.preventDefault();go(rows[at]);}else if(e.key==="Escape")setOpen(false);};
 const show=open&&q.trim().length>=2&&state!=="idle";
 return <div className={"cs"+(compact?" cs-small":"")} ref={box}><label htmlFor={id}>{label}</label>
  <input id={id} type="search" autoComplete="off" value={q} placeholder="Toyota, Tencent, ASML, AAPL" onChange={e=>setQ(e.target.value)} onFocus={()=>rows.length&&setOpen(true)} onKeyDown={key} role="combobox" aria-expanded={show} aria-controls={id+"l"} aria-activedescendant={show&&rows[at]?id+at:undefined}/>
  {show&&<ul id={id+"l"} role="listbox" aria-label="Companies">{rows.map((r,i)=><li key={r.market+r.symbol} id={id+i} role="option" aria-selected={i===at} onPointerEnter={()=>setAt(i)} onClick={()=>go(r)}><Flag code={r.market} size={22}/><span><b>{r.name}</b><small>{r.symbol}, {MARKET_TITLE[r.market]}</small></span></li>)}
   {!rows.length&&<li className="cs-none">{state==="error"?"Search didn't answer. Try again in a moment.":"No company matches. We cover the largest companies in each market."}</li>}</ul>}</div>;
}
