import BigPlayersBoard from "@/components/BigPlayersBoard";

export const metadata = {
  title: "Big Player Tracker: Bulk & Block Deals, Insider Trades, 5% Stake Changes | AlphaHedgeQuant",
  description: "Who is buying and selling Indian stocks: NSE bulk and block deals, SAST 5% stake changes, promoter and insider trades (PIT) and analyst / institutional-investor meets, straight from exchange filings.",
  alternates: { canonical: "/big-players" },
  robots: { index: true, follow: true },
  openGraph: { title: "Big Player Tracker | AlphaHedgeQuant", description: "Bulk and block deals, insider trades and 5% stake changes from NSE filings.", url: "/big-players", type: "website", siteName: "AlphaHedgeQuant" },
};

const faqs = [
  ["What is a bulk deal?", "A trade in one stock on one exchange in a day by one client for more than 0.5% of the company's shares. Exchanges publish the client's name, side, quantity and average price after the close."],
  ["What is a block deal?", "A single large trade of at least ₹25 crore (raised from ₹10 crore by SEBI in October 2025), executed in one of the two separate block-deal windows and settled by delivery. The client's name is published the same day."],
  ["What does a SAST (Reg 29) disclosure show?", "Anyone whose holding, with persons acting in concert, reaches 5% of a listed company must disclose it, and must disclose again on every further change of 2% or more. The filing gives the shares bought or sold and the holding after the deal."],
  ["What is an insider (PIT) disclosure?", "Under SEBI's insider-trading rules, promoters, directors, key managerial people and designated employees report trades above the threshold. Each filing shows the person, their category, shares, value and holding before and after."],
  ["Does this show price targets of investors or VCs?", "No. Investors and funds do not publish targets. What the law makes them disclose is what they bought or sold, at what price and how much they now hold, and that is what this page shows. Brokerage price targets are in the Trust Tracker."],
];
const faqSchema = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) };

export default function BigPlayersPage() {
  return (
    <main className="ahq-page-product">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema).replace(/</g, "\\u003c") }} />
      <section className="mx-auto max-w-[1440px] px-5 py-10 md:px-10 md:py-14" aria-labelledby="bp-title">
        <p className="eyebrow">ALPHAHEDGEQUANT / WHO IS BUYING</p>
        <h1 id="bp-title" className="mt-5 max-w-4xl font-display text-4xl font-semibold leading-[1.06] tracking-tight md:text-6xl">
          Big Player <span className="text-amber">Tracker.</span>
        </h1>
        <p className="mt-5 max-w-3xl text-base leading-8 text-muted md:text-lg">
          Funds, promoters, insiders and large investors have to disclose what they buy and sell. This page collects those disclosures from NSE filings: bulk and block deals, 5% stake changes, insider trades and analyst meets, each linked to the original filing.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          {["NSE BULK & BLOCK DEALS", "SAST REG 29", "INSIDER TRADES (PIT)", "ANALYST & INVESTOR MEETS"].map(x => (
            <span key={x} className="rounded border border-line bg-surface/70 px-3 py-2 font-mono text-[10px] tracking-[.12em] text-muted">{x}</span>
          ))}
        </div>
      </section>
      <section className="mx-auto max-w-[1440px] px-5 pb-12 md:px-10"><BigPlayersBoard /></section>
      <section className="mx-auto max-w-[1100px] px-5 pb-16 md:px-10" aria-labelledby="bp-faq">
        <h2 id="bp-faq" className="font-display text-2xl font-semibold">What these filings mean</h2>
        <div className="mt-4 grid gap-4">
          {faqs.map(([q, a]) => <div key={q} className="rounded-lg border border-line bg-surface/60 p-4"><h3 className="font-semibold">{q}</h3><p className="mt-2 text-sm leading-7 text-muted">{a}</p></div>)}
        </div>
        <p className="mt-6 text-xs leading-6 text-muted">Source: National Stock Exchange of India corporate filings and large-deal reports, refreshed about every 30 minutes and after the close. NSE publishes only the latest day of bulk and block deals; earlier days here are our stored copies. A disclosure shows a past transaction, not a recommendation. Research and education only; not investment advice.</p>
      </section>
    </main>
  );
}
