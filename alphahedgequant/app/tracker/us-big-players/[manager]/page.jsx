import Link from "next/link";
import {notFound} from "next/navigation";
import {MANAGERS} from "@/lib/us13f.mjs";
import {bigPlayersView} from "@/lib/us13fPage.mjs";
import {Stock,Move,nice,quarter,date,money} from "@/components/UsBigPlayers";

export const revalidate=600;
export const runtime="nodejs";
const find=id=>MANAGERS.find(m=>m.id===id);
export async function generateMetadata({params}){
 const {manager}=await params,m=find(manager);if(!m)return {title:"Investor not found | AlphaHedgeQuant"};
 const d=(await bigPlayersView())?.managers.find(x=>x.id===m.id),q=d?" "+quarter(d.period):"";
 const description=d?`${m.name} (${m.person}) reported ${money(d.total)} in ${d.count} US stocks for ${quarter(d.period)}. Largest: ${d.held.slice(0,3).map(p=>nice(p.name)).join(", ")}. See every buy and sale, from its SEC 13F filing.`:`${m.name} (${m.person}): US stock portfolio, buys and sales from its SEC 13F filings.`;
 const title=`${m.name} Portfolio${q}: Holdings, Buys and Sales`;
 return {title:title+" | AlphaHedgeQuant",description,alternates:{canonical:"/tracker/us-big-players/"+m.id},openGraph:{title,description,url:"/tracker/us-big-players/"+m.id,type:"website",siteName:"AlphaHedgeQuant"}};
}
const Few=({title,rows,render,empty})=><section className="cp-card" aria-label={title}><div className="cp-head"><h2>{title}</h2></div>{rows.length?<ul className="cp-list cp-files">{rows.slice(0,8).map(p=><li key={p.name+p.cls}><span className="cp-grow"><Stock p={p}/></span><b>{render(p)}</b></li>)}</ul>:<p className="cp-none">{empty}</p>}</section>;
export default async function Page({params}){
 const {manager}=await params,m=find(manager);if(!m)notFound();
 const v=await bigPlayersView(),d=v?.managers.find(x=>x.id===m.id);
 return <main className="ahq-page-product"><div className="cp cp-wide">
  <nav aria-label="Breadcrumb" className="cp-crumbs"><Link href="/tracker/us-big-players">What famous investors own</Link> / {m.name}</nav>
  <header><h1 className="cp-title">{m.name}</h1><p className="cp-lead">{m.person}{d?`. ${money(d.total)} in ${d.count} US-listed stocks on ${date(d.period)}.`:"."}</p></header>
  {!d?<section className="cp-card cp-state">{v?<><h2>No recent filing to show</h2><p>We do not have a current 13F for this investor. New filings appear within 45 days of a quarter&apos;s end.</p></>:<><h2>Reading the filings</h2><p>We are collecting the latest filings from the SEC. Check back in a few minutes.</p></>}</section>:<>
   {d.compared&&<div className="cp-three"><Few title="New buys" rows={d.held.filter(p=>p.kind==="new")} render={p=>money(p.value)} empty="No new stocks this quarter."/>
    <Few title="Added most" rows={d.held.filter(p=>p.kind==="added").sort((a,b)=>b.value*b.change/(100+b.change)-a.value*a.change/(100+a.change))} render={p=><Move p={p}/>} empty="No existing holding was increased."/>
    <Few title="Sold out" rows={d.sold} render={p=>money(p.value)} empty="Nothing was sold completely."/></div>}
   <section className="cp-card" aria-labelledby="bp-h"><div className="cp-head"><h2 id="bp-h">{d.count>d.held.length?`Largest ${d.held.length} of ${d.count} holdings`:"All holdings"}</h2></div>
    <div className="cp-scroll"><table className="cp-table"><thead><tr><th scope="col">Company</th><th scope="col">Share of portfolio</th><th scope="col">Value</th><th scope="col">Shares</th><th scope="col">Change in shares</th></tr></thead>
     <tbody>{d.held.map(p=><tr key={p.name+p.cls}><th scope="row"><Stock p={p}/></th><td className="cp-w"><i style={{width:Math.min(100,p.weight/d.held[0].weight*100)+"%"}}/><span>{p.weight.toFixed(1)}%</span></td><td>{money(p.value)}</td><td>{p.shares.toLocaleString("en-US")}</td><td><Move p={p}/></td></tr>)}</tbody></table></div>
    <p className="cp-note">{d.compared?`Changes are against the quarter before, adjusted for stock splits. Values for stocks sold out are from that earlier quarter.`:"There is no filing for the quarter before to compare with."}{d.options?` ${d.options} option positions are not included.`:""} <a href={`https://www.sec.gov/Archives/edgar/data/${d.cik}/${d.acc.replace(/-/g,"")}/${d.acc}-index.htm`} target="_blank" rel="noopener noreferrer">See the filing of {date(d.filed)}</a></p></section></>}
  <section className="cp-card"><div className="cp-head"><h2>Other investors</h2></div><p className="cp-links">{MANAGERS.filter(x=>x.id!==m.id).map(x=><Link key={x.id} href={"/tracker/us-big-players/"+x.id}>{x.name}</Link>)}</p></section>
  <p className="cp-src">Source: U.S. Securities and Exchange Commission, EDGAR Form 13F-HR. A 13F shows US-listed long positions at a quarter end; it leaves out short positions, cash, most foreign shares and later trades. AlphaHedgeQuant is not connected with {m.name}. A past holding is not a recommendation. Research and education only.</p>
 </div></main>;
}
