"use client";
// Short-straddle decay tracker: today's fixed-strike ATM straddle vs how short straddles have historically
// decayed at the same days-to-expiry, with a predicted path and a pure time-decay path to the close.
import { useEffect, useMemo, useState } from "react";
import { ResponsiveContainer, ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ReferenceLine } from "recharts";
import { contractsFromSnapshot, bsGreeks, yearsToExpiry, atmStrike } from "@/lib/optionsIntel.mjs";
import {
  fixedStrikePath, compareToday, predictedPath, historicalOverlay, timeOnlyPath, chooseProfile, bucketForDte,
  tradingDaysToExpiry, fmtMinute, SESSION_CLOSE_MIN, RANK_MIN_ELAPSED,
} from "@/lib/straddleDecay.mjs";
import { Panel, Metric, Empty, Method, n2, pct, tone, MODEL, BROWSER, TEXT, ACCENT } from "./ui";

const axisTick = { fill: "#8e96a3", fontSize: 10, fontFamily: "JetBrains Mono, monospace" };
const tooltipStyle = { background: "#0d0d10", border: "1px solid #2a2a31", fontSize: 11, fontFamily: "JetBrains Mono, monospace" };
const HIST = "#6ea8fe";
const p1 = v => (Math.abs(v) < 0.05 ? 0 : v).toFixed(1);
const BUCKET_LABEL = { "0": "expiry day", "1": "1 day to expiry", "2": "2 days to expiry", "3": "3 days to expiry", "4-5": "4–5 days to expiry", "6-10": "6–10 days to expiry", "11-15": "11–15 days to expiry", "16+": "16+ days to expiry" };

function useDecayProfiles(symbol, enabled) {
  const [state, setState] = useState({ status: "idle", symbol: null, pooled: null });
  useEffect(() => {
    if (!enabled || !symbol) return;
    let live = true;
    setState(s => ({ ...s, status: "loading" }));
    fetch(`/api/options/decay-profile/${encodeURIComponent(symbol)}`)
      .then(r => r.json())
      .then(j => { if (live) setState(j?.ok ? { status: "ready", symbol: j.symbol, pooled: j.pooled } : { status: "error", symbol: null, pooled: null }); })
      .catch(() => { if (live) setState({ status: "error", symbol: null, pooled: null }); });
    return () => { live = false; };
  }, [symbol, enabled]);
  return state;
}

function DecayChart({ rows, strike }) {
  const fmt = v => (v == null ? "—" : n2(v, 1));
  return (
    <div style={{ width: "100%", height: 260 }}>
      <ResponsiveContainer>
        <ComposedChart data={rows} margin={{ top: 10, right: 22, left: 4, bottom: 0 }}>
          <CartesianGrid stroke="#1c1c21" strokeDasharray="3 3" />
          <XAxis dataKey="m" type="number" domain={[rows[0]?.m ?? 555, SESSION_CLOSE_MIN]} tick={axisTick} tickFormatter={fmtMinute} allowDecimals={false} />
          <YAxis tick={axisTick} tickFormatter={v => n2(v, 0)} width={56} domain={["auto", "auto"]} />
          <Tooltip contentStyle={tooltipStyle} labelFormatter={m => `${fmtMinute(m)} IST · strike ${n2(strike, 0)}`}
            formatter={(v, name) => [Array.isArray(v) ? `${fmt(v[0])} – ${fmt(v[1])}` : fmt(v), name]} />
          <Legend wrapperStyle={{ fontSize: 10, fontFamily: "JetBrains Mono, monospace" }} />
          <Area dataKey="band" name="Normal range (25–75%)" stroke="none" fill={HIST} fillOpacity={0.12} isAnimationActive={false} connectNulls />
          <Area dataKey="predBand" name="Predicted range" stroke="none" fill={ACCENT} fillOpacity={0.14} isAnimationActive={false} connectNulls />
          <Line dataKey="normal" name="Normal (median)" stroke={HIST} strokeDasharray="3 3" dot={false} strokeWidth={1.4} isAnimationActive={false} connectNulls />
          <Line dataKey="theta" name="Time decay only" stroke="#8e96a3" strokeDasharray="1 4" dot={false} strokeWidth={1.4} isAnimationActive={false} connectNulls />
          <Line dataKey="pred" name="Predicted path" stroke={ACCENT} strokeDasharray="6 4" dot={false} strokeWidth={1.8} isAnimationActive={false} connectNulls />
          <Line dataKey="today" name="Today" stroke={TEXT} dot={false} strokeWidth={2} isAnimationActive={false} connectNulls />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StraddleDecay({ ctx, span }) {
  const isIndia = (ctx.market || "IN") === "IN";
  const prof = useDecayProfiles(ctx.symbol, isIndia);
  const path = useMemo(() => fixedStrikePath(ctx.snaps), [ctx.snaps]);
  const dte = path ? tradingDaysToExpiry(path.expiry, path.day) : null;
  const bucket = bucketForDte(dte);
  const chosen = useMemo(() => prof.status === "ready" && bucket ? chooseProfile(prof.symbol, prof.pooled, bucket) : null, [prof, bucket]);
  const cmp = useMemo(() => compareToday(path, chosen), [path, chosen]);
  const pred = useMemo(() => predictedPath(path, chosen), [path, chosen]);
  const theta = useMemo(() => timeOnlyPath(path, dte), [path, dte]);
  const normal = useMemo(() => historicalOverlay(path, chosen), [path, chosen]);

  const rows = useMemo(() => {
    if (!path) return [];
    const map = new Map();
    const row = m => { const k = Math.round(m * 10) / 10; if (!map.has(k)) map.set(k, { m: k }); return map.get(k); };
    for (const p of path.points) row(p.m).today = p.total;
    for (const h of normal) { const r = row(h.m); r.normal = h.p50; r.band = [h.p25, h.p75]; }
    for (const p of pred) { const r = row(p.m); r.pred = p.mid; r.predBand = [p.lo, p.hi]; }
    for (const t of theta) row(t.m).theta = t.v;
    return [...map.values()].sort((a, b) => a.m - b.m);
  }, [path, normal, pred, theta]);

  const lot = ctx.parsed?.lotSize || ctx.snaps?.at(-1)?.lot || null;
  const pnl = path && path.points.length > 1 ? path.points[0].total - path.points.at(-1).total : null; // short: credit − current
  const closePred = pred.at(-1), closeTheta = theta.at(-1);

  // Model attribution of the move since the first snapshot (time → IV → spot), at the entry strike.
  const attrib = useMemo(() => {
    const s = ctx.snaps || []; if (s.length < 2) return null;
    const a = contractsFromSnapshot(s[0]), b = contractsFromSnapshot(s.at(-1));
    const K = atmStrike(a.contracts, a.spot); if (K == null) return null;
    const leg = (p, type) => p.contracts.find(c => c.strike === K && c.type === type);
    const price = (S, T, iv) => ["CE", "PE"].reduce((sum, ty) => { const v = iv[ty]; const g = v ? bsGreeks(S, K, T, v, ty) : null; return g ? sum + g.price : NaN; }, 0);
    const T0 = yearsToExpiry(a.expiry, s[0].t), T1 = yearsToExpiry(a.expiry, s.at(-1).t);
    const iv0 = { CE: leg(a, "CE")?.iv, PE: leg(a, "PE")?.iv }, iv1 = { CE: leg(b, "CE")?.iv, PE: leg(b, "PE")?.iv };
    const p0 = price(a.spot, T0, iv0), pT = price(a.spot, T1, iv0), pV = price(a.spot, T1, iv1), pS = price(b.spot, T1, iv1);
    if (![p0, pT, pV, pS].every(Number.isFinite)) return null;
    return { time: pT - p0, iv: pV - pT, spot: pS - pV, total: pS - p0 };
  }, [ctx.snaps]);

  const basis = chosen ? (chosen.scope === "symbol"
    ? `${ctx.symbol}'s own history: ${chosen.p.n.toLocaleString("en-IN")} sessions at ${BUCKET_LABEL[bucket]}`
    : `NSE stock options, pooled: ${chosen.p.n.toLocaleString("en-IN")} sessions at ${BUCKET_LABEL[bucket]}${ctx.symbol && /NIFTY|SENSEX|BANKEX/.test(ctx.symbol) ? " (index options are not in the history yet; stock options decay on a similar curve but are not identical)" : ""}`) : null;

  return (
    <Panel title="Short straddle: today vs normal" span={span} badges={<>{BROWSER}{MODEL}</>}
      detail="Sell the at-the-money call + put at your first snapshot and hold the strike. How fast is the premium melting compared with past sessions at the same days to expiry, and where is it heading by 15:30?">
      {!isIndia ? <Empty title="NSE ONLY FOR NOW">The decay history is built from NSE option data (09:15–15:30 sessions). Commodity and US sessions need their own history.</Empty>
        : !path ? <Empty title="WAITING FOR SNAPSHOTS">Keep this page open during market hours; the tracker records the straddle once a minute.</Empty>
        : <>
          <div className="oi-metrics">
            <Metric label="SHORT STRADDLE P&L" value={pnl == null ? "—" : (pnl >= 0 ? "+" : "") + n2(pnl)} cls={tone(pnl)}
              detail={`${n2(path.strike, 0)} straddle ${n2(path.points[0].total)} → ${n2(path.points.at(-1).total)}${lot && pnl != null ? ` · ₹${n2(pnl * lot, 0)} per lot` : ""}`} />
            <Metric label="VS NORMAL" value={cmp ? (cmp.aheadRs >= 0 ? "+" : "") + n2(cmp.aheadRs) + (cmp.aheadRs >= 0 ? " better" : " worse") : "—"} cls={cmp ? tone(cmp.aheadRs) : ""}
              detail={cmp ? `Premium melted ${p1(cmp.todayDecayPct)}% vs ${p1(cmp.normalDecayPct)}% normal by ${fmtMinute(cmp.nowMinute)}${cmp.fasterThanPct != null ? ` · faster than ${cmp.rankBound === "above" ? "under 10" : cmp.rankBound === "below" ? "over 90" : Math.round(cmp.fasterThanPct)}% of past sessions` : ` · ranking vs past sessions after ${RANK_MIN_ELAPSED} min`}` : prof.status === "loading" ? "Loading history" : !chosen ? "No comparable history" : "Needs a second snapshot (about a minute)"} />
            <Metric label="PREDICTED AT 15:30" value={closePred ? n2(closePred.mid) : "—"}
              detail={closePred ? `Range ${n2(closePred.lo)}–${n2(closePred.hi)} · P&L ${pct((1 - closePred.mid / path.points[0].total) * 100, 1)} of credit${closeTheta ? ` · time decay only: ${n2(closeTheta.v)}` : ""}` : "Session closed"} />
            <Metric label="HISTORICAL EDGE" value={chosen ? `${chosen.p.win.toFixed(0)}% win` : "—"}
              detail={chosen ? `Median 09:20→15:30 melt ${((1 - chosen.p.q.p50.at(-1) / 1000) * 100).toFixed(1)}% · ${dte} trading day${dte === 1 ? "" : "s"} to expiry` : ""} />
          </div>
          {rows.length > 1 ? <DecayChart rows={rows} strike={path.strike} /> : <Empty title="ONE SNAPSHOT SO FAR">The chart starts after the next snapshot.</Empty>}
          <p className="oi-note">"Better" = the premium is melting faster than usual (in premium points, same units as the P&L), which is good for a short straddle. {basis}.</p>
          {attrib && <p className="oi-note">Model split of the straddle's change since the first snapshot {MODEL}: time {n2(attrib.time)} · IV {n2(attrib.iv)} · spot {n2(attrib.spot)} = {n2(attrib.total)} (Black-Scholes re-pricing at the entry strike).</p>}
        </>}
      <Method items={[
        "Today: call + put at the strike that was at-the-money at your first snapshot of the session (bid/ask mid, last price if no quote), recorded once a minute while this page is open.",
        "Normal: the same trade (sell the 09:20 ATM straddle, hold the strike) replayed on 72,994 sessions of 1-minute NSE stock option data (Oct 2024 – Nov 2026, 216 stocks), grouped by trading days to expiry. A stock uses its own history when it has at least 40 sessions in the group; otherwise the pooled curve is used. Only ratios to the entry premium are stored, never prices.",
        "If the page was opened after 09:20, history is re-anchored at your first snapshot: the median path is median(t) ÷ median(entry) and the ranges only count the spread that builds up after the entry (variances add), so the band starts at zero width and the comparison stays like for like.",
        "Predicted path: today's premium now × the historical median's remaining decay; the shaded band uses the 25th–75th percentiles. Time decay only: Black-Scholes with spot frozen and today's implied vol held, counting trading minutes (375 per session, 252 sessions a year). It is the best case if the underlying does not move; actual decay is usually slower because spot drifts away from the strike.",
        "Trading days to expiry count weekdays; an exchange holiday before expiry shifts the group by one day.",
        "Historical patterns are not a forecast or advice. A short straddle has unlimited risk.",
      ]} />
    </Panel>
  );
}
