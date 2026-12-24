// Quarterly US stock holdings of well-known investment managers, from SEC Form 13F-HR. Pure functions.
// A 13F lists long positions in US-listed stocks at a quarter end and is due 45 days later. It leaves out shorts, cash,
// most foreign shares and anything traded since.
export const SOURCE_13F = "U.S. Securities and Exchange Commission, EDGAR Form 13F-HR";
// cik checked against EDGAR on 24 Dec 2026; `check` must match the filer's registered name or the manager is skipped.
export const MANAGERS = [
  ["berkshire-hathaway", 1067983, "Berkshire Hathaway", "Warren Buffett's company", /BERKSHIRE/i], ["duquesne", 1536411, "Duquesne Family Office", "Stanley Druckenmiller", /DUQUESNE/i],
  ["appaloosa", 1656456, "Appaloosa", "David Tepper", /APPALOOSA/i], ["third-point", 1040273, "Third Point", "Daniel Loeb", /THIRD POINT/i],
  ["baupost", 1061768, "Baupost Group", "Seth Klarman", /BAUPOST/i], ["greenlight", 1489933, "Greenlight (DME Capital)", "David Einhorn", /DME CAPITAL/i],
  ["soros", 1029160, "Soros Fund Management", "Founded by George Soros", /SOROS/i], ["tiger-global", 1167483, "Tiger Global", "Chase Coleman", /TIGER GLOBAL/i],
  ["coatue", 1135730, "Coatue", "Philippe Laffont", /COATUE/i], ["lone-pine", 1061165, "Lone Pine Capital", "Founded by Stephen Mandel", /LONE PINE/i],
  ["viking-global", 1103804, "Viking Global", "Andreas Halvorsen", /VIKING GLOBAL/i], ["valueact", 1418814, "ValueAct", "Activist investor", /VALUEACT/i],
  ["icahn", 921669, "Carl Icahn", "Activist investor", /ICAHN/i], ["himalaya", 1709323, "Himalaya Capital", "Li Lu", /HIMALAYA/i],
  ["bridgewater", 1350694, "Bridgewater Associates", "Founded by Ray Dalio", /BRIDGEWATER/i], ["gates-foundation", 1166559, "Gates Foundation Trust", "Endowment of the Gates Foundation", /GATES FOUNDATION/i],
  ["elliott", 1791786, "Elliott Investment Management", "Paul Singer", /ELLIOTT/i], ["dalal-street", 1549575, "Dalal Street", "Mohnish Pabrai", /DALAL STREET/i],
  ["tci", 1647251, "TCI Fund Management", "Chris Hohn", /TCI FUND/i], ["akre", 1112520, "Akre Capital", "Founded by Chuck Akre", /AKRE/i],
  ["trian", 1345471, "Trian", "Nelson Peltz", /TRIAN/i], ["fundsmith", 1569205, "Fundsmith", "Terry Smith", /FUNDSMITH/i],
  ["ark-invest", 1697748, "ARK Invest", "Cathie Wood", /ARK INVESTMENT/i], ["d1-capital", 1747057, "D1 Capital", "Dan Sundheim", /D1 CAPITAL/i],
  ["altimeter", 1541617, "Altimeter Capital", "Brad Gerstner", /ALTIMETER/i], ["situational-awareness", 2045724, "Situational Awareness", "Leopold Aschenbrenner", /SITUATIONAL AWARENESS/i],
].map(([id, cik, name, person, check]) => ({ id, cik, name, person, check }));

const tag = (s, t) => { const m = s.match(new RegExp(`<(?:\\w+:)?${t}\\b[^>]*>([\\s\\S]*?)</(?:\\w+:)?${t}>`, "i")); return m ? m[1].trim().replace(/&amp;/g, "&").replace(/&apos;|&#39;/g, "'").replace(/&quot;/g, '"') : null; };
const n = x => { const v = Number(String(x ?? "").replace(/,/g, "")); return Number.isFinite(v) ? v : null; };

/** Information table XML -> share positions summed per security, options and bonds only counted. */
export function parseInfoTable(xml) {
  const by = new Map(); let total = 0, options = 0, bonds = 0, rows = 0;
  for (const m of String(xml || "").matchAll(/<(?:\w+:)?infoTable\b[^>]*>([\s\S]*?)<\/(?:\w+:)?infoTable>/gi)) {
    const b = m[1], cusip = (tag(b, "cusip") || "").toUpperCase(), value = n(tag(b, "value")), shares = n(tag(b, "sshPrnamt"));
    if (!cusip || value === null || shares === null) continue;
    rows++; total += value;
    if (tag(b, "putCall")) { options++; continue; }
    if ((tag(b, "sshPrnamtType") || "SH").toUpperCase() !== "SH") { bonds++; continue; }
    const p = by.get(cusip) || { cusip, name: tag(b, "nameOfIssuer") || cusip, cls: tag(b, "titleOfClass") || "", value: 0, shares: 0 };
    p.value += value; p.shares += shares; by.set(cusip, p);
  }
  if (!rows) return null;
  // Values are in dollars since 2023. A filer still writing thousands would show most prices under a dollar.
  const px = [...by.values()].filter(p => p.shares > 0).map(p => p.value / p.shares).sort((a, b) => a - b), mid = px[px.length >> 1];
  if (mid !== undefined && mid < 0.9) { for (const p of by.values()) p.value *= 1000; total *= 1000; }
  return { positions: [...by.values()].sort((a, b) => b.value - a.value), total, options, bonds, rows };
}
export const coverTotal = xml => n(tag(String(xml || ""), "tableValueTotal"));

// 13F issuer names are shortened ("BANK AMER CORP"); both sides are reduced to the same form and must then match exactly.
const DROP = new Set("INC INCORPORATED CORP CORPORATION CO COMPANY LTD LIMITED PLC LP LLC NV SA AG SE DEL NEW THE HLDG HLDGS HOLDING HOLDINGS GROUP GRP CL CLASS A B C COM DE NJ MD OHIO AND OF TRUST TR REIT".split(" "));
const LONG = { AMER: "AMERICA", AMERN: "AMERICAN", PETE: "PETROLEUM", FINL: "FINANCIAL", INTL: "INTERNATIONAL", MTRS: "MOTORS", MTR: "MOTOR", TECH: "TECHNOLOGY", TECHNOLOGIES: "TECHNOLOGY", SYS: "SYSTEMS", SVCS: "SERVICES", SVC: "SERVICE", PHARMACEUTICALS: "PHARMA", PHARMACEUTICAL: "PHARMA", LABS: "LABORATORIES", COMMUNICATIONS: "COMM", COMMUNICATION: "COMM", COMMUNICATNS: "COMM", ENTMT: "ENTERTAINMENT", ELEC: "ELECTRIC", GEN: "GENERAL", NATL: "NATIONAL", INDS: "INDUSTRIES", MGMT: "MANAGEMENT", RES: "RESOURCES", PPTYS: "PROPERTIES", HEALTHCARE: "HEALTH", SEMICONDUCTOR: "SEMI", SEMICONDUCTORS: "SEMI", MFG: "MANUFACTURING", CTLS: "CONTROLS", BANCORPORATION: "BANCORP", STL: "STEEL", ENERGIES: "ENERGY" };
export function nameKey(s) {
  return String(s || "").toUpperCase().replace(/\/[A-Z]{2,3}\/?/g, " ").replace(/\.COM\b/g, "COM").replace(/[.'’]/g, "").replace(/[^A-Z0-9]+/g, " ").trim().split(" ").map(w => LONG[w] || w).filter((w, i) => !DROP.has(w) || (i === 0 && w.length > 2 && w !== "THE")).join(" ");
}
/** SEC company_tickers rows -> name key -> main ticker. A key shared by two companies is left out. */
export function tickerIndex(list) {
  const by = new Map();
  for (const x of list) { const k = nameKey(x.title); if (!k) continue; const p = by.get(k); if (!p) by.set(k, { cik: x.cik_str, t: x.ticker }); else if (p.cik !== x.cik_str) p.dup = true; }
  return key => { const p = by.get(key); return p && !p.dup ? p.t : null; };
}

/** This quarter against the one before. splits: cusip -> ratio for splits between the two dates; null = cannot be compared. */
export function comparePositions(cur, prev, splits = new Map()) {
  const total = cur.positions.reduce((a, p) => a + p.value, 0), old = new Map((prev?.positions || []).map(p => [p.cusip, p]));
  const held = cur.positions.map(p => {
    const o = old.get(p.cusip); old.delete(p.cusip);
    const ratio = splits.has(p.cusip) ? splits.get(p.cusip) : 1, before = o ? (ratio === null ? null : o.shares * ratio) : 0;
    const chg = !prev || before === null || !o ? null : before > 0 ? (p.shares / before - 1) * 100 : null;
    const kind = !prev || (o && before === null) ? "unknown" : !o ? "new" : Math.abs(chg) < 1 ? "same" : chg > 0 ? "added" : "cut";
    return { ...p, weight: total > 0 ? p.value / total * 100 : 0, change: chg === null ? null : Math.round(chg * 10) / 10, kind, before };
  });
  // A company that changed its CUSIP (merger, new listing) would look sold and bought at once: the two cannot be compared.
  for (const p of held) if (p.kind === "new") { const o = [...old.values()].find(x => nameKey(x.name) === nameKey(p.name) && x.cls === p.cls); if (o) { old.delete(o.cusip); p.kind = "unknown"; } }
  const sold = prev ? [...old.values()].sort((a, b) => b.value - a.value) : [];
  return { total, held, sold };
}
/** Securities whose price per share moved so far that a split is the likely reason. */
export function splitSuspects(cur, prev) {
  const old = new Map((prev?.positions || []).map(p => [p.cusip, p])), out = [];
  for (const p of cur.positions) { const o = old.get(p.cusip); if (!o || !(o.shares > 0 && p.shares > 0 && o.value > 0)) continue; const r = (p.value / p.shares) / (o.value / o.shares); if (r < 0.67 || r > 1.6) out.push(p); }
  return out;
}

/** One line per manager for a ticker with several share classes (Alphabet A and C). held: that manager's positions in it. */
export function mergeClasses(held) {
  const sum = k => held.reduce((a, p) => a + p[k], 0);
  if (held.length === 1) return held[0];
  if (held.some(p => p.kind === "unknown")) return { ...held[0], value: sum("value"), weight: sum("weight"), kind: "unknown", change: null };
  const shares = sum("shares"), before = sum("before"), chg = before > 0 ? (shares / before - 1) * 100 : null;
  return { ...held[0], value: sum("value"), weight: sum("weight"), shares, before, change: chg === null ? null : Math.round(chg * 10) / 10, kind: chg === null ? "new" : Math.abs(chg) < 1 ? "same" : chg > 0 ? "added" : "cut" };
}

/** What several managers did with the same stock. managers: [{id, name, held, sold}] */
export function consensus(managers, size = 12) {
  const by = new Map();
  const at = p => { let x = by.get(p.cusip); if (!x) by.set(p.cusip, x = { cusip: p.cusip, name: p.name, cls: p.cls, ticker: p.ticker || null, holders: [], buyers: [], sellers: [], value: 0 }); return x; };
  for (const m of managers) {
    for (const p of m.held) { const x = at(p); x.holders.push(m.id); x.value += p.value; if (p.kind === "new" || p.kind === "added") x.buyers.push(m.id); if (p.kind === "cut") x.sellers.push(m.id); }
    for (const p of m.sold) at(p).sellers.push(m.id);
  }
  const all = [...by.values()], top = (k, min) => all.filter(x => x[k].length >= min).sort((a, b) => b[k].length - a[k].length || b.value - a.value).slice(0, size);
  return { held: top("holders", 2), bought: all.filter(x => x.buyers.length >= 2 && x.buyers.length > x.sellers.length).sort((a, b) => (b.buyers.length - b.sellers.length) - (a.buyers.length - a.sellers.length) || b.value - a.value).slice(0, size),
    sold: all.filter(x => x.sellers.length >= 2 && x.sellers.length > x.buyers.length).sort((a, b) => (b.sellers.length - b.buyers.length) - (a.sellers.length - a.buyers.length) || b.value - a.value).slice(0, size) };
}
