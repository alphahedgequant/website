import {worldPage} from "@/lib/worldPage.mjs";
import {day,Co,Waiting,Faq,FaqSchema,compact} from "@/components/WorldBits";
export const revalidate=600;
export const runtime="nodejs";
export const metadata={
 title:"Swedish Insider Trading Tracker: What Bosses Are Buying and Selling | AlphaHedgeQuant",
 description:"Share purchases and sales by chief executives, directors and other managers of Swedish listed companies over the last 30 days, from Finansinspektionen's register: biggest buys, biggest sales and companies where several insiders bought.",
 alternates:{canonical:"/tracker/sweden-insiders"},
 openGraph:{title:"Swedish insider trades | AlphaHedgeQuant",description:"What managers of Swedish companies bought and sold in the last 30 days.",url:"/tracker/sweden-insiders",type:"website",siteName:"AlphaHedgeQuant"},
};
const faqs=[
 ["Who has to report?","Chief executives, board members and other senior managers of listed companies, and people closely connected to them, must report share trades to the company and the regulator within three business days."],
 ["What is left out?","Gifts, dividends paid in shares, option programmes, cancelled reports, and trades reported as outside a trading venue. Those say little about what the person thinks of the price."],
 ["Can a report be wrong?","Yes. The regulator publishes reports as they arrive, without checking them. We drop trades whose price is far from the others reported for the same share, but smaller mistakes can remain."],
 ["Why do buys matter more?","People sell for many reasons, such as tax or a new house. They usually buy for one: they expect the shares to be worth more. Several insiders buying at once says more than one."],
];
const Trades=({rows,title,note})=><section className="cp-card" aria-label={title}><div className="cp-head"><h2>{title}</h2></div><div className="cp-scroll"><table className="cp-table"><thead><tr><th scope="col">Company</th><th scope="col">Insider</th><th scope="col">Value</th><th scope="col">Shares</th><th scope="col">Average price</th><th scope="col">Traded</th></tr></thead>
 <tbody>{rows.map(t=><tr key={t.isin+t.person+t.date}><th scope="row"><Co name={t.issuer} ticker={t.ticker} market={t.market}/></th><td>{t.person}<small>{t.role}</small></td><td><b>{compact(t.value,"SEK ")}</b></td><td>{t.shares.toLocaleString("en-US")}</td><td>{t.price.toLocaleString("en-US",{maximumFractionDigits:2})} {t.ccy}</td><td>{day(t.date)}</td></tr>)}</tbody></table></div>{note&&<p className="cp-note">{note}</p>}</section>;
export default async function Page(){
 const v=await worldPage("se"),b=v?.board;
 return <main className="ahq-page-product"><FaqSchema faqs={faqs}/><div className="cp cp-wide">
  <header><h1 className="cp-title">What Swedish bosses are buying</h1><p className="cp-lead">Managers of Swedish listed companies must report when they trade their own shares. These are their purchases and sales over the last 30 days.</p>
   {v&&<p className="cp-note">{b.totals.buys} buys worth {compact(b.totals.bought,"SEK ")} and {b.totals.sells} sales worth {compact(b.totals.sold,"SEK ")}, reported {day(v.from)} to {day(v.to)}.</p>}</header>
  {!v?<Waiting what="reports from the Swedish regulator"/>:<>
   {b.clusters.length>0&&<section className="cp-card" aria-label="Several insiders buying"><div className="cp-head"><h2>Several insiders buying</h2></div><ul className="cp-list">{b.clusters.slice(0,16).map(c=><li key={c.isin}><span className="cp-grow">{c.issuer}<small>{compact(c.value,"SEK ")}</small></span><b>{c.people} people</b></li>)}</ul></section>}
   <Trades title="Biggest buys" rows={b.buys}/><Trades title="Biggest sales" rows={b.sells}/>
   <Trades title="Latest reports" rows={v.trades.slice(0,30)}/></>}
  <Faq title="Reading insider trades" faqs={faqs}/>
  <p className="cp-src">Source: <a href="https://marknadssok.fi.se/publiceringsklient/en-GB/Search/Start/Insyn" target="_blank" rel="noopener noreferrer">Finansinspektionen (FI), register of managers&apos; transactions</a>{v?`, read ${day(v.at.slice(0,10))}`:""}. Trades by one person in one day are added together; other currencies are converted to Swedish kronor at a recent rate. Published as filed. Research and education only; not investment advice.</p>
 </div></main>;
}
