// Which point-field scene each section of the site shows at the top of its pages, and the extra scenes they need.
// Same format as lib/homeField.mjs: [x, y, z, brightness, phase] per point, so any scene can morph into any other.
import { SCENES, STRIDE, MARKET_GEO, sphere, alphaScene } from "./homeField.mjs";
import { MARKET_SLUGS } from "./marketSummary.mjs";

const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const gauss = R => Math.sqrt(-2 * Math.log(R() + 1e-9)) * Math.cos(6.283185 * R());
function fill(n, fn) { const a = new Float32Array(n * STRIDE); for (let i = 0; i < n; i++) a.set(fn(i), i * STRIDE); return a; }

export const ROUTE_SCENES = {
  ...SCENES,
  alpha: (n, spots = []) => alphaScene(n, spots),
  // Candlesticks standing in space.
  candles(n) {
    const R = rng(41), K = 26, C = []; let v = 0;
    for (let k = 0; k < K; k++) { const o = v; v += (R() - 0.42) * 0.26; C.push([o, v, Math.max(o, v) + R() * 0.12, Math.min(o, v) - R() * 0.12]); }
    const lo = Math.min(...C.map(c => c[3])), hi = Math.max(...C.map(c => c[2])), Y = x => ((x - lo) / (hi - lo) - 0.5) * 1.5, per = Math.floor(n / K);
    return fill(n, i => {
      const k = Math.min(K - 1, Math.floor(i / per)), [o, c, h, l] = C[k], x = -1.45 + 2.9 * k / (K - 1), up = c >= o, z = 0.35 * Math.sin(k * 0.24);
      if (i % 6 === 0) return [x, Y(l) + (Y(h) - Y(l)) * R(), z, 0.8, 0];
      const a = Math.floor(R() * 4), t = R() * 2 - 1, w = 0.036, top = Y(Math.max(o, c)), bot = Math.min(Y(Math.min(o, c)), top - 0.02);
      return [x + (a < 2 ? (a ? w : -w) : t * w), bot + (top - bot) * R(), z + (a < 2 ? t * w : a === 2 ? w : -w), up ? 1 : 0.38, 0];
    });
  },
  // Order book through time: bids on one side, offers on the other, the spread between them.
  depth(n) {
    const R = rng(9), rows = Math.max(12, Math.round(Math.sqrt(n / 2.6))), cols = Math.floor(n / rows), step = Array.from({ length: 41 }, () => 0.7 + 0.6 * R());
    return fill(n, i => {
      const r = Math.min(rows - 1, Math.floor(i / cols)), u = -1 + 2 * (i % cols) / (cols - 1), v = r / (rows - 1), q = Math.round((u + 1) * 20), m = 0.09 * Math.sin(v * 7);
      const d = Math.max(0, Math.abs(u - m) - 0.06), y = Math.pow(d, 0.6) * 0.85 * (0.82 + 0.26 * step[q] * (0.8 + 0.2 * Math.sin(v * 9 + q))) - 0.45, edge = d < 0.03;
      return [u * 1.35, y, (0.5 - v) * 1.7, edge ? 1.8 : 0.3 + 0.6 * d + 0.3 * (1 - v), edge ? 0.02 + 0.96 * v : 0];
    });
  },
  // Subscription demand as a skyline.
  towers(n) {
    const R = rng(63), X = 13, Z = 7, H = Array.from({ length: X * Z }, () => 0.12 + 1.05 * R() ** 2.6), per = Math.floor(n / (X * Z));
    return fill(n, i => {
      const k = Math.min(X * Z - 1, Math.floor(i / per)), cx = (k % X - (X - 1) / 2) * 0.225, cz = (Math.floor(k / X) - (Z - 1) / 2) * 0.225, h = H[k], w = 0.07, e = i % 8;
      if (e < 5) { const c = Math.floor(R() * 4), y = R(); return [cx + (c & 1 ? w : -w), -0.6 + h * y, cz + (c & 2 ? w : -w), 0.4 + 0.45 * y, h > 0.55 ? 0.02 + 0.96 * y : 0]; }
      const t = (R() * 2 - 1) * w, s = i % 4;
      return [cx + (s < 2 ? (s ? w : -w) : t), -0.6 + h, cz + (s < 2 ? t : s === 2 ? w : -w), 0.45 + 0.6 * h, 0];
    });
  },
  // A universe of stocks in factor space, with a filter plane passing through it.
  cloud(n) {
    const R = rng(17), C = [[-0.55, -0.2, 0.2], [0.45, 0.35, -0.1], [0.1, -0.35, -0.5]], nP = Math.floor(n * 0.2), side = Math.floor(Math.sqrt(nP));
    return fill(n, i => {
      if (i < side * side) { const a = -1 + 2 * (i % side) / (side - 1), b = -1 + 2 * Math.floor(i / side) / (side - 1); return [a * 1.15, 0.12 + a * 0.22, b * 0.95, 0.3, 0]; }
      const c = C[i % 3], x = c[0] + gauss(R) * 0.36, y = c[1] + gauss(R) * 0.3, z = c[2] + gauss(R) * 0.32;
      return [x, y, z, y > 0.12 + x * 0.19 ? 1.25 : 0.32, 0];
    });
  },
  // Who follows whom: linked nodes on a sphere.
  network(n) {
    const R = rng(29), K = 64, N = Array.from({ length: K }, (_, k) => { const y = 1 - 2 * (k + 0.5) / K, r = Math.sqrt(1 - y * y), o = k * 2.39996; const s = 0.86 + 0.22 * R(); return [r * Math.cos(o) * s, y * s, r * Math.sin(o) * s]; }), L = [];
    N.forEach((a, i) => N.map((b, j) => [Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), j]).sort((p, q) => p[0] - q[0]).slice(1, 4).forEach(([, j]) => { if (i < j || R() < 0.3) L.push([i, j]); }));
    const nN = K * 5, per = Math.max(1, Math.floor((n - nN) / L.length));
    return fill(n, i => {
      if (i < nN) { const p = N[i % K], e = i < K ? 0 : 0.028; return [p[0] + gauss(R) * e, p[1] + gauss(R) * e, p[2] + gauss(R) * e, i < K ? 3 : 0.9, 0]; }
      const k = Math.min(L.length - 1, Math.floor((i - nN) / per)), t = ((i - nN) % per) / per, a = N[L[k][0]], b = N[L[k][1]];
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, 0.42, 0.02 + 0.96 * ((t + k * 0.37) % 1)];
    });
  },
  // Torus knot, for competitions.
  knot(n) {
    const R = rng(3);
    return fill(n, i => {
      const t = i / n * 6.283185, o = R() * 6.283185, r = 0.15, c = 0.62 + 0.27 * Math.cos(3 * t);
      return [c * Math.cos(2 * t) + r * Math.cos(o) * Math.cos(2 * t), 0.36 * Math.sin(3 * t) + r * Math.sin(o), c * Math.sin(2 * t) + r * Math.cos(o) * Math.sin(2 * t), 0.55 + 0.4 * Math.sin(o), 0.02 + 0.96 * (i / n * 3 % 1)];
    });
  },
  // A calm sea of points for plain text pages.
  wave(n) {
    const rows = Math.round(Math.sqrt(n / 2.4)), cols = Math.floor(n / rows);
    return fill(n, i => { const u = -1 + 2 * (i % cols) / (cols - 1), v = Math.min(rows - 1, Math.floor(i / cols)) / (rows - 1); return [u * 1.7, 0.07 * Math.sin(u * 5 + v * 4) - 0.1, (0.5 - v) * 2, 0.3 + 0.5 * (1 - v), 0]; });
  },
};
// wave amplitude, back-face fade, perspective, base yaw, pitch, spin per second, sway
export const ROUTE_LOOK = {
  noise: [0.05, 0, 0.18, 0, 0.1, 0.05, 0], surface: [0.05, 0, 0.2, -0.6, 0.5, 0, 0.16], globe: [0, 1, 0.16, 0, 0.35, 0.1, 0], paths: [0.012, 0, 0.22, -0.32, 0.12, 0, 0.14],
  bell: [0.02, 0, 0.2, 0.7, 0.55, 0.06, 0], lorenz: [0, 0, 0.24, 0.4, 0.1, 0.12, 0], alpha: [0.012, 0, 0.2, 0, 0, 0, 0.28], candles: [0.01, 0, 0.26, -0.5, 0.14, 0, 0.2],
  depth: [0.012, 0, 0.22, -0.42, 0.55, 0, 0.18], towers: [0, 0, 0.22, 0.6, 0.5, 0.07, 0], cloud: [0.01, 0, 0.24, 0.3, 0.3, 0.11, 0], network: [0, 0.75, 0.22, 0, 0.25, 0.12, 0],
  knot: [0, 0.6, 0.24, 0, 0.6, 0.2, 0], wave: [0.06, 0, 0.24, -0.3, 0.4, 0, 0.1],
};

/** Scene for a path, and the market the globe should face. null = no scene (the homepage and full-screen tools). */
export function fieldFor(path = "/") {
  const p = path.toLowerCase().replace(/\/+$/, "") || "/", at = s => p === s || p.startsWith(s + "/");
  if (p === "/" || at("/terminal") || at("/lab/app") || at("/admin")) return null;
  if (at("/markets")) { const code = MARKET_SLUGS[p.split("/")[2]]; return { scene: "globe", face: code && MARKET_GEO[code] ? code : null }; }
  if (at("/ipo/us")) return { scene: "globe", face: "US" };
  if (at("/msci-rebalance")) return { scene: "globe", face: "IN", soft: true };
  const lesson = { "/learn/options-greeks": "surface", "/learn/cointegration-pairs-trading": "paths", "/learn/candlesticks-without-mythology": "candles", "/learn/reading-an-option-chain": "depth" }[p];
  if (lesson) return { scene: lesson, face: null, soft: true };
  const map = [["/ipo", "towers"], ["/options", "surface"], ["/dark-pool", "depth"], ["/tracker", "network"], ["/big-players", "network"], ["/screener", "cloud"], ["/scanner", "cloud"], ["/stock", "candles"],
    ["/library", "lorenz"], ["/research", "lorenz"], ["/reports", "wave"], ["/models", "bell"], ["/learn", "bell"], ["/backtest", "paths"], ["/copilot", "paths"], ["/lab", "paths"], ["/competitions", "knot"], ["/about", "alpha"], ["/sign-in", "alpha"], ["/sign-up", "alpha"]];
  // Pages whose text runs the full width get a quieter scene behind it.
  const hit = map.find(([s]) => at(s)), soft = !hit || /^\/(learn|library|reports|research)\/./.test(p) || at("/screener") || at("/stock") || at("/scanner");
  return { scene: hit?.[1] || "wave", face: null, soft };
}
export { sphere };
