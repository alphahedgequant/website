import DarkPoolBoard from "@/components/DarkPoolBoard";

export const metadata = {
  title: "Dark Pool & ECN Tracker — US Off-Exchange Volume, ATS Rankings, Short Ratio | AlphaHedgeQuant",
  description: "Free US dark pool tracker: daily off-exchange volume and short ratio for every listed stock, weekly ATS (dark pool) and wholesaler rankings, unusual dark pool activity and exchange/ECN market share, from FINRA and Cboe data.",
  alternates: { canonical: "/dark-pool" },
  robots: { index: true, follow: true },
  openGraph: {
    title: "Dark Pool & ECN Tracker | AlphaHedgeQuant",
    description: "Daily off-exchange volume and short ratio, weekly dark pool (ATS) and wholesaler rankings, and exchange market share. FINRA and Cboe data.",
    url: "/dark-pool",
    type: "website",
    siteName: "AlphaHedgeQuant",
  },
};

const root = "https://www.alphahedgequant.com";
const pageSchema = {
  "@context": "https://schema.org",
  "@type": "Dataset",
  name: "US Dark Pool & ECN Tracker",
  url: root + "/dark-pool",
  isAccessibleForFree: true,
  inLanguage: "en-US",
  description: "Daily FINRA off-exchange volume and short-sale volume per US-listed stock, weekly FINRA ATS and non-ATS OTC volume by venue and stock, and daily exchange market share from Cboe.",
  creator: { "@type": "Organization", name: "AlphaHedgeQuant", url: root },
  sourceOrganization: [{ "@type": "Organization", name: "FINRA", url: "https://www.finra.org" }, { "@type": "Organization", name: "Cboe Global Markets", url: "https://www.cboe.com" }],
};

const schedule = [
  ["EXCHANGE SHARE", "Daily", "Cboe, after the US close"],
  ["OFF-EXCHANGE VOLUME", "Daily", "FINRA, by 6pm ET same day"],
  ["DARK POOLS · TIER 1", "~2 weeks", "FINRA weekly ATS data"],
  ["DARK POOLS · TIER 2", "~4 weeks", "Smaller NMS stocks"],
];

const formulas = [
  ["Off-exchange share (market)", "FINRA TRF volume ÷ all US consolidated volume", "Cboe market volume summary"],
  ["Off-exchange vs 20-day average", "today's FINRA volume ÷ mean of up to 20 earlier stored days (min 5)", "Above 2× is highlighted"],
  ["Short ratio", "short-sale volume ÷ off-exchange volume", "Trades marked short at execution, not short interest"],
  ["Off-exchange % of a stock's volume", "FINRA regular-hours volume ÷ consolidated daily volume", "Lower bound: the denominator includes extended hours"],
  ["Average trade size", "weekly shares ÷ weekly trade count", "Per ATS, per firm or per stock"],
  ["Unusual dark pool week", "this week's ATS shares ÷ mean of up to 6 earlier weeks (min 3)", "Stocks with 500K+ ATS shares"],
];

const faqs = [
  { q: "What is a dark pool?", a: "A dark pool is an alternative trading system (ATS) that matches buy and sell orders without showing them in a public order book before the trade. The trades are still reported to FINRA and printed to the consolidated tape after execution. Large investors use them to trade size without signalling it, and FINRA publishes each ATS's volume per stock every week." },
  { q: "What is the difference between a dark pool and an internalizer?", a: "A dark pool is a registered ATS where many firms' orders meet. An internalizer (wholesaler) is a single broker-dealer that fills orders, mostly retail orders routed by brokers, against its own inventory. Both are off-exchange. FINRA reports them separately as ATS and non-ATS OTC volume, and this tracker keeps them separate." },
  { q: "What is an ECN today?", a: "ECNs (electronic communication networks) were the electronic venues that took share from NYSE and Nasdaq in the late 1990s and 2000s. The big ones became registered exchanges or were bought by them: Archipelago became NYSE Arca, Island and INET became Nasdaq's trading platform, and BATS and Direct Edge became today's Cboe BZX, BYX, EDGX and EDGA. Their volume now appears in the exchange rows of the Exchanges & ECNs view." },
  { q: "How much US stock volume trades off-exchange?", a: "Roughly half on recent days: the Exchanges & ECNs view shows the exact daily share from Cboe's market volume summary. That figure combines dark pools and wholesalers; the weekly FINRA data then splits it between ATSs and non-ATS firms." },
  { q: "Does high dark pool volume mean institutions are buying?", a: "No. FINRA's data gives volume and trade counts, not direction. Every trade has a buyer and a seller, and the reports do not say who started it or why. High or unusual off-exchange volume is a reason to look closer, not a buy or sell signal." },
  { q: "Is the short ratio the same as short interest?", a: "No. The daily short ratio is the share of off-exchange volume executed as short sales that day, which includes market makers selling short to fill customer buy orders and then covering quickly. Short interest is the number of shares held short at a point in time, reported twice a month." },
  { q: "Why is the weekly dark pool data two weeks old?", a: "FINRA publishes ATS and non-ATS volume about two weeks after the week ends for NMS Tier 1 stocks (S&P 500, Russell 1000 and some large ETFs) and about four weeks after for other NMS stocks. The tracker always shows the week FINRA has actually published, with its publication date." },
  { q: "Can I download or republish this data?", a: "No. FINRA is the owner and source of the FINRA data, which is provided here free for non-commercial personal or professional use and may not be redistributed. For your own copy, use FINRA's Query API or the OTC Transparency site directly." },
];
const faqSchema = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map(i => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } })) };

export default function DarkPoolPage() {
  return (
    <main className="ahq-page-product">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(pageSchema).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema).replace(/</g, "\\u003c") }} />

      <section className="mx-auto max-w-[1440px] px-5 py-10 md:px-10 md:py-14" aria-labelledby="dark-pool-title">
        <div className="flex flex-wrap items-center gap-3">
          <p className="eyebrow">ALPHAHEDGEQUANT / US MARKET STRUCTURE</p>
          <span className="inline-flex items-center rounded border border-amber/35 bg-amber/10 px-2.5 py-1 font-mono text-[10px] tracking-[.14em] text-amber">DAILY + WEEKLY · END OF DAY</span>
        </div>
        <div className="mt-6 grid gap-10 xl:grid-cols-[minmax(0,1.2fr)_minmax(340px,.8fr)] xl:items-end">
          <div>
            <h1 id="dark-pool-title" className="max-w-4xl font-display text-4xl font-semibold leading-[1.06] tracking-tight md:text-6xl">
              Dark Pool &amp; ECN
              <span className="mt-1 block text-amber">Tracker.</span>
            </h1>
            <p className="mt-6 max-w-3xl text-base leading-8 text-muted md:text-lg">
              About half of US stock volume trades away from the exchanges, in dark pools and with wholesalers. This tracker shows how much, in which stocks and at which venues: daily off-exchange volume and short ratio for every listed stock, weekly rankings of every dark pool and wholesaler, unusual dark pool weeks, and each exchange's share of the market.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {["US EQUITIES", "FINRA DAILY SHORT SALE VOLUME", "FINRA WEEKLY ATS & OTC", "CBOE MARKET SHARE", "NO INTRADAY PRINTS"].map(item => (
                <span key={item} className="rounded border border-line bg-surface/70 px-3 py-2 font-mono text-[10px] tracking-[.12em] text-muted">{item}</span>
              ))}
            </div>
          </div>
          <aside className="rounded-xl border border-line bg-surface/80 p-5 md:p-6" aria-label="Reporting schedule">
            <p className="font-mono text-[11px] tracking-[.18em] text-muted">WHEN EACH VIEW UPDATES</p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {schedule.map(([k, v, s]) => (
                <div key={k} className="rounded-lg border border-line bg-raised/60 p-3">
                  <p className="font-mono text-[10px] tracking-wider text-muted">{k}</p>
                  <p className="mt-1 text-lg font-semibold text-body">{v}</p>
                  <p className="text-[11px] text-muted">{s}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 border-t border-line pt-4 text-xs leading-5 text-muted">Each view shows the trading day or reporting week it covers and when the source published it. End-of-day and weekly data only; not a live scanner.</p>
          </aside>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-5 pb-12 md:px-10" aria-label="Dark pool and ECN data"><DarkPoolBoard /></section>

      <section className="border-y border-line bg-surface/35" aria-labelledby="method-title">
        <div className="mx-auto max-w-[1440px] px-5 py-12 md:px-10 md:py-16">
          <p className="eyebrow">01 / HOW EACH NUMBER IS CALCULATED</p>
          <h2 id="method-title" className="mt-3 font-display text-3xl font-semibold tracking-tight md:text-4xl">Every figure, its formula.</h2>
          <div className="mt-8 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {formulas.map(([t, f, n], i) => (
              <article key={t} className="rounded-xl border border-line bg-surface/80 p-5">
                <p className="font-mono text-[10px] tracking-[.16em] text-amber">FORMULA / 0{i + 1}</p>
                <h3 className="mt-3 text-lg font-semibold text-body">{t}</h3>
                <p className="mt-2 font-mono text-sm text-muted">{f}</p>
                <p className="mt-2 text-xs text-muted">{n}</p>
              </article>
            ))}
          </div>
          <div className="mt-8 rounded-xl border border-line bg-surface/70 p-5 md:p-6">
            <p className="font-mono text-[10px] tracking-[.18em] text-amber">READING IT RIGHT</p>
            <ul className="mt-4 grid gap-3 text-sm leading-6 text-muted md:grid-cols-2">
              <li className="flex gap-2"><span className="text-amber">—</span><span>ATS (dark pool) and non-ATS OTC (wholesaler) volume stay in separate categories. The daily FINRA files combine them.</span></li>
              <li className="flex gap-2"><span className="text-amber">—</span><span>None of the data shows who bought or sold, or which side started a trade.</span></li>
              <li className="flex gap-2"><span className="text-amber">—</span><span>A high short ratio often reflects market makers filling buy orders, not bearish bets.</span></li>
              <li className="flex gap-2"><span className="text-amber">—</span><span>Missing days or weeks stay missing; nothing is estimated or filled in.</span></li>
            </ul>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-5 py-12 md:px-10 md:py-14" aria-labelledby="sources-title">
        <p className="eyebrow">02 / SOURCES</p>
        <h2 id="sources-title" className="mt-3 font-display text-3xl font-semibold tracking-tight md:text-4xl">Official records.</h2>
        <div className="mt-7 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {[
            ["https://www.finra.org/finra-data/browse-catalog/short-sale-volume", "DAILY", "FINRA Short Sale Volume", "Off-exchange and short-sale volume per stock, from the TRFs and ADF, each trading day."],
            ["https://developer.finra.org/docs/api-explorer/query_api-equity-weekly_summary", "WEEKLY", "FINRA OTC (ATS & non-ATS) Transparency", "Shares and trades per stock, per ATS and per non-ATS firm, by week."],
            ["https://www.cboe.com/us/equities/market_statistics/", "DAILY", "Cboe U.S. Equities Market Volume Summary", "Matched volume per exchange and FINRA TRF volume."],
            ["https://www.sec.gov/foia/frequently-requested-documents/alternative-trading-system-ats-list", "REFERENCE", "SEC Alternative Trading System List", "Registered ATSs, their operators and cessation notices."],
          ].map(([href, tag, title, text]) => (
            <a key={href} href={href} target="_blank" rel="noreferrer" className="group rounded-xl border border-line bg-surface p-5 transition-colors hover:border-amber/45">
              <p className="font-mono text-[10px] tracking-[.16em] text-amber">{tag}</p>
              <h3 className="mt-2 text-lg font-semibold text-body group-hover:text-amber">{title} ↗</h3>
              <p className="mt-2 text-sm leading-6 text-muted">{text}</p>
            </a>
          ))}
        </div>
        <p className="mt-5 max-w-4xl text-xs leading-6 text-muted">
          FINRA is the owner and source of the FINRA data on this page, accessed through FINRA's Query API under its Equity Data terms. It is provided free for non-commercial personal or professional use and may not be redistributed. Exchange market-share data: Cboe Global Markets. Consolidated daily volume and prices: Yahoo Finance.
        </p>
      </section>

      <section className="border-t border-line mx-auto max-w-[1440px] px-5 py-12 md:px-10 md:py-16" aria-labelledby="dark-pool-faq-title">
        <p className="eyebrow">03 / FAQ</p>
        <h2 id="dark-pool-faq-title" className="mt-3 font-display text-3xl font-semibold tracking-tight md:text-4xl">Read the data in context.</h2>
        <div className="mt-7 divide-y divide-line border-y border-line">
          {faqs.map((item, index) => (
            <details key={item.q} className="group py-5" open={index === 0}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-semibold text-body">
                {item.q}
                <span className="font-mono text-lg text-amber transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 max-w-4xl text-sm leading-7 text-muted">{item.a}</p>
            </details>
          ))}
        </div>
        <p className="mt-7 max-w-4xl text-xs leading-6 text-muted">
          Market-structure research for information and education. Source corrections, reporting lags and coverage can change. This tracker is not a live feed, an execution venue, investment advice or evidence of any institution's position.
        </p>
      </section>
    </main>
  );
}
