const flat = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").replace(/['’.]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
// Names people type that differ from the listed name.
export const ALIASES = { tsmc: "2330.TW", foxconn: "2317.TW", "hon hai": "2317.TW", lvmh: "MC.PA", "louis vuitton": "MC.PA", google: "GOOGL", facebook: "META", instagram: "META", icbc: "1398.HK", catl: "300750.SZ", smic: "0981.HK", moutai: "600519.SS",
  hkex: "0388.HK", uob: "U11.SI", ocbc: "O39.SI", singtel: "Z74.SI", bmw: "BMW.DE", vw: "VOW3.DE", bca: "BBCA.JK", bri: "BBRI.JK", maybank: "1155.KL", aramco: "2222.SR", sabic: "2010.SR", stc: "7010.SR", zara: "ITX.MC", inditex: "ITX.MC", uniqlo: "9983.T", ntt: "9432.T", mufg: "8306.T",
  "7-eleven": "3382.T", playstation: "6758.T", rbc: "RY.TO", spacex: "SPCX", "j and j": "JNJ", "p and g": "PG", youtube: "GOOGL", whatsapp: "META", eurostar: "GET.PA", ms: "MS", cba: "CBA.AX", telstra: "TLS.AX", vale: "VALE3.SA", bradesco: "BBDC4.SA" };

/** Best matches for a typed name or ticker. An exact ticker wins, then names that start with the words, then the larger company. */
export function searchCompanies(rows, q, n = 8) {
  const want = flat(q), words = want.split(" ").filter(Boolean); if (!words.length) return [];
  const scored = [], alias = ALIASES[want] || ALIASES[q.trim().toLowerCase()];
  for (const [symbol, name, market, cap] of rows) {
    const t = flat(symbol), base = flat(symbol.replace(/\.[A-Z]+$/, "")), nm = flat(name), parts = nm.split(" ");
    const s = symbol === alias ? 6 : base === want || t === want ? 5 : nm === want ? 4 : nm.startsWith(want) ? 3 : words.every(w => parts.some(p => p.startsWith(w))) ? 2 : base.startsWith(want) && want.length > 1 ? 1 : 0;
    if (s) scored.push([s, cap || 0, { symbol, name, market }]);
  }
  return scored.sort((a, b) => b[0] - a[0] || b[1] - a[1]).slice(0, n).map(x => x[2]);
}
