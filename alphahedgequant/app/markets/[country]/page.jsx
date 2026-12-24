import Link from "next/link";
import {notFound} from "next/navigation";
import Flag from "@/components/Flag";
import {ShareBar} from "@/components/ShareAndSubscribe";
import {MARKET_SLUGS,SLUG_OF,MARKET_TITLE,marketHeadline,indexTitle} from "@/lib/marketSummary.mjs";
import {marketPageData,fillMarket} from "@/lib/marketPageData.mjs";
import {after} from "next/server";
import {localPrice,usd,pct,level} from "@/lib/marketFormat.mjs";

export const revalidate=600;
export const maxDuration=60;
export const runtime="nodejs";

export async function generateMetadata({params}){
 const {country}=await params;const code=MARKET_SLUGS[country];
 if(!code)return {title:"Market not found | AlphaHedgeQuant"};
 const name=MARKET_TITLE[code];
 let d=null;try{d=await marketPageData(code);}catch{}
 const idx=d?.indices?.[0];
 const desc=(d&&marketHeadline(name,d.summary,idx?.label,idx))||`${name} stock market today: index levels, top gainers and losers, sector moves and the largest companies with P/E and market cap.`;
 const title=`${name} Stock Market Today: ${idx?indexTitle(idx.label)+", ":""}Top Gainers & Losers`;
 return {title:title+" | AlphaHedgeQuant",description:desc+" Delayed data, updated through the trading day.",alternates:{canonical:"/markets/"+country},
  openGraph:{title,description:desc,url:"/markets/"+country,type:"website",siteName:"AlphaHedgeQuant"}};
}

const co=(sym,code)=>`/stock/${encodeURIComponent(sym)}?market=${code}`;
// Country pages with official filings of their own.
const SHORTS=(slug,n)=>["/tracker/short-sellers/"+slug,"Short sellers in "+n,"Which funds have reported bets against which companies."];
const MORE={TW:[["/markets/taiwan/monthly-sales","Monthly sales","Every listed company's sales last month, from TSMC down."],["/ipo/taiwan","Taiwan IPOs","New listings, offer prices and who is waiting to list."]],FR:[SHORTS("france","France")],NL:[SHORTS("netherlands","the Netherlands")],SE:[SHORTS("sweden","Sweden"),["/tracker/sweden-insiders","Swedish insider trades","What managers bought and sold in the last 30 days."]],
 US:[["/tracker/us-big-players","What famous investors own","Portfolios, buys and sales of 26 well-known investors."],["/tracker/us-insiders","US insider trades","Company insiders' open-market buys and sales."],["/ipo/us","US IPOs","New listings and how they have traded since."],["/dark-pool","Dark pools","Where US shares trade away from the exchanges."]]};
const th="whitespace-nowrap px-3 py-2 text-left font-mono text-[10px] uppercase tracking-[.12em] text-muted";
const thr=th+" text-right";
const td="px-3 py-2 text-sm align-top";
const tdr=td+" text-right font-mono tabular-nums";
const Chg=({x})=><span className={x>0?"text-amber":x<0?"text-rose-400":"text-muted"}>{pct(x)}</span>;

function Movers({title,rows,code,cur,note}){
 return <div className="ahq-movers min-w-0 overflow-hidden rounded-xl border border-line bg-surface/60">
  <h3 className="border-b border-line px-4 py-3 text-sm font-semibold">{title}</h3>
  {rows.length?<table className="w-full"><tbody>{rows.map(r=><tr key={r.symbol} className="border-t border-line/50 first:border-0">
   <td className={td}><Link href={co(r.symbol,code)} rel="nofollow" prefetch={false} className="ahq-mover-name block truncate hover:text-amber">{r.name}</Link><div className="font-mono text-[11px] text-muted">{r.symbol}</div></td>
   <td className={tdr}>{localPrice(r.price,code,cur,r.currency)}</td><td className={tdr}><Chg x={r.changePct}/>{note==="vol"&&r.relVolume?<div className="text-[11px] text-muted">{r.relVolume.toFixed(1)}× usual volume</div>:null}</td>
  </tr>)}</tbody></table>:<p className="px-4 py-3 text-sm text-muted">None today.</p>}
 </div>;
}

export default async function MarketPage({params}){
 const {country}=await params;const code=MARKET_SLUGS[country];
 if(!code)notFound();
 const name=MARKET_TITLE[code];
 let d=null;try{d=await marketPageData(code);}catch{}
 if(d?.missingFundamentals)after(()=>fillMarket(code));
 const cfg=d?.cfg,s=d?.summary,cur=cfg?.currency||"";
 const idx=d?.indices||[];
 const headline=s?marketHeadline(name,s,idx[0]?.label,idx[0]):null;
 const others=Object.keys(MARKET_SLUGS).map(k=>MARKET_SLUGS[k]).filter(c=>c!==code);
 const structured={"@context":"https://schema.org","@type":"WebPage",name:`${name} stock market today`,url:`https://www.alphahedgequant.com/markets/${country}`,
  isAccessibleForFree:true,about:{"@type":"Place",name:cfg?.country||name},
  mainEntity:s?{"@type":"ItemList",name:`Largest ${name} companies`,itemListElement:s.largest.slice(0,10).map((r,i)=>({"@type":"ListItem",position:i+1,name:r.name}))}:undefined};
 return <main className="ahq-page-product">
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(structured).replace(/</g,"\\u003c")}}/>
  <section className="mx-auto max-w-[1440px] px-5 pt-10 md:px-10 md:pt-14" aria-labelledby="mk-title">
   <nav aria-label="Breadcrumb" className="text-xs text-muted"><Link href="/markets" className="hover:text-body">Global markets</Link> / {name}</nav>
   <div className="mt-5 flex items-center gap-4"><Flag code={code} size={44}/><p className="eyebrow">{cfg?.label||name}</p></div>
   <h1 id="mk-title" className="mt-4 max-w-4xl font-display text-4xl font-semibold leading-[1.06] tracking-tight md:text-6xl">{name} stock market <span className="text-amber">today.</span></h1>
   {headline&&<p className="mt-5 max-w-3xl text-base leading-8 text-muted md:text-lg">{headline}</p>}
   {idx.length?<div className="mt-6 flex flex-wrap gap-3">{idx.map(i=><div key={i.label} className="min-w-[180px] rounded-lg border border-line bg-surface/70 px-4 py-3">
    <p className="font-mono text-[10px] uppercase tracking-[.12em] text-muted">{indexTitle(i.label)}</p>
    <p className="mt-1 font-display text-2xl font-semibold tabular-nums">{level(i.value)}</p><p className="text-sm"><Chg x={i.changePct}/></p></div>)}</div>:null}
   <ShareBar url={`https://www.alphahedgequant.com/markets/${country}`} text={headline||`${name} stock market today: indices, top movers and the largest companies.`} label="Share"/>
  </section>

  {!s?<section className="mx-auto max-w-[1440px] px-5 pb-12 md:px-10"><p className="rounded-lg border border-line p-4 text-sm text-muted">Prices for {name} are being refreshed. Please check back in a few minutes.</p></section>:<>
  <section className="mx-auto grid max-w-[1440px] gap-3 px-5 py-6 sm:grid-cols-2 md:px-10 lg:grid-cols-5" aria-label="Market breadth">
   {[["Rising / falling",`${s.up} / ${s.down}`,`of ${s.stocks} large caps tracked`],["Size-weighted move",pct(s.capWeightedChangePct),"by market cap"],["Equal-weighted move",pct(s.avgChangePct),"simple average"],
     ["Near 52-week high",String(s.nearHigh),"within 2% of their high"],["Above 200-day average",s.aboveSma200Pct===null?"—":s.aboveSma200Pct+"%",s.medianPe?`median P/E ${s.medianPe.toFixed(1)}`:"trend breadth"]]
    .map(([k,v,sub])=><div key={k} className="rounded-lg border border-line bg-surface/70 p-4"><p className="text-xs text-muted">{k}</p><p className="mt-1.5 font-display text-2xl font-semibold tabular-nums">{v}</p><p className="mt-1 text-xs text-muted">{sub}</p></div>)}
  </section>
  <section className="mx-auto grid max-w-[1440px] grid-cols-[minmax(0,1fr)] gap-4 px-5 pb-6 md:grid-cols-3 md:px-10" aria-label="Top movers">
   <Movers title="Top gainers today" rows={s.gainers} code={code} cur={cur}/>
   <Movers title="Top losers today" rows={s.losers} code={code} cur={cur}/>
   <Movers title="Unusual volume" rows={s.active} code={code} cur={cur} note="vol"/>
  </section>
  {s.sectors.length?<section className="mx-auto max-w-[1440px] px-5 pb-6 md:px-10" aria-labelledby="mk-sectors">
   <h2 id="mk-sectors" className="font-display text-2xl font-semibold">Sectors today</h2>
   <div className="mt-3 overflow-x-auto rounded-xl border border-line bg-surface/60"><table className="w-full min-w-[520px]"><thead><tr><th className={th}>Sector</th><th className={thr}>Stocks</th><th className={thr}>Average move</th><th className={thr}>Market cap</th></tr></thead>
    <tbody>{s.sectors.map(g=><tr key={g.sector} className="border-t border-line/50"><td className={td}>{g.sector}</td><td className={tdr}>{g.stocks}</td><td className={tdr}><Chg x={g.avgChangePct}/></td><td className={tdr}>{usd(g.marketCap)}</td></tr>)}</tbody></table></div>
  </section>:null}
  <section className="mx-auto max-w-[1440px] px-5 pb-6 md:px-10" aria-labelledby="mk-largest">
   <h2 id="mk-largest" className="font-display text-2xl font-semibold">Largest {name} companies</h2>
   <p className="mt-1 text-sm text-muted">Market cap in US dollars; price in local currency. P/E from the latest reported earnings. Open a company for its chart, financials and peers (free account).</p>
   <div className="mt-3 overflow-x-auto rounded-xl border border-line bg-surface/60"><table className="w-full min-w-[820px]"><thead><tr><th className={th}>Company</th><th className={th}>Sector</th><th className={thr}>Price</th><th className={thr}>Today</th><th className={thr}>Market cap</th><th className={thr}>P/E</th><th className={thr}>Year to date</th></tr></thead>
    <tbody>{s.largest.map(r=><tr key={r.symbol} className="border-t border-line/50"><td className={td}><Link href={co(r.symbol,code)} rel="nofollow" prefetch={false} className="hover:text-amber">{r.name}</Link><div className="font-mono text-[11px] text-muted">{r.symbol}</div></td><td className={td+" text-xs text-muted"}>{r.sector||"—"}</td>
     <td className={tdr}>{localPrice(r.price,code,cur,r.currency)}</td><td className={tdr}><Chg x={r.changePct}/></td><td className={tdr}>{usd(r.marketCap)}</td><td className={tdr}>{r.pe===null?"—":r.pe.toFixed(1)}</td><td className={tdr}><Chg x={r.perfYtd}/></td></tr>)}</tbody></table></div>
  </section></>}

  {MORE[code]?<section className="mx-auto max-w-[1440px] px-5 pb-6 md:px-10" aria-label={`More on ${name}`}><ul className="grid gap-3 md:grid-cols-2">{MORE[code].map(([href,t,d])=><li key={href}><Link href={href} className="block h-full rounded-xl border border-line bg-surface/60 p-4 hover:border-amber/50"><span className="font-semibold">{t}</span><span className="mt-1 block text-sm text-muted">{d}</span></Link></li>)}</ul></section>:null}
  <section className="mx-auto max-w-[1440px] px-5 pb-6 md:px-10">
   <div className="rounded-xl border border-amber/30 bg-amber/5 p-5"><p className="font-semibold">Screen all {name} stocks by valuation, momentum and technicals</p>
    <p className="mt-1 text-sm text-muted">The full screener covers 24 markets with P/E, ROE, margins, growth, moving averages and 52-week ranges. Free with an account.</p>
    <Link href="/screener" className="btn-primary mt-3 inline-block !py-2 !px-4">Open the screener</Link></div>
  </section>
  <section className="mx-auto max-w-[1440px] px-5 pb-14 md:px-10" aria-labelledby="mk-others">
   <h2 id="mk-others" className="font-display text-xl font-semibold">Other markets</h2>
   <ul className="mt-3 flex flex-wrap gap-2">{others.map(c=><li key={c}><Link href={"/markets/"+SLUG_OF[c]} className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm hover:border-amber/50"><Flag code={c} size={20}/>{MARKET_TITLE[c]}</Link></li>)}
    <li><Link href="/ipo" className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm hover:border-amber/50"><Flag code="IN" size={20}/>India IPOs</Link></li>
    <li><Link href="/ipo/us" className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm hover:border-amber/50"><Flag code="US" size={20}/>US IPOs</Link></li></ul>
   <p className="mt-6 text-xs leading-6 text-muted">Source: Yahoo Finance daily bars and reported financials (delayed). Covers the {s?.stocks||"tracked"} largest listed companies AHQ tracks in {name}, not the whole exchange; moves are versus the previous close.{d?.fetchedAt?` Prices refreshed ${new Date(d.fetchedAt).toUTCString().replace(" GMT"," UTC")}.`:""} Research and education only; not investment advice.</p>
  </section>
 </main>;
}
