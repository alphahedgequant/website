"use client";
// Homepage: the world index tape and the Global Markets section. Levels come from the server (Yahoo Finance, delayed);
// a market without a level still links to its page, just without a number.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Flag from "./Flag";
import { globeBus } from "./QuantField";
import { level, pct } from "@/lib/marketFormat.mjs";

const Arrow = ({ x }) => <svg viewBox="0 0 10 10" width="8" height="8" aria-hidden="true"><path d={x >= 0 ? "M5 1.5 9 8.5H1z" : "M5 8.5 1 1.5h8z"} fill="currentColor" /></svg>;
const Chg = ({ x }) => typeof x === "number" ? <span className={"hg-chg " + (x > 0 ? "up" : x < 0 ? "dn" : "")}>{x !== 0 && <Arrow x={x} />}{pct(x)}</span> : null;

export function IndexTape({ regions }) {
  const items = regions.flatMap(r => r.markets).filter(m => m.index);
  if (items.length < 6) return null;
  const row = hidden => <ul aria-hidden={hidden || undefined}>{items.map(m => <li key={m.code}><Link href={m.href} tabIndex={hidden ? -1 : undefined}><Flag code={m.code} size={18} /><span>{m.index.name}</span><b>{level(m.index.value)}</b><Chg x={m.index.changePct} /></Link></li>)}</ul>;
  return <div className="hg-tape" role="region" aria-label="World stock indices, delayed"><div className="hg-tape-run">{row(false)}{row(true)}</div></div>;
}

export default function HomeGlobal({ regions }) {
  const all = regions.flatMap(r => r.markets), quoted = all.filter(m => typeof m.index?.changePct === "number");
  const up = quoted.filter(m => m.index.changePct > 0).length, down = quoted.filter(m => m.index.changePct < 0).length;
  const [focus, setFocus] = useState(null), hold = useRef(false), label = useRef(null), rim = useRef(null);
  const cur = all.find(m => m.code === focus);
  useEffect(() => { globeBus.focus = focus; globeBus.redraw?.(); }, [focus]);
  useEffect(() => {
    globeBus.label = label.current; globeBus.rim = rim.current;
    const tour = (quoted.length ? quoted : all).map(m => m.code);
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setFocus(tour[0]); return () => { globeBus.label = null; globeBus.focus = null; }; }
    let i = 0;
    const id = setInterval(() => { if (hold.current || !globeBus.inView || document.hidden) return; setFocus(tour[i++ % tour.length]); }, 3400);
    return () => { clearInterval(id); globeBus.label = null; globeBus.focus = null; };
  }, []); // the tour runs over the markets the page was served with
  const pick = code => ({ onPointerEnter: () => { hold.current = true; setFocus(code); }, onPointerLeave: () => { hold.current = false; }, onFocus: () => { hold.current = true; setFocus(code); }, onBlur: () => { hold.current = false; } });
  return <section className="pr-section hg" aria-labelledby="ahq-global">
    <div className="pr-wrap hg-grid">
      <div className="hg-copy">
        <h2 className="pr-display pr-reveal" id="ahq-global">Twenty-four markets.<br /><em>One field of view.</em></h2>
        <p className="pr-lead pr-reveal">From Tokyo to São Paulo: index levels, the day's movers, sector moves and how the largest companies are valued. Pick a market to turn the globe to it.</p>
        {quoted.length > 5 && <div className="hg-breadth pr-reveal" role="img" aria-label={`Latest session: ${up} main indices up, ${down} down`}>
          <p><b>{up}</b> up <span>/</span> <b>{down}</b> down <small>main indices, latest session</small></p>
          <div><i style={{ flexGrow: up }} className="up" /><i style={{ flexGrow: quoted.length - up - down }} /><i style={{ flexGrow: down }} className="dn" /></div>
        </div>}
        <div className="pr-actions pr-reveal"><Link href="/markets" className="pr-btn pr-btn-primary">See all global markets</Link></div>
      </div>
      <div className="hg-stage" data-qf="globe">
        <div className="hg-rim" ref={rim} aria-hidden="true" />
        <div className="hg-label" ref={label} aria-hidden="true">{cur && <div key={cur.code}><i /><p><Flag code={cur.code} size={20} /><strong>{cur.name}</strong></p>{cur.index ? <p className="hg-lv"><span>{cur.index.name}</span><b>{level(cur.index.value)}</b><Chg x={cur.index.changePct} /></p> : <p className="hg-lv"><span>{cur.note}</span></p>}</div>}</div>
      </div>
      <div className="hg-regions">{regions.map(r => <div key={r.name}><h3>{r.name}</h3><ul>{r.markets.map(m => <li key={m.code}><Link href={m.href} className={focus === m.code ? "on" : ""} {...pick(m.code)}><Flag code={m.code} size={22} /><span>{m.name}</span>{m.index ? <Chg x={m.index.changePct} /> : <small>{m.note}</small>}</Link></li>)}</ul></div>)}</div>
      <p className="hg-note">Index levels from Yahoo Finance, delayed. Links on the globe are decorative.</p>
    </div>
  </section>;
}
