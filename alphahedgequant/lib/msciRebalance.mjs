// MSCI India index reviews: what MSCI announced and the passive-flow estimates brokers published.
// Flows are third-party ESTIMATES (USD million, + = buying by passive funds, − = selling), copied as reported
// by the cited articles; AHQ does not compute them. Update this file at each review (Feb, May, Aug, Nov).
// kind: add | delete | up (weight increase) | down (weight decrease)

export const MSCI_REVIEWS = [
  {
    id: "2026-11",
    label: "November 2026 semi-annual review",
    announced: "2026-11-11",
    effective: "2026-11-30",
    estimator: "Nuvama Alternative & Quantitative Research",
    indiaWeight: { before: 12.9, after: 13.15, note: "In MSCI EM, per Univest (reports differ)" },
    standard: [
      { symbol: "COFORGE", name: "Coforge", kind: "add", flow: 630, smallcap: -97, note: "Moves up from the Small Cap index (−$97m from small-cap funds)" },
      { symbol: "LICI", name: "Life Insurance Corporation of India", kind: "add", flow: 468 },
      { symbol: "ADANIGREEN", name: "Adani Green Energy", kind: "add", flow: 348, note: "Some reports swap the Adani Green ($307m) and Meesho ($348m) figures" },
      { symbol: "MEESHO", name: "Meesho", kind: "add", flow: 307 },
      { symbol: "PIIND", name: "PI Industries", kind: "delete", flow: -119, note: "Moves down to the Small Cap index (small inflow there, amount not stated)" },
      { symbol: "GROWW", name: "Billionbrains Garage Ventures (Groww)", kind: "up", flow: 97 },
      { symbol: "LENSKART", name: "Lenskart Solutions", kind: "up", flow: 85 },
      { symbol: "JSWSTEEL", name: "JSW Steel", kind: "up", flow: 69 },
      { symbol: "ADANIENSOL", name: "Adani Energy Solutions", kind: "up", flow: 60 },
      { symbol: "COALINDIA", name: "Coal India", kind: "up", flow: 52 },
      { symbol: "PAYTM", name: "One 97 Communications (Paytm)", kind: "up", flow: 48 },
      { symbol: "BHARATFORG", name: "Bharat Forge", kind: "up", flow: 24 },
      { symbol: "OFSS", name: "Oracle Financial Services Software", kind: "up", flow: 23 },
      { symbol: "ZYDUSLIFE", name: "Zydus Lifesciences", kind: "up", flow: 20 },
      { symbol: "VEDL", name: "Vedanta", kind: "up", flow: 20 },
      { symbol: "BOSCHLTD", name: "Bosch", kind: "up", flow: 10 },
      { symbol: "NTPC", name: "NTPC", kind: "down", flow: -97 },
      { symbol: "EICHERMOT", name: "Eicher Motors", kind: "down", flow: -65 },
      { symbol: "GRASIM", name: "Grasim Industries", kind: "down", flow: -64 },
      { symbol: "RECLTD", name: "REC", kind: "down", flow: -45 },
      { symbol: "HAL", name: "Hindustan Aeronautics", kind: "down", flow: -44 },
      { symbol: "CIPLA", name: "Cipla", kind: "down", flow: -38 },
      { symbol: "GAIL", name: "GAIL (India)", kind: "down", flow: -36 },
      { symbol: "MRF", name: "MRF", kind: "down", flow: -30 },
      { symbol: "SIEMENS", name: "Siemens", kind: "down", flow: -10 },
    ],
    smallcap: {
      added: ["PI Industries", "Shadowfax Technologies", "Apollo Micro Systems", "HUDCO", "Diamond Power Infra", "Aequs", "Viyash Scientific", "E2E Networks", "SG Mart", "Molbio Diagnostics", "Axiscades Technologies"],
      addedFlow: "about $0.2m to $18m each",
      deleted: ["Coforge (to Standard)", "HCC", "Praj Industries", "Arvind Fashions", "Ion Exchange", "Happiest Minds", "India Cements", "TTK Prestige", "Shakti Pumps", "Aditya Birla Fashion", "Sandur Manganese", "Ashapura Minechem", "Tata Teleservices (Maharashtra)", "Borosil Renewables", "Maharashtra Seamless", "Jupiter Wagons", "Senco Gold", "GR Infraprojects", "MIDHANI", "Transport Corporation of India", "Signatureglobal", "Avenuesai", "Triveni Engineering", "Campus Activewear", "Ahluwalia Contracts", "PNC Infratech", "CSB Bank", "Inox Green Energy", "GSPL Transmission"],
      deletedFlow: "about $1.8m to $5m each (Coforge about $97m)",
    },
    sources: [
      { title: "Outlook Money: MSCI November rejig, inflows and outflows (Nuvama)", url: "https://www.outlookmoney.com/invest/msci-november-2026-index-review-lic-coforge-meesho-adani-green-inflows-outflows" },
      { title: "Univest: MSCI rebalancing November 2026", url: "https://univest.in/blogs/msci-rebalancing-november-2026-india-additions" },
      { title: "MSCI: November 2026 index review", url: "https://www.msci.com/downloads/web/msci-com/indexes/quarterly-index-review/insights-from-msci-november-2026-index-review.pdf" },
    ],
  },
  {
    id: "2026-08",
    label: "August 2026 quarterly review",
    announced: "2026-08-12",
    effective: "2026-08-31",
    estimator: "Nuvama Alternative & Quantitative Research",
    indiaWeight: { before: 11.8, after: 11.9, note: "Per Goodreturns" },
    standard: [
      { symbol: "LAURUSLABS", name: "Laurus Labs", kind: "add", flow: 598 },
      { symbol: "LENSKART", name: "Lenskart Solutions", kind: "add", flow: 352 },
      { symbol: "ADANIENSOL", name: "Adani Energy Solutions", kind: "add", flow: 310 },
      { symbol: "GROWW", name: "Billionbrains Garage Ventures (Groww)", kind: "add", flow: 256 },
      { symbol: "BALKRISIND", name: "Balkrishna Industries", kind: "delete", flow: -169 },
      { symbol: "SBICARD", name: "SBI Cards and Payment Services", kind: "delete", flow: -143 },
      { symbol: "ASTRAL", name: "Astral", kind: "delete", flow: -138 },
      { symbol: "ADANIENT", name: "Adani Enterprises", kind: "up", flow: 202 },
      { symbol: "RELIANCE", name: "Reliance Industries", kind: "down", flow: -523 },
      { symbol: "JIOFIN", name: "Jio Financial Services", kind: "down", flow: -61 },
    ],
    note: "Eternal was also expected to see sizeable inflows (amount not stated).",
    sources: [{ title: "Business Today: MSCI rebalancing to drive volatility (Nuvama)", url: "https://www.businesstoday.in/markets/stocks/story/ril-adani-energy-sbi-cards-laurus-labs-msci-rebalancing-to-drive-market-volatility-today-552149-2026-08-31" }],
  },
  {
    id: "2026-05",
    label: "May 2026 semi-annual review",
    announced: "2026-05-12",
    effective: "2026-05-29",
    estimator: "Domestic brokerage estimates as reported",
    indiaWeight: { before: 12.4, after: 12.3, note: "Global Standard, per MarketScreener" },
    standard: [
      { symbol: "FEDERALBNK", name: "Federal Bank", kind: "add", flow: 483 },
      { symbol: "MCX", name: "Multi Commodity Exchange", kind: "add", flow: 362 },
      { symbol: "NATIONALUM", name: "National Aluminium", kind: "add", flow: 328 },
      { symbol: "INDIANB", name: "Indian Bank", kind: "add", flow: 206 },
      { symbol: "HYUNDAI", name: "Hyundai Motor India", kind: "delete", flow: -278 },
      { symbol: "JUBLFOOD", name: "Jubilant FoodWorks", kind: "delete", flow: -151 },
      { symbol: "KALYANKJIL", name: "Kalyan Jewellers", kind: "delete", flow: -131 },
      { symbol: "RVNL", name: "Rail Vikas Nigam", kind: "delete", flow: -118 },
    ],
    note: "Announcement and effective dates are approximate; weight-change flows not listed.",
    sources: [{ title: "5paisa: MSCI reclassification passive flows", url: "https://www.5paisa.com/news/msci-reclassification-passive-flows-federal-bank-mcx-nalco" }],
  },
];

export const KIND_LABEL = { add: "Added", delete: "Removed", up: "Weight up", down: "Weight down" };

export function reviewTotals(review) {
  const rows = review?.standard || [];
  const sum = (f) => rows.filter(f).reduce((s, r) => s + r.flow, 0);
  const inflow = sum((r) => r.flow > 0), outflow = sum((r) => r.flow < 0);
  return { inflow, outflow, net: inflow + outflow, adds: rows.filter((r) => r.kind === "add").length, deletes: rows.filter((r) => r.kind === "delete").length };
}

/** "Effective today at close", "Effective in 3 days", "Took effect 2 days ago" — by IST calendar day. */
export function effectiveStatus(effective, todayIST) {
  const d = Math.round((Date.parse(effective + "T00:00:00Z") - Date.parse(todayIST + "T00:00:00Z")) / 86400000);
  if (!Number.isFinite(d)) return null;
  if (d === 0) return { d, text: "Takes effect at today's close", live: true };
  if (d > 0) return { d, text: `Takes effect in ${d} day${d === 1 ? "" : "s"} (at the close)`, live: true };
  return { d, text: `Took effect ${-d} day${d === -1 ? "" : "s"} ago`, live: false };
}

export const NEXT_REVIEW_NOTE = "Next: the February 2027 quarterly review. MSCI usually announces it in the second week of February, effective at the close of the last business day of February. Broker lists of probable additions and deletions usually appear about 3–4 weeks before the announcement; none are published yet.";
