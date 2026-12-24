import Link from "next/link";
import {after} from "next/server";
import {bigPlayersView,isOld,fill13f} from "@/lib/us13fPage.mjs";
import {Stock,nice,quarter,date,money} from "@/components/UsBigPlayers";

export const revalidate=600;
export const maxDuration=300;
export const runtime="nodejs";
export const metadata={
 title:"What Famous Investors Own: Buffett, Druckenmiller, Tepper & More (13F Tracker) | AlphaHedgeQuant",
 description:"US stock portfolios of 26 well-known investors from their SEC 13F filings: what they bought and sold last quarter, the stocks most of them own, and every portfolio in full detail.",
 alternates:{canonical:"/tracker/us-big-players"},
 openGraph:{title:"What famous investors own | AlphaHedgeQuant",description:"What Buffett, Druckenmiller, Tepper and others bought and sold last quarter, from SEC 13F filings.",url:"/tracker/us-big-players",type:"website",siteName:"AlphaHedgeQuant"},
};
const faqs=[
 ["What is a 13F?","US investment managers with at least $100 million in certain US-listed securities must file their holdings with the SEC within 45 days of each quarter's end. The filings are public."],
 ["How old is this information?","It shows holdings on the last day of the quarter. Managers may have traded since then, and a new quarter only appears once they file it."],
 ["What is missing from a 13F?","Short positions, cash, most shares listed outside the US, and private investments. A portfolio here is only the US-listed long side, so it can look very different from the whole fund."],
 ["Are options counted?","No. Put and call positions are reported at the value of the underlying shares, which would distort the totals, so they are left out and only counted."],
];
function List({title,note,rows,k,names}){
 return <section className="cp-card" aria-label={title}><div className="cp-head"><h2>{title}</h2></div><p className="cp-note" style={{marginTop:0}}>{note}</p>
  {rows.length?<ol className="cp-list cp-files">{rows.map(x=><li key={x.name+x.cls}><span className="cp-grow"><Stock p={x}/></span><details className="cp-who"><summary>{x[k].length} investors</summary><p>{x[k].map(id=>names[id]).join(", ")}</p></details></li>)}</ol>:<p className="cp-none">No stock was shared by two or more of them this quarter.</p>}</section>;
}
export default async function Page(){
 const v=await bigPlayersView();
 if(isOld(v))after(fill13f);
 const names=Object.fromEntries((v?.managers||[]).map(m=>[m.id,m.name]));
 const schema={"@context":"https://schema.org","@type":"FAQPage",mainEntity:faqs.map(([q,a])=>({"@type":"Question",name:q,acceptedAnswer:{"@type":"Answer",text:a}}))};
 return <main className="ahq-page-product"><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,"\\u003c")}}/>
  <div className="cp cp-wide">
   <header><h1 className="cp-title">What famous investors own</h1>
    <p className="cp-lead">Warren Buffett&apos;s Berkshire Hathaway, Stanley Druckenmiller, David Tepper and other well-known investors have to show the SEC their US stock holdings every quarter. Here is what they own, what they bought and what they sold.</p>
    {v&&<p className="cp-note">Showing {quarter(v.period)}, holdings on {date(v.period)}, from {v.inQuarter} investors.</p>}</header>
   {!v?<section className="cp-card cp-state"><h2>Reading the filings</h2><p>We are collecting the latest filings from the SEC. Check back in a few minutes.</p></section>:<>
    <div className="cp-three"><List title="Bought by the most" note="More of them bought or added than sold." rows={v.board.bought} k="buyers" names={names}/><List title="Sold by the most" note="More of them cut or sold out than bought." rows={v.board.sold} k="sellers" names={names}/><List title="Owned by the most" note="The stocks most of them hold." rows={v.board.held} k="holders" names={names}/></div>
    <section className="cp-card" aria-labelledby="bp-all"><div className="cp-head"><h2 id="bp-all">Portfolios</h2></div><div className="cp-scroll"><table className="cp-table"><thead><tr><th scope="col">Investor</th><th scope="col">US stocks</th><th scope="col">Holdings</th><th scope="col">Top 10</th><th scope="col">Largest holding</th><th scope="col">New buys</th><th scope="col">Sold out</th><th scope="col">Quarter</th></tr></thead>
     <tbody>{v.managers.map(m=><tr key={m.id}><th scope="row"><Link href={"/tracker/us-big-players/"+m.id}>{m.name}</Link><small>{m.person}</small></th><td>{money(m.total)}</td><td>{m.count}</td><td>{m.top10.toFixed(0)}%</td><td>{m.held[0]?`${nice(m.held[0].name)} ${m.held[0].weight.toFixed(0)}%`:"—"}</td><td>{m.compared?m.news:"—"}</td><td>{m.compared?m.exits:"—"}</td><td>{quarter(m.period)}</td></tr>)}</tbody></table></div></section></>}
   <section className="cp-card" aria-labelledby="bp-faq"><div className="cp-head"><h2 id="bp-faq">Reading a 13F</h2></div><dl className="cp-faq">{faqs.map(([q,a])=><div key={q}><dt>{q}</dt><dd>{a}</dd></div>)}</dl></section>
   <p className="cp-src">Source: U.S. Securities and Exchange Commission, EDGAR Form 13F-HR; amendments filed later are not included. Values are as reported at the quarter end. AlphaHedgeQuant is not connected with any of these investors. A past holding is not a recommendation. Research and education only.</p>
  </div></main>;
}
