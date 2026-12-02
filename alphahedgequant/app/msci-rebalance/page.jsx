import Link from "next/link";
import { MSCI_REVIEWS, KIND_LABEL, reviewTotals, NEXT_REVIEW_NOTE } from "@/lib/msciRebalance.mjs";

// Public, server-rendered MSCI India rebalance tracker. Data: announced changes plus broker flow
// estimates as reported in the press (lib/msciRebalance.mjs, with sources). Same data as the Terminal pane.
const latest = MSCI_REVIEWS[0];
const monthYear = (d) => new Date(d + "T00:00:00Z").toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
const fullDate = (d) => new Date(d + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const usd = (v) => `${v > 0 ? "+" : v < 0 ? "−" : ""}$${Math.abs(v).toLocaleString("en-IN")}m`;
const names = (kind) => latest.standard.filter((x) => x.kind === kind).map((x) => x.name.replace(/ \(.*\)$/, "")).join(", ");

export const revalidate = 86400;
export const metadata = {
  title: `MSCI India Rebalancing ${monthYear(latest.effective)}: Additions, Deletions & Estimated Flows | AlphaHedgeQuant`,
  description: `MSCI India ${latest.label.replace(/ review$/, "")}: ${names("add")} added; ${names("delete")} removed. Estimated passive flows per stock, weight changes, small-cap changes and effective date ${fullDate(latest.effective)}.`,
  alternates: { canonical: "/msci-rebalance" },
  openGraph: { title: `MSCI India Rebalancing ${monthYear(latest.effective)}`, url: "/msci-rebalance", type: "article", siteName: "AlphaHedgeQuant" },
};

function Review({ r, open }) {
  const t = reviewTotals(r);
  const rows = [...r.standard].sort((a, b) => b.flow - a.flow);
  const max = Math.max(...rows.map((x) => Math.abs(x.flow)));
  return (
    <details open={open} className="card mb-6 p-0 overflow-hidden">
      <summary className="cursor-pointer px-5 py-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl font-semibold">{r.label}</h2>
        <span className="text-sm text-muted">Effective {fullDate(r.effective)} · net est. flow <b className={t.net >= 0 ? "text-gain" : "text-loss"}>{usd(t.net)}</b></span>
      </summary>
      <div className="px-5 pb-5">
        <dl className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm mb-5">
          <div><dt className="text-muted">Announced</dt><dd className="font-semibold">{fullDate(r.announced)}</dd></div>
          <div><dt className="text-muted">Changes</dt><dd className="font-semibold">{t.adds} added · {t.deletes} removed</dd></div>
          <div><dt className="text-muted">Estimated inflows / outflows</dt><dd className="font-semibold">{usd(t.inflow)} / {usd(t.outflow)}</dd></div>
          <div><dt className="text-muted">India weight</dt><dd className="font-semibold">{r.indiaWeight ? `${r.indiaWeight.before}% → ${r.indiaWeight.after}%` : "—"}</dd><dd className="text-xs text-muted">{r.indiaWeight?.note}</dd></div>
        </dl>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">{r.label}: estimated passive flow by stock</caption>
            <thead><tr className="text-left text-muted border-b border-line"><th className="py-2 pr-3 font-medium">Stock</th><th className="py-2 pr-3 font-medium">Change</th><th className="py-2 pr-3 font-medium text-right">Est. flow</th><th className="py-2 font-medium w-1/3 hidden sm:table-cell"><span className="sr-only">Size</span></th></tr></thead>
            <tbody>{rows.map((x) => (
              <tr key={x.symbol} className="border-b border-line align-top">
                <td className="py-2 pr-3"><b>{x.name}</b> <span className="text-muted">{x.symbol}</span>{x.note ? <div className="text-xs text-muted mt-0.5">{x.note}</div> : null}</td>
                <td className={"py-2 pr-3 " + (x.flow >= 0 ? "text-gain" : "text-loss")}>{KIND_LABEL[x.kind]}</td>
                <td className={"py-2 pr-3 text-right font-semibold tabular-nums " + (x.flow >= 0 ? "text-gain" : "text-loss")}>{usd(x.flow)}</td>
                <td className="py-2 hidden sm:table-cell"><div className="h-2 rounded-sm" style={{ width: `${(Math.abs(x.flow) / max) * 100}%`, background: x.flow >= 0 ? "rgba(45,212,130,.7)" : "rgba(240,86,79,.7)" }} /></td>
              </tr>))}</tbody>
          </table>
        </div>
        {r.smallcap && <div className="text-sm text-muted mt-5 space-y-2">
          <p><b className="text-body">MSCI India Small Cap, added</b> ({r.smallcap.addedFlow}): {r.smallcap.added.join(", ")}.</p>
          <p><b className="text-body">MSCI India Small Cap, removed</b> ({r.smallcap.deletedFlow}): {r.smallcap.deleted.join(", ")}.</p>
        </div>}
        {r.note && <p className="text-sm text-muted mt-3">{r.note}</p>}
        <p className="text-xs text-muted mt-4">Flow estimates: {r.estimator}, as reported by {r.sources.map((s, i) => <span key={s.url}>{i ? ", " : ""}<a className="underline hover:text-amber" href={s.url} target="_blank" rel="noopener noreferrer">{s.title.split(":")[0]}</a></span>)}.</p>
      </div>
    </details>
  );
}

export default function MsciRebalancePage() {
  const t = reviewTotals(latest);
  const ld = {
    "@context": "https://schema.org", "@type": "Article",
    headline: `MSCI India Rebalancing ${monthYear(latest.effective)}: Additions, Deletions & Estimated Flows`,
    datePublished: latest.announced, dateModified: latest.effective,
    author: { "@type": "Organization", name: "AlphaHedgeQuant" }, publisher: { "@type": "Organization", name: "AlphaHedgeQuant" },
    mainEntityOfPage: "https://www.alphahedgequant.com/msci-rebalance",
  };
  return (
    <div className="max-w-5xl mx-auto px-5 py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <p className="eyebrow mb-3">[ AHQ : INDEX FLOWS — MSCI INDIA ]</p>
      <h1 className="font-display text-3xl md:text-4xl font-semibold tracking-tight">MSCI India rebalancing tracker</h1>
      <p className="text-muted mt-3 max-w-3xl leading-relaxed">
        In the {latest.label}, MSCI added <b className="text-body">{names("add")}</b> to the MSCI India index and removed <b className="text-body">{names("delete")}</b>, effective at the close on {fullDate(latest.effective)}.
        Brokers estimated a net passive inflow of about <b className="text-body">{usd(t.net)}</b> across the changes. Below: every addition, deletion and weight change with its estimated flow.
      </p>
      <div className="mt-8">{MSCI_REVIEWS.map((r, i) => <Review key={r.id} r={r} open={i === 0} />)}</div>
      <section className="card p-5 mb-6">
        <h2 className="font-display text-lg font-semibold mb-2">Next review</h2>
        <p className="text-sm text-muted leading-relaxed">{NEXT_REVIEW_NOTE}</p>
      </section>
      <section className="text-sm text-muted leading-relaxed space-y-3 max-w-3xl">
        <h2 className="font-display text-lg font-semibold text-body">How MSCI rebalancing flows work</h2>
        <p>Index funds and ETFs that track MSCI indices must hold the same stocks in the same weights. When MSCI adds a stock or raises its weight, these funds have to buy it; when it removes a stock or cuts its weight, they have to sell. Most of this trading happens in the closing auction on the effective date.</p>
        <p>The flow figures are estimates made before the event, based on the assets tracking MSCI indices and the size of each change. Actual trades can differ. Some funds trade ahead of or after the effective date, and prices often move between announcement and effective date as other traders position for the flows.</p>
        <p>Signed-in users can follow these changes live, with each stock's move on the day, in the <Link className="underline hover:text-amber" href="/terminal">Quant Terminal</Link> (command MSCI). Research and education only, not investment advice.</p>
      </section>
    </div>
  );
}
