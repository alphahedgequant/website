"use client";
// Homepage hero motion: a slowly breathing wire-frame "volatility surface" (strike × expiry) drawn on canvas.
// The surface leans toward the cursor and ripples where it passes. Theme-aware (reads --pr-gold),
// pauses when off-screen or when the tab is hidden, and draws one still frame for reduced-motion users.
import { useEffect, useRef } from "react";

const TAU = Math.PI * 2;

function surface(u, v, t) {
  // u: strike axis (-1..1), v: expiry axis (0..1). A volatility "smile" that flattens with expiry,
  // plus slow travelling waves so the surface feels alive.
  const smile = 0.55 * u * u * (1.15 - 0.75 * v);
  const skew = -0.18 * u * (1 - v);
  const term = 0.22 * Math.sqrt(v + 0.04);
  const wave = 0.07 * Math.sin(u * 3.1 + t * 0.55) * Math.cos(v * 4.2 - t * 0.4) + 0.045 * Math.sin((u + v) * 5.3 - t * 0.8);
  return smile + skew + term + wave;
}

export default function HeroSurface() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    let w = 0, h = 0, dpr = 1, raf = 0, visible = true, last = 0, gold = "215,180,119", frame = 0;
    const mouse = { x: 0.62, y: 0.45, tx: 0.62, ty: 0.45, active: 0, tactive: 0 };
    const small = () => w < 720;

    function readColor() {
      const el = canvas.closest(".premium-page") || document.documentElement;
      const c = getComputedStyle(el).getPropertyValue("--pr-gold").trim() || "#d7b477";
      const m = /^#?([0-9a-f]{6})$/i.exec(c);
      if (m) { const n = parseInt(m[1], 16); gold = `${n >> 16 & 255},${n >> 8 & 255},${n & 255}`; }
    }
    function resize() {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      w = Math.max(1, r.width); h = Math.max(1, r.height);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function draw(t) {
      ctx.clearRect(0, 0, w, h);
      mouse.x += (mouse.tx - mouse.x) * 0.06; mouse.y += (mouse.ty - mouse.y) * 0.06;
      mouse.active += (mouse.tactive - mouse.active) * 0.05;
      const rows = small() ? 22 : 34, cols = small() ? 46 : 74;
      // camera: gentle auto-rotation plus a lean toward the cursor
      const yaw = -0.55 + Math.sin(t * 0.07) * 0.12 + (mouse.x - 0.5) * 0.35;
      const pitch = 0.92 + (mouse.y - 0.5) * 0.18;
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const scale = small() ? Math.min(w * 0.42, h * 0.5) : Math.min(w * 0.25, h * 0.42);
      const ox = small() ? w * 0.5 : w * 0.72, oy = h * (small() ? 0.62 : 0.52);
      // cursor position in surface coordinates (approximate inverse of the projection, good enough for a ripple)
      const mu = (mouse.x * w - ox) / scale * 1.1, mv = 0.5 + (mouse.y * h - oy) / scale * 1.4;
      const proj = (u, v) => {
        let z = surface(u, v, t);
        const d = Math.hypot(u - mu, (v - mv) * 1.6);
        z += mouse.active * 0.16 * Math.exp(-d * d * 7) * Math.cos(d * 14 - t * 3.2);
        const x = u * 1.25, y = (v - 0.5) * 1.6, zz = z * 1.1;
        const rx = x * cy - y * sy, ry = x * sy + y * cy;            // yaw around vertical
        const py = ry * cp - zz * sp, pz = ry * sp + zz * cp;        // pitch
        const f = 4.2 / (4.2 + Math.max(-2, py));                     // perspective (clamped: no blow-up near the camera)
        return [ox + rx * scale * f, oy - pz * scale * f, py, d];
      };
      ctx.lineWidth = 1;
      // expiry lines (front to back fade)
      for (let r = 0; r <= rows; r++) {
        const v = r / rows;
        ctx.beginPath();
        let near = 0;
        for (let c = 0; c <= cols; c++) {
          const u = -1 + 2 * c / cols;
          const [x, y, , d] = proj(u, v);
          near = Math.max(near, Math.exp(-d * d * 5) * mouse.active);
          c ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        const a = 0.16 + 0.34 * (1 - v) + 0.4 * near;
        ctx.strokeStyle = `rgba(${gold},${a.toFixed(3)})`;
        ctx.stroke();
      }
      // strike lines, sparser
      for (let c = 0; c <= cols; c += small() ? 3 : 4) {
        const u = -1 + 2 * c / cols;
        ctx.beginPath();
        for (let r = 0; r <= rows; r++) {
          const [x, y] = proj(u, r / rows);
          r ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.strokeStyle = `rgba(${gold},0.13)`;
        ctx.stroke();
      }
      // a bright "at-the-money" ridge travelling through expiries
      ctx.beginPath();
      for (let r = 0; r <= rows * 2; r++) {
        const v = r / (rows * 2), [x, y] = proj(0.08 * Math.sin(t * 0.3), v);
        r ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.strokeStyle = `rgba(${gold},0.85)`; ctx.lineWidth = 1.6; ctx.stroke(); ctx.lineWidth = 1;
      // tick particles riding the surface
      const n = small() ? 10 : 18;
      for (let i = 0; i < n; i++) {
        const v = ((i * 0.137 + t * 0.035) % 1), u = Math.sin(i * 12.9898) * 0.9;
        const [x, y, depth] = proj(u, v);
        const a = Math.max(0, 0.75 - depth * 0.25) * (0.5 + 0.5 * Math.sin(t * 2 + i));
        ctx.fillStyle = `rgba(${gold},${a.toFixed(3)})`;
        ctx.beginPath(); ctx.arc(x, y, 2, 0, TAU); ctx.fill();
      }
    }

    function loop(now) {
      raf = requestAnimationFrame(loop);
      if (!visible || document.hidden) return;
      if (now - last < (small() ? 33 : 16)) return;                  // ~30fps on phones, ~60 elsewhere
      last = now;
      if (++frame % 90 === 0) readColor();
      draw(now / 1000);
    }

    const onMove = (e) => {
      const r = canvas.getBoundingClientRect();
      mouse.tx = (e.clientX - r.left) / r.width; mouse.ty = (e.clientY - r.top) / r.height;
      mouse.tactive = mouse.tx >= 0 && mouse.tx <= 1 && mouse.ty >= 0 && mouse.ty <= 1 ? 1 : 0;
    };
    const onLeave = () => { mouse.tactive = 0; };
    const ro = new ResizeObserver(() => { resize(); if (reduce) draw(4); });
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; }, { threshold: 0 });
    const mo = new MutationObserver(() => { readColor(); if (reduce) draw(4); });
    readColor(); resize(); ro.observe(canvas); io.observe(canvas);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
    if (reduce) draw(4);
    else {
      window.addEventListener("pointermove", onMove, { passive: true });
      document.addEventListener("pointerleave", onLeave);
      raf = requestAnimationFrame(loop);
    }
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); mo.disconnect();
      window.removeEventListener("pointermove", onMove); document.removeEventListener("pointerleave", onLeave);
    };
  }, []);
  return <canvas ref={ref} className="pr-hero-surface" aria-hidden="true" />;
}
