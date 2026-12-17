import {labAccess} from "@/lib/labAccess.mjs";

// Server-side bridge to the private AHQ backtest simulator (Cloudflare Worker + container).
// The browser never sees the simulator address or key; every call is re-checked against labAccess().
//   AHQ_LAB_URL  e.g. https://ahq-backtest.<name>.workers.dev
//   AHQ_LAB_KEY  shared secret, the same value as the Worker secret LAB_KEY
export const dynamic="force-dynamic";
export const maxDuration=60;

const ALLOWED=[
  {method:"GET",re:/^health$/},
  {method:"GET",re:/^api\/strategies$/},
  {method:"GET",re:/^api\/history$/},
  {method:"GET",re:/^api\/job\/[0-9a-f_]{8,40}$/},
  {method:"POST",re:/^api\/run$/},
  {method:"POST",re:/^api\/run_custom$/},
  {method:"POST",re:/^api\/check_custom$/},
  {method:"GET",re:/^api\/source\/[a-z0-9_]{1,60}$/},
  {method:"GET",re:/^api\/guide$/},
  {method:"GET",re:/^api\/catalog$/},
  {method:"GET",re:/^api\/screener$/},
  {method:"POST",re:/^api\/screener_export$/},
  {method:"GET",re:/^runs\/[0-9a-f_]{8,40}\/(report\.pdf|report\.xlsx|trades\.csv|daily\.csv|metrics\.csv|grid\.csv)$/},
];

function json(body,status){
  return new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json","cache-control":"no-store"}});
}

async function bridge(req,params,method){
  const access=await labAccess();
  if(!access.ok)return json({detail:access.reason==="signin"?"Sign in required":"No access to AHQ Quant Lab"},access.reason==="signin"?401:403);
  const base=(process.env.AHQ_LAB_URL||"").replace(/\/$/,"");
  const key=process.env.AHQ_LAB_KEY||"";
  if(!base||!key)return json({detail:"Quant Lab is not connected yet (AHQ_LAB_URL / AHQ_LAB_KEY missing)"},503);
  const path=((await params).path||[]).join("/");
  if(!ALLOWED.some(a=>a.method===method&&a.re.test(path)))return json({detail:"Not found"},404);

  const init={method,headers:{"x-ahq-key":key,"x-ahq-user":access.email},cache:"no-store",signal:AbortSignal.timeout(55000)};
  if(method==="POST"){
    const text=await req.text();
    if(text.length>220000)return json({detail:"Request too large"},413);
    init.body=text;init.headers["content-type"]="application/json";
  }
  let upstream;
  // Only the screener takes a query, and only a date.
  const qs=new URL(req.url).searchParams.get("asof");
  const query=path==="api/screener"&&qs&&/^\d{4}-\d{2}-\d{2}$/.test(qs)?`?asof=${qs}`:"";
  try{upstream=await fetch(`${base}/${path}${query}`,init)}
  catch{return json({detail:"The simulator is waking up. Try again in a minute."},503)}
  const headers=new Headers({"cache-control":"no-store"});
  // No content-length: fetch() may have un-gzipped the body, so the upstream length would be wrong.
  for(const h of ["content-type","content-disposition"]){const v=upstream.headers.get(h);if(v)headers.set(h,v)}
  return new Response(upstream.body,{status:upstream.status,headers});
}

export async function GET(req,{params}){return bridge(req,params,"GET")}
export async function POST(req,{params}){return bridge(req,params,"POST")}
