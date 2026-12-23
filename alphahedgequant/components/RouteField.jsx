"use client";
// One WebGL point field behind the top of every page except the homepage (which has its own). It stays mounted while
// people move around the site, so each section's shape morphs into the next. Decorative: it never shows data.
// Dissolves as the page scrolls, pauses off-screen, holds still for reduced motion, and is simply absent without WebGL.
import { useEffect, useRef } from "react";
import { VS, FS } from "@/lib/fieldShaders.mjs";
import { glyphSpots } from "@/lib/glyphSpots.mjs";
import { STRIDE, MARKET_GEO, rotation, ease } from "@/lib/homeField.mjs";
import { ROUTE_SCENES, ROUTE_LOOK, fieldFor } from "@/lib/routeField.mjs";

export default function RouteField({ path }) {
  const ref = useRef(null), api = useRef(null), target = useRef(null);
  target.current = fieldFor(path);
  useEffect(() => { api.current?.go(target.current); }, [path]);
  useEffect(() => {
    const canvas = ref.current; let dead = false, stop = () => {};
    const boot = () => { if (dead || api.current) return; const f = start(canvas); if (!f) return; api.current = f; stop = f.stop; f.go(target.current); };
    // After first paint, so the text always comes first.
    const id = window.requestIdleCallback ? window.requestIdleCallback(boot, { timeout: 700 }) : setTimeout(boot, 120);
    return () => { dead = true; (window.cancelIdleCallback || clearTimeout)(id); stop(); api.current = null; };
  }, []);
  return <canvas ref={ref} className="ahq-field" data-scene={target.current?.scene || "none"} aria-hidden="true" />;
}

function start(canvas) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: "low-power" });
  if (!gl) return null;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const u = Object.fromEntries(["uRA", "uRB", "uTA", "uTB", "uFA", "uFB", "uRes", "uMouse", "uMix", "uT", "uDpr", "uHot", "uC1", "uC2", "uGain"].map(k => [k, gl.getUniformLocation(prog, k)]));
  const at = { A: gl.getAttribLocation(prog, "aA"), QA: gl.getAttribLocation(prog, "aQA"), B: gl.getAttribLocation(prog, "aB"), QB: gl.getAttribLocation(prog, "aQB"), S: gl.getAttribLocation(prog, "aS") };
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches, N = window.innerWidth < 760 ? 2600 : 6000, buffers = {};
  const buffer = name => {
    if (!buffers[name]) { buffers[name] = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffers[name]); gl.bufferData(gl.ARRAY_BUFFER, ROUTE_SCENES[name](N, name === "alpha" ? glyphSpots() : undefined), gl.STATIC_DRAW); }
    return buffers[name];
  };
  const seed = gl.createBuffer(), s = Float32Array.from({ length: N }, (_, i) => ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1);
  gl.bindBuffer(gl.ARRAY_BUFFER, seed); gl.bufferData(gl.ARRAY_BUFFER, s, gl.STATIC_DRAW); gl.enableVertexAttribArray(at.S); gl.vertexAttribPointer(at.S, 1, gl.FLOAT, false, 0, 0);
  const bind = (name, p, q) => { gl.bindBuffer(gl.ARRAY_BUFFER, buffer(name)); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 4, gl.FLOAT, false, STRIDE * 4, 0); gl.enableVertexAttribArray(q); gl.vertexAttribPointer(q, 1, gl.FLOAT, false, STRIDE * 4, 16); };

  let w = 1, h = 1, dpr = 1, maxDpr = 1.5, raf = 0, last = 0, slow = 0, visible = true, lost = false, bound = "", from = "noise", to = null, face = null, t0 = 0, level = 1, want = 1;
  const mouse = { x: -999, y: -999, hot: 0, want: 0, nx: 0, ny: 0 }, globe = { yaw: -1.2, pitch: 0.3 };
  const hex = v => { const m = /^#?([0-9a-f]{6})$/i.exec(v), n = m ? parseInt(m[1], 16) : 0xd7b477; return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  const colors = () => { const light = document.documentElement.dataset.theme === "light"; gl.uniform3fv(u.uC1, hex(getComputedStyle(document.documentElement).getPropertyValue("--ahq-gold").trim())); gl.uniform3fv(u.uC2, light ? [0.27, 0.38, 0.52] : [0.56, 0.68, 0.86]); gl.uniform1f(u.uGain, light ? 1 : 1.3); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, light ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE); };
  const resize = () => { dpr = Math.min(window.devicePixelRatio || 1, maxDpr); w = Math.max(1, canvas.clientWidth); h = Math.max(1, canvas.clientHeight); canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(u.uRes, w, h); gl.uniform1f(u.uDpr, dpr); };
  const wrap = x => { x = (x + Math.PI) % (2 * Math.PI); return (x < 0 ? x + 2 * Math.PI : x) - Math.PI; };
  const pose = (name, t, dt) => {
    const L = ROUTE_LOOK[name];
    if (name === "globe") {
      const f = face && MARKET_GEO[face];
      if (f) { const k = reduce ? 1 : 1 - Math.exp(-dt * 2.2); globe.yaw += wrap(-f[1] * Math.PI / 180 + 0.1 * Math.sin(t * 0.3) - globe.yaw) * k; globe.pitch += (f[0] * Math.PI / 180 * 0.8 - globe.pitch) * k; } else globe.yaw += dt * 0.12;
      return rotation(globe.yaw, globe.pitch);
    }
    return rotation(L[3] + t * L[5] + Math.sin(t * 0.22) * L[6] + mouse.nx * 0.25, L[4] + mouse.ny * 0.12);
  };
  const place = name => {
    // Beside the text on wide screens; on phones it sits high and to the right, dimmer, behind the title.
    if (name === "noise") return [w * 0.6, h * 0.45, Math.max(w, h) * 0.45, w < 900 ? 0.4 : 0.7];
    const flat = name === "wave" || name === "surface";
    return w < 900 ? [w * (flat ? 0.6 : 0.8), h * (flat ? 0.34 : 0.3), Math.min(w * (flat ? 0.6 : 0.42), 300), 0.42] : [w * (name === "towers" || name === "depth" ? 0.82 : 0.79), h * 0.46, Math.min(w * (name === "towers" || name === "depth" ? 0.19 : 0.225), h * (flat ? 0.46 : 0.41)), 1];
  };
  function draw(now, dt) {
    if (!to) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return; }
    const t = reduce ? 4 : now / 1000, k = reduce ? 1 : Math.min(1, (now - t0) / 1700);
    if (k >= 1 && from !== "noise") from = "noise";
    const fade = reduce ? 0 : ease((window.scrollY - 40) / Math.max(300, h * 0.8)) * 0.8, m = k < 1 ? ease(k) : 1 - fade;
    if (bound !== from + to) { bind(from, at.A, at.QA); bind(to, at.B, at.QB); bound = from + to; }
    level += (want - level) * (reduce ? 1 : 0.05);
    const dim = p => { p[3] *= level; return p; };
    const ra = pose(from, t, 0), rb = pose(to, t, dt), F = n => [ROUTE_LOOK[n][0], ROUTE_LOOK[n][1], w < 900 ? 0.9 : 1.15, ROUTE_LOOK[n][2]];
    gl.uniformMatrix3fv(u.uRA, false, ra); gl.uniformMatrix3fv(u.uRB, false, rb); gl.uniform4fv(u.uTA, dim(place(from))); gl.uniform4fv(u.uTB, dim(place(to))); gl.uniform4fv(u.uFA, F(from)); gl.uniform4fv(u.uFB, F(to));
    gl.uniform1f(u.uMix, m); gl.uniform1f(u.uT, t); mouse.hot += (mouse.want - mouse.hot) * 0.08; gl.uniform2f(u.uMouse, mouse.x, mouse.y); gl.uniform1f(u.uHot, mouse.hot);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.POINTS, 0, N);
  }
  const loop = now => {
    raf = requestAnimationFrame(loop);
    if (!to || !visible || document.hidden || lost) { last = 0; return; }
    if (last && now - last < (w < 900 ? 30 : 15)) return;   // 30 fps is plenty on phones and kinder to the battery
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.016;
    if (last && now - last > 48) { if (++slow > 40 && maxDpr > 1) { maxDpr = 1; resize(); } } else if (slow > 0) slow -= 0.5;
    last = now; draw(now, dt);
  };
  const still = () => { if (reduce && !lost) requestAnimationFrame(n => draw(n, 0)); };
  const onMove = e => { const r = canvas.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; if (e.pointerType !== "touch") { mouse.nx = mouse.x / w - 0.5; mouse.ny = mouse.y / h - 0.5; } mouse.want = 1; };
  const onEnd = e => { if (e.type !== "pointerup" || e.pointerType === "touch") mouse.want = 0; };
  const onLost = e => { e.preventDefault(); lost = true; canvas.style.display = "none"; };
  const ro = new ResizeObserver(() => { resize(); still(); }), io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }), mo = new MutationObserver(() => { colors(); still(); });
  colors(); resize(); ro.observe(canvas); io.observe(canvas); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); canvas.addEventListener("webglcontextlost", onLost);
  if (!reduce) { window.addEventListener("pointermove", onMove, { passive: true }); window.addEventListener("pointerdown", onMove, { passive: true }); window.addEventListener("pointerup", onEnd); window.addEventListener("pointercancel", onEnd); document.addEventListener("pointerleave", onEnd); raf = requestAnimationFrame(loop); }
  return {
    go(next) {
      face = next?.face || null; want = next?.soft ? 0.5 : 1;
      if (!next) { to = null; bound = ""; still(); draw(performance.now(), 0); return; }
      if (next.scene !== to) { from = to || "noise"; to = next.scene; t0 = performance.now(); bound = ""; }
      still();
    },
    stop() {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); mo.disconnect(); canvas.removeEventListener("webglcontextlost", onLost);
      window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerdown", onMove); window.removeEventListener("pointerup", onEnd); window.removeEventListener("pointercancel", onEnd); document.removeEventListener("pointerleave", onEnd);
      Object.values(buffers).forEach(b => gl.deleteBuffer(b)); gl.deleteBuffer(seed); gl.deleteProgram(prog);
    },
  };
}
