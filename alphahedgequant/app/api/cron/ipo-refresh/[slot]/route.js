// Every ~3 hours (8 daily slots in vercel.json): refresh the IPO board, log today's GMP for live issues,
// collect GMP history for newly listed IPOs, and refit the AHQ listing model.
// Xflot's free API allows at most one request per minute, so every upstream call here is spaced 61 s
// apart and a run makes at most 4 calls (1 list + up to 3 details). Nothing is synthesised: an IPO
// without a GMP or listing result is simply left out of the model.
import {buildIpoBuckets,numberOrNull,istToday} from "@/lib/ipoFeed.mjs";
import {trainingPoints,fitModel} from "@/lib/ipoModel.mjs";
import {nseIpoRows} from "@/lib/nseIpoFetch.mjs";
import {storedIpos} from "@/lib/ipoSnapshotServer.mjs";
import {sweepIpos} from "@/lib/ipoSweep.mjs";
import {ipoDB,ensureIpoTables,putValue,recordKeys,allRecords,saveObservation,ownObservations,mergeHistory} from "@/lib/ipoStore.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=300;
const ORIGIN="https://www.xflot.com";
const GAP_MS=61000,BUDGET_MS=235000,MAX_DETAILS=3;
const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
const isoDay=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}/.test(x)?x.slice(0,10):null;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export async function GET(request,{params}){
 const secret=process.env.CRON_SECRET;
 if(!secret||request.headers.get("authorization")!=="Bearer "+secret)return reply({error:"Unauthorized"},401);
 const {slot}=await params;
 if(!/^[0-7]$/.test(slot))return reply({error:"Invalid slot"},400);
 const sql=ipoDB();
 if(!sql)return reply({status:"unavailable",error:"Database not configured"},503);
 const started=Date.now();let lastCall=0,calls=0;
 async function xflot(path){
  const wait=lastCall?GAP_MS-(Date.now()-lastCall):0;
  if(wait>0)await sleep(wait);
  lastCall=Date.now();calls++;
  const res=await fetch(ORIGIN+path,{cache:"no-store",headers:{Accept:"application/json"},signal:AbortSignal.timeout(15000)});
  if(!res.ok)throw Error("upstream HTTP "+res.status);
  const j=await res.json();
  if(j?.ok!==true)throw Error("upstream invalid response");
  return j;
 }
 try{
  await ensureIpoTables(sql);
  // 0) NSE lists, final category bids and debut prices first, so they never depend on someone opening a page
  let sweep=null;
  try{await nseIpoRows(sql);sweep=await sweepIpos(sql,[...(await storedIpos()).values()],{seconds:40});}
  catch(e){console.error("[IPO cron] sweep failed",e instanceof Error?e.message:"unknown");}
  const list=await xflot("/api/public/market/ipos?limit=200");
  if(!Array.isArray(list.ipos)||!list.ipos.length)return reply({status:"skipped",reason:"Empty IPO list; previous snapshot kept"},502);
  const {buckets,accepted}=buildIpoBuckets(list.ipos);
  if(!accepted)return reply({status:"skipped",reason:"No valid IPO rows; previous snapshot kept"},502);
  const today=istToday();
  // 1) our own GMP log for issues that have not listed yet
  let logged=0;
  for(const x of [...buckets.open,...buckets.upcoming,...buckets.closed]){
   if(x.id&&numberOrNull(x.gmp)!==null){await saveObservation(sql,x.id,today,x.gmp,x.gmpPct);logged++;}
  }
  await putValue(sql,"snapshot",{ipos:list.ipos.slice(0,200),upstreamUpdatedAt:list.updatedAt??list.lastUpdated??null,fetchedAt:new Date().toISOString()});
  // 2) GMP history for listed IPOs we have not stored yet (newest first)
  const have=await recordKeys(sql);
  const todo=buckets.listed.filter(x=>x.id&&!have.has(x.id)&&numberOrNull(x.listingGain)!==null&&numberOrNull(x.issuePrice)!==null)
   .sort((a,b)=>String(b.listingDate||"").localeCompare(String(a.listingDate||"")));
  const added=[];
  for(const x of todo.slice(0,MAX_DETAILS)){
   if(Date.now()-started+GAP_MS>BUDGET_MS)break;
   try{
    const d=await xflot("/api/public/market/ipos/"+encodeURIComponent(x.id));
    const provider=Array.isArray(d?.ipo?.gmp)?d.ipo.gmp.slice(-120).map(r=>({observedAt:isoDay(r?.observedAt),gmp:numberOrNull(r?.gmp),gmpPct:numberOrNull(r?.gmpPct)})).filter(r=>r.observedAt&&r.gmp!==null):[];
    const own=await ownObservations(sql,x.id);
    await putValue(sql,"rec:"+x.id,{slug:x.id,name:x.name,segment:x.segment,issuePrice:x.issuePrice,listingDate:x.listingDate,listingPrice:x.listingPrice,listingGain:x.listingGain,gmpHistory:mergeHistory(provider,own)});
    added.push(x.id);
   }catch(e){console.error("[IPO cron] detail failed",x.id,e instanceof Error?e.message:"unknown");}
  }
  // 3) refit
  const points=trainingPoints(await allRecords(sql));
  const model={...fitModel(points),fittedAt:new Date().toISOString()};
  await putValue(sql,"model",model);
  return reply({status:"ok",slot,sweep,calls,logged,added,pending:Math.max(0,todo.length-added.length),trainedOn:points.length,segments:model.segments,ms:Date.now()-started});
 }catch(e){
  console.error("[IPO cron] failed",e instanceof Error?e.message:"unknown");
  return reply({status:"error",error:"IPO refresh failed; previous snapshot kept",calls},500);
 }
}
