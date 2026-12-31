import IpoScreen from "@/components/IpoScreen";
import "./ipo-intro.css";
import "./ipo-motion.css";
import {CalendarSubscribe} from "@/components/ShareAndSubscribe";
import AppInstall from "@/components/AppInstall";

export const metadata={
 title: "IPO Intelligence India — Expected Listing Premium, IPO Calendar & Subscription | AlphaHedgeQuant",
 description:"Every Indian mainboard and SME IPO with our own expected listing premium and demand score from NSE subscription (no grey-market input), dates, lot sizes, allotment odds and how each issue traded after listing. Issue data from NSE every 10 minutes.",
 alternates: { canonical: "/ipo" },
 robots:{index:true,follow:true},
 openGraph:{
  title:"IPO Intelligence India | AlphaHedgeQuant",
  description:"Follow IPO calendars, mainboard and SME issues, our expected listing premium, investor demand and actual listing outcomes.",
  url:"/ipo",type:"website",siteName:"AlphaHedgeQuant"
 }
};
const root="https://www.alphahedgequant.com";
const common={"@context":"https://schema.org"};
const pageSchema={
 ...common,"@type":"CollectionPage",name:"India IPO Intelligence — Calendar, GMP and Listing Performance",
 url:root+"/ipo",isAccessibleForFree:true,inLanguage:"en-IN",
 description:"An openly accessible Indian IPO dashboard with price bands, issue dates, category-wise subscription where available, our own expected listing premium and actual listing performance.",
 publisher:{"@type":"Organization",name:"AlphaHedgeQuant",url:root}
};
const faqs=[
 {
  q:"What is an IPO grey-market premium (GMP)?",
  a:"GMP is an unofficial reported premium or discount to an IPO's issue price. Neither NSE, BSE nor SEBI publishes or verifies it. A disputed or unavailable GMP cannot be treated as a confirmed listing gain."
 },
 {
  q:"What is the AHQ Expected Premium?",
  a:"AlphaHedgeQuant's own estimate of a mainboard IPO's listing-day premium over the issue price, worked out from how much qualified institutional buyers (QIBs) bid on NSE and BSE combined, with no grey-market (GMP) input. It is fitted on past mainboard listings (listing gain % = a + b × ln(1 + QIB times subscribed), robust regression, listing price = first-session open on NSE) and refitted hourly as new IPOs list. Each issue shows a likely range from tests on past IPOs the fit had not seen. Below 10× QIB demand it is a weak signal. It is an estimate, not a guarantee or advice."
 },
 {
  q:"What is the AHQ demand score?",
  a:"AlphaHedgeQuant's own 0–100 reading of how strongly an IPO was bid for, calculated from subscription on NSE and BSE combined, with no grey-market (GMP) input. Each investor category's times-subscribed is scored on a log scale and weighted: QIB 50%, NII 30%, retail 20% for mainboard issues; QIB 20%, NII 45%, retail 35% for SME issues. An issue not fully subscribed scores at most 30. 65 and above is Strong, 35–64 Moderate, below 35 Weak. It is a demand reading, not a price forecast."
 },
 {
  q:"How are the GMP listing price and the GMP-based estimate calculated?",
  a:"GMP implied listing price = upper issue price + reported GMP; GMP % = GMP ÷ upper issue price × 100. The GMP-based estimate adjusts GMP % using past IPOs of the same board (Mainboard or SME): listing gain % = a + b × GMP %, fitted with a robust regression on the last GMP before each past listing, and used only where it beat plain GMP on IPOs it had not seen. The likely range is the middle 60% of past misses. Gain per lot = (price − issue price) × lot size."
 },
 {
  q:"What is the difference between subscription and allotment?",
  a:"Subscription shows demand relative to shares offered to each investor category, expressed as a multiple such as 2 times. Allotment is the subsequent allocation of shares to applicants, conducted through the prescribed process."
 },
 {
  q:"Is a listed IPO's return the same as its pre-listing GMP?",
  a:"No. Actual listing gain or loss measures the recorded debut price against the issue price. Pre-listing GMP is an unofficial sentiment indicator and may differ sharply from the eventual listing performance."
 },
 {
  q:"How frequently is the IPO dashboard updated?",
  a:"Issue dates, status and subscription are checked on NSE every 10 minutes. Subscription by category is NSE's table of NSE and BSE bids combined, read again after bidding closes so the final figures are kept. Our estimate is refitted every hour as new listings come in. Listing prices are the opening price of the first trading session."
 }
];
const faqSchema={...common,"@type":"FAQPage",mainEntity:faqs.map(x=>({"@type":"Question",name:x.q,acceptedAnswer:{"@type":"Answer",text:x.a}}))};
export default function Page(){
 return <main className="ahq-ipo-page">
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(pageSchema).replace(/</g,"\\u003c")}}/>
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(faqSchema).replace(/</g,"\\u003c")}}/>
  <section className="ipo-page-hero" aria-labelledby="ipo-page-title">
   <div className="ipo-page-shell">
    <p className="ipo-hero-kicker">ALPHAHEDGEQUANT / PUBLIC MARKET INTELLIGENCE</p>
    <h1 id="ipo-page-title" aria-label="Indian IPO Intelligence">Indian IPO<br/><em>Intelligence.</em></h1>
    <p className="ipo-hero-lead">Our own AHQ Expected Premium and demand score for every Indian IPO, worked out from NSE subscription data with no grey-market input, plus how each issue traded after listing. Issue data from NSE every 10 minutes.</p>
    <div className="ipo-hero-tags"><span>NSE + BSE</span><span>MAINBOARD + SME</span><span>LISTING PERFORMANCE</span></div>
    <AppInstall/>
    <p className="ipo-hero-lead" style={{fontSize:14,marginTop:22}}><a href="/ipo/today" style={{color:"var(--ipo-gold)"}}>IPOs today: closing, opening and listing, updated through the day</a></p>
    <p className="ipo-hero-lead" style={{fontSize:14,marginTop:22}}><a href="/ipo/allotment-status" style={{color:"var(--ipo-gold)"}}>IPO allotment status: dates, registrar links and your chances</a></p>
    <p className="ipo-hero-lead" style={{fontSize:14,marginTop:22}}><a href="/ipo/us" style={{color:"var(--ipo-gold)"}}>US IPOs: prices, deal sizes and first-day returns from SEC filings</a></p>
    <CalendarSubscribe feed="ipo" title="Every IPO's dates in your calendar"/>
   </div>
  </section>
  <IpoScreen />
  <section className="ipo-education" aria-labelledby="ipo-explained">
   <div className="ipo-page-shell">
    <p className="ipo-hero-kicker">03 / THE RESEARCH NOTES</p>
    <h2 id="ipo-explained">Know the number.<br/><em>Know its limits.</em></h2>
    <div className="ipo-faqs">{faqs.map((item,i)=><details key={item.q} open={i===0}><summary>{item.q}</summary><p>{item.a}</p></details>)}</div>
    <p className="ipo-education-note">All market figures are for research and education. Verify company offer documents, official subscription status, allotments and listing data before relying on a reported value. This page does not provide an apply-or-avoid recommendation.</p>
   </div>
  </section>
 </main>;
}
