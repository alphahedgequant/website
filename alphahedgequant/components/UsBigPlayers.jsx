// Shared pieces of the US big-player pages (server-rendered).
import Link from "next/link";
import {usd} from "@/lib/marketFormat.mjs";
import "./company-page.css";
export const quarter=d=>{const t=new Date(d+"T00:00:00Z");return `Q${Math.floor(t.getUTCMonth()/3)+1} ${t.getUTCFullYear()}`;};
export const date=d=>new Date(d+"T00:00:00Z").toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
// 13F names are in capitals and shortened; keep them recognisable without guessing the full name.
export const nice=s=>String(s||"").toLowerCase().replace(/(^|[\s\-/&.(])([a-z])/g,(m,a,b)=>a+b.toUpperCase()).replace(/\b(Inc|Corp|Co|Ltd|Plc|New|Del)\b\.?$/,x=>x).replace(/\b(Plc|Nv|Sa|Ag|Adr|Etf|Usa|Ii|Iii|Ibm|Spdr|S&p|Llc|Lp|Reit)\b/gi,x=>x.toUpperCase());
export function Stock({p}){const n=<>{nice(p.name)}{p.cls?<small>{nice(p.cls)}</small>:null}</>;
 return p.ticker?<Link href={`/stock/${encodeURIComponent(p.ticker)}?market=US`} rel="nofollow" prefetch={false}>{n}</Link>:n;}
export function Move({p}){
 if(p.kind==="new")return <b>New</b>;if(p.kind==="same")return <span className="text-muted">No change</span>;if(p.kind==="unknown"||p.change===null||p.change===undefined)return <span className="text-muted">—</span>;
 return <span className={p.change>0?"tick-up":"tick-down"}>{p.change>0?"+":"−"}{Math.abs(p.change)>=1000?Math.round(Math.abs(p.change)/100+1)+"×":Math.abs(p.change).toFixed(Math.abs(p.change)<10?1:0)+"%"}</span>;}
export const money=usd;
