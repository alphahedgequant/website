import {ogCard,OG_SIZE} from "@/lib/ogCard";
import {MARKET_SLUGS,MARKET_TITLE,indexTitle} from "@/lib/marketSummary.mjs";
import {marketPageData} from "@/lib/marketPageData.mjs";
import {level,pct} from "@/lib/marketFormat.mjs";
export const runtime="nodejs";
export const revalidate=600;
export const size=OG_SIZE;
export const contentType="image/png";
export const alt="Stock market today: index, breadth and top mover";
export default async function Image({params}){
 const {country}=await params;const code=MARKET_SLUGS[country];
 if(!code)return ogCard({kicker:"GLOBAL MARKETS",title:"Stock markets around the world",foot:"alphahedgequant.com/markets"});
 const name=MARKET_TITLE[code];let d=null;try{d=await marketPageData(code);}catch{}
 const i=d?.indices?.[0],s=d?.summary;
 return ogCard({kicker:`GLOBAL MARKETS · ${name.toUpperCase()}`,title:`${name} stock market today`,
  facts:[i?[indexTitle(i.label),`${level(i.value)} ${pct(i.changePct)}`]:null,s?["Rising / falling",`${s.up} / ${s.down}`]:null,s?.gainers?.[0]?["Top gainer",`${s.gainers[0].symbol.replace(/\.[A-Z]+$/,"")} ${pct(s.gainers[0].changePct,1)}`]:null].filter(Boolean),
  foot:"Indices, movers, sectors and largest companies"});
}
