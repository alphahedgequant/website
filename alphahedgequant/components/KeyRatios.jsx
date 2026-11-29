"use client";
// Key ratios from AHQ's dataset (fundamentals doc → keyRatios, computed by scripts/data/ratios.py).
// Price-based ratios appear only when a price (or market cap) is supplied; nothing is estimated.
import "./key-ratios.css";
import { RATIO_DEFS, RATIO_GROUPS, fmtRatio, valuation } from "@/lib/ratios.mjs";

export default function KeyRatios({ ratios, price = null, marketCapCr = null, basis = "", compact = false, source = "" }) {
  if (!ratios || typeof ratios !== "object") return null;
  const val = valuation(ratios, { price, marketCapCr });
  const all = { ...ratios, ...val };
  const groups = RATIO_GROUPS.map(([title, keys]) => [title, keys.filter(k => typeof all[k] === "number")])
    .filter(([, keys]) => keys.length);
  if (!groups.length) return null;
  const tone = (k, v) => (RATIO_DEFS[k]?.signed && v !== 0 ? (v > 0 ? "kr-up" : "kr-dn") : "");
  return (
    <div className={`kr-root${compact ? " kr-compact" : ""}`}>
      <div className="kr-grid">
        {groups.map(([title, keys]) => (
          <section key={title} className="kr-group">
            <h4>{title}</h4>
            <dl>
              {keys.map(k => (
                <div key={k} title={RATIO_DEFS[k]?.method}>
                  <dt>{RATIO_DEFS[k]?.label || k}</dt>
                  <dd className={tone(k, all[k])}>{fmtRatio(k, all[k])}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
      <p className="kr-src">
        {[ratios.ttmLabel, basis ? `${basis[0].toUpperCase()}${basis.slice(1)}` : "", ratios.balanceAsOf ? `balance sheet ${ratios.balanceAsOf}` : "",
          ratios.cashFlowFY ? `cash flow ${ratios.cashFlowFY}` : "", ratios.isBank ? "bank: leverage, ROCE and operating ratios not applicable" : ""]
          .filter(Boolean).join(" · ")}
        {val.marketCapCr ? ` · valuation at ₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(val.marketCapCr)} Cr market cap${marketCapCr ? "" : " (price × reported shares)"}` : ""}
        {source ? ` · ${source}` : ""} · hover a ratio for its method
      </p>
    </div>
  );
}
