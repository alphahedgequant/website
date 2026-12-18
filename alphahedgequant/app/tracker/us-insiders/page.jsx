import UsInsidersBoard from "@/components/UsInsidersBoard";

export const metadata = {
  title: "US Insider Trading Tracker: Form 4 Buys, Sells & Cluster Buying | Trust Tracker | AlphaHedgeQuant",
  description: "Open-market insider buying and selling in US stocks from SEC Form 4 filings: the biggest buys and sells, companies where several insiders are buying, 10b5-1 plan sales flagged, each linked to the filing on EDGAR.",
  alternates: { canonical: "/tracker/us-insiders" },
  robots: { index: true, follow: true },
  openGraph: { title: "US Insider Trading Tracker | AlphaHedgeQuant", description: "Biggest insider buys and sells and cluster buying from SEC Form 4 filings.", url: "/tracker/us-insiders", type: "website", siteName: "AlphaHedgeQuant" },
};

const faqs = [
  ["What is a Form 4?", "US company officers, directors and holders of more than 10% of a class of shares must report changes in their holdings to the SEC on Form 4, within two business days of the trade. The filings are public on EDGAR."],
  ["Which trades are shown?", "Only open-market purchases (transaction code P) and sales (code S) with a reported price. Share grants, option exercises, shares withheld for tax, gifts and conversions are not market trades and are left out."],
  ["What is a 10b5-1 plan?", "A trading plan an insider sets up in advance, while not holding inside information, that executes sales or purchases automatically later. Since 2023 Form 4 has a checkbox for it. Plan sales are flagged because they were decided months earlier."],
  ["Why do buys matter more than sells?", "Insiders sell for many reasons: taxes, buying a house, diversifying, a planned schedule. They usually buy for one: they think the stock is cheap. Research on insider trading has long found purchases, and especially several insiders buying together, to carry more information than sales."],
  ["What is cluster buying?", "Two or more different insiders of the same company buying in the open market in the same window. It is one of the most-watched insider signals because it is harder to explain away than a single purchase."],
];
const faqSchema = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) };

export default function UsInsidersPage() {
  return (
    <main className="ahq-page-product">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema).replace(/</g, "\\u003c") }} />
      <section className="mx-auto max-w-[1440px] px-5 py-10 md:px-10 md:py-14" aria-labelledby="usi-title">
        <p className="eyebrow">TRUST TRACKER / US INSIDERS</p>
        <h1 id="usi-title" className="mt-5 max-w-4xl font-display text-4xl font-semibold leading-[1.06] tracking-tight md:text-6xl">
          US <span className="text-amber">Insiders.</span>
        </h1>
        <p className="mt-5 max-w-3xl text-base leading-8 text-muted md:text-lg">
          When a CEO, a director or a 10% holder of a US company buys or sells its shares, they must tell the SEC within two business days. This page reads every Form 4 filed on EDGAR and keeps the open-market trades: the biggest buys and sells, companies where several insiders are buying at once, and every trade linked to its filing.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          {["SEC EDGAR FORM 4", "OPEN-MARKET BUYS & SELLS", "CLUSTER BUYING", "10B5-1 PLANS FLAGGED"].map(x => (
            <span key={x} className="rounded border border-line bg-surface/70 px-3 py-2 font-mono text-[10px] tracking-[.12em] text-muted">{x}</span>
          ))}
        </div>
      </section>
      <section className="mx-auto max-w-[1440px] px-5 pb-12 md:px-10"><UsInsidersBoard /></section>
      <section className="mx-auto max-w-[1100px] px-5 pb-16 md:px-10" aria-labelledby="usi-faq">
        <h2 id="usi-faq" className="font-display text-2xl font-semibold">What these filings mean</h2>
        <div className="mt-4 grid gap-4">
          {faqs.map(([q, a]) => <div key={q} className="rounded-lg border border-line bg-surface/60 p-4"><h3 className="font-semibold">{q}</h3><p className="mt-2 text-sm leading-7 text-muted">{a}</p></div>)}
        </div>
        <p className="mt-6 text-xs leading-6 text-muted">Source: U.S. Securities and Exchange Commission, EDGAR. Filings are public records; this page summarises them and links to each original. A disclosure shows a past transaction, not a recommendation. Research and education only; not investment advice.</p>
      </section>
    </main>
  );
}
