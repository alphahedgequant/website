"use client";
// NSE corporate announcements and concall documents from AHQ's dataset (R2). Each row links to the
// filing on NSE's own archive; nothing is copied. Renders nothing when the symbol has no file.
import { useEffect, useMemo, useState } from "react";
import "./announcements.css";
import { dataEnabled, getAnnouncements, getLatestAnnouncements } from "@/lib/ahqData.mjs";
import { TABS, KIND_LABEL, CONCALL_LABEL, filterItems, groupConcalls, parseWhen, safeLink } from "@/lib/announcements.mjs";

const PAGE = 40;

function useDoc(loader, key) {
  const [st, setSt] = useState({ status: dataEnabled() ? "loading" : "off", doc: null, error: "" });
  useEffect(() => {
    if (!dataEnabled()) { setSt({ status: "off", doc: null, error: "" }); return undefined; }
    let live = true;
    setSt({ status: "loading", doc: null, error: "" });
    loader().then(doc => live && setSt({ status: doc ? "ready" : "missing", doc, error: "" }))
      .catch(e => live && setSt({ status: "error", doc: null, error: e.message || "Could not load announcements" }));
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return st;
}

function Row({ i, showSym, onTicker }) {
  const w = parseWhen(i.t), link = safeLink(i.u);
  const tag = i.k === "concall" || i.k === "investor_presentation" ? (CONCALL_LABEL[i.c] || KIND_LABEL[i.k]) : (KIND_LABEL[i.k] || "Other");
  return (
    <li className={`an-row an-k-${i.k}`}>
      <div className="an-when"><b>{w.date}</b><span>{w.time}</span></div>
      <div className="an-main">
        <div className="an-top">
          <span className="an-tag">{tag}</span>
          {showSym && i.sym && (
            <button type="button" className="an-sym" onClick={() => onTicker?.(i.sym)} title={i.n || i.sym}>{i.sym}</button>
          )}
          <span className="an-cat">{i.cat}</span>
        </div>
        <p className="an-subj">{i.s || i.cat}</p>
      </div>
      {link
        ? <a className="an-pdf" href={link} target="_blank" rel="noopener noreferrer nofollow">Filing ↗</a>
        : <span className="an-pdf an-none">No file</span>}
    </li>
  );
}

function Concalls({ items }) {
  const groups = useMemo(() => groupConcalls(items), [items]);
  if (!groups.length) return <p className="an-empty">No concall filings in the last three years.</p>;
  return (
    <div className="an-calls">
      {groups.map(g => (
        <section key={g.month} className="an-call">
          <header>
            <b>{g.month}</b>
            <span className="an-has">
              {["transcript", "recording", "presentation", "schedule"].map(k => (
                <span key={k} className={g.has[k] ? "on" : ""}>{CONCALL_LABEL[k]}</span>
              ))}
            </span>
          </header>
          <ul className="an-list">{g.items.map((i, n) => <Row key={`${i.t}-${n}`} i={i} />)}</ul>
        </section>
      ))}
    </div>
  );
}

export function useAnnouncementsDoc(symbol) { return useDoc(() => (symbol ? getAnnouncements(symbol) : Promise.resolve(null)), symbol); }

/** Company announcements: tabs Key / Concalls / Results / Dividends & actions / All. */
export default function Announcements({ symbol, doc: given, initialTab = "key", compact = false, emptyText = "" }) {
  const fetched = useAnnouncementsDoc(given ? null : symbol);
  const st = given ? { status: "ready", doc: given, error: "" } : fetched;
  const [tab, setTab] = useState(initialTab);
  const [n, setN] = useState(PAGE);
  useEffect(() => { setTab(initialTab); setN(PAGE); }, [symbol, initialTab]);
  const items = st.doc?.items || [];
  const view = useMemo(() => filterItems(items, tab), [items, tab]);
  if (st.status === "off" || st.status === "missing") return emptyText ? <div className="an-root an-empty">{emptyText}</div> : null;
  if (st.status === "loading") return <div className="an-root an-empty">Loading announcements…</div>;
  if (st.status === "error") return <div className="an-root an-empty">{st.error}</div>;
  const counts = Object.fromEntries(TABS.map(([k]) => [k, filterItems(items, k).length]));
  return (
    <div className={`an-root${compact ? " an-compact" : ""}`}>
      <div className="an-bar" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => { setTab(k); setN(PAGE); }}>
            {label} <span className="an-n">{counts[k]}</span>
          </button>
        ))}
      </div>
      {tab === "concalls"
        ? <Concalls items={items} />
        : view.length
          ? <>
              <ul className="an-list">{view.slice(0, n).map((i, k) => <Row key={`${i.t}-${k}`} i={i} />)}</ul>
              {view.length > n && <button type="button" className="an-more" onClick={() => setN(n + PAGE)}>Show more ({view.length - n} older)</button>}
            </>
          : <p className="an-empty">Nothing in this category in the last three years.</p>}
      <p className="an-src">Source: {st.doc.source} · last 3 years · dataset built {st.doc.asOf} · times IST · links open the filing on nseindia.com</p>
    </div>
  );
}

/** Market-wide feed: the last week of non-routine NSE announcements. */
export function LatestAnnouncements({ onTicker, compact = true }) {
  const st = useDoc(() => getLatestAnnouncements(), "latest");
  const [tab, setTab] = useState("key");
  const [n, setN] = useState(PAGE);
  const items = st.doc?.items || [];
  const view = useMemo(() => filterItems(items, tab === "concalls" ? "concalls" : tab === "results" ? "results" : "all"), [items, tab]);
  if (st.status === "off" || st.status === "missing") return <div className="an-root an-empty">The announcements dataset is not available yet.</div>;
  if (st.status === "loading") return <div className="an-root an-empty">Loading announcements…</div>;
  if (st.status === "error") return <div className="an-root an-empty">{st.error}</div>;
  return (
    <div className={`an-root${compact ? " an-compact" : ""}`}>
      <div className="an-bar" role="tablist">
        {[["key", "All key"], ["results", "Results"], ["concalls", "Concalls"]].map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => { setTab(k); setN(PAGE); }}>{label}</button>
        ))}
      </div>
      {view.length
        ? <>
            <ul className="an-list">{view.slice(0, n).map((i, k) => <Row key={`${i.sym}-${i.t}-${k}`} i={i} showSym onTicker={onTicker} />)}</ul>
            {view.length > n && <button type="button" className="an-more" onClick={() => setN(n + PAGE)}>Show more ({view.length - n})</button>}
          </>
        : <p className="an-empty">Nothing in this category this week.</p>}
      <p className="an-src">Source: {st.doc.source} · last 7 days, routine filings hidden · dataset built {st.doc.asOf} · times IST</p>
    </div>
  );
}
