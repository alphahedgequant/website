"use client";
// Full financial statements from AHQ's own dataset (R2). Renders nothing when the dataset is not
// configured or has no file for the symbol, so callers can fall back to their existing view.
import { useEffect, useMemo, useState } from "react";
import "./financial-statements.css";
import { dataEnabled, getFundamentals } from "@/lib/ahqData.mjs";
import { statementRows, unitText, fmtValue, fmtChange, periodNotes, basisText } from "@/lib/fundamentals.mjs";

const TABS = [["income", "Income"], ["balance", "Balance sheet"], ["cashflow", "Cash flow"], ["ratios", "Ratios"]];
const SHOW = 8;

export function useFundamentalsDoc(symbol) {
  const [st, setSt] = useState({ status: dataEnabled() ? "loading" : "off", doc: null, error: "" });
  useEffect(() => {
    if (!dataEnabled()) { setSt({ status: "off", doc: null, error: "" }); return undefined; }
    let live = true;
    setSt({ status: "loading", doc: null, error: "" });
    getFundamentals(symbol).then(doc => live && setSt({ status: doc ? "ready" : "missing", doc, error: "" }))
      .catch(e => live && setSt({ status: "error", doc: null, error: e.message || "Could not load AHQ financial data" }));
    return () => { live = false; };
  }, [symbol]);
  return st;
}

export default function FinancialStatements({ symbol, doc: given, density = "normal" }) {
  const fetched = useFundamentalsDoc(given ? null : symbol);
  const doc = given || fetched.doc;
  const hasQ = Boolean(doc?.quarterly?.periods?.length), hasA = Boolean(doc?.annual?.periods?.length);
  const [kind, setKind] = useState("annual");
  const [tab, setTab] = useState("income");
  // In the narrow terminal panes the YoY line doubles row height; start with it off there.
  const [showYoY, setShowYoY] = useState(density !== "compact");
  const [all, setAll] = useState(false);
  useEffect(() => { if (doc && !hasA && hasQ) setKind("quarterly"); }, [doc, hasA, hasQ]);
  const view = useMemo(() => (doc ? statementRows(doc, kind, tab) : { periods: [], rows: [] }), [doc, kind, tab]);
  if (!given && (fetched.status === "off" || fetched.status === "missing")) return null;
  if (!given && fetched.status === "loading") return <div className="fs-root fs-empty">Loading financial statements…</div>;
  if (!given && fetched.status === "error") return <div className="fs-root fs-empty">{fetched.error}</div>;
  if (!doc) return null;
  const n = all ? view.periods.length : Math.min(SHOW, view.periods.length);
  const hidden = view.periods.length - n;
  const anyDerived = view.rows.some(r => r.derived.slice(0, n).some(Boolean));
  const notes = periodNotes(view.periods.slice(0, n));
  const basis = basisText(doc);
  return (
    <div className={"fs-root fs-" + density} data-testid="financial-statements">
      <div className="fs-bar" role="toolbar" aria-label="Financial statements">
        <div className="fs-seg" role="tablist" aria-label="Statement">
          {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>)}
        </div>
        <div className="fs-seg" role="tablist" aria-label="Period">
          <button role="tab" aria-selected={kind === "annual"} disabled={!hasA} onClick={() => setKind("annual")}>Annual</button>
          <button role="tab" aria-selected={kind === "quarterly"} disabled={!hasQ} onClick={() => setKind("quarterly")}>Quarterly</button>
        </div>
        <button className="fs-toggle" aria-pressed={showYoY} onClick={() => setShowYoY(v => !v)} title="Year-on-year change; quarters compare with the same quarter a year earlier">YoY</button>
        <span className="fs-meta">
          {hidden > 0 ? <button className="fs-link" onClick={() => setAll(true)}>{hidden} older hidden · show all</button> : all && view.periods.length > SHOW ? <button className="fs-link" onClick={() => setAll(false)}>Show fewer</button> : null}
        </span>
      </div>
      {!view.rows.length ? <div className="fs-empty">No {TABS.find(t => t[0] === tab)[1].toLowerCase()} lines in the dataset for {kind} periods.</div> :
        <div className="fs-scroll">
          <table className="fs-table">
            <thead>
              <tr><th className="fs-label">{tab === "ratios" ? "Ratio" : unitText(doc)}</th>{view.periods.slice(0, n).map((p, i) => <th key={p.end} title={[`Period end ${p.end}`, ...(p.notes || [])].join("\n")}>{p.label}{notes.marks[i] ? <sup className="fs-note-mark">{notes.marks[i].join(",")}</sup> : null}</th>)}</tr>
              {density !== "compact" && <tr className="fs-sub"><th className="fs-label">Period end</th>{view.periods.slice(0, n).map(p => <th key={p.end}>{p.end}</th>)}</tr>}
            </thead>
            <tbody>
              {view.rows.map(r => (
                <tr key={r.code} className={(r.strong ? "fs-strong " : "") + (r.other ? "fs-other" : "")}>
                  <td className="fs-label" title={r.formula ? `Where not reported: ${r.formula}` : r.other ? "Reported line kept as labelled in the source" : undefined}>{r.label}</td>
                  {r.values.slice(0, n).map((v, i) => (
                    <td key={i} className={v != null && v < 0 ? "fs-neg" : ""}>
                      <span className={r.derived[i] && tab !== "ratios" ? "fs-derived" : ""}>{fmtValue(v, r.fmt)}</span>
                      {showYoY && r.change[i] != null && <em className={r.change[i] > 0 ? "up" : r.change[i] < 0 ? "dn" : ""}>{fmtChange(r.change[i], r.fmt)}</em>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>}
      {view.rows.length > 0 && notes.list.length > 0 && (
        <ol className="fs-notes">{notes.list.map((t, k) => <li key={k} value={k + 1}>{t}</li>)}</ol>
      )}
      <p className="fs-src">
        {basis ? `${basis} statements · ` : ""}Source: {doc.source} · dataset built {doc.asOf} · amounts in {unitText(doc) || doc.unit}{tab === "ratios" ? " · ratios calculated from the statements above" : ""}
        {anyDerived && tab !== "ratios" ? " · underlined values are calculated from reported lines (hover the label for the formula)" : ""}
        {kind === "quarterly" && showYoY ? " · quarterly change compares the same quarter a year earlier" : ""}
      </p>
    </div>
  );
}
