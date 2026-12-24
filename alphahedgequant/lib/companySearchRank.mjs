const flat = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").replace(/['’.]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
/** Best matches for a typed name or ticker. An exact ticker wins, then names that start with the words, then the larger company. */
export function searchCompanies(rows, q, n = 8) {
  const want = flat(q), words = want.split(" ").filter(Boolean); if (!words.length) return [];
  const scored = [];
  for (const [symbol, name, market, cap] of rows) {
    const t = flat(symbol), base = flat(symbol.replace(/\.[A-Z]+$/, "")), nm = flat(name), parts = nm.split(" ");
    const s = base === want || t === want ? 5 : nm === want ? 4 : nm.startsWith(want) ? 3 : words.every(w => parts.some(p => p.startsWith(w))) ? 2 : base.startsWith(want) && want.length > 1 ? 1 : 0;
    if (s) scored.push([s, cap || 0, { symbol, name, market }]);
  }
  return scored.sort((a, b) => b[0] - a[0] || b[1] - a[1]).slice(0, n).map(x => x[2]);
}
