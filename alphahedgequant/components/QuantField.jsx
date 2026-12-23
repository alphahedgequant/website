"use client";
// The homepage backdrop: one field of points that rearranges into a different piece of quantitative finance at each
// stage of the page (elements marked data-qf="<scene>"). Raw WebGL, no library. Decorative: it never shows data;
// the market labels on the globe are ordinary HTML in HomeGlobal, positioned from here.
// Pauses off-screen and in background tabs. With reduced motion the points hold still and only follow the scroll.
import { useEffect, useRef, useState } from "react";
import HeroSurface from "./HeroSurface";
import { SCENES, STRIDE, MARKET_GEO, sphere, rotation, sceneMix, alphaScene, ease } from "@/lib/homeField.mjs";

// Shared with HomeGlobal: which market the globe should face, and the label element that follows it.
export const globeBus = { focus: null, label: null, rim: null, inView: false };

const VS = `
attribute vec4 aA; attribute float aQA; attribute vec4 aB; attribute float aQB; attribute float aS;
uniform mat3 uRA, uRB; uniform vec4 uTA, uTB, uFA, uFB; uniform vec2 uRes, uMouse; uniform float uMix, uT, uDpr, uHot;
varying float vB; varying float vS;
vec4 place(vec4 a, float q, mat3 R, vec4 T, vec4 F){
  vec3 p = a.xyz;
  p.y += F.x * (sin(p.x * 3.1 + uT * .55) * cos(p.z * 4.2 - uT * .4) + .6 * sin((p.x + p.z) * 5.3 - uT * .8));
  p = R * p;
  float f = 1. / (1. - p.z * F.w);
  float pulse = q > 0. ? pow(max(0., 1. - abs(fract(q - uT * .13) - .5) * 9.), 2.) * 2.2 : 0.;
  float b = (a.w + pulse) * mix(1., smoothstep(-.3, .45, p.z), F.y) * T.w;
  return vec4(T.x + p.x * T.z * f, T.y - p.y * T.z * f, b, f * F.z);
}
void main(){
  vec4 A = place(aA, aQA, uRA, uTA, uFA), B = place(aB, aQB, uRB, uTB, uFB);
  float m = smoothstep(aS * .42, aS * .42 + .58, uMix), arc = sin(3.14159 * m);
  vec4 P = mix(A, B, m);
  P.xy += arc * vec2(cos(aS * 40. + uT * .3), sin(aS * 57. + uT * .3)) * (30. + 90. * aS);
  vec2 d = P.xy - uMouse; float r = length(d), near = uHot * exp(-r * r / 9000.);
  P.xy += near * normalize(d + .001) * 16.;
  vB = P.z * (1. + near * 1.8) * (1. - arc * .25); vS = aS;
  gl_Position = vec4(P.x / uRes.x * 2. - 1., 1. - P.y / uRes.y * 2., 0., 1.);
  gl_PointSize = max(1., uDpr * P.w * (1.7 + .95 * min(3.2, vB)));
}`;
const FS = `
precision mediump float; varying float vB; varying float vS; uniform vec3 uC1, uC2; uniform float uGain;
void main(){
  float d = length(gl_PointCoord - .5) * 2.; float k = smoothstep(1., .15, d);
  float a = clamp(k * vB * uGain, 0., 1.);
  gl_FragColor = vec4(mix(uC1, uC2, step(.8, vS)) * a, a);
}`;
// waveAmp, back-face fade, point size, perspective | base yaw, pitch, spin speed, sway
const LOOK = {
  noise: [0.05, 0, 1, 0.18, 0, 0.1, 0.05, 0], surface: [0.05, 0, 1, 0.2, -0.6, 0.5, 0, 0.16], globe: [0, 1, 1, 0.16, 0, 0.35, 0.1, 0],
  paths: [0.012, 0, 1, 0.22, -0.32, 0.12, 0, 0.12], bell: [0.02, 0, 1, 0.2, 0.7, 0.55, 0.06, 0], lorenz: [0, 0, 1, 0.24, 0.4, 0.1, 0.12, 0], alpha: [0.012, 0, 1, 0.2, 0, 0, 0, 0.28],
};

function glyphSpots() {
  const c = document.createElement("canvas"); c.width = c.height = 220;
  const x = c.getContext("2d", { willReadFrequently: true }); if (!x) return [];
  x.font = "italic 250px Georgia, serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("α", 110, 96);
  const d = x.getImageData(0, 0, 220, 220).data, out = [];
  for (let i = 0; i < 220; i += 2) for (let j = 0; j < 220; j += 2) if (d[(i * 220 + j) * 4 + 3] > 120) out.push([(j - 110) / 105, (110 - i) / 105]);
  return out;
}

export default function QuantField() {
  const wrap = useRef(null), ref = useRef(null);
  const [fallback, setFallback] = useState(false);
  useEffect(() => {
    const canvas = ref.current; if (!canvas) return undefined;
    const gl = canvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: "low-power" });
    if (!gl) { setFallback(true); return undefined; }
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { setFallback(true); return undefined; }
    gl.useProgram(prog);
    const U = n => gl.getUniformLocation(prog, n), A = n => gl.getAttribLocation(prog, n);
    const u = Object.fromEntries(["uRA", "uRB", "uTA", "uTB", "uFA", "uFB", "uRes", "uMouse", "uMix", "uT", "uDpr", "uHot", "uC1", "uC2", "uGain"].map(k => [k, U(k)]));
    const at = { A: A("aA"), QA: A("aQA"), B: A("aB"), QB: A("aQB"), S: A("aS") };

    const page = wrap.current.closest(".premium-page") || document.body;
    const stages = [...page.querySelectorAll("[data-qf]")].map(el => ({ el, name: el.dataset.qf }));
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const N = window.innerWidth < 760 ? 3400 : 7200;
    const buffers = {};
    // Scenes are built the first time they are needed.
    const buffer = name => {
      if (!buffers[name]) {
        const b = buffers[name] = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, name === "alpha" ? alphaScene(N, glyphSpots()) : SCENES[name](N), gl.STATIC_DRAW);
      }
      return buffers[name];
    };
    const seed = gl.createBuffer(), s = new Float32Array(N); for (let i = 0; i < N; i++) s[i] = (Math.sin(i * 12.9898) * 43758.5453 % 1 + 1) % 1;
    gl.bindBuffer(gl.ARRAY_BUFFER, seed); gl.bufferData(gl.ARRAY_BUFFER, s, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(at.S); gl.vertexAttribPointer(at.S, 1, gl.FLOAT, false, 0, 0);
    const bind = (name, p, q) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer(name));
      gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 4, gl.FLOAT, false, STRIDE * 4, 0);
      gl.enableVertexAttribArray(q); gl.vertexAttribPointer(q, 1, gl.FLOAT, false, STRIDE * 4, 16);
    };

    let w = 1, h = 1, dpr = 1, maxDpr = 1.6, raf = 0, visible = true, light = false, start = 0, last = 0, slow = 0, bound = "", lost = false;
    const mouse = { x: -999, y: -999, hot: 0, want: 0, nx: 0, ny: 0 }, globe = { yaw: -1.2, pitch: 0.35 };
    const hex = v => { const m = /^#?([0-9a-f]{6})$/i.exec(v); const n = m ? parseInt(m[1], 16) : 0xd7b477; return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
    const colors = () => {
      light = document.documentElement.dataset.theme === "light";
      gl.uniform3fv(u.uC1, hex(getComputedStyle(page).getPropertyValue("--pr-gold").trim()));
      gl.uniform3fv(u.uC2, light ? [0.27, 0.38, 0.52] : [0.56, 0.68, 0.86]);
      gl.uniform1f(u.uGain, light ? 0.85 : 0.92);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, light ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE);
    };
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, maxDpr); w = Math.max(1, canvas.clientWidth); h = Math.max(1, canvas.clientHeight);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(u.uRes, w, h); gl.uniform1f(u.uDpr, dpr);
    };
    const wrapPi = x => { x = (x + Math.PI) % (2 * Math.PI); return (x < 0 ? x + 2 * Math.PI : x) - Math.PI; };

    function pose(name, t, dt) {
      const L = LOOK[name];
      if (name === "globe") {
        const f = globeBus.focus && MARKET_GEO[globeBus.focus];
        if (f) {
          const k = reduce ? 1 : 1 - Math.exp(-dt * 2.6);
          globe.yaw += wrapPi(-f[1] * Math.PI / 180 - 0.22 - globe.yaw) * k; globe.pitch += (f[0] * Math.PI / 180 * 0.75 + 0.08 - globe.pitch) * k;
        } else globe.yaw += dt * 0.12;
        return rotation(globe.yaw, globe.pitch);
      }
      return rotation(L[4] + t * L[6] + Math.sin(t * 0.22) * L[7] + mouse.nx * 0.22, L[5] + mouse.ny * 0.1);
    }
    function draw(now, dt) {
      const t = reduce ? 4 : now / 1000, box = canvas.getBoundingClientRect();
      const rects = stages.map(x => { const r = x.el.getBoundingClientRect(); return { x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height * (x.name === "globe" ? 0.5 : 0.42), size: Math.min(r.width, r.height * 1.15) }; });
      if (!rects.length) return;
      let [i, j, m] = sceneMix(rects.map(r => (r.y - h / 2) / h));
      const T = k => [rects[k].x, rects[k].y, rects[k].size * (stages[k].name === "globe" ? 0.4 : 0.42), 1];
      let a = stages[i].name, b = stages[j].name, ta = T(i), tb = T(j);
      const intro = reduce ? 1 : ease((now - start) / 2200);
      if (intro < 1) { b = a; tb = ta; m = intro; a = "noise"; ta = [w / 2, h / 2, Math.max(w, h) * 0.42, 0.8]; }
      if (bound !== a + b) { bind(a, at.A, at.QA); bind(b, at.B, at.QB); bound = a + b; }
      const ra = pose(a, t, dt), rb = a === b ? ra : pose(b, t, a === "globe" ? 0 : dt);
      gl.uniformMatrix3fv(u.uRA, false, ra); gl.uniformMatrix3fv(u.uRB, false, rb);
      gl.uniform4fv(u.uTA, ta); gl.uniform4fv(u.uTB, tb);
      const small = w < 760 ? 0.85 : 1, F = n => [LOOK[n][0], LOOK[n][1], LOOK[n][2] * small, LOOK[n][3]];
      gl.uniform4fv(u.uFA, F(a)); gl.uniform4fv(u.uFB, F(b));
      gl.uniform1f(u.uMix, m); gl.uniform1f(u.uT, t);
      mouse.hot += (mouse.want - mouse.hot) * 0.08;
      gl.uniform2f(u.uMouse, mouse.x, mouse.y); gl.uniform1f(u.uHot, mouse.hot);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.POINTS, 0, N);

      // Keep the market label on its city while the globe is formed.
      const gi = stages.findIndex(x => x.name === "globe"), lab = globeBus.label;
      if (gi >= 0) {
        const formed = (b === "globe" ? m : a === "globe" ? 1 - m : 0), r = rects[gi];
        globeBus.inView = formed > 0.6 && r.y > -h * 0.1 && r.y < h * 1.1;
        if (globeBus.rim) globeBus.rim.style.opacity = String(ease((formed - 0.55) / 0.45));
        const f = globeBus.focus && MARKET_GEO[globeBus.focus];
        if (lab) {
          if (!f) lab.style.opacity = "0";
          else {
            const R = a === "globe" ? ra : b === "globe" ? rb : rotation(globe.yaw, globe.pitch), p = sphere(...f);
            const x = R[0] * p[0] + R[3] * p[1] + R[6] * p[2], y = R[1] * p[0] + R[4] * p[1] + R[7] * p[2], z = R[2] * p[0] + R[5] * p[1] + R[8] * p[2];
            const sc = r.size * 0.4 / (1 - z * LOOK.globe[3]), el = stages[gi].el;
            lab.style.transform = `translate(${(el.clientWidth / 2 + x * sc).toFixed(1)}px,${(el.clientHeight / 2 - y * sc).toFixed(1)}px)`;
            lab.style.opacity = String(ease((formed - 0.7) / 0.3) * ease((z - 0.55) / 0.3));
          }
        }
      }
    }
    function loop(now) {
      raf = requestAnimationFrame(loop);
      if (!visible || document.hidden || lost) { last = 0; return; }
      if (!start) start = now;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.016;
      // Slow machine: drop the resolution once instead of stuttering.
      if (last && now - last > 34) { if (++slow > 45 && maxDpr > 1) { maxDpr = 1; resize(); } } else if (slow > 0) slow -= 0.5;
      last = now; draw(now, dt);
    }
    const still = () => { if (reduce && !lost) requestAnimationFrame(n => draw(n, 0)); };
    const onMove = e => { if (e.pointerType === "touch") return; const r = canvas.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; mouse.nx = mouse.x / w - 0.5; mouse.ny = mouse.y / h - 0.5; mouse.want = 1; };
    const onLeave = () => { mouse.want = 0; };
    const onLost = e => { e.preventDefault(); lost = true; setFallback(true); };
    const ro = new ResizeObserver(() => { resize(); still(); }), io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    const mo = new MutationObserver(() => { colors(); still(); });
    colors(); resize(); ro.observe(canvas); io.observe(canvas); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    canvas.addEventListener("webglcontextlost", onLost);
    if (reduce) { window.addEventListener("scroll", still, { passive: true }); globeBus.redraw = still; still(); }
    else { window.addEventListener("pointermove", onMove, { passive: true }); document.addEventListener("pointerleave", onLeave); raf = requestAnimationFrame(loop); }
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); mo.disconnect(); globeBus.redraw = null; globeBus.inView = false;
      canvas.removeEventListener("webglcontextlost", onLost); window.removeEventListener("scroll", still); window.removeEventListener("pointermove", onMove); document.removeEventListener("pointerleave", onLeave);
      Object.values(buffers).forEach(b => gl.deleteBuffer(b)); gl.deleteBuffer(seed); gl.deleteProgram(prog);
    };
  }, []);
  return <div className="qf" ref={wrap} aria-hidden="true">{fallback ? <div className="qf-fallback"><HeroSurface /></div> : <canvas ref={ref} />}</div>;
}
