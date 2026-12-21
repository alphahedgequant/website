import Link from "next/link";
import Flag from "@/components/Flag";
import {SCREENER_MARKETS} from "@/lib/intlScreener.mjs";
import {SLUG_OF,MARKET_TITLE,indexTitle} from "@/lib/marketSummary.mjs";
import {hubIndices} from "@/lib/marketPageData.mjs";
import {level,pct} from "@/lib/marketFormat.mjs";

export const revalidate=600;
export const runtime="nodejs";
export const metadata={
 title:"Global Stock Markets Today: Indices, Top Movers & Largest Companies in 12 Markets | AlphaHedgeQuant",
 description:"Stock markets around the world in one place: Japan, Hong Kong, China, UK, Germany, France, Canada, Australia, South Korea and Taiwan, plus India and US IPOs. Index levels, top gainers and losers, sectors and valuation.",
 alternates:{canonical:"/markets"},
 openGraph:{title:"Global stock markets today | AlphaHedgeQuant",description:"Indices, top movers and the largest companies across 12 markets.",url:"/markets",type:"website",siteName:"AlphaHedgeQuant"},
};
// Rough order by trading day, east to west.
const ORDER=["JP","KR","TW","AU","HK","CN","DE","FR","UK","CA"];
const REGION={JP:"Asia-Pacific",KR:"Asia-Pacific",TW:"Asia-Pacific",AU:"Asia-Pacific",HK:"Asia-Pacific",CN:"Asia-Pacific",DE:"Europe",FR:"Europe",UK:"Europe",CA:"Americas"};
const Chg=({x})=><span className={x>0?"text-amber":x<0?"text-rose-400":"text-muted"}>{pct(x)}</span>;

export default async function MarketsHub(){
 let idx={};try{idx=await hubIndices();}catch{}
 const codes=ORDER.filter(c=>SCREENER_MARKETS[c]);
 return <main className="ahq-page-product">
  <section className="mx-auto max-w-[1440px] px-5 py-10 md:px-10 md:py-14" aria-labelledby="mh-title">
   <p className="eyebrow">GLOBAL MARKETS</p>
   <h1 id="mh-title" className="mt-5 max-w-4xl font-display text-4xl font-semibold leading-[1.06] tracking-tight md:text-6xl">Stock markets around the <span className="text-amber">world.</span></h1>
   <p className="mt-5 max-w-3xl text-base leading-8 text-muted md:text-lg">Twelve markets on one site. Each country page shows its main index, which large companies are moving today, how sectors are doing and how the biggest names are valued. Delayed data, refreshed through each trading day.</p>
  </section>
  {["Asia-Pacific","Europe","Americas"].map(region=><section key={region} className="mx-auto max-w-[1440px] px-5 pb-8 md:px-10" aria-label={region}>
   <h2 className="font-display text-xl font-semibold">{region}</h2>
   <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    {codes.filter(c=>REGION[c]===region).map(c=>{const i=idx[c];return <Link key={c} href={"/markets/"+SLUG_OF[c]} className="group rounded-xl border border-line bg-surface/60 p-4 transition-colors hover:border-amber/50">
     <div className="flex items-center gap-3"><Flag code={c} size={30}/><span className="font-semibold">{MARKET_TITLE[c]}</span></div>
     {i?<div className="mt-3"><p className="font-mono text-[10px] uppercase tracking-[.12em] text-muted">{indexTitle(i.label)}</p><p className="mt-1 font-display text-xl font-semibold tabular-nums">{level(i.value)} <span className="text-sm"><Chg x={i.changePct}/></span></p></div>
      :<p className="mt-3 text-sm text-muted">{SCREENER_MARKETS[c].label}</p>}
     <p className="mt-3 text-xs text-muted group-hover:text-body">Movers, sectors and largest companies</p>
    </Link>;})}
    {region==="Americas"&&<Link href="/ipo/us" className="group rounded-xl border border-line bg-surface/60 p-4 transition-colors hover:border-amber/50">
     <div className="flex items-center gap-3"><Flag code="US" size={30}/><span className="font-semibold">United States</span></div>
     <p className="mt-3 text-sm">IPOs, insider trades and dark pools</p>
     <p className="mt-3 text-xs text-muted group-hover:text-body"><span className="mr-3">US IPOs</span><span className="mr-3">Insiders</span><span>Dark pools</span></p></Link>}
    {region==="Asia-Pacific"&&<Link href="/ipo" className="group rounded-xl border border-line bg-surface/60 p-4 transition-colors hover:border-amber/50">
     <div className="flex items-center gap-3"><Flag code="IN" size={30}/><span className="font-semibold">India</span></div>
     <p className="mt-3 text-sm">IPOs, big-player deals and options</p>
     <p className="mt-3 text-xs text-muted group-hover:text-body">NSE and BSE coverage</p></Link>}
   </div>
  </section>)}
  <section className="mx-auto max-w-[1440px] px-5 pb-14 md:px-10">
   <p className="text-xs leading-6 text-muted">Index levels from Yahoo Finance (delayed). Each country page covers the largest listed companies AHQ tracks there, not every stock on the exchange. Research and education only; not investment advice.</p>
  </section>
 </main>;
}
