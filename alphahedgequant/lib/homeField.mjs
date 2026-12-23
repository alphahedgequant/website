// Pure geometry for the homepage point field: every scene is the same number of points, so one can morph into the next.
// Each point is [x, y, z, brightness, phase]; phase > 0 makes a pulse of light travel along it.
import { LAND_N, LAND_MASK } from "./landMask.mjs";

export const STRIDE = 5;
const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const gauss = R => Math.sqrt(-2 * Math.log(R() + 1e-9)) * Math.cos(6.283185 * R());

// Exchange cities, for the nodes on the globe. [latitude, longitude]
export const MARKET_GEO = {
  JP: [35.68, 139.77], KR: [37.52, 126.93], TW: [25.03, 121.56], AU: [-33.86, 151.21], HK: [22.28, 114.16], CN: [31.23, 121.47],
  SG: [1.28, 103.85], MY: [3.14, 101.69], ID: [-6.22, 106.81], IN: [19.07, 72.88], DE: [50.11, 8.68], FR: [48.86, 2.35], UK: [51.51, -0.1],
  CH: [47.37, 8.54], NL: [52.37, 4.9], IT: [45.46, 9.19], ES: [40.42, -3.7], SE: [59.33, 18.07], SA: [24.71, 46.68], ZA: [-26.15, 28.06],
  CA: [43.65, -79.38], US: [40.71, -74.01], BR: [-23.55, -46.63], MX: [19.43, -99.13],
};
/** Latitude/longitude to a unit vector: x right, y up, z toward the viewer at longitude 0. */
export function sphere(lat, lon) {
  const a = lat * Math.PI / 180, o = lon * Math.PI / 180;
  return [Math.cos(a) * Math.sin(o), Math.sin(a), Math.cos(a) * Math.cos(o)];
}
export function landPoints() {
  const bin = atob(LAND_MASK), g = Math.PI * (3 - Math.sqrt(5)), out = [];
  for (let i = 0; i < LAND_N; i++) {
    if (!(bin.charCodeAt(i >> 3) >> (i & 7) & 1)) continue;
    const y = 1 - 2 * (i + 0.5) / LAND_N, r = Math.sqrt(1 - y * y), o = i * g;
    out.push([r * Math.sin(o), y, r * Math.cos(o)]);
  }
  return out;
}

// Links drawn as arcs between financial centres (decorative: they carry no data).
const ARCS = [["US", "UK"], ["UK", "DE"], ["UK", "IN"], ["IN", "SG"], ["SG", "JP"], ["HK", "JP"], ["HK", "AU"], ["US", "BR"], ["US", "JP"], ["UK", "ZA"], ["SA", "IN"], ["US", "MX"], ["CA", "FR"], ["CH", "SG"], ["ES", "BR"], ["SE", "KR"]];

function fill(n, fn) { const a = new Float32Array(n * STRIDE); for (let i = 0; i < n; i++) a.set(fn(i), i * STRIDE); return a; }

export const SCENES = {
  // Where every visit starts: pure noise.
  noise(n) { const R = rng(11); return fill(n, () => { const r = 0.6 + 2.2 * Math.cbrt(R()), z = 2 * R() - 1, o = 6.2832 * R(), k = Math.sqrt(1 - z * z); return [r * k * Math.cos(o) * 1.3, r * z * 0.8, r * k * Math.sin(o) * 0.5, 0.5, 0]; }); },
  // Implied volatility over strike and expiry: a smile that flattens as expiry gets longer.
  surface(n) {
    const rows = Math.max(8, Math.round(Math.sqrt(n / 2.3))), cols = Math.floor(n / rows);
    return fill(n, i => {
      const r = Math.min(rows - 1, Math.floor(i / cols)), c = i % cols, u = -1 + 2 * c / (cols - 1), v = r / (rows - 1);
      const y = 0.95 * u * u * (1.15 - 0.8 * v) - 0.24 * u * (1 - v) + 0.24 * Math.sqrt(v + 0.04) - 0.42;
      const atm = Math.abs(u) < 0.022;
      return [u * 1.3, y, (0.5 - v) * 1.9, atm ? 2.2 : 0.35 + 0.65 * (1 - v), atm ? 0.02 + 0.98 * v : 0];
    });
  },
  globe(n) {
    const land = landPoints(), nodes = Object.values(MARKET_GEO).map(([a, o]) => sphere(a, o)), R = rng(5);
    const nNode = nodes.length * 3, nArc = Math.floor(n * 0.24), nLand = n - nNode - nArc, per = Math.floor(nArc / ARCS.length);
    return fill(n, i => {
      if (i < nLand) { const p = land[Math.floor(i * land.length / nLand) % land.length]; return i >= land.length && nLand > land.length ? [...p, 0.3, 0] : [...p, 0.85, 0]; }
      if (i < nLand + nNode) { const p = nodes[Math.floor((i - nLand) / 3)]; return [p[0] * 1.012, p[1] * 1.012, p[2] * 1.012, 3.4, 0]; }
      const j = i - nLand - nNode, k = Math.min(ARCS.length - 1, Math.floor(j / per)), s = ((j - k * per) + 0.5) / Math.max(per, nArc - k * per > per ? per : nArc - k * per);
      const a = sphere(...MARKET_GEO[ARCS[k][0]]), b = sphere(...MARKET_GEO[ARCS[k][1]]);
      const dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])), w = Math.acos(dot), sw = Math.sin(w) || 1;
      const ka = Math.sin((1 - s) * w) / sw, kb = Math.sin(s * w) / sw, h = 1.01 + 0.16 * w * Math.sin(Math.PI * s);
      return [(a[0] * ka + b[0] * kb) * h, (a[1] * ka + b[1] * kb) * h, (a[2] * ka + b[2] * kb) * h, 0.75, 0.02 + 0.96 * ((s + k * 0.37) % 1) + R() * 0.001];
    });
  },
  // Geometric Brownian motion: simulated price paths, and the spread of where they end.
  paths(n) {
    const R = rng(23), K = n > 5000 ? 22 : 13, nEnd = Math.floor(n * 0.14), T = Math.floor((n - nEnd) / K), dt = 1 / T, mu = 0.12, sig = 0.42, P = [];
    for (let k = 0; k < K; k++) { let s = 0; const p = []; for (let t = 0; t < T; t++) { p.push(s); s += (mu - sig * sig / 2) * dt + sig * Math.sqrt(dt) * gauss(R); } P.push(p); }
    const m = mu - sig * sig / 2;
    return fill(n, i => {
      if (i < K * T) { const k = Math.floor(i / T), t = i % T, main = k === 0; return [-1.45 + 2.3 * t / (T - 1), Math.exp(P[k][t]) * 0.85 - 0.95, (k / K - 0.5) * 0.22, main ? 2.2 : 0.42, 0.02 + 0.96 * ((t / T + k * 0.618) % 1)]; }
      const x = m + sig * 2.1 * (2 * ((i - K * T) / (n - K * T)) - 1), d = Math.exp(-((x - m) ** 2) / (2 * sig * sig));
      return [0.92 + 0.55 * d * R(), Math.exp(x) * 0.85 - 0.95, 0, 0.9, 0];
    });
  },
  // Two correlated returns: the bivariate normal density.
  bell(n) {
    const side = Math.floor(Math.sqrt(n)), rho = 0.55, s2 = 0.17;
    return fill(n, i => {
      const x = -1.35 + 2.7 * (i % side) / (side - 1), z = -1.35 + 2.7 * Math.min(side - 1, Math.floor(i / side)) / (side - 1);
      const d = Math.exp(-(x * x - 2 * rho * x * z + z * z) / (2 * (1 - rho * rho) * s2));
      return [x, d * 1.25 - 0.5, z, 0.22 + 1.1 * d, 0];
    });
  },
  // Lorenz attractor: exact rules, and still no long-range forecast.
  lorenz(n) {
    const a = new Float32Array(n * STRIDE); let x = 0.1, y = 0, z = 0; const h = 60 / n;
    const f = (x, y, z) => [10 * (y - x), x * (28 - z) - y, x * y - 8 / 3 * z];
    for (let i = -2000; i < n; i++) {
      const [a1, b1, c1] = f(x, y, z), [a2, b2, c2] = f(x + a1 * h / 2, y + b1 * h / 2, z + c1 * h / 2);
      x += a2 * h; y += b2 * h; z += c2 * h;
      if (i >= 0) a.set([x / 19, (z - 25) / 21, y / 24, 0.7, 0.02 + 0.96 * ((i / n * 5) % 1)], i * STRIDE);
    }
    return a;
  },
};

/** Alpha glyph from sampled pixel positions ([x, y] in -1..1), with a little noise left around it. */
export function alphaScene(n, spots) {
  const R = rng(77);
  return fill(n, i => {
    if (!spots.length || i % 6 === 0) { const o = 6.2832 * R(), r = 1.1 + R() * R() * 2.4; return [r * Math.cos(o) * 1.5, r * Math.sin(o) * 0.7, (R() - 0.5) * 1.2, 0.3, 0]; }
    const [x, y] = spots[Math.floor(R() * spots.length)];
    return [x, y, (R() - 0.5) * 0.16, 0.85, 0];
  });
}

const cl = x => Math.max(0, Math.min(1, x));
export const ease = x => { const k = cl(x); return k * k * (3 - 2 * k); };
/** Which two scenes are on screen: `centers` are stage centres measured in viewport heights from the middle of the screen. */
export function sceneMix(centers) {
  let i = 0;
  while (i < centers.length - 1 && centers[i + 1] < 0.2) i++;
  if (i >= centers.length - 1) return [centers.length - 1, centers.length - 1, 0];
  return [i, i + 1, ease((0.95 - centers[i + 1]) / 0.75)];
}
/** Column-major rotation: yaw about the vertical, then pitch toward the viewer. */
export function rotation(yaw, pitch) {
  const c = Math.cos(yaw), s = Math.sin(yaw), a = Math.cos(pitch), b = Math.sin(pitch);
  return [c, b * s, -a * s, 0, a, b, s, -b * c, a * c];
}
