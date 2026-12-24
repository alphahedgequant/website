import Link from "next/link";
import {worldPage} from "@/lib/worldPage.mjs";
import {SCREENER_MARKETS} from "@/lib/intlScreener.mjs";
import {monthName,day,compact,Pct,Co,Waiting,Faq,FaqSchema} from "@/components/WorldBits";
export const revalidate=600;
export const runtime="nodejs";
const OURS=new Set(SCREENER_MARKETS.TW.symbols);
export async function generateMetadata(){
 const v=await worldPage("tw"),t=v?.board.largest.find(r=>r.code==="2330"),m=v?monthName(v.month):"";
 const title=`Taiwan Monthly Sales${m?" "+m:""}: TSMC, Foxconn and Every Listed Company`;
 const description=(t&&t.yoy!==null?`TSMC sales ${t.yoy>=0?"up":"down"} ${Math.abs(t.yoy).toFixed(1)}% on a year earlier in ${m}. `:"")+"Taiwan's listed companies report sales every month, long before quarterly results. See the largest, the fastest growing and the biggest falls.";
 return {title:title+" | AlphaHedgeQuant",description,alternates:{canonical:"/markets/taiwan/monthly-sales"},openGraph:{title,description,url:"/markets/taiwan/monthly-sales",type:"website",siteName:"AlphaHedgeQuant"}};
}
const faqs=[
 ["Why does Taiwan report monthly?","Listed companies in Taiwan must publish the previous month's sales by the 10th of each month. Most countries only ask for quarterly or half-yearly figures."],
 ["Why do investors elsewhere watch this?","Taiwan makes most of the world's advanced chips and assembles many of its phones and servers, so these figures are an early look at demand for them, weeks before company results."],
 ["Are the figures audited?","No. They are the companies' own first numbers and cover sales only, not profit. They can be corrected later."],
 ["Why can growth look extreme?","A company that books a large order, a property sale or an acquisition in one month can show a jump that does not last. We only rank companies with at least NT$1 billion of sales in the month."],
];
const name=r=><Co name={r.name} ticker={OURS.has(r.code+".TW")?r.code+".TW":null} market="TW"/>;
const T=({title,rows,note})=><section className="cp-card" aria-label={title}><div className="cp-head"><h2>{title}</h2></div><div className="cp-scroll"><table className="cp-table"><thead><tr><th scope="col">Company</th><th scope="col">Sales</th><th scope="col">On a year earlier</th><th scope="col">On the month before</th><th scope="col">Year so far</th></tr></thead><tbody>{rows.map(r=><tr key={r.code}><th scope="row">{name(r)}<small>{r.code} {r.name!==r.zh?r.zh:""}</small></th><td>{compact(r.sales,"NT$")}</td><td><Pct x={r.yoy}/></td><td><Pct x={r.mom}/></td><td><Pct x={r.ytdYoy}/></td></tr>)}</tbody></table></div>{note&&<p className="cp-note">{note}</p>}</section>;
export default async function Page(){
 const v=await worldPage("tw"),b=v?.board;
 return <main className="ahq-page-product"><FaqSchema faqs={faqs}/><div className="cp cp-wide">
  <nav aria-label="Breadcrumb" className="cp-crumbs"><Link href="/markets">Global markets</Link> / <Link href="/markets/taiwan">Taiwan</Link> / Monthly sales</nav>
  <header><h1 className="cp-title">Taiwan&apos;s monthly sales</h1><p className="cp-lead">Every company on the Taiwan Stock Exchange reports its sales each month. For chips and electronics, this is one of the earliest hard numbers anywhere.</p></header>
  {!v?<Waiting what="this month's figures"/>:<>
   <section className="cp-card" aria-label="Summary"><dl className="cp-stats cp-four">{[["Month",monthName(v.month)],["Sales, all companies",compact(b.total,"NT$")],["On a year earlier",<Pct key="p" x={b.totalYoy}/>],["Growing",`${b.rising} of ${b.compared}`]].map(([k,x])=><div key={k}><dt>{k}</dt><dd>{x}</dd></div>)}</dl></section>
   <T title="Largest companies" rows={b.largest.slice(0,30)}/>
   <T title="Fastest growing" rows={b.up} note="Companies with at least NT$1 billion of sales in the month."/><T title="Biggest falls" rows={b.down} note="Companies with at least NT$1 billion of sales in the month."/></>}
  <Faq title="Reading monthly sales" faqs={faqs}/>
  <p className="cp-links"><Link href="/markets/taiwan">Taiwan stock market today</Link><Link href="/ipo/taiwan">Taiwan IPOs</Link></p>
  <p className="cp-src">Source: <a href="https://openapi.twse.com.tw/" target="_blank" rel="noopener noreferrer">Taiwan Stock Exchange open data</a>, Open Government Data License 1.0{v?`, read ${day(v.at.slice(0,10))}`:""}. Growth rates are worked out by AHQ from the reported amounts. The total adds up reported company sales, including sales between companies. Research and education only; not investment advice.</p>
 </div></main>;
}
