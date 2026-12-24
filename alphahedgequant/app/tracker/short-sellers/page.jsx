import Link from "next/link";
import {worldPage} from "@/lib/worldPage.mjs";
import {SHORT_COUNTRIES} from "@/lib/shorts.mjs";
import {day,p2,Co,ShortMove,Waiting,Faq,FaqSchema} from "@/components/WorldBits";
export const revalidate=600;
export const runtime="nodejs";
export const metadata={
 title:"Short Sellers in Europe: Which Hedge Funds Are Betting Against Which Stocks | AlphaHedgeQuant",
 description:"Every named short position of 0.5% or more in France, the Netherlands, Norway and Sweden, from the official registers: the most shorted companies, the hedge funds behind them, and what changed.",
 alternates:{canonical:"/tracker/short-sellers"},
 openGraph:{title:"Short sellers in Europe | AlphaHedgeQuant",description:"Which hedge funds are betting against which French, Dutch, Norwegian and Swedish stocks.",url:"/tracker/short-sellers",type:"website",siteName:"AlphaHedgeQuant"},
};
const faqs=[
 ["What is a short position?","A bet that a share price will fall. The seller borrows shares, sells them, and hopes to buy them back for less. If the price rises instead, the loss has no fixed limit."],
 ["Why are these funds named?","In the European Union and Norway a fund must tell the regulator about a net short position, and once it reaches 0.5% of a company's shares the regulator publishes the fund's name. Smaller positions are not shown."],
 ["Does a large short mean the price will fall?","No. A fund may hold the shares of a rival company, or bonds of the same one, and use the short as a hedge. Heavily shorted shares can also jump when short sellers rush to buy back."],
 ["How fresh is this?","Funds report by the next trading day, and we read each register once or twice a day. A position stays listed until the fund reports a change, so some dates are old."],
];
export default async function Page(){
 const v=await worldPage("shorts"),b=v?.boards,recent=v?Object.entries(v.countries).flatMap(([cc,c])=>c.rows.slice(0,40).map(r=>({...r,cc}))).sort((a,z)=>z.date.localeCompare(a.date)||z.pct-a.pct).slice(0,25):[];
 const find=isin=>Object.values(v.countries).flatMap(c=>c.rows).find(r=>r.isin===isin)||{};
 return <main className="ahq-page-product"><FaqSchema faqs={faqs}/><div className="cp cp-wide">
  <header data-status={v?.errors?Object.entries(v.errors).map(x=>x.join(": ")).join("; "):undefined}><h1 className="cp-title">Who is betting against Europe&apos;s stocks</h1><p className="cp-lead">When a hedge fund&apos;s short position reaches 0.5% of a company, the French, Dutch, Norwegian and Swedish regulators publish its name. This page puts the four registers together.</p>
   {v&&<p className="cp-note">{b.companies.length} companies, {b.funds.length} funds. Newest report {day(recent[0].date)}.</p>}</header>
  {!v?<Waiting what="the official registers"/>:<>
   <section className="cp-card" aria-labelledby="ss-co"><div className="cp-head"><h2 id="ss-co">Most shorted companies</h2><p className="cp-links cp-inline">{Object.values(SHORT_COUNTRIES).filter(c=>v.countries[c.code]).map(c=><Link key={c.code} href={"/tracker/short-sellers/"+c.slug}>{c.name}</Link>)}</p></div>
    <div className="cp-scroll"><table className="cp-table"><thead><tr><th scope="col">Company</th><th scope="col">Named shorts, total</th><th scope="col">Country</th><th scope="col">Funds</th><th scope="col">Largest</th><th scope="col">Last report</th></tr></thead>
     <tbody>{b.companies.slice(0,30).map(c=>{const r=find(c.isin);return <tr key={c.isin}><th scope="row"><Co name={c.issuer} ticker={r.ticker} market={r.market}/></th><td><b>{p2(c.total)}</b></td><td>{SHORT_COUNTRIES[c.cc].name}</td><td>{c.n}</td><td>{c.top.holder} {p2(c.top.pct)}</td><td>{day(c.last)}</td></tr>;})}</tbody></table></div>
    <p className="cp-note">Share of the company sold short by named funds. Positions under 0.5% are not published, so the true total is higher.</p></section>
   <div className="cp-half"><section className="cp-card" aria-labelledby="ss-f"><div className="cp-head"><h2 id="ss-f">Funds with the most shorts</h2></div><ul className="cp-list cp-files">{b.funds.slice(0,20).map(f=><li key={f.slug}><span className="cp-grow"><Link href={"/tracker/short-sellers/"+f.slug}>{f.holder}</Link></span><b>{f.n} {f.n===1?"company":"companies"}</b></li>)}</ul></section>
    <section className="cp-card" aria-labelledby="ss-r"><div className="cp-head"><h2 id="ss-r">Latest reports</h2></div><ul className="cp-list cp-files">{recent.slice(0,20).map(r=><li key={r.holder+r.isin}><span className="cp-grow"><Co name={r.issuer} ticker={r.ticker} market={r.market}/><small>{r.holder}</small></span><b>{p2(r.pct)}</b><span><ShortMove p={r}/></span></li>)}</ul></section></div></>}
  <Faq title="Reading short positions" faqs={faqs}/>
  <p className="cp-src">Sources: {Object.values(SHORT_COUNTRIES).map((c,i)=><span key={c.code}>{i?"; ":""}<a href={c.url} target="_blank" rel="noopener noreferrer">{c.source}</a>{v?.countries[c.code]?`, read ${day(v.countries[c.code].at.slice(0,10))}`:""}</span>)}. Published as filed and not checked by us. Research and education only; not investment advice.</p>
 </div></main>;
}
