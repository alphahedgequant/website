// AHQ demand score: our own reading of how strongly an IPO was bid for, from NSE subscription figures only.
// No grey-market (GMP) input. Each category's times-subscribed is put on a 0–100 scale (log scale, so 10× and 100×
// are far apart but 300× is not three times 100×), then weighted. Institutions (QIB) carry the most weight on the
// mainboard; on SME platforms, where QIB books are small, NII and retail carry more. Pure functions, tested.

const num = x => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? x : null);
const isSme = s => /sme/i.test(String(s || ""));

// [weight, times-subscribed that counts as 100]
const WEIGHTS = {
  Mainboard: { qib: [0.5, 150], nii: [0.3, 150], retail: [0.2, 50] },
  SME: { qib: [0.2, 150], nii: [0.45, 300], retail: [0.35, 200] }
};
const TOTAL_CAP = { Mainboard: 100, SME: 300 };
export const DEMAND_BANDS = [[65, "Strong"], [35, "Moderate"], [0, "Weak"]];

const scale = (x, cap) => Math.max(0, Math.min(100, (100 * Math.log10(1 + x)) / Math.log10(1 + cap)));
const label = s => DEMAND_BANDS.find(([min]) => s >= min)[1];

/**
 * {score 0–100, label, basis "categories"|"total", parts:[{category, timesSub, points, weight}], undersubscribed}
 * from {qib, nii, retail, total} times-subscribed. null when there is no usable figure.
 */
export function demandScore(sub, segment) {
  const seg = isSme(segment) ? "SME" : "Mainboard";
  const w = WEIGHTS[seg];
  const parts = [];
  for (const k of ["qib", "nii", "retail"]) {
    const x = num(sub?.[k]);
    if (x !== null) parts.push({ category: k === "qib" ? "QIB" : k === "nii" ? "NII" : "Retail", timesSub: x, weight: w[k][0], points: scale(x, w[k][1]) });
  }
  const total = num(sub?.total);
  let score, basis;
  if (parts.length >= 2) {
    const sw = parts.reduce((a, p) => a + p.weight, 0);
    score = parts.reduce((a, p) => a + p.points * p.weight, 0) / sw;
    basis = "categories";
  } else if (total !== null) {
    score = scale(total, TOTAL_CAP[seg]);
    basis = "total";
  } else return null;
  // An issue not fully subscribed overall cannot read as anything but weak.
  const under = total !== null ? total < 1 : parts.every(p => p.timesSub < 1);
  if (under) score = Math.min(score, 30);
  score = Math.round(score);
  return { score, label: label(score), basis, undersubscribed: under, segment: seg,
    parts: parts.map(p => ({ category: p.category, timesSub: p.timesSub, weight: p.weight, points: Math.round(p.points) })) };
}

/** NSE category list [{category, timesSub}] → {qib, nii, retail, total}. */
export function subsFromNse(list) {
  const get = re => { const r = (Array.isArray(list) ? list : []).find(x => re.test(String(x?.category || ""))); return num(r?.timesSub); };
  return { qib: get(/^QIB$/i), nii: get(/^NII$/i), retail: get(/^RETAIL$/i), total: get(/^TOTAL/i) };
}

const median = xs => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
/**
 * How past listings did by demand label: [{label, count, abovePct, medianGain}] for labels with at least `min` IPOs.
 * rows: [{label, listingGain}].
 */
export function demandTrack(rows, { min = 5 } = {}) {
  const out = [];
  for (const [, lab] of DEMAND_BANDS) {
    const g = (rows || []).filter(r => r?.label === lab && typeof r.listingGain === "number" && Number.isFinite(r.listingGain)).map(r => r.listingGain);
    if (g.length < min) continue;
    out.push({ label: lab, count: g.length, abovePct: Math.round((100 * g.filter(x => x > 0).length) / g.length), medianGain: Math.round(median(g) * 10) / 10 });
  }
  return out;
}

/** One plain sentence describing the score. */
export function demandSentence(name, d) {
  if (!d) return null;
  const how = d.basis === "categories"
    ? d.parts.map(p => `${p.category} ${p.timesSub.toLocaleString("en-IN", { maximumFractionDigits: 2 })}×`).join(", ")
    : "total subscription only";
  return `AHQ demand score for ${name}: ${d.score}/100 (${d.label}), from ${how}${d.undersubscribed ? "; the issue was not fully subscribed" : ""}.`;
}
