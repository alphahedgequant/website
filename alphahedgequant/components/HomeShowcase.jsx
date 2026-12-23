"use client";
// Homepage: community proof band + scroll-told product introduction
// (Quant Terminal → Options Analytics → Learn). Visuals are illustrative, never live data.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";

const USERS = 330000;

const CHAPTERS = [
  {
    id: "terminal", n: "01", kicker: "QUANT TERMINAL", route: "/terminal", cta: "Open the terminal",
    title: <>One screen.<br />Every <em>signal.</em></>,
    copy: "A command-driven workspace for Indian markets. Type a ticker or a command and the desk rearranges around it — price, depth, volume against normal, options, risk and research in linked panes.",
    points: ["Command bar: RELIANCE GP, INFY ANR, NIFTY OPX", "Linked panes, five workspaces, your layout remembered", "Volume vs normal, top-5 depth, signals and a 12-window floor"],
  },
  {
    id: "options", n: "02", kicker: "OPTIONS ANALYTICS", route: "/options", cta: "Read today's options story",
    title: <>Data is common.<br /><em>Interpretation</em> isn't.</>,
    copy: "Everyone sees the option chain. We tell you what it is saying: where premium is melting faster than normal, where gamma is stacked, and which strikes have fresh money or exits.",
    points: ["Today's story, ranked by what deserves attention", "Pin magnet, gamma blasts and premium melt vs normal", "India and US option chains"],
  },
  {
    id: "learn", n: "03", kicker: "LEARN", route: "/learn", cta: "Start learning free",
    title: <>From wonder<br />to <em>method.</em></>,
    copy: "Seventeen free modules from first principles to Python practice, with worked examples you can question. Then sharpen yourself with interview drills and mental maths.",
    points: ["17 free modules — no login needed to read", "Options Greeks, position sizing, pairs trading", "Interview prep and mental-maths practice"],
  },
];

// Renders the full figure by default (server HTML, crawlers, no-JS, reduced motion).
// The count-up only happens when the band starts below the fold and then scrolls in.
function useCountUp(target, armed, run, ms = 1800) {
  const [v, setV] = useState(target);
  useEffect(() => { if (armed && !run) setV(0); }, [armed, run]);
  useEffect(() => {
    if (!run || !armed) return undefined;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setV(target); return undefined; }
    let raf; const t0 = performance.now();
    const tick = t => { const p = Math.min(1, (t - t0) / ms); setV(Math.round(target * (1 - Math.pow(1 - p, 4)))); if (p < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [run, target, ms]);
  return v;
}

function ProofBand({ markets, tracked }) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return undefined;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !("IntersectionObserver" in window) || el.getBoundingClientRect().top < window.innerHeight) { setSeen(true); return undefined; }
    setArmed(true);
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { threshold: 0.35 });
    io.observe(el); return () => io.disconnect();
  }, []);
  const n = useCountUp(USERS, armed, seen);
  return (
    <section className={"pr-proof" + (armed ? " pre" : "") + (seen ? " on" : "")} ref={ref} aria-label="AlphaHedgeQuant community">
      <div className="pr-wrap pr-proof-grid">
        <div>
          <p className="pr-kicker">TRUSTED BY A GROWING COMMUNITY</p>
          <div className="pr-proof-num" aria-label={`${USERS.toLocaleString("en-IN")} plus people`}>
            <span aria-hidden="true">{n.toLocaleString("en-US")}</span><em aria-hidden="true">+</em>
          </div>
          <p className="pr-proof-line">people have chosen AlphaHedgeQuant <span>— and counting.</span></p>
        </div>
        <ul className="pr-proof-facts">
          <li><b>{markets}</b><span>Stock markets covered</span></li>
          <li><b>17</b><span>Free learning modules</span></li>
          <li><b>{tracked}</b><span>Large caps tracked outside India and the US</span></li>
        </ul>
      </div>
      <div className="pr-proof-rule" aria-hidden="true" />
    </section>
  );
}

// ---------- illustrative visuals (no live data) ----------
const CANDLES = [[30, 46, 24, 40], [40, 52, 36, 50], [50, 54, 41, 44], [44, 58, 42, 56], [56, 66, 52, 63], [63, 64, 51, 54], [54, 61, 50, 59], [59, 72, 57, 70], [70, 74, 62, 65], [65, 78, 63, 76], [76, 84, 72, 81], [81, 83, 70, 73], [73, 86, 71, 85], [85, 92, 80, 90]];

function TerminalVisual() {
  return (
    <div className="sv sv-term">
      <div className="sv-chrome"><i /><i /><i /><span>AHQ TERMINAL</span></div>
      <div className="sv-cmd"><b>&gt;</b><span className="sv-type">RELIANCE GP</span><kbd>⌘K</kbd></div>
      <div className="sv-tiles">
        <div className="sv-tile">
          <div className="sv-tabs"><span className="on">DES RELIANCE ⧉</span><span>GP</span><span>VOL</span></div>
          <svg viewBox="0 0 300 120" className="sv-candles" aria-hidden="true">
            {[30, 60, 90].map(y => <line key={y} x1="0" x2="300" y1={y} y2={y} className="sv-grid" />)}
            {CANDLES.map(([o, h, l, c], i) => {
              const x = 12 + i * 20.5, Y = v => 115 - v * 1.15, up = c >= o;
              return <g key={i} className={"sv-c " + (up ? "up" : "dn")} style={{ "--d": `${i * 70}ms` }}>
                <line x1={x} x2={x} y1={Y(h)} y2={Y(l)} />
                <rect x={x - 5} width="10" y={Y(Math.max(o, c))} height={Math.max(2, Math.abs(Y(o) - Y(c)))} />
              </g>;
            })}
          </svg>
          <div className="sv-kv"><span>RVOL</span><b className="sv-pulse">1.8× · elevated</b><span>Spread</span><b>0.01%</b></div>
        </div>
        <div className="sv-tile sv-side">
          <div className="sv-tabs"><span className="on">MOST</span><span>WEI</span></div>
          {[["TATASTEEL", "+3.1%", 82], ["INFY", "+2.4%", 64], ["HDFCBANK", "+1.2%", 41], ["ITC", "−0.8%", 28], ["SBIN", "−1.6%", 52]].map(([s, p, w], i) => (
            <div className="sv-row" key={s} style={{ "--d": `${300 + i * 90}ms` }}><span>{s}</span><i style={{ "--w": w + "%" }} className={p.startsWith("+") ? "up" : "dn"} /><b className={p.startsWith("+") ? "up" : "dn"}>{p}</b></div>
          ))}
        </div>
      </div>
      <div className="sv-status"><span>● NSE OPEN</span><span>Upstox connected</span><span>NIFTY 25,607</span></div>
    </div>
  );
}

function OptionsVisual() {
  const strikes = [[24800, 28, 70], [24900, 34, 62], [25000, 46, 92], [25100, 58, 54], [25200, 88, 38], [25300, 64, 30], [25400, 52, 22], [25500, 72, 16]];
  return (
    <div className="sv sv-opt">
      <div className="sv-story">
        <small>TODAY'S READ · NIFTY · WEEKLY</small>
        <p>Range-bound into expiry: heaviest put OI <b>25,000</b> below, calls stacked at <b>25,200</b> above.</p>
      </div>
      <div className="sv-oi" aria-hidden="true">
        <div className="sv-pin" style={{ "--x": "50%" }}><span>Pin magnet 25,100</span></div>
        {strikes.map(([k, call, put], i) => (
          <div className="sv-strike" key={k} style={{ "--d": `${i * 80}ms` }}>
            <i className="call" style={{ "--h": call + "%" }} /><i className="put" style={{ "--h": put + "%" }} />
            <span>{k.toLocaleString("en-IN")}</span>
          </div>
        ))}
      </div>
      <div className="sv-legend"><span className="call">Call OI</span><span className="put">Put OI</span></div>
      <div className="sv-chips">
        <span className="sv-chip hot">Premium melt 1.6× normal</span>
        <span className="sv-chip">Gamma blast · 25,200 CE</span>
        <span className="sv-chip">Fresh money · 25,000 PE</span>
      </div>
    </div>
  );
}

function LearnVisual() {
  const mods = [["01", "What is quantitative trading?", 100], ["02", "Reading an option chain", 78], ["03", "Options Greeks", 54], ["04", "Position sizing", 30]];
  return (
    <div className="sv sv-learn">
      <div className="sv-formula"><small>WORKED EXAMPLE</small><p>Δ = ∂V / ∂S</p><span>If NIFTY rises ₹10 and Δ = 0.52, the option gains about ₹5.20.</span></div>
      <div className="sv-mods">
        {mods.map(([n, t, p], i) => (
          <div className="sv-mod" key={n} style={{ "--d": `${i * 110}ms` }}>
            <b>{n}</b><div><span>{t}</span><i><em style={{ "--p": p + "%" }} /></i></div>
          </div>
        ))}
      </div>
      <div className="sv-drill">
        <svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="18" className="track" /><circle cx="22" cy="22" r="18" className="ring" /></svg>
        <div><small>MENTAL MATHS</small><b>17 × 24 = ?</b></div>
        <span>Interview drill</span>
      </div>
    </div>
  );
}

const VISUALS = { terminal: TerminalVisual, options: OptionsVisual, learn: LearnVisual };

export default function HomeShowcase({ markets, tracked }) {
  const [active, setActive] = useState(0);
  const refs = useRef([]);
  useEffect(() => {
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) setActive(Number(e.target.dataset.i)); });
    }, { rootMargin: "-45% 0px -45% 0px", threshold: 0 });
    refs.current.forEach(el => el && io.observe(el));
    return () => io.disconnect();
  }, []);
  return (
    <>
      <ProofBand markets={markets} tracked={tracked} />
      <section className="pr-section pr-darksection pr-show" aria-labelledby="ahq-products">
        <div className="pr-wrap">
          <p className="pr-kicker pr-reveal">THE AHQ PLATFORM / WHERE TO START</p>
          <h2 className="pr-display pr-reveal" id="ahq-products">Built to show you<br /><em>what the data means.</em></h2>
          <div className="pr-show-grid">
            <div className="pr-show-chapters">
              {CHAPTERS.map((c, i) => {
                const V = VISUALS[c.id];
                return (
                  <article key={c.id} ref={el => { refs.current[i] = el; }} data-i={i} className={"pr-show-ch" + (active === i ? " is-active" : "")}>
                    <small>{c.n} / {c.kicker}</small>
                    <h3>{c.title}</h3>
                    <p>{c.copy}</p>
                    <ul>{c.points.map(p => <li key={p}>{p}</li>)}</ul>
                    <Link href={c.route} className="pr-feature-link">{c.cta} ↗</Link>
                    <div className="pr-show-inline is-active" aria-hidden="true"><V /></div>
                  </article>
                );
              })}
            </div>
            <div className="pr-show-stage" aria-hidden="true">
              <div className="pr-show-frame">
                {CHAPTERS.map((c, i) => { const V = VISUALS[c.id]; return <div key={c.id} className={"pr-show-slide" + (active === i ? " is-active" : "")}><V /></div>; })}
                <small className="pr-show-note">ILLUSTRATIVE VISUAL · NOT LIVE DATA</small>
              </div>
              <ol className="pr-show-rail">
                {CHAPTERS.map((c, i) => <li key={c.id} className={active === i ? "on" : active > i ? "done" : ""}><span>{c.n}</span>{c.kicker}</li>)}
              </ol>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
