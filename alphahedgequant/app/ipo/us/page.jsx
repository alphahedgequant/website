import RouteMotif from "@/components/RouteMotif";
import UsIpoBoard from "@/components/UsIpoBoard";
import "../ipo-intro.css";

export const metadata = {
  title: "US IPO Tracker — Recent IPO Prices, First-Day Pop & Performance | AlphaHedgeQuant",
  description: "Upcoming and recent US IPOs from SEC EDGAR: companies that have filed to go public with their price ranges, and every priced IPO with price, deal size, first-day return and performance since listing. SPACs shown separately.",
  alternates: { canonical: "/ipo/us" },
  robots: { index: true, follow: true },
  openGraph: { title: "US IPO Tracker | AlphaHedgeQuant", description: "Recent US IPOs: price, deal size, first-day return and since-IPO performance, from SEC filings.", url: "/ipo/us", type: "website", siteName: "AlphaHedgeQuant" },
};

export default function Page() {
  return <main className="ahq-ipo-page">
    <section className="ipo-page-hero" aria-labelledby="usipo-title">
      <RouteMotif kind="bars" className="ahq-motif ahq-motif-inline" />
      <div className="ipo-page-shell">
        <p className="ipo-hero-kicker">ALPHAHEDGEQUANT / IPO INTELLIGENCE / UNITED STATES</p>
        <h1 id="usipo-title" aria-label="US IPO Tracker">US IPO<br /><em>Tracker.</em></h1>
        <p className="ipo-hero-lead">Every US IPO that filed its final prospectus with the SEC in the last six months: the price it sold at, how much it raised, where it listed, and how the shares have traded since. Read straight from EDGAR; prices from daily market data.</p>
        <div className="ipo-hero-tags"><span>SEC EDGAR 424B4</span><span>NYSE + NASDAQ</span><span>FIRST-DAY RETURN</span><span>SPACS SEPARATE</span></div>
        <p className="ipo-hero-lead" style={{ fontSize: 14, marginTop: 22 }}><a href="/ipo" style={{ color: "var(--ipo-gold)" }}>Indian IPOs, GMP and listing estimates are on the main IPO page.</a></p>
      </div>
    </section>
    <section className="ipo-page-shell" style={{ paddingTop: 36, paddingBottom: 64 }}><UsIpoBoard /></section>
  </main>;
}
