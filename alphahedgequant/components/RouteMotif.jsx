"use client";
// Page-top motion graphics, one motif per section of the site, drawn on a single canvas in the brand gold.
// Monochrome by design (green/red stay reserved for rise/fall). Decorative only: never data.
// Pauses off-screen / in background tabs, ~30fps, one still frame for prefers-reduced-motion.
import { useEffect, useRef } from "react";

const TAU = Math.PI * 2;
const rand = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export function motifFor(path = "") {
  const p = path.toLowerCase();
  if (p.startsWith("/terminal") || p === "/") return null;
  if (p === "/ipo") return null;        // the IPO hero hosts its own motif (opaque background)
  if (p === "/options") return null;    // the options gate has its own orbit animation
  if (p.startsWith("/options")) return "payoff";
  if (/^\/(screener|stock|scanner|markets|tracker|dark-pool)/.test(p)) return "candles";
  if (/^\/(research|library|reports|models)/.test(p)) return "network";
  if (p.startsWith("/ipo")) return "bars";
  if (/^\/(backtest|copilot)/.test(p)) return "flow";
  if (/^\/(competitions|tournaments|about)/.test(p)) return "rings";
  return "dots";
}

// ---------------------------------------------------------------- scenes
function scene(kind, R) {
  switch (kind) {
    case "candles": {
      const series = []; let v = 0;
      for (let i = 0; i < 400; i++) { const o = v; v += (R() - 0.48) * 1.1; const hi = Math.max(o, v) + R() * 0.6, lo = Math.min(o, v) - R() * 0.6; series.push([o, hi, lo, v]); }
      return (ctx, w, h, t, c, m) => {
        const step = 14, n = Math.ceil(w / step) + 2, off = (t * 18) % step, start = Math.floor(t * 18 / step);
        const win = []; for (let i = 0; i < n; i++) win.push(series[(start + i) % series.length]);
        const lo = Math.min(...win.map(x => x[2])), hi = Math.max(...win.map(x => x[1])), sc = (h * 0.55) / (hi - lo || 1);
        const y = (val) => h * 0.78 - (val - lo) * sc;
        { ctx.beginPath(); let acc = []; win.forEach((k, i) => { acc.push(k[3]); if (acc.length > 8) acc.shift(); const x = i * step - off, yy = y(acc.reduce((a, b) => a + b, 0) / acc.length); i ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy); }); ctx.strokeStyle = c(0.5); ctx.lineWidth = 1.4; ctx.stroke(); }
        win.forEach(([o, hh, ll, cl], i) => {
          const x = i * step - off, near = m.on ? Math.max(0, 1 - Math.abs(x - m.x) / 160) : 0;
          ctx.strokeStyle = c(0.22 + near * 0.5); ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(x, y(hh)); ctx.lineTo(x, y(ll)); ctx.stroke();
          const top = y(Math.max(o, cl)), bot = y(Math.min(o, cl));
          if (cl >= o) { ctx.fillStyle = c(0.16 + near * 0.4); ctx.fillRect(x - 4, top, 8, Math.max(1, bot - top)); }
          else { ctx.strokeRect(x - 4, top, 8, Math.max(1, bot - top)); }
        });
      };
    }
    case "payoff": {
      // call, put, straddle, butterfly, condor — morphing one into the next
      const shapes = [
        (x) => Math.max(0, x), (x) => Math.max(0, -x), (x) => Math.abs(x),
        (x) => Math.max(0, 0.6 - Math.abs(x)) * 1.4 - 0.25, (x) => Math.min(0.45, Math.max(0, 0.75 - Math.abs(x))) - 0.15,
      ];
      return (ctx, w, h, t, c, m) => {
        const k = (t * 0.18) % shapes.length, i = Math.floor(k), f = k - i, e = f < 0.6 ? 0 : (1 - Math.cos((f - 0.6) / 0.4 * Math.PI)) / 2;
        const A = shapes[i], B = shapes[(i + 1) % shapes.length];
        const cx = w * 0.62, base = h * 0.66, sx = Math.min(w * 0.3, 420), sy = h * 0.42;
        ctx.strokeStyle = c(0.18); ctx.lineWidth = 1; ctx.setLineDash([3, 6]);
        ctx.beginPath(); ctx.moveTo(cx - sx * 1.6, base); ctx.lineTo(cx + sx * 1.6, base); ctx.stroke(); ctx.setLineDash([]);
        for (let layer = 4; layer >= 0; layer--) {
          const lag = layer * 0.06, kk = Math.max(0, e - lag) / (1 - lag || 1);
          ctx.beginPath();
          for (let s = 0; s <= 120; s++) {
            const x = -1.5 + 3 * s / 120, v = A(x) * (1 - kk) + B(x) * kk, px = cx + x * sx, py = base - v * sy + Math.sin(x * 3 + t) * 2;
            s ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
          }
          ctx.strokeStyle = c(layer ? 0.06 + (4 - layer) * 0.03 : 0.75); ctx.lineWidth = layer ? 1 : 1.8; ctx.stroke();
        }
        const sxp = Math.sin(t * 0.5) * 1.2, px = cx + sxp * sx, py = base - (A(sxp) * (1 - e) + B(sxp) * e) * sy;
        ctx.fillStyle = c(0.9); ctx.beginPath(); ctx.arc(px, py, 3, 0, TAU); ctx.fill();
        ctx.strokeStyle = c(0.25); ctx.beginPath(); ctx.arc(px, py, 9 + 3 * Math.sin(t * 3), 0, TAU); ctx.stroke();
      };
    }
    case "network": {
      const N = 54, pts = Array.from({ length: N }, () => ({ x: R(), y: R(), vx: (R() - 0.5) * 0.02, vy: (R() - 0.5) * 0.02, r: 1 + R() * 1.8 }));
      return (ctx, w, h, t, c, m, dt) => {
        pts.forEach(p => {
          p.x += p.vx * dt; p.y += p.vy * dt;
          if (p.x < 0 || p.x > 1) p.vx *= -1; if (p.y < 0 || p.y > 1) p.vy *= -1;
          if (m.on) { const dx = m.x / w - p.x, dy = m.y / h - p.y, d = Math.hypot(dx, dy); if (d < 0.2) { p.x += dx * 0.004; p.y += dy * 0.004; } }
        });
        for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
          const a = pts[i], b = pts[j], d = Math.hypot((a.x - b.x) * w, (a.y - b.y) * h);
          if (d < 150) { ctx.strokeStyle = c(0.28 * (1 - d / 150)); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a.x * w, a.y * h); ctx.lineTo(b.x * w, b.y * h); ctx.stroke(); }
        }
        pts.forEach((p, i) => { ctx.fillStyle = c(0.35 + 0.35 * Math.sin(t * 1.4 + i)); ctx.beginPath(); ctx.arc(p.x * w, p.y * h, p.r, 0, TAU); ctx.fill(); });
      };
    }
    case "bars": {
      const n = 46, target = Array.from({ length: n }, (_, i) => 0.15 + 0.85 * Math.pow(R(), 1.6) * (0.5 + 0.5 * Math.sin(i / 5)));
      return (ctx, w, h, t, c, m) => {
        const x0 = w < 760 ? 0 : w * 0.6, span = w - x0 - w * 0.05;
        const gap = span / n, bw = Math.max(3, gap * 0.42), cycle = (t * 0.22) % 1;
        for (let i = 0; i < n; i++) {
          const delay = i / n * 0.45, p = Math.min(1, Math.max(0, (cycle - delay) / 0.4)), ease = 1 - Math.pow(1 - p, 3);
          const fade = (cycle > 0.9 ? 1 - (cycle - 0.9) / 0.1 : 1) * 0.6, hh = target[i] * h * 0.4 * ease;
          const x = x0 + i * gap + gap / 2, near = m.on ? Math.max(0, 1 - Math.abs(x - m.x) / 120) : 0;
          ctx.fillStyle = c((0.1 + near * 0.35 + target[i] * 0.18) * fade); ctx.fillRect(x - bw / 2, h * 0.72 - hh, bw, hh);
          ctx.fillStyle = c(0.7 * fade * ease); ctx.fillRect(x - bw / 2, h * 0.72 - hh - 2, bw, 2);
        }
        ctx.strokeStyle = c(0.2); ctx.beginPath(); ctx.moveTo(x0, h * 0.72 + 0.5); ctx.lineTo(x0 + span, h * 0.72 + 0.5); ctx.stroke();
      };
    }
    case "flow": {
      const curves = Array.from({ length: 7 }, (_, k) => { const a = []; let v = 0; for (let i = 0; i < 160; i++) { v += (R() - 0.47 + k * 0.004) * 0.9; a.push(v); } return a; });
      return (ctx, w, h, t, c) => {
        const prog = (t * 0.12) % 1.25, upto = Math.min(1, prog);
        curves.forEach((a, k) => {
          const lo = Math.min(...a), hi = Math.max(...a), n = Math.floor(a.length * upto);
          ctx.beginPath();
          for (let i = 0; i < n; i++) { const x = w * 0.08 + (w * 0.86) * i / (a.length - 1), y = h * 0.82 - (a[i] - lo) / (hi - lo || 1) * h * 0.55; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
          const fade = prog > 1 ? 1 - (prog - 1) / 0.25 : 1;
          ctx.strokeStyle = c((k === 0 ? 0.75 : 0.14) * fade); ctx.lineWidth = k === 0 ? 1.8 : 1; ctx.stroke();
          if (k === 0 && n > 1) { const x = w * 0.08 + (w * 0.86) * (n - 1) / (a.length - 1), y = h * 0.82 - (a[n - 1] - lo) / (hi - lo || 1) * h * 0.55; ctx.fillStyle = c(0.9 * fade); ctx.beginPath(); ctx.arc(x, y, 3, 0, TAU); ctx.fill(); }
        });
      };
    }
    case "rings":
      return (ctx, w, h, t, c, m) => {
        const cx = w * 0.74 + (m.on ? (m.x - w * 0.74) * 0.03 : 0), cy = h * 0.5, base = Math.min(w, h * 1.4) * 0.09;
        for (let r = 0; r < 6; r++) {
          const rad = base * (1 + r * 0.75), rot = t * (0.12 + r * 0.04) * (r % 2 ? -1 : 1);
          ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.setLineDash([2 + r * 2, 6 + r * 3]);
          ctx.strokeStyle = c(0.32 - r * 0.04); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, rad, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
          ctx.fillStyle = c(0.8 - r * 0.1); ctx.beginPath(); ctx.arc(rad, 0, 2.2, 0, TAU); ctx.fill(); ctx.restore();
        }
      };
    default: // dots: a dot-matrix wave with a cursor ripple
      return (ctx, w, h, t, c, m) => {
        const g = 22;
        for (let x = g / 2; x < w; x += g) for (let y = g / 2; y < h; y += g) {
          let z = Math.sin(x * 0.012 + t * 0.9) * Math.cos(y * 0.02 - t * 0.6);
          if (m.on) { const d = Math.hypot(x - m.x, y - m.y); z += 1.2 * Math.exp(-d * d / 9000) * Math.cos(d * 0.05 - t * 4); }
          const a = 0.08 + 0.22 * (z + 1) / 2;
          ctx.fillStyle = c(a); ctx.beginPath(); ctx.arc(x, y, 0.8 + (z + 1) * 0.7, 0, TAU); ctx.fill();
        }
      };
  }
}

export default function RouteMotif({ kind, className = "ahq-motif" }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !kind) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const draw = scene(kind, rand(kind.length * 7919 + 17));
    let w = 0, h = 0, raf = 0, visible = true, last = 0, prev = 0, rgb = "215,180,119";
    const m = { x: 0, y: 0, on: false };
    const col = (a) => `rgba(${rgb},${Math.max(0, Math.min(1, a * 1.6)).toFixed(3)})`;
    function readColor() {
      const v = getComputedStyle(canvas).getPropertyValue("--ahq-gold").trim() || getComputedStyle(canvas).getPropertyValue("--pr-gold").trim();
      const hex = /^#?([0-9a-f]{6})$/i.exec(v);
      if (hex) { const n = parseInt(hex[1], 16); rgb = `${n >> 16 & 255},${n >> 8 & 255},${n & 255}`; }
      else { const mm = /rgba?\(([^)]+)\)/.exec(v); if (mm) rgb = mm[1].split(",").slice(0, 3).join(","); }
    }
    function resize() {
      const r = canvas.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = Math.max(1, r.width); h = Math.max(1, r.height);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    const paint = (t, dt) => { ctx.clearRect(0, 0, w, h); draw(ctx, w, h, t, col, m, dt); };
    function loop(now) {
      raf = requestAnimationFrame(loop);
      if (!visible || document.hidden || now - last < 33) return;
      const dt = prev ? Math.min(0.1, (now - prev) / 1000) : 0.033; prev = now; last = now;
      paint(now / 1000, dt);
    }
    const onMove = (e) => { const r = canvas.getBoundingClientRect(); m.x = e.clientX - r.left; m.y = e.clientY - r.top; m.on = m.y >= 0 && m.y <= r.height; };
    const ro = new ResizeObserver(() => { resize(); if (reduce) paint(6, 0); });
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; }, { threshold: 0 });
    const mo = new MutationObserver(() => { readColor(); if (reduce) paint(6, 0); });
    readColor(); resize(); ro.observe(canvas); io.observe(canvas);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
    if (reduce) paint(6, 0);
    else { window.addEventListener("pointermove", onMove, { passive: true }); raf = requestAnimationFrame(loop); }
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); mo.disconnect(); window.removeEventListener("pointermove", onMove); };
  }, [kind]);
  if (!kind) return null;
  return <canvas ref={ref} className={className} data-motif={kind} aria-hidden="true" />;
}
