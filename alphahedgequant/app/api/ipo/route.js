import {buildIpoBuckets,numberOrNull,istToday} from "@/lib/ipoFeed.mjs";
import {ipoFreshness} from "@/lib/ipoFreshness.mjs";
import {estimate} from "@/lib/ipoModel.mjs";
import {ipoDB,getValue,ensureIpoTables} from "@/lib/ipoStore.mjs";
import {mergeNse} from "@/lib/nseIpo.mjs";
import {nseIpoRows,nseIssueSubs} from "@/lib/nseIpoFetch.mjs";
import {investorGainGmp,gmpHistoryFor} from "@/lib/gmpFetch.mjs";
import {applyInvestorGain,IG_URL} from "@/lib/gmpInvestorGain.mjs";
import {storedIpos} from "@/lib/ipoSnapshotServer.mjs";
import {after} from "next/server";
import {applyDebutOpens,applyDebuts} from "@/lib/ipoInsights.mjs";
import {storedAftermarket} from "@/lib/ipoAftermarketFetch.mjs";
import {storedDebuts,sweepIpos} from "@/lib/ipoSweep.mjs";
import {allNseSubs,demandFor,fillSubscription} from "@/lib/ipoDemandServer.mjs";
import {premiumModel,expectedPremium} from "@/lib/ipoPremiumServer.mjs";
import {subsFromNse} from "@/lib/ipoDemand.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
// Xflot's documented free API requires a maximum of one origin fetch per
// minute. Never add rapid client or server polling of the upstream.
const ORIGIN="https://www.xflot.com";
const cacheHeaders={"Cache-Control":"public,s-maxage=60,stale-while-revalidate=30","X-Content-Type-Options":"nosniff"};
const isSlug=x=>typeof x==="string"&&/^[a-z0-9][a-z0-9-]{1,119}$/.test(x);
async function load(path){
 const res=await fetch(ORIGIN+path,{
  next:{revalidate:60},headers:{Accept:"application/json"},
  signal:AbortSignal.timeout(11000)
 });
 if(!res.ok)throw Error("IPO upstream HTTP "+res.status);
 const payload=await res.json();
 if(payload?.ok!==true)throw Error("IPO upstream invalid response");
 return payload;
}
const isoDay=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}/.test(x)?x.slice(0,10):null;
async function detail(slug,nseSymbol,nseSeries){
 let payload=null;
 try{payload=await load("/api/public/market/ipos/"+encodeURIComponent(slug));if(!payload.ipo||typeof payload.ipo!=="object")payload=null;}
 catch(e){if(!nseSymbol)throw e;}
 let nseSubs=[],igHistory=[];
 const sql=ipoDB();
 if(sql){
  try{await ensureIpoTables(sql);}catch{}
  if(nseSymbol){try{nseSubs=await nseIssueSubs(sql,nseSymbol,nseSeries);}catch{}}
  try{const row=(await storedIpos()).get(slug);if(row?.gmpSource==="InvestorGain")igHistory=(await gmpHistoryFor(sql,row.name)).map(h=>({observedAt:h.date,gmp:h.premium,gmpPct:null,unofficial:true,source:"InvestorGain"}));}catch{}
 }
 if(!payload||igHistory.length){
  return Response.json({ok:true,slug,gmpHistory:igHistory,subscriptions:nseSubs.length?nseSubs:[],source:igHistory.length?"NSE (subscription) + InvestorGain (GMP)":"NSE",checkedAt:new Date().toISOString(),
   disclaimer:igHistory.length?"Subscription from NSE (consolidated where published). GMP observations from InvestorGain, unofficial, one per day.":"Subscription from NSE (consolidated where published). No GMP history is available for this issue."},{headers:cacheHeaders});
 }
 const safeGmp=Array.isArray(payload.ipo.gmp)?payload.ipo.gmp.slice(-80).map(r=>({
  observedAt:isoDay(r?.observedAt),gmp:numberOrNull(r?.gmp),
  gmpPct:numberOrNull(r?.gmpPct),unofficial:true
 })).filter(x=>x.observedAt&&x.gmp!==null):[];
 const safeSubs=Array.isArray(payload.ipo.subs)?payload.ipo.subs.slice(0,30).map(r=>({
  category:String(r?.category||"").slice(0,34).toUpperCase(),
  timesSub:numberOrNull(r?.timesSub)
 })).filter(x=>x.category&&x.timesSub!==null):[];
 return Response.json({
  ok:true,slug,gmpHistory:safeGmp,subscriptions:nseSubs.length?nseSubs:safeSubs,
  source:nseSubs.length?"Xflot (GMP) + NSE (subscription)":"Xflot",checkedAt:new Date().toISOString(),
  disclaimer:payload.disclaimer||"Grey market premiums are unofficial, not exchange-verified."
 },{headers:cacheHeaders});
}
async function scoreboard(){
 const payload=await load("/api/public/market/scoreboard");
 if(!Array.isArray(payload.rows))throw Error("IPO scoreboard missing");
 const rows=payload.rows.slice(0,200).filter(x=>isSlug(x?.slug)).map(x=>({
  slug:x.slug,name:String(x.name||"").slice(0,160),
  issuePrice:numberOrNull(x.issuePrice),gmpAtClose:numberOrNull(x.gmpAtClose),
  impliedPct:numberOrNull(x.impliedPct),listingPrice:numberOrNull(x.listingPrice),
  actualPct:numberOrNull(x.actualPct),errorPp:numberOrNull(x.errorPp),
  directionHit:typeof x.directionHit==="boolean"?x.directionHit:null,
  listedOn:isoDay(x.listedOn)
 }));
 return Response.json({
  ok:true,view:"scoreboard",rows,
  summary:{
   n:numberOrNull(payload.summary?.n),
   avgAbsErrorPp:numberOrNull(payload.summary?.avgAbsErrorPp),
   directionHitPct:numberOrNull(payload.summary?.directionHitPct)
  },
  checkedAt:new Date().toISOString(),source:"Xflot",
  disclaimer:payload.disclaimer||"Historical reported GMP is unofficial. Observations may be missing."
 },{headers:cacheHeaders});
}
// The 3-hourly cron (app/api/cron/ipo-refresh) stores the provider list and the fitted model.
// Visitors are served that stored copy, so page traffic never adds calls to the provider.
const SNAPSHOT_MAX_AGE_MS=8*3600*1000;
async function stored(){
 const sql=ipoDB();
 if(!sql)return {snapshot:null,model:null};
 try{
  const [snap,model]=await Promise.all([getValue(sql,"snapshot"),getValue(sql,"model")]);
  const fresh=snap&&Array.isArray(snap.value?.ipos)&&Date.now()-Date.parse(snap.updatedAt)<SNAPSHOT_MAX_AGE_MS;
  return {snapshot:fresh?snap:null,model:model?.value||null};
 }catch(e){console.error("[IPO] store unavailable",e instanceof Error?e.message:"unknown");return {snapshot:null,model:null};}
}
function modelSummary(model){
 if(!model)return null;
 return {version:model.version,fittedAt:model.fittedAt||null,trainedOn:model.trainedOn,segments:model.segments,recent:Array.isArray(model.recent)?model.recent.slice(0,20):[]};
}
function withEstimates(buckets,model){
 if(!model)return buckets;
 for(const [k,rows] of Object.entries(buckets)){
  if(k==="listed")continue;
  for(const x of rows)x.ahqEstimate=x.gmpDisputed?null:estimate(model,{segment:x.segment,issuePrice:x.issuePrice,gmpPct:x.gmpPct});
 }
 return buckets;
}
export async function GET(request){
 try {
  const url=new URL(request.url);
  const slug=url.searchParams.get("slug");
  const view=url.searchParams.get("view");
  if(slug!==null){
   if(!isSlug(slug))return Response.json({ok:false,error:"Invalid IPO identifier."},{status:400,headers:{"Cache-Control":"no-store"}});
   const ns=url.searchParams.get("nse"),sr=url.searchParams.get("series");
   return await detail(slug,ns&&/^[A-Za-z0-9&-]{1,20}$/.test(ns)?ns:null,sr&&/^(EQ|SME)$/i.test(sr)?sr:null);
  }
  if(view==="scoreboard")return await scoreboard();
  if(view==="model"){
   const {model}=await stored();
   return Response.json({ok:Boolean(model),model:modelSummary(model)},{headers:{"Cache-Control":"public,s-maxage=600,stale-while-revalidate=600"}});
  }
  if(view!==null)return Response.json({ok:false,error:"Invalid view."},{status:400,headers:{"Cache-Control":"no-store"}});
  const {snapshot,model}=await stored();
  const payload=snapshot?{ok:true,ipos:snapshot.value.ipos,updatedAt:snapshot.value.upstreamUpdatedAt}:await load("/api/public/market/ipos?limit=200");
  if(!Array.isArray(payload.ipos))throw Error("IPO issue list missing");
  // NSE: current, upcoming and recent issues, refreshed every 10 minutes (Xflot stopped adding new issues in late Nov 2026).
  let nse=null,gmp=null,rows=payload.ipos;
  const sql=ipoDB();
  if(sql){
   try{
    await ensureIpoTables(sql);
    nse=await nseIpoRows(sql);
    if(nse.rows.length){const m=mergeNse(payload.ipos,nse.rows,istToday());rows=m.rows;nse={...nse,matched:m.matched,added:m.added};}
   }catch(e){console.error("[IPO] NSE merge skipped",e instanceof Error?e.message:"unknown");}
   // Unofficial GMP for issues that have not listed yet (Xflot stopped updating), refreshed at most hourly.
   try{
    const ig=await investorGainGmp(sql);
    if(ig.rows.length){const a=applyInvestorGain(rows,ig.rows);rows=a.rows;gmp={source:"InvestorGain",url:IG_URL,fetchedAt:ig.at,stale:Boolean(ig.stale),matched:a.matched};}
    else gmp={source:"InvestorGain",url:IG_URL,fetchedAt:ig.at,stale:true,matched:0};
   }catch(e){console.error("[IPO] GMP overlay skipped",e instanceof Error?e.message:"unknown");}
  }
  const {buckets,unknownStatuses,invalid,duplicates,correctedStatuses,priceAlerts,accepted}=buildIpoBuckets(rows);
  const freshness=ipoFreshness(payload.updatedAt??payload.lastUpdated);
  if(payload.ipos.length>0&&accepted===0)throw Error("No valid IPO records in source response");
  withEstimates(buckets,model);
  // Our own figures: listing price from the NSE debut open, the AHQ demand score and the AHQ Expected Premium.
  let premium=null;
  try{
   const [am,nseSubs,pm,debuts]=await Promise.all([storedAftermarket(),allNseSubs(),premiumModel(),storedDebuts()]);
   premium=pm?{n:pm.n,mae:pm.mae,naiveMae:pm.naiveMae,inRangePct:pm.inRangePct,fittedAt:pm.fittedAt}:null;
   for(const [k,list] of Object.entries(buckets)){
    if(k==="listed"){applyDebutOpens(list,am.map);applyDebuts(list,debuts);}
    fillSubscription(list,nseSubs);
    for(const x of list){
     x.ahqDemand=demandFor(x,nseSubs);
     const e=x.symbol?nseSubs[x.symbol]:null;
     x.ahqPremium=expectedPremium(pm,x,e?subsFromNse(e.subs).qib:null);
    }
   }
  }catch(e){console.error("[IPO] AHQ figures skipped",e instanceof Error?e.message:"unknown");}
  // Final bids and debut prices are filled in after the reply is sent, a few at a time.
  if(sql){const all=Object.values(buckets).flat();after(()=>sweepIpos(sql,all,{seconds:35}));}
  return Response.json({
   ok:true,buckets,count:accepted,premiumModel:premium,
   dataSource:snapshot?"snapshot":"live",snapshotAt:snapshot?snapshot.updatedAt:null,refreshHours:3,
   model:modelSummary(model),coverageLimit:200,
   counts:Object.fromEntries(Object.entries(buckets).map(([status,items])=>[status,items.length])),
   source:nse?.rows?.length?"NSE + Xflot":"Xflot",sourceUrl:"https://www.xflot.com/api-docs",
   gmp,
   nse:nse?{fetchedAt:nse.fetchedAt||null,stale:Boolean(nse.stale),error:nse.error||null,matched:nse.matched??0,added:nse.added??0,refreshMinutes:10}:null,
   fetchedAt:new Date().toISOString(),upstreamUpdatedAt:freshness.upstreamUpdatedAt,
   stale:freshness.stale,freshness:freshness.freshness,
   correctedStatuses,priceAlerts,pipelineCount:buckets.pipeline.length,invalidRecords:invalid,duplicateRecords:duplicates,
   partial:invalid>0||duplicates>0||priceAlerts>0||Object.keys(unknownStatuses).length>0,
   unknownStatusCounts:unknownStatuses,
   disclaimer:payload.disclaimer||"GMP is unofficial and not exchange verified; implied listing prices are not predictions."
  },{headers:{...cacheHeaders,"Cache-Control":"public,s-maxage=120,stale-while-revalidate=120"}});
 }catch(e){
  console.error("[IPO] feed unavailable",e instanceof Error?e.message:"unknown");
  return Response.json({
   ok:false,error:"IPO market updates are temporarily unavailable. Try again shortly."
  },{status:503,headers:{"Cache-Control":"no-store"}});
 }
}
