import Link from "next/link";
import {worldPage} from "@/lib/worldPage.mjs";
import {day,Pct,Waiting,Faq,FaqSchema} from "@/components/WorldBits";
export const revalidate=600;
export const runtime="nodejs";
export const metadata={
 title:"Taiwan IPO Tracker: New Listings, Offer Prices and Companies Waiting to List | AlphaHedgeQuant",
 description:"New listings on the Taiwan Stock Exchange over the last two years with their offer prices and where the shares trade now, plus the companies that have applied to list.",
 alternates:{canonical:"/ipo/taiwan"},
 openGraph:{title:"Taiwan IPO tracker | AlphaHedgeQuant",description:"New Taiwan listings, offer prices and the companies waiting to list.",url:"/ipo/taiwan",type:"website",siteName:"AlphaHedgeQuant"},
};
const faqs=[
 ["How does a company list in Taiwan?","It applies to the Taiwan Stock Exchange, a review committee looks at the application, and once it is approved the shares are offered to the public. Many companies have traded on a smaller market first."],
 ["What does KY after a name mean?","The company is registered outside Taiwan, usually in the Cayman Islands, but its main listing is in Taiwan."],
 ["What does the change since the offer show?","Today's closing price against the offer price. It is not adjusted for dividends, bonus shares or new shares issued since, so an older listing can look worse than it was."],
];
export default async function Page(){
 const v=await worldPage("tw"),l=v?.listings;
 const up=l?l.recent.filter(x=>x.since!==null):[];
 return <main className="ahq-page-product"><FaqSchema faqs={faqs}/><div className="cp cp-wide">
  <nav aria-label="Breadcrumb" className="cp-crumbs"><Link href="/ipo">IPOs</Link> / Taiwan</nav>
  <header><h1 className="cp-title">Taiwan IPOs</h1><p className="cp-lead">New listings on the Taiwan Stock Exchange, what they were sold at, and who is waiting to come next.</p>
   {up.length>0&&<p className="cp-note">{up.filter(x=>x.since>0).length} of the last {up.length} listings trade above their offer price.</p>}</header>
  {!l?<Waiting what="the exchange's listing records"/>:<>
   <section className="cp-card" aria-label="New listings"><div className="cp-head"><h2>New listings</h2></div>{l.recent.length?<div className="cp-scroll"><table className="cp-table"><thead><tr><th scope="col">Company</th><th scope="col">Listed</th><th scope="col">Offer price</th><th scope="col">Price now</th><th scope="col">Since the offer</th></tr></thead><tbody>{l.recent.slice(0,60).map(x=><tr key={x.code}><th scope="row">{x.name}<small>{x.code} {x.name!==x.zh?x.zh:""}</small></th><td>{day(x.listed)}</td><td>{x.price?"NT$"+x.price.toFixed(2):"—"}</td><td>{x.close?"NT$"+x.close.toFixed(2):"—"}</td><td><Pct x={x.since}/></td></tr>)}</tbody></table></div>:<p className="cp-none">No listings in the last two years.</p>}</section>
   <section className="cp-card" aria-label="Waiting to list"><div className="cp-head"><h2>Waiting to list</h2></div>{l.pipeline.length?<div className="cp-scroll"><table className="cp-table"><thead><tr><th scope="col">Company</th><th scope="col">Applied</th><th scope="col">Committee review</th><th scope="col">Approved</th></tr></thead><tbody>{l.pipeline.map(x=><tr key={x.code}><th scope="row">{x.name}<small>{x.code} {x.name!==x.zh?x.zh:""}</small></th><td>{day(x.applied)}</td><td>{x.committee?day(x.committee):"—"}</td><td>{x.approved?day(x.approved):"—"}</td></tr>)}</tbody></table></div>:<p className="cp-none">No open applications right now.</p>}<p className="cp-note">Applications from the last 12 months with no listing date. An application can be withdrawn.</p></section></>}
  <Faq title="Taiwan listings" faqs={faqs}/>
  <p className="cp-links"><Link href="/ipo">India IPOs</Link><Link href="/ipo/us">US IPOs</Link><Link href="/markets/taiwan">Taiwan stock market today</Link></p>
  <p className="cp-src">Source: <a href="https://openapi.twse.com.tw/" target="_blank" rel="noopener noreferrer">Taiwan Stock Exchange open data</a>, Open Government Data License 1.0{v?`, read ${day(v.at.slice(0,10))}`:""}. English names are the companies&apos; own short names where the exchange has them. Research and education only; not investment advice.</p>
 </div></main>;
}
