"use client";
// Side-by-side AHQ key ratios (from NSE filings) for a company and the comparables the user picks.
// Uses screener/ratios-latest.json; renders a short notice when the file is not available yet.
import { useEffect, useMemo, useState } from "react";
import "./key-ratios.css";
import { dataEnabled, getRatios } from "@/lib/ahqData.mjs";
import { RATIO_DEFS, fmtRatio } from "@/lib/ratios.mjs";

const COLS = ["revenueTTM", "netProfitTTM", "revenueGrowthTTMPct", "netProfitGrowthTTMPct", "revenueQYoYPct", "netMarginPct", "roePct", "rocePct", "debtEquity", "interestCoverage", "fcf"];
const SHORT = { revenueTTM: "Revenue TTM", netProfitTTM: "Profit TTM", revenueGrowthTTMPct: "Sales gr. TTM", netProfitGrowthTTMPct: "Profit gr. TTM",
  revenueQYoYPct: "Sales Q YoY", netMarginPct: "Net margin", roePct: "ROE", rocePct: "ROCE", debtEquity: "Debt/Eq", interestCoverage: "Int. cover", fcf: "FCF" };
const SYM = /^[A-Z0-9&_.-]{1,40}$/;

export default function PeerRatios({ ticker, suggested = [], onTicker }) {
  const [doc, setDoc] = useState(null);
  const [status, setStatus] = useState(dataEnabled() ? "loading" : "off");
  const [input, setInput] = useState("");
  useEffect(() => { setInput(suggested.join(", ")); }, [ticker]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!dataEnabled()) return undefined;
    let live = true;
    getRatios().then(d => { if (live) { setDoc(d); setStatus(d ? "ready" : "missing"); } }).catch(() => live && setStatus("error"));
    return () => { live = false; };
  }, []);
  const bySym = useMemo(() => new Map((doc?.rows || []).map(r => [r.symbol, r])), [doc]);
  const list = useMemo(() => {
    const extra = input.toUpperCase().split(/[\s,]+/).filter(s => SYM.test(s) && s !== ticker);
    return [ticker, ...new Set(extra)].slice(0, 8);
  }, [input, ticker]);
  if (status === "off") return null;
  if (status === "loading") return <p className="kr-src">Loading AHQ peer ratios…</p>;
  if (status !== "ready") return <p className="kr-src">AHQ peer ratios are not available yet.</p>;
  return (
    <div className="kr-root">
      <label className="kr-src" style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        Compare with
        <input value={input} onChange={e => setInput(e.target.value)} placeholder="NSE tickers, e.g. INFY, HCLTECH, WIPRO"
          style={{ flex: "1 1 220px", background: "transparent", border: "1px solid var(--ahq-line)", borderRadius: 6, padding: "4px 8px", color: "var(--ahq-body)", font: "inherit" }} />
      </label>
      <div style={{ overflow: "auto", border: "1px solid var(--ahq-line)", borderRadius: 8 }}>
        <table className="tm-table" style={{ width: "100%", whiteSpace: "nowrap" }}>
          <thead><tr><th>Company</th>{COLS.map(c => <th key={c} title={RATIO_DEFS[c]?.method}>{SHORT[c]}</th>)}</tr></thead>
          <tbody>
            {list.map(s => {
              const r = bySym.get(s);
              return (
                <tr key={s} style={s === ticker ? { background: "var(--ahq-raised)" } : undefined}>
                  <td>{s === ticker ? <b>{s}</b> : <button type="button" className="tm-link" onClick={() => onTicker?.(s)}>{s}</button>}</td>
                  {r ? COLS.map(c => <td key={c}>{fmtRatio(c, r[c])}</td>) : <td colSpan={COLS.length} className="tm-muted">Not in the AHQ dataset</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="kr-src">From NSE filings · each company on its own reporting basis and latest period · dataset built {doc.asOf} · hover a column for its method</p>
    </div>
  );
}
