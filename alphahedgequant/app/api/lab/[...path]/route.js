import {labAccess} from "@/lib/labAccess.mjs";

// Server-side bridge to the private AHQ Quant Lab engine.
// Today the engine runs on Shrey's Mac and is reached through a Cloudflare tunnel (lab-engine.alphahedgequant.com);
// the same bridge also works with a cloud engine. The browser never sees the engine address or key, and every call
// is re-checked against labAccess().
//   AHQ_LAB_URL  e.g. https://lab-engine.alphahedgequant.com
//   AHQ_LAB_KEY  shared secret; the engine refuses any remote request without it
export const dynamic="force-dynamic";
export const maxDuration=300;
// Run next to the engine (Pune) and the users (India): Mumbai, not the default US region.
export const preferredRegion="bom1";

const JOB="[0-9a-f_]{8,40}";
const ALLOWED=[
  {method:"GET",re:/^health$/},
  {method:"GET",re:/^api\/strategies$/},
  {method:"GET",re:/^api\/history$/},
  {method:"GET",re:new RegExp(`^api/job/${JOB}$`)},
  {method:"POST",re:/^api\/run$/},
  {method:"POST",re:/^api\/run_custom$/},
  {method:"POST",re:/^api\/check_custom$/},
  {method:"GET",re:/^api\/source\/[a-z0-9_]{1,60}$/},
  {method:"GET",re:/^api\/guide$/},
  {method:"GET",re:/^api\/catalog$/},
  {method:"GET",re:/^api\/screener$/},
  {method:"POST",re:/^api\/screener_export$/},
  {method:"GET",re:/^api\/inventory$/},
  {method:"GET",re:/^api\/paper$/},              // paper trading: orders, positions, results (view only, no control route exists)
  {method:"GET",re:/^api\/builder\/options$/},
  {method:"POST",re:/^api\/builder\/run$/},
  {method:"POST",re:/^api\/quant\/(run|factor|validate|portfolio)$/},
  {method:"GET",re:new RegExp(`^api/report/${JOB}$`)},
  {method:"GET",re:new RegExp(`^runs/${JOB}/(report\\.pdf|report\\.xlsx|tearsheet\\.pdf|tearsheet\\.xlsx|report\\.json|trades\\.csv|daily\\.csv|metrics\\.csv|grid\\.csv)$`)},
];

function json(body,status){
  return new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json","cache-control":"no-store"}});
}

const OFFLINE="AHQ Quant Lab is offline right now (the engine computer is switched off). Please try again later.";

// Only two query strings are passed on, and only in a fixed shape.
function queryFor(path,url){
  const q=new URL(url).searchParams;
  if(path==="api/screener"){const a=q.get("asof");return a&&/^\d{4}-\d{2}-\d{2}$/.test(a)?`?asof=${a}`:""}
  if(path==="api/inventory")return q.get("refresh")==="1"?"?refresh=1":"";
  return "";
}

async function bridge(req,params,method){
  const access=await labAccess();
  if(!access.ok)return json({detail:access.reason==="signin"?"Sign in required":"No access to AHQ Quant Lab"},access.reason==="signin"?401:403);
  const base=(process.env.AHQ_LAB_URL||"").replace(/\/$/,"");
  const key=process.env.AHQ_LAB_KEY||"";
  if(!base||!key)return json({detail:"Quant Lab is not connected yet (AHQ_LAB_URL / AHQ_LAB_KEY missing)"},503);
  const path=((await params).path||[]).join("/");
  if(!ALLOWED.some(a=>a.method===method&&a.re.test(path)))return json({detail:"Not found"},404);

  const init={method,headers:{"x-ahq-key":key,"x-ahq-user":access.email},cache:"no-store",signal:AbortSignal.timeout(290000)};
  if(method==="POST"){
    const text=await req.text();
    if(text.length>400000)return json({detail:"Request too large"},413);
    init.body=text;init.headers["content-type"]="application/json";
  }
  let upstream;
  try{upstream=await fetch(`${base}/${path}${queryFor(path,req.url)}`,init)}
  catch(e){return json({detail:e?.name==="TimeoutError"?"The run took longer than 5 minutes. Try a shorter period or fewer tests.":OFFLINE},e?.name==="TimeoutError"?504:503)}
  const ct=upstream.headers.get("content-type")||"";
  // Cloudflare answers 502/530 (HTML) when the tunnel is down; the engine answers 401 if the key does not match.
  if(upstream.status===401)return json({detail:"The website and the Lab engine have different keys (AHQ_LAB_KEY). Ask Shrey to update Vercel."},502);
  if((upstream.status===502||upstream.status===503||upstream.status===504||upstream.status>=520)&&!ct.includes("application/json"))
    return json({detail:OFFLINE},503);
  const headers=new Headers({"cache-control":"no-store"});
  // No content-length: fetch() may have un-gzipped the body, so the upstream length would be wrong.
  for(const h of ["content-type","content-disposition"]){const v=upstream.headers.get(h);if(v)headers.set(h,v)}
  return new Response(upstream.body,{status:upstream.status,headers});
}

export async function GET(req,{params}){return bridge(req,params,"GET")}
export async function POST(req,{params}){return bridge(req,params,"POST")}
