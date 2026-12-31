import {MARKET_SLUGS} from "@/lib/marketSummary.mjs";
import {MANAGERS} from "@/lib/us13f.mjs";
import {RESEARCH_LIBRARY,LIBRARY_PUBLISHED} from "../lib/publicResearchLibrary.mjs";
import {PUBLIC_RESEARCH_SERIES,RESEARCH_PREVIEWS,PREVIEW_RELEASE_DATE} from "../lib/publicResearchPreviews.mjs";
import {COMPETITIONS,VERIFIED_AS_OF} from "../lib/competitionEvents.mjs";
import {VERIFIED_IPO_REFERENCES,IPO_REFERENCE_AS_OF} from "../lib/ipoVerifiedEvents.mjs";
// Only public, crawlable pages belong in the sitemap. Authenticated
// workspaces are intentionally excluded; public product and research pages
// are listed so search engines can discover their open-access content.
import {storedIpos} from "../lib/ipoSnapshotServer.mjs";
import {indexable} from "../lib/ipoSeo.mjs";
export const revalidate=3600;
const lastEvent=x=>{
  const today=new Date().toISOString().slice(0,10);
  const d=[x.listingDate,x.close,x.open].map(v=>typeof v==="string"?v.slice(0,10):null).filter(v=>v&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&v<=today).sort().pop();
  return d?new Date(d+"T00:00:00Z"):undefined;
};
const fourHourMark=()=>{const t=Date.now();return new Date(t-t%(4*3600000));};
export default async function sitemap() {
  const base = "https://www.alphahedgequant.com";
  const routes = ["", "/about", "/markets", "/ipo", "/ipo/us", "/msci-rebalance", "/tracker", "/tracker/big-players", "/tracker/us-insiders", "/tracker/us-big-players", "/tracker/short-sellers", "/tracker/short-sellers/france", "/tracker/short-sellers/netherlands", "/tracker/short-sellers/sweden", "/tracker/short-sellers/norway", "/tracker/sweden-insiders", "/markets/taiwan/monthly-sales", "/ipo/taiwan", "/dark-pool", "/lab", "/library", "/learn", "/competitions", "/privacy", "/terms", "/disclaimer"];
  const index=routes.map(route => ({
    url: base + route,
    changeFrequency: route === "" ? "weekly" : "monthly",
    priority: route === "" ? 1 : route === "/library" || route === "/learn" ? 0.8 : route === "/about" || route === "/markets" || route === "/ipo" || route === "/ipo/us" || route === "/msci-rebalance" || route === "/tracker" || route === "/tracker/big-players" || route === "/tracker/us-insiders" || route === "/dark-pool" ? 0.7 : 0.3,
  }));
  // The six free Quant Learning modules (public; interviews and mental maths stay signed-in).
  const lessons=["what-is-quantitative-trading","reading-an-option-chain","candlesticks-without-mythology","position-sizing","cointegration-pairs-trading","options-greeks"].map(slug=>({
    url:base+"/learn/"+slug,changeFrequency:"monthly",priority:0.6,
  }));
  // Public country market pages, refreshed through each trading day.
  const investors=MANAGERS.map(m=>({url:base+"/tracker/us-big-players/"+m.id,changeFrequency:"weekly",priority:0.6}));
  const markets=Object.keys(MARKET_SLUGS).map(slug=>({url:base+"/markets/"+slug,changeFrequency:"daily",priority:0.7}));
  const notes=RESEARCH_LIBRARY.map(note=>({
    url: base + "/library/" + note.slug,
    lastModified: new Date(LIBRARY_PUBLISHED + "T00:00:00Z"),
    changeFrequency: "monthly",
    priority: 0.6,
  }));
  // Only preview URLs are public. The complete /research, /models and
  // /reports workspaces remain behind Clerk and must never be in this XML.
  const series=PUBLIC_RESEARCH_SERIES.map(item=>({
    url:base+"/library/series/"+item.id,
    lastModified:new Date(PREVIEW_RELEASE_DATE+"T00:00:00Z"),
    changeFrequency:"monthly",
    priority:0.65,
  }));
  const previews=RESEARCH_PREVIEWS.map(item=>({
    url:base+"/library/series/"+item.series+"/"+item.slug,
    lastModified:new Date(PREVIEW_RELEASE_DATE+"T00:00:00Z"),
    changeFrequency:"monthly",
    priority:0.55,
  }));
  const publishedMacro=[{
    url:base+"/library/series/macro-outlook/november-2026",
    lastModified:new Date("2026-12-01T12:30:00Z"),
    changeFrequency:"monthly",priority:0.84
  },{
    url:base+"/library/series/macro-outlook/october-2026",
    lastModified:new Date("2026-11-13T17:30:00Z"),
    changeFrequency:"monthly",priority:0.82
  }];
  const competitionPages=COMPETITIONS.map(item=>({
    url:base+"/competitions/"+item.slug,
    lastModified:new Date(VERIFIED_AS_OF+"T00:00:00Z"),
    changeFrequency:"weekly",priority:0.55
  }));
  const verifiedIpos=Object.keys(VERIFIED_IPO_REFERENCES).map(slug=>({
    url:base+"/ipo/"+slug,
    lastModified:new Date(IPO_REFERENCE_AS_OF+"T00:00:00Z"),
    changeFrequency:"daily",priority:0.62
  }));
  // Every IPO in the stored provider snapshot with enough real data (price, dates) to be useful.
  let storedIpoPages=[];
  try{
    const map=await storedIpos();
    storedIpoPages=[...map.values()].filter(x=>indexable(x)&&!VERIFIED_IPO_REFERENCES[x.id]).map(x=>({
      url:base+"/ipo/"+encodeURIComponent(x.id),
      // Last real event for the issue (listing, close or open date), not the time the sitemap was built.
      // Live issues change through the day (subscription, our estimates): last 4-hour mark. Listed: last real event.
      lastModified:x.status==="listed"?lastEvent(x):fourHourMark(),
      changeFrequency:x.status==="listed"?"monthly":"daily",
      priority:x.status==="listed"?0.45:0.6
    }));
  }catch{storedIpoPages=[];}
  const today=["/ipo/today","/ipo/allotment-status"].map(p=>({url:base+p,lastModified:fourHourMark(),changeFrequency:"hourly",priority:0.8}));
  return [...index,...today,...markets,...investors,...lessons,...notes,...series,...previews,...publishedMacro,...competitionPages,...verifiedIpos,...storedIpoPages];
}
