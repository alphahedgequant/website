"use client";
// Homepage: the newest features, each with a small live drawing of the maths behind it. Drawings are illustrative.
import { useEffect, useRef } from "react";
import Link from "next/link";
import AppInstall from "./AppInstall";

const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const R0 = rng(31), WALK = (() => { let v = 0; return Array.from({ length: 240 }, () => (v += (R0() - 0.46) * 1.4)); })();
const DOTS = Array.from({ length: 90 }, () => [R0(), R0(), R0()]), TRADES = Array.from({ length: 13 }, (_, i) => [(i + 0.6 + R0() * 0.5) / 14, R0() > 0.42 ? 1 : -1, 0.35 + R0() * 0.65]);

const DRAW = {
  // Estimate updates as bids arrive: the distribution narrows and shifts.
  premium(c, w, h, t, g, tx) {
    const k = (1 - Math.cos(t * 0.7)) / 2, base = h * 0.84;
    for (let j = 3; j >= 0; j--) {
      const q = Math.max(0, k - j * 0.13), s = 0.2 - 0.12 * q, m = 0.36 + 0.24 * q, top = h * (0.28 + 0.4 * q);
      c.beginPath(); for (let i = 0; i <= 120; i++) { const x = i / 120, y = base - top * Math.exp(-((x - m) ** 2) / (2 * s * s)); i ? c.lineTo(x * w, y) : c.moveTo(0, y); }
      c.strokeStyle = g(j ? 0.12 + 0.07 * (3 - j) : 0.95); c.lineWidth = j ? 1 : 2; c.stroke();
      if (!j) { c.lineTo(w, base); c.lineTo(0, base); c.fillStyle = g(0.09); c.fill(); c.setLineDash([3, 4]); c.lineWidth = 1; c.strokeStyle = tx(0.5); c.beginPath(); c.moveTo(m * w, base); c.lineTo(m * w, base - top - 12); c.stroke(); c.setLineDash([]); }
    }
    c.strokeStyle = tx(0.25); c.beginPath(); c.moveTo(0, base); c.lineTo(w, base); c.stroke();
  },
  insiders(c, w, h, t, g, tx) {
    const mid = h * 0.55; c.strokeStyle = tx(0.22); c.lineWidth = 1; c.beginPath(); c.moveTo(0, mid); c.lineTo(w, mid); c.stroke();
    TRADES.forEach(([x, d, s], i) => { const p = Math.min(1, Math.max(0, ((t * 0.32 + 0.001) % 1.5 - i * 0.055) / 0.22)), e = 1 - (1 - p) ** 3, y = mid - d * s * h * 0.34 * e; c.strokeStyle = d > 0 ? g(0.9) : tx(0.45); c.lineWidth = 1.5; c.beginPath(); c.moveTo(x * w, mid); c.lineTo(x * w, y); c.stroke(); c.beginPath(); c.arc(x * w, y, 2 + 2.5 * s * e, 0, 6.3); if (d > 0) { c.fillStyle = g(0.95); c.fill(); } else c.stroke(); });
  },
  // Visible order book in outline; a hidden block passes behind it.
  dark(c, w, h, t, g, tx) {
    const n = Math.floor(w / 13), y0 = h * 0.86, hx = ((t * 0.09) % 1.3 - 0.15) * w;
    for (let i = 0; i < n; i++) { const x = (i + 0.5) / n, d = Math.abs(x - 0.5) * 2, bh = h * (0.1 + 0.52 * d ** 0.8) * (0.86 + 0.14 * Math.sin(t * 1.6 + i * 1.7)), near = Math.exp(-(((x * w - hx) / 52) ** 2)); c.strokeStyle = tx(0.28); c.lineWidth = 1; c.strokeRect(x * w - 4, y0 - bh, 8, bh); if (near > 0.03) { c.fillStyle = g(0.95 * near); c.fillRect(x * w - 4, y0 - bh - near * h * 0.24, 8, bh + near * h * 0.24); } }
  },
  lab(c, w, h, t, g, tx) {
    const p = Math.min(1, (t * 0.16) % 1.35), n = Math.max(2, Math.floor(WALK.length * p)), lo = Math.min(...WALK), hi = Math.max(...WALK), Y = v => h * 0.86 - (v - lo) / (hi - lo) * h * 0.68, X = i => i / (WALK.length - 1) * w * 0.97; let pk = -1e9;
    c.beginPath(); const back = []; for (let i = 0; i < n; i++) { pk = Math.max(pk, WALK[i]); c.lineTo(X(i), Y(pk)); back.push([X(i), Y(WALK[i])]); } back.reverse().forEach(q => c.lineTo(...q)); c.closePath(); c.fillStyle = tx(0.12); c.fill();
    c.beginPath(); for (let i = 0; i < n; i++) c.lineTo(X(i), Y(WALK[i])); c.strokeStyle = g(0.95); c.lineWidth = 1.8; c.stroke(); c.fillStyle = g(1); c.beginPath(); c.arc(X(n - 1), Y(WALK[n - 1]), 3.2, 0, 6.3); c.fill();
  },
  // A price path sinks away from the level where the shares were borrowed and sold; the gap between them is the gain.
  shorts(c, w, h, t, g, tx) {
    const p = Math.min(1, (t * 0.15) % 1.35), n = Math.max(2, Math.floor(60 * p)), top = h * 0.24, Y = i => top + h * 0.5 * (i / 60) ** 1.2 + h * 0.055 * Math.sin(i * 0.55) * Math.min(1, i / 8), X = i => i / 60 * w * 0.97;
    c.beginPath(); c.moveTo(0, top); for (let i = 0; i <= n; i++) c.lineTo(X(i), Y(i)); c.lineTo(X(n), top); c.closePath(); c.fillStyle = tx(0.1); c.fill();
    c.strokeStyle = tx(0.35); c.lineWidth = 1; c.setLineDash([4, 5]); c.beginPath(); c.moveTo(0, top); c.lineTo(w, top); c.stroke(); c.setLineDash([]);
    c.beginPath(); for (let i = 0; i <= n; i++) c.lineTo(X(i), Y(i)); c.strokeStyle = g(0.95); c.lineWidth = 1.8; c.stroke();
  },
  // Twelve months of sales beside the same months a year before.
  monthly(c, w, h, t, g, tx) {
    const n = 12, gw = w / n, grow = Math.min(1, (t * 0.22) % 1.5) * n;
    for (let i = 0; i < n; i++) { const a = h * (0.2 + 0.018 * i + 0.05 * Math.sin(i * 1.3)), b = a * (1.12 + i * 0.055) * Math.min(1, Math.max(0, grow - i)); c.fillStyle = tx(0.2); c.fillRect(i * gw, h * 0.9 - a, gw * 0.36, a); c.fillStyle = g(0.9); c.fillRect(i * gw + gw * 0.42, h * 0.9 - b, gw * 0.36, b); }
  },
  // Portfolio weights: a few large positions and a long tail, shifting a little each quarter.
  investors(c, w, h, t, g, tx) {
    const n = 14, gap = 5, bw = (w - gap * (n - 1)) / n;
    for (let i = 0; i < n; i++) { const v = Math.exp(-i * 0.24) * (0.9 + 0.1 * Math.sin(t * 0.7 + i * 2.1)), bh = Math.max(3, h * 0.78 * v); c.fillStyle = i < 3 ? g(0.9 - i * 0.12) : tx(0.24); c.fillRect(i * (bw + gap), h * 0.9 - bh, bw, bh); }
  },
  // A filter window sweeps the universe; what passes lights up.
  screener(c, w, h, t, g, tx) {
    const bx = (0.5 + 0.3 * Math.sin(t * 0.45)) * w, by = (0.5 + 0.18 * Math.cos(t * 0.6)) * h, bw = w * 0.27, bh = h * 0.52;
    DOTS.forEach(([x, y, r]) => { const px = x * w * 0.96 + w * 0.02, py = y * h * 0.86 + h * 0.07, inn = Math.abs(px - bx) < bw / 2 && Math.abs(py - by) < bh / 2; c.fillStyle = inn ? g(1) : tx(0.26); c.beginPath(); c.arc(px, py, inn ? 3 : 1.4 + r, 0, 6.3); c.fill(); });
    c.strokeStyle = g(0.6); c.lineWidth = 1; c.strokeRect(bx - bw / 2, by - bh / 2, bw, bh);
  },
};

function MiniMath({ kind }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current, c = el?.getContext("2d"); if (!c) return undefined;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches; let raf = 0, on = false, last = 0, w = 1, h = 1, gold = "215,180,119", text = "242,239,233";
    const read = () => { const s = getComputedStyle(el), f = (k, d) => { const m = /^#?([0-9a-f]{6})$/i.exec(s.getPropertyValue(k).trim()); if (!m) return d; const n = parseInt(m[1], 16); return `${n >> 16 & 255},${n >> 8 & 255},${n & 255}`; }; gold = f("--pr-gold", gold); text = f("--pr-text", text); };
    const paint = t => { c.clearRect(0, 0, w, h); DRAW[kind](c, w, h, t, a => `rgba(${gold},${a})`, a => `rgba(${text},${a})`); };
    const size = () => { const d = Math.min(window.devicePixelRatio || 1, 2); w = Math.max(1, el.clientWidth); h = Math.max(1, el.clientHeight); el.width = w * d; el.height = h * d; c.setTransform(d, 0, 0, d, 0, 0); if (reduce) paint(5.4); };
    const loop = n => { raf = requestAnimationFrame(loop); if (!on || document.hidden || n - last < 30) return; last = n; paint(n / 1000); };
    read(); size(); const ro = new ResizeObserver(size), io = new IntersectionObserver(([e]) => { on = e.isIntersecting; }), mo = new MutationObserver(() => { read(); if (reduce) paint(5.4); });
    ro.observe(el); io.observe(el); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); if (!reduce) raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); mo.disconnect(); };
  }, [kind]);
  return <canvas ref={ref} className="hn-math" aria-hidden="true" />;
}

export default function HomeNew({ tracked, countries }) {
  const items = [
    { kind: "premium", href: "/ipo/today", title: "AHQ Expected Premium", copy: "Our own estimate of how an Indian IPO will list, worked out from subscription demand and past listings. Updated through the day.", cta: "See today's IPOs", wide: true },
    { kind: "insiders", href: "/tracker/us-insiders", title: "US insider trades", copy: "What company insiders bought and sold on the open market, from SEC Form 4 filings, and how each trade has done since.", cta: "Follow the insiders" },
    { kind: "shorts", href: "/tracker/short-sellers", title: "Europe's short sellers", copy: "Which hedge funds are betting against which stocks, by name, from four official registers.", cta: "See who is short" },
    { kind: "investors", href: "/tracker/us-big-players", title: "What famous investors own", copy: "Every US stock Berkshire Hathaway, Druckenmiller, Tepper and 23 others hold, and what they bought and sold last quarter.", cta: "Open their portfolios", wide: true },
    { kind: "lab", href: "/lab", title: "Quant Lab", copy: "Backtest an AHQ strategy or your own Python, then take the result away as a PDF or Excel report.", cta: "Open the Lab", wide: true },
    { kind: "dark", href: "/dark-pool", title: "Dark pools, US and Europe", copy: "Where volume trades away from the main exchanges, venue by venue.", cta: "Look off-exchange" },
    { kind: "screener", href: "/screener", title: "Global screener", copy: `${tracked.toLocaleString("en-US")} large companies in ${countries} countries, plus India and the US, on one set of filters.`, cta: "Screen the world", wide: true },
    { kind: "monthly", href: "/markets/taiwan/monthly-sales", title: "Taiwan's monthly sales", copy: "TSMC, Foxconn and every other listed company, weeks before their results.", cta: "See this month" },
  ];
  return <section className="pr-section hn" aria-labelledby="ahq-new">
    <div className="pr-wrap">
      <div className="hn-head">
        <div><h2 className="pr-display pr-reveal" id="ahq-new">New on<br /><em>AlphaHedgeQuant.</em></h2><p className="pr-lead pr-reveal">Our own IPO estimates, official filings from Washington to Oslo, off-exchange volume and a lab to test ideas in.</p></div>
        <figure className="qf-stage" data-qf="paths"><figcaption><span className="qf-eq">d<i>S</i> = <i>μS</i> d<i>t</i> + <i>σS</i> d<i>W</i></span><small>Geometric Brownian motion: simulated paths and where they end</small></figcaption></figure>
      </div>
      <div className="hn-grid">
        {items.map(x => <Link key={x.kind} href={x.href} className={"hn-item pr-reveal" + (x.wide ? " wide" : "")}><MiniMath kind={x.kind} /><h3>{x.title}</h3><p>{x.copy}</p><span>{x.cta}</span></Link>)}
        <div className="hn-item hn-app pr-reveal"><h3>AHQ on your phone</h3><p>Install the site as an app, and get Indian IPO alerts each weekday morning and evening.</p><AppInstall compact /></div>
      </div>
    </div>
  </section>;
}
