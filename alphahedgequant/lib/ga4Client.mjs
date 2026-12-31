// Consent-gated, coarse GA4 instrumentation. No tag is loaded unless a
// real GA4 property ID is configured AND this browser explicitly opts in.
import {MARKET_SLUGS} from "./marketSummary.mjs";
import {analyticsAllowed} from "./insightsClient.mjs";

export const GA4_ID=process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID||"";
export const GA4_CONSENT_KEY="ahq_ga4_consent_v1";
const ID=/^G-[A-Z0-9]{5,20}$/;
const pages=new Set(["/","/about","/learn","/research","/reports","/ipo","/options",
  "/terminal","/screener","/backtest","/models","/tracker","/copilot",
  "/markets","/markets/taiwan/monthly-sales","/ipo/today","/ipo/allotment-status","/ipo/us","/ipo/taiwan","/msci-rebalance",
  "/dark-pool","/lab","/library","/competitions","/tracker/big-players","/tracker/us-insiders",
  "/tracker/us-big-players","/tracker/short-sellers","/tracker/sweden-insiders"]);
// [address start, name sent]: the individual company, fund, issue or article is never sent.
const groups=[["/stock/","/stock/detail"],["/learn/","/learn/reading"],["/research/","/research/reading"],["/reports/","/reports/reading"],["/models/","/models/reading"],
  ["/library/","/library/reading"],["/ipo/","/ipo/detail"],["/competitions/","/competitions/detail"],
  ["/tracker/us-big-players/","/tracker/us-big-players/detail"],["/tracker/short-sellers/","/tracker/short-sellers/detail"]];
// The same fixed action names as the site's own analytics (tests keep the two in step).
const featureEvents=new Set([
  "option_chain_opened","options_page_viewed","strategy_builder_opened","screener_viewed",
  "model_lesson_opened","backtest_viewed","quant_terminal_opened",
  "ipo_page_opened","article_opened","waitlist_opened",
  "ipo_tab_selected","ipo_filter_changed","ipo_issue_opened","ipo_watch_toggled","ipo_watch_filter","ipo_calendar_added","academy_area_selected","mental_math_round_started",
  "mental_math_answer_submitted","interview_mock_started","interview_answer_checked",
  "interview_mock_answer_submitted","interview_bookmark_toggled","interview_answer_revealed",
  "screener_market_switched","screener_filters_opened","screener_filter_changed",
  "screener_view_selected","screener_exported","screener_stock_opened",
  "terminal_tab_selected","terminal_stock_selected","option_chain_refreshed",
  "option_chain_selected","strategy_leg_added","backtest_run_submitted",
  "research_search_submitted","research_filter_selected","trust_tracker_viewed","research_preview_unlock_clicked",
  "company_page_viewed","company_search_opened","company_tab_selected","short_sellers_viewed","investor_portfolio_viewed","insider_trades_viewed","market_page_viewed","taiwan_sales_viewed","dark_pool_viewed","lab_viewed","page_shared"
]);

export function validGa4Id(id){return typeof id==="string"&&ID.test(id);}
export function coarseGa4Path(path){
  if(typeof path!=="string"||path.length>180||path.includes("?")||path.includes("#"))return null;
  const p=path.length>1?path.replace(/\/$/,""):path;
  if(pages.has(p))return p;
  // A country page is a page of the site, not a private choice.
  const country=p.match(/^\/markets\/([a-z-]{2,20})$/);
  if(country&&MARKET_SLUGS[country[1]])return p;
  for(const [start,name] of groups)
    if(p.startsWith(start)&&/^[a-z0-9.&_-]{1,80}(\/[a-z0-9-]{1,80}){0,2}$/i.test(p.slice(start.length))&&!p.includes(".."))return name;
  return null;
}
export function safeGa4Event(name){return featureEvents.has(name)?name:null;}
export function hasGa4Consent(){
  if(typeof window==="undefined"||!validGa4Id(GA4_ID)||!analyticsAllowed())return false;
  try{return localStorage.getItem(GA4_CONSENT_KEY)==="granted";}catch{return false;}
}
function updateGoogleConsent(granted){
  if(typeof window==="undefined"||!validGa4Id(GA4_ID))return;
  window["ga-disable-"+GA4_ID]=!granted;
  if(typeof window.gtag==="function"){
    window.gtag("consent","update",{
      analytics_storage:granted?"granted":"denied",ad_storage:"denied",
      ad_user_data:"denied",ad_personalization:"denied"
    });
  }
}
export function setGa4Consent(granted){
  if(typeof window==="undefined")return false;
  try{
    const yes=Boolean(granted)&&analyticsAllowed()&&validGa4Id(GA4_ID);
    localStorage.setItem(GA4_CONSENT_KEY,yes?"granted":"denied");
    updateGoogleConsent(yes);
    window.dispatchEvent(new Event("ahq:ga4-consent-change"));
    return yes;
  }catch{return false;}
}
export function ensureGa4(){
  if(!hasGa4Consent())return false;
  if(!window.__ahqGa4Initialized){
    window.dataLayer=window.dataLayer||[];
    window.gtag=window.gtag||function(){window.dataLayer.push(arguments);};
    // Basic consent mode: not even the tag script is loaded before opt-in.
    window.gtag("consent","default",{
      analytics_storage:"denied",ad_storage:"denied",
      ad_user_data:"denied",ad_personalization:"denied"
    });
    updateGoogleConsent(true);
    window.gtag("js",new Date());
    window.gtag("config",GA4_ID,{
      send_page_view:false,allow_google_signals:false,
      allow_ad_personalization_signals:false
    });
    const script=document.createElement("script");
    script.async=true;
    script.src="https://www.googletagmanager.com/gtag/js?id="+encodeURIComponent(GA4_ID);
    script.dataset.ahqGa4="true";
    document.head.appendChild(script);
    window.__ahqGa4Initialized=true;
  }else updateGoogleConsent(true);
  return true;
}
export function recordGa4Page(path){
  const safe=coarseGa4Path(path);
  if(!safe||!ensureGa4())return false;
  window.gtag("event","page_view",{
    page_location:window.location.origin+safe,
    page_path:safe,page_title:"AlphaHedgeQuant"
  });
  return true;
}
export function recordGa4Feature(name,path){
  const safe=coarseGa4Path(path),event=safeGa4Event(name);
  if(!safe||!event||!ensureGa4())return false;
  window.gtag("event",event,{
    page_location:window.location.origin+safe,page_path:safe
  });
  return true;
}
