// Quant Lab phone alerts: turns a batch of paper-engine alerts into one notification. Pure (tested).
// Only real events are sent: ORDER, EXIT, RISK, ERROR (routine SIGNAL/INFO checks stay on the Lab page).
export const LOUD = new Set(["ORDER", "EXIT", "RISK", "ERROR"]);
const clean = s => String(s || "").replace(/\s+/g, " ").trim();
const ticket = b => { const m = clean(b).match(/^(BUY|SELL) ([\d,]+) (.+?) @ LIMIT ([\d.,]+)/); return m ? `${m[1]} ${m[2]} ${m[3]} @ ${m[4]}` : null; };

/** Valid alerts only: known level, short strings. */
export function cleanAlerts(list) {
  return (Array.isArray(list) ? list : []).slice(0, 500).filter(a => a && LOUD.has(String(a.level)))
    .map(a => ({ ts: clean(a.ts).slice(0, 32), level: String(a.level), strategy: clean(a.strategy).slice(0, 60), title: clean(a.title).slice(0, 120), body: clean(a.body).slice(0, 400) }));
}

/** One notification for a batch: {title, body, url, tag} or null. */
export function labNotification(alerts) {
  const a = cleanAlerts(alerts);
  if (!a.length) return null;
  const n = l => a.filter(x => x.level === l).length;
  const orders = a.filter(x => x.level === "ORDER"), exits = a.filter(x => x.level === "EXIT"), bad = a.filter(x => x.level === "RISK" || x.level === "ERROR");
  if (a.length === 1) {
    const x = a[0];
    return { title: `AHQ Lab · ${x.level === "ORDER" ? "Buy" : x.level === "EXIT" ? "Exit" : x.level === "RISK" ? "Risk" : "Error"} · ${x.strategy}`,
      body: (ticket(x.body) || `${x.title}: ${x.body}`).slice(0, 240), url: "/lab/app", tag: "ahq-lab-" + x.ts };
  }
  const parts = [];
  if (n("ORDER")) parts.push(`${n("ORDER")} ${n("ORDER") === 1 ? "order" : "orders"}`);
  if (n("EXIT")) parts.push(`${n("EXIT")} ${n("EXIT") === 1 ? "exit" : "exits"}`);
  if (n("RISK")) parts.push(`${n("RISK")} risk`);
  if (n("ERROR")) parts.push(`${n("ERROR")} ${n("ERROR") === 1 ? "error" : "errors"}`);
  // Errors first (they need attention), then the first tickets.
  const lines = [...bad.map(x => `${x.level === "ERROR" ? "Error" : "Risk"} ${x.strategy}: ${x.title}`), ...[...orders, ...exits].map(x => ticket(x.body)).filter(Boolean)];
  const uniq = [...new Set(lines)];
  const shown = uniq.slice(0, 4).join(" · ");
  return { title: "AHQ Lab: " + parts.join(", "), body: (shown + (uniq.length > 4 ? ` · and ${uniq.length - 4} more` : "")).slice(0, 280), url: "/lab/app", tag: "ahq-lab-" + a[a.length - 1].ts };
}
