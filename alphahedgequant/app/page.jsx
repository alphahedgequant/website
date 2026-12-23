import PremiumEditorial from "@/components/PremiumEditorial";
import "./premium-editorial.css";
import "./home-field.css";
import {SCREENER_MARKETS} from "@/lib/intlScreener.mjs";
import {SLUG_OF,MARKET_TITLE,MARKET_REGIONS,indexTitle} from "@/lib/marketSummary.mjs";
import {hubIndices} from "@/lib/marketPageData.mjs";

// World index levels are refreshed at most every 10 minutes, like the /markets hub.
export const revalidate=600;
export const runtime="nodejs";

// Homepage SEO metadata is intentionally page-scoped: a global "/" canonical
// would incorrectly mark all authenticated product pages as homepage duplicates.
export const metadata = {
  title: "AlphaHedgeQuant | Quant Finance Research, IPO Intelligence & Market Tools",
  description: "AlphaHedgeQuant (AHQ): global stock markets across 24 countries, Indian IPO intelligence with our own expected listing premium, US insider trades, dark pools, options analytics, backtesting and free quant finance lessons.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "AlphaHedgeQuant — Quant Finance, Global Markets & Indian IPOs",
    description: "Global stock markets in 24 countries, Indian IPO intelligence, US insider trades, dark pools, options analytics, backtesting and free quant finance lessons.",
    url: "/",
    type: "website",
    siteName: "AlphaHedgeQuant",
  },
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://www.alphahedgequant.com/#organization",
      name: "AlphaHedgeQuant",
      alternateName: ["Alpha Hedge Quant", "AHQ"],
      url: "https://www.alphahedgequant.com",
      description: "Independent quantitative finance research, IPO intelligence, market tools and education."
    },
    {
      "@type": "WebSite",
      "@id": "https://www.alphahedgequant.com/#website",
      name: "AlphaHedgeQuant",
      alternateName: "AHQ",
      url: "https://www.alphahedgequant.com",
      inLanguage: "en-IN",
      publisher: { "@id": "https://www.alphahedgequant.com/#organization" }
    }
  ]
};

// India and the US have their own sections rather than country pages, so they carry a note instead of a level.
const OWN={"Asia-Pacific":{code:"IN",name:"India",href:"/ipo",note:"IPOs",index:null},Americas:{code:"US",name:"United States",href:"/ipo/us",note:"IPOs",index:null}};
async function regionsWithLevels(){
  let idx={};
  try{idx=await hubIndices();}catch{}
  return Object.entries(MARKET_REGIONS).map(([name,codes])=>({name,markets:[...codes.map(code=>({code,name:MARKET_TITLE[code],href:"/markets/"+SLUG_OF[code],note:SCREENER_MARKETS[code].label,
    index:idx[code]?{name:indexTitle(idx[code].label),value:idx[code].value,changePct:idx[code].changePct}:null})),...(OWN[name]?[OWN[name]]:[])]}));
}

export default async function Home() {
  const regions=await regionsWithLevels(),markets=Object.values(SCREENER_MARKETS);
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify(structuredData).replace(/</g,"\\u003c")}}/>
    <PremiumEditorial regions={regions} countries={markets.length} tracked={markets.reduce((n,m)=>n+m.symbols.length,0)}/>
  </>;
}
