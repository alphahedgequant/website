"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {dataEnabled,getFundamentals} from "@/lib/ahqData.mjs";
import {fmtRatio} from "@/lib/ratios.mjs";

// Homepage and About. Plain, concrete copy; the only "visual" on the homepage is real data from the
// AHQ dataset (ratios computed from NSE filings), hidden if it cannot be loaded.

const PRODUCTS=[
 {href:"/screener",title:"Stock screener",body:"Screen 2,384 NSE companies on ROE, ROCE, growth, debt and cash flow, computed from each company's exchange filings.",cta:"Open the screener"},
 {href:"/ipo",title:"IPO GMP and listings",body:"AlphaHedgeQuant IPO Intelligence follows Indian NSE and BSE IPOs: reported GMP, the listing price it implies, a calibrated estimate and the actual listing result. Reported GMP is unofficial.",cta:"See IPOs"},
 {href:"/options",title:"Options analytics",body:"Read NIFTY, BANK NIFTY and stock option chains in plain language: open interest, gamma, max pain and implied volatility.",cta:"Open options"},
 {href:"/terminal",title:"Quant Terminal",body:"Charts, financial statements, concalls and announcements, option chains, IPOs and MSCI rebalance flows in one keyboard-driven workspace.",cta:"Open the terminal"},
 {href:"/library",title:"Research library",body:"Worked guides on IPOs, option Greeks, implied volatility, cointegration, backtesting bias and position sizing, with the maths shown.",cta:"Read the library"},
 {href:"/learn",title:"Learn",body:"A structured path through quantitative finance, from first principles to Python practice, free to read.",cta:"Start learning"},
];

const PRINCIPLES=[
 ["Every number has a source","Figures come from exchange filings, exchanges and named data providers, and each screen says which. Missing data is shown as missing."],
 ["Estimates are labelled","Models, GMP and broker estimates are marked as estimates, with the method and its past accuracy where we have it."],
 ["Research, not tips","We explain how to read the evidence. We do not sell calls, signals or advice."],
];

const SAMPLE=["RELIANCE","TCS","HDFCBANK","INFY"];
const COLS=[["roePct","ROE"],["rocePct","ROCE"],["revenueGrowthTTMPct","Revenue growth"],["netMarginPct","Net margin"]];

function DataPreview(){
 const [rows,setRows]=useState(null);
 useEffect(()=>{
  if(!dataEnabled())return;
  let live=true;
  Promise.all(SAMPLE.map(s=>getFundamentals(s).then(d=>d?.keyRatios?{s,name:d.company||s,r:d.keyRatios}:null).catch(()=>null)))
   .then(x=>{const ok=x.filter(Boolean);if(live&&ok.length>=2)setRows(ok);});
  return()=>{live=false};
 },[]);
 if(!rows)return <div className="ah-preview ah-preview-empty" aria-hidden="true"/>;
 return <figure className="ah-preview">
  <figcaption><span>Key ratios</span><span className="ah-muted">From NSE filings · trailing 12 months</span></figcaption>
  <table><thead><tr><th>Company</th>{COLS.map(([k,l])=><th key={k}>{l}</th>)}</tr></thead>
   <tbody>{rows.map(x=><tr key={x.s}><td><Link href={`/stock/${x.s}`}>{x.s}</Link></td>{COLS.map(([k])=><td key={k} className={k.includes("Growth")&&x.r[k]<0?"ah-dn":""}>{x.r[k]===null||x.r[k]===undefined?"—":fmtRatio(k,x.r[k])}</td>)}</tr>)}</tbody></table>
  <Link className="ah-preview-link" href="/screener">Screen all 2,384 companies →</Link>
 </figure>;
}

function Home(){
 return <>
  <section className="ah-hero"><div className="ah-wrap ah-hero-grid">
   <div>
    <p className="ah-eyebrow">Independent research for Indian markets</p>
    <h1 className="ah-h1">Market research tools, built on primary data.</h1>
    <p className="ah-lead">Screen NSE companies on ratios computed from their filings, follow <Link href="/ipo" className="ah-inline">IPO GMP against actual listings</Link>, and read option chains in plain language.</p>
    <div className="ah-actions"><Link href="/screener" className="ah-btn ah-btn-primary">Open the screener</Link><Link href="/terminal" className="ah-btn">Quant Terminal</Link></div>
   </div>
   <DataPreview/>
  </div></section>

  <section className="ah-section"><div className="ah-wrap">
   <h2 className="ah-h2">What you can use</h2>
   <div className="ah-grid">{PRODUCTS.map(p=><Link key={p.href} href={p.href} className="ah-card"><h3>{p.title}</h3><p>{p.body}</p><span className="ah-card-cta">{p.cta} →</span></Link>)}</div>
  </div></section>

  <section className="ah-section ah-section-alt"><div className="ah-wrap">
   <h2 className="ah-h2">How we work</h2>
   <div className="ah-cols">{PRINCIPLES.map(([t,c])=><div key={t}><h3>{t}</h3><p>{c}</p></div>)}</div>
  </div></section>

  <section className="ah-section"><div className="ah-wrap ah-split">
   <div><h2 className="ah-h2">Research</h2><p className="ah-lead">Paper notes, model explainers and India macro outlooks. Each piece states its assumptions and limits.</p></div>
   <ul className="ah-links">
    <li><Link href="/library">Research library<span>Guides with worked examples</span></Link></li>
    <li><Link href="/library/series/research-papers">Research papers<span>Notes on academic finance papers</span></Link></li>
    <li><Link href="/library/series/quant-models">Quant models<span>GARCH, HMM regimes, pairs, VaR and more</span></Link></li>
    <li><Link href="/library/series/macro-outlook">Macro outlook<span>Monthly India and global notes</span></Link></li>
   </ul>
  </div></section>
 </>;
}

function About(){
 return <>
  <section className="ah-hero ah-hero-about"><div className="ah-wrap ah-narrow">
   <p className="ah-eyebrow">About</p>
   <h1 className="ah-h1">About AlphaHedgeQuant</h1>
   <p className="ah-lead">AlphaHedgeQuant is an independent research platform for Indian markets. It was founded by Shreyash, a quant trader and analyst, to make primary market data easier to read and check.</p>
  </div></section>

  <section className="ah-section"><div className="ah-wrap ah-narrow ah-prose">
   <h2 className="ah-h2">What we build</h2>
   <p>Tools that start from primary data: a screener on ratios computed from NSE filings, company pages with statements, concalls and announcements, an IPO board that tests GMP against actual listings, options analytics and a research terminal. Alongside them, a research library and a learning path that show the maths.</p>
   <h2 className="ah-h2">How we work</h2>
   <ul className="ah-list">{PRINCIPLES.map(([t,c])=><li key={t}><b>{t}.</b> {c}</li>)}
    <li><b>Corrections are part of the job.</b> When we find an error, we fix it and say what changed.</li></ul>
   <h2 className="ah-h2">Where the data comes from</h2>
   <ul className="ah-list">
    <li><b>Company financials, announcements and concalls:</b> NSE XBRL filings and NSE corporate announcements. Ratios are computed by AHQ from those filings.</li>
    <li><b>Indian prices and option chains:</b> Upstox market data.</li>
    <li><b>IPO details and GMP:</b> Xflot. GMP is an unofficial grey-market indication, not published by any exchange.</li>
    <li><b>US prices:</b> Yahoo Finance, delayed.</li>
    <li><b>Index rebalance flows:</b> broker estimates as reported in the press, with links.</li>
   </ul>
   <h2 className="ah-h2">What this is not</h2>
   <p>Nothing on the site is investment advice or a recommendation to buy or sell. Consult a SEBI-registered investment adviser before making financial decisions, and read the <Link href="/disclaimer">disclaimer</Link>.</p>
   <div className="ah-actions"><Link href="/screener" className="ah-btn ah-btn-primary">Open the screener</Link><Link href="/library" className="ah-btn">Read the research</Link></div>
  </div></section>
 </>;
}

export default function PremiumEditorial({about=false}){
 return <div className="premium-page ah-page" data-view={about?"about":"home"}>{about?<About/>:<Home/>}</div>;
}
