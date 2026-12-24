// Small server-rendered pieces shared by the international filing pages.
import Link from "next/link";
import "./company-page.css";
export const day=d=>new Date(d+"T00:00:00Z").toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
export const monthName=m=>new Date(m+"-01T00:00:00Z").toLocaleDateString("en-GB",{month:"long",year:"numeric",timeZone:"UTC"});
export const p2=x=>typeof x==="number"?x.toFixed(2)+"%":"—";
export const Pct=({x,d=1})=>typeof x!=="number"?<span className="text-muted">—</span>:<span className={x>0?"tick-up":x<0?"tick-down":"text-muted"}>{x>0?"+":x<0?"−":""}{Math.abs(x)>=1000?Math.round(Math.abs(x)).toLocaleString("en-US"):Math.abs(x).toFixed(d)}%</span>;
export const compact=(x,cur="")=>{if(typeof x!=="number")return "—";const a=Math.abs(x);return cur+(a>=1e12?(x/1e12).toFixed(2)+"T":a>=1e9?(x/1e9).toFixed(1)+"B":a>=1e6?(x/1e6).toFixed(1)+"M":a>=1e3?(x/1e3).toFixed(0)+"K":Math.round(x));};
export const Co=({name,ticker,market})=>ticker?<Link href={`/stock/${encodeURIComponent(ticker)}?market=${market}`} rel="nofollow" prefetch={false}>{name}</Link>:<>{name}</>;
/** Change in a short position since the holder's previous report. A bigger short is not "good", so no green or red. */
export const ShortMove=({p})=>p.prev===null||p.prev===undefined?<span className="text-muted">New here</span>:p.pct===p.prev?<span className="text-muted">Same</span>:<span>{p.pct>p.prev?"Up from ":"Down from "}{p.prev.toFixed(2)}%</span>;
export const Waiting=({what})=><section className="cp-card cp-state"><h2>Reading the filings</h2><p>We are collecting {what}. Check back in a few minutes.</p></section>;
export const Faq=({title,faqs})=><section className="cp-card" aria-label={title}><div className="cp-head"><h2>{title}</h2></div><dl className="cp-faq">{faqs.map(([q,a])=><div key={q}><dt>{q}</dt><dd>{a}</dd></div>)}</dl></section>;
export const FaqSchema=({faqs})=><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify({"@context":"https://schema.org","@type":"FAQPage",mainEntity:faqs.map(([q,a])=>({"@type":"Question",name:q,acceptedAnswer:{"@type":"Answer",text:a}}))}).replace(/</g,"\\u003c")}}/>;
