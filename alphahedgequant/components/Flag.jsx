// Country flags as inline SVG (no emoji, no external images). National flags are public domain;
// these are simplified but faithful renderings at small sizes. code: IN, US, CN, JP, HK.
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

const FLAGS = { UK: [UnitedKingdom, "United Kingdom"], MCX: [Commodities, "Commodities"], IN: [India, "India"], US: [USA, "United States"], CN: [China, "China"], JP: [Japan, "Japan"], HK: [HongKong, "Hong Kong"] };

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
