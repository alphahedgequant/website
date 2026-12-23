// Country flags as inline SVG (no emoji, no external images). National flags are public domain;
// these are simplified but faithful renderings at small sizes. code: IN, US or any SCREENER_MARKETS id.
const star = (cx, cy, r, rot = 0) => {
  const p = [];
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2 + rot;
    const rr = i % 2 ? r * 0.382 : r;
    p.push(`${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`);
  }
  return p.join(" ");
};

function India() {
  const spokes = Array.from({ length: 24 }, (_, i) => {
    const a = (Math.PI / 12) * i;
    return <line key={i} x1="45" y1="30" x2={(45 + 4.6 * Math.cos(a)).toFixed(2)} y2={(30 + 4.6 * Math.sin(a)).toFixed(2)} stroke="#06038D" strokeWidth=".45" />;
  });
  return (<>
    <rect width="90" height="20" fill="#FF9933" /><rect y="20" width="90" height="20" fill="#FFFFFF" /><rect y="40" width="90" height="20" fill="#138808" />
    <circle cx="45" cy="30" r="5.4" fill="none" stroke="#06038D" strokeWidth=".9" />{spokes}<circle cx="45" cy="30" r="1" fill="#06038D" />
  </>);
}

function USA() {
  const stripes = Array.from({ length: 13 }, (_, i) => <rect key={i} y={(60 / 13) * i} width="90" height={60 / 13 + 0.05} fill={i % 2 ? "#FFFFFF" : "#B22234"} />);
  const stars = [];
  for (let r = 0; r < 9; r++) {
    const n = r % 2 ? 5 : 6;
    for (let c = 0; c < n; c++) stars.push(<circle key={`${r}-${c}`} cx={(r % 2 ? 6.3 : 3.15) + c * 6.3} cy={2.4 + r * 3.55} r=".85" fill="#FFFFFF" />);
  }
  return (<>{stripes}<rect width="36" height={(60 / 13) * 7} fill="#3C3B6E" />{stars}</>);
}

function China() {
  const small = [[30, 6], [36, 12], [36, 21], [30, 27]];
  return (<>
    <rect width="90" height="60" fill="#EE1C25" />
    <polygon points={star(15, 15, 9)} fill="#FFDE00" />
    {small.map(([x, y], i) => <polygon key={i} points={star(x, y, 3, Math.atan2(15 - y, 15 - x) + Math.PI / 2)} fill="#FFDE00" />)}
  </>);
}

function Japan() {
  return (<><rect width="90" height="60" fill="#FFFFFF" /><circle cx="45" cy="30" r="18" fill="#BC002D" /></>);
}

function HongKong() {
  const petals = Array.from({ length: 5 }, (_, i) => (
    <g key={i} transform={`rotate(${i * 72} 45 30)`}>
      <path d="M45 30 C 40 24, 40 15, 46 11 C 49 16, 50 24, 45 30 Z" fill="#FFFFFF" />
      <polygon points={star(45.3, 17, 1.3)} fill="#DE2910" />
      <path d="M45 30 C 44 25, 45 19, 46.5 14" fill="none" stroke="#DE2910" strokeWidth=".6" />
    </g>
  ));
  return (<><rect width="90" height="60" fill="#DE2910" />{petals}</>);
}

function Germany() {
  return (<><rect width="90" height="20" fill="#000000" /><rect y="20" width="90" height="20" fill="#DD0000" /><rect y="40" width="90" height="20" fill="#FFCE00" /></>);
}

function France() {
  return (<><rect width="30" height="60" fill="#002395" /><rect x="30" width="30" height="60" fill="#FFFFFF" /><rect x="60" width="30" height="60" fill="#ED2939" /></>);
}

function Canada() {
  // Simplified maple leaf on the central white square.
  return (<><rect width="90" height="60" fill="#FFFFFF" /><rect width="22.5" height="60" fill="#D52B1E" /><rect x="67.5" width="22.5" height="60" fill="#D52B1E" />
    <path d="M45 13 L48 19 L52 17 L50.5 26 L55 22 L56.5 25 L61 24 L59 30 L61.5 31.5 L52 38.5 L53 42 L46 41 L46 48 L44 48 L44 41 L37 42 L38 38.5 L28.5 31.5 L31 30 L29 24 L33.5 25 L35 22 L39.5 26 L38 17 L42 19 Z" fill="#D52B1E" /></>);
}

function Australia() {
  const sevenStar = (cx, cy, r) => { const p = []; for (let i = 0; i < 14; i++) { const a = (Math.PI / 7) * i - Math.PI / 2; const rr = i % 2 ? r * 0.44 : r; p.push(`${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`); } return p.join(" "); };
  return (<><rect width="90" height="60" fill="#012169" />
    <g><path d="M0 0L45 30M45 0L0 30" stroke="#fff" strokeWidth="6" /><path d="M0 0L45 30M45 0L0 30" stroke="#E4002B" strokeWidth="2.4" />
      <path d="M22.5 0V30M0 15H45" stroke="#fff" strokeWidth="9" /><path d="M22.5 0V30M0 15H45" stroke="#E4002B" strokeWidth="5" /></g>
    <polygon points={sevenStar(22.5, 45, 7)} fill="#fff" />
    {[[67.5, 49], [56, 28], [67.5, 12], [78, 24]].map(([x, y], i) => <polygon key={i} points={sevenStar(x, y, 3.4)} fill="#fff" />)}
    <polygon points={star(72, 33, 1.9)} fill="#fff" /></>);
}

function SouthKorea() {
  // Taegeuk with the four trigrams, simplified for small sizes.
  const bars = (x, y, rot, pattern) => (
    <g transform={`rotate(${rot} ${x} ${y})`}>
      {pattern.map((broken, i) => broken
        ? <g key={i}><rect x={x - 7} y={y - 6 + i * 4.5} width="6.2" height="3" fill="#000" /><rect x={x + 0.8} y={y - 6 + i * 4.5} width="6.2" height="3" fill="#000" /></g>
        : <rect key={i} x={x - 7} y={y - 6 + i * 4.5} width="14" height="3" fill="#000" />)}
    </g>);
  return (<><rect width="90" height="60" fill="#FFFFFF" />
    <g transform="rotate(33.7 45 30)">
      <path d="M33 30 A12 12 0 0 1 57 30 A6 6 0 0 1 45 30 A6 6 0 0 0 33 30 Z" fill="#CD2E3A" />
      <path d="M33 30 A12 12 0 0 0 57 30 A6 6 0 0 0 45 30 A6 6 0 0 1 33 30 Z" fill="#0047A0" />
    </g>
    {bars(20, 14, -56.3, [0, 0, 0])}{bars(70, 46, -56.3, [1, 1, 1])}{bars(70, 14, 56.3, [0, 1, 0])}{bars(20, 46, 56.3, [1, 0, 1])}</>);
}

function Taiwan() {
  const rays = Array.from({ length: 12 }, (_, i) => { const a = (Math.PI / 6) * i - Math.PI / 2; const t = (r, d) => `${(22.5 + r * Math.cos(a + d)).toFixed(2)},${(15 + r * Math.sin(a + d)).toFixed(2)}`; return <polygon key={i} points={`${t(10, 0)} ${t(5.2, 0.27)} ${t(5.2, -0.27)}`} fill="#fff" />; });
  return (<><rect width="90" height="60" fill="#FE0000" /><rect width="45" height="30" fill="#000095" />{rays}<circle cx="22.5" cy="15" r="5.6" fill="#000095" /><circle cx="22.5" cy="15" r="4.6" fill="#fff" /></>);
}

// Commodities badge (not a country flag): stacked bars on a dark tile.
function Commodities() {
  return (<><rect width="90" height="60" fill="#14161b" />
    <path d="M22 46 L30 34 H48 L56 46 Z" fill="#d7a43b" /><path d="M34 34 L42 22 H60 L68 34 Z" fill="#e8bf5a" />
    <path d="M46 46 L54 34 H72 L80 46 Z" fill="#c9922b" /><path d="M30 34 H48 L56 46" fill="none" stroke="#14161b" strokeWidth="1.2" /></>);
}

function UnitedKingdom() {
  return (<><rect width="90" height="60" fill="#012169" />
    <path d="M0 0L90 60M90 0L0 60" stroke="#fff" strokeWidth="12" /><path d="M0 0L90 60M90 0L0 60" stroke="#C8102E" strokeWidth="5" />
    <path d="M45 0V60M0 30H90" stroke="#fff" strokeWidth="18" /><path d="M45 0V60M0 30H90" stroke="#C8102E" strokeWidth="10" /></>);
}

// Tricolours, crosses and other simple flags for the wider set of markets.
const bandsV = (a, b, c) => (<><rect width="30" height="60" fill={a} /><rect x="30" width="30" height="60" fill={b} /><rect x="60" width="30" height="60" fill={c} /></>);
const bandsH = (a, b, c) => (<><rect width="90" height="20" fill={a} /><rect y="20" width="90" height="20" fill={b} /><rect y="40" width="90" height="20" fill={c} /></>);
const starPts = (cx, cy, r, n = 5, k = 0.382) => Array.from({ length: n * 2 }, (_, i) => { const a = (Math.PI * i) / n - Math.PI / 2, q = i % 2 ? r * k : r; return (cx + q * Math.cos(a)).toFixed(2) + "," + (cy + q * Math.sin(a)).toFixed(2); }).join(" ");
function Switzerland() { return (<><rect width="90" height="60" fill="#DA291C" /><path d="M45 12V48M27 30H63" stroke="#fff" strokeWidth="11" /></>); }
function Netherlands() { return bandsH("#AE1C28", "#fff", "#21468B"); }
function Italy() { return bandsV("#009246", "#fff", "#CE2B37"); }
function Spain() {
  return (<><rect width="90" height="60" fill="#AA151B" /><rect y="15" width="90" height="30" fill="#F1BF00" />
    <path d="M19 24h12v9a6 6 0 0 1-12 0z" fill="#AA151B" /><path d="M19 24h12v-3l-3 1.500-3-2.500-3 2.500-3-1.500z" fill="#C8921B" /><path d="M15.500 23v15M34.500 23v15" stroke="#fff" strokeWidth="2" /></>);
}
function Sweden() { return (<><rect width="90" height="60" fill="#006AA7" /><path d="M31 0V60M0 30H90" stroke="#FECC02" strokeWidth="12" /></>); }
function Brazil() {
  return (<><rect width="90" height="60" fill="#009739" /><path d="M45 6 82 30 45 54 8 30Z" fill="#FEDD00" /><circle cx="45" cy="30" r="13" fill="#012169" /><path d="M32.600 27a24 24 0 0 1 25 6.500" fill="none" stroke="#fff" strokeWidth="2.200" /></>);
}
function Mexico() {
  return (<>{bandsV("#006341", "#fff", "#C8102E")}<path d="M38 30a7 7 0 0 0 14 0" fill="none" stroke="#4C7A34" strokeWidth="2" /><path d="M41 31c0-5 2-8 6-8 2 0 3 1 3 2l-2 .500c1 3 0 6-3 7z" fill="#8A5A2B" /></>);
}
function Singapore() {
  return (<><rect width="90" height="60" fill="#fff" /><rect width="90" height="30" fill="#EF3340" /><circle cx="20" cy="15" r="10.500" fill="#fff" /><circle cx="24" cy="15" r="10.500" fill="#EF3340" />
    {[0, 1, 2, 3, 4].map((i) => { const a = (2 * Math.PI * i) / 5 - Math.PI / 2; return <polygon key={i} points={starPts(28 + 5.500 * Math.cos(a), 15 + 5.500 * Math.sin(a), 2.200)} fill="#fff" />; })}</>);
}
function Indonesia() { return (<><rect width="90" height="60" fill="#fff" /><rect width="90" height="30" fill="#CE1126" /></>); }
function Malaysia() {
  return (<><rect width="90" height="60" fill="#fff" />{[0, 2, 4, 6, 8, 10, 12].map((i) => <rect key={i} y={(i * 60) / 14} width="90" height={60 / 14} fill="#CC0000" />)}
    <rect width="45" height={(8 * 60) / 14} fill="#000066" /><circle cx="18" cy="17" r="11" fill="#FFCC00" /><circle cx="21.500" cy="17" r="9.500" fill="#000066" /><polygon points={starPts(29, 17, 8, 14, 0.5)} fill="#FFCC00" /></>);
}
function SaudiArabia() {
  return (<><rect width="90" height="60" fill="#005430" />
    <text x="45" y="32" textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff" direction="rtl" textLength="62" lengthAdjust="spacingAndGlyphs">لا إله إلا الله محمد رسول الله</text>
    <path d="M22 44H66" stroke="#fff" strokeWidth="2" /><path d="M62 41v6M66 44l3-1.500" stroke="#fff" strokeWidth="1.800" /></>);
}
function SouthAfrica() {
  return (<><rect width="90" height="60" fill="#fff" /><path d="M0 0H90V20H45Z" fill="#E03C31" /><path d="M0 60H90V40H45Z" fill="#001489" />
    <path d="M0 0 38 30 0 60M38 30H90" fill="none" stroke="#fff" strokeWidth="20" /><path d="M0 0 38 30 0 60M38 30H90" fill="none" stroke="#007749" strokeWidth="12" />
    <path d="M0 10 26 30 0 50Z" fill="#FFB81C" /><path d="M0 15.500 19 30 0 44.500Z" fill="#000" /></>);
}

const FLAGS = { UK: [UnitedKingdom, "United Kingdom"], MCX: [Commodities, "Commodities"], IN: [India, "India"], US: [USA, "United States"], CN: [China, "China"], JP: [Japan, "Japan"], HK: [HongKong, "Hong Kong"],
  DE: [Germany, "Germany"], FR: [France, "France"], CA: [Canada, "Canada"], AU: [Australia, "Australia"], KR: [SouthKorea, "South Korea"], TW: [Taiwan, "Taiwan"],
  CH: [Switzerland, "Switzerland"], NL: [Netherlands, "Netherlands"], ES: [Spain, "Spain"], IT: [Italy, "Italy"], SE: [Sweden, "Sweden"], BR: [Brazil, "Brazil"], MX: [Mexico, "Mexico"],
  SG: [Singapore, "Singapore"], ID: [Indonesia, "Indonesia"], MY: [Malaysia, "Malaysia"], SA: [SaudiArabia, "Saudi Arabia"], ZA: [SouthAfrica, "South Africa"] };

export default function Flag({ code, size = 28, className = "", title }) {
  const entry = FLAGS[code];
  if (!entry) return null;
  const [Draw, name] = entry;
  const w = size, h = Math.round((size * 2) / 3);
  return (
    <svg className={"ahq-flag " + className} width={w} height={h} viewBox="0 0 90 60" role="img" aria-label={title || `${name} flag`}
      style={{ borderRadius: 3, boxShadow: "0 0 0 1px rgba(0,0,0,.18)", flex: "0 0 auto", display: "inline-block", verticalAlign: "middle" }}>
      <Draw />
    </svg>
  );
}
