import {labAccess} from "@/lib/labAccess.mjs";

// The Lab document shown inside /lab/app (an iframe in the normal site layout). It comes from the engine (Shrey's
// Mac, through the Cloudflare tunnel) and every call it makes goes through the /api/lab bridge, which re-checks access.
export const dynamic="force-dynamic";
export const maxDuration=30;
// Run next to the engine (Pune) and the users (India): Mumbai, not the default US region.
export const preferredRegion="bom1";

const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

function page(html,status=200){
  return new Response(html,{status,headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store, private","x-robots-tag":"noindex"}});
}

function offline(why){
  return page(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>AHQ Quant Lab · offline</title><meta http-equiv="refresh" content="60">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#090c13;color:#f2efe9;font:15px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Arial,sans-serif}
.b{max-width:420px;padding:28px;border:1px solid rgba(119,136,160,.23);border-radius:12px;background:#131924;text-align:center}.l{width:40px;height:40px;margin:0 auto 12px;border-radius:10px;border:1px solid rgba(215,180,119,.6);color:#d7b477;font:italic 20px Georgia,serif;display:grid;place-items:center;font-weight:800;font-size:20px}
.d{width:9px;height:9px;border-radius:50%;background:#f0564f;display:inline-block;margin-right:6px}p{color:#a5a9b4}a{color:#d7b477}</style></head>
<body><div class="b"><div class="l">α</div><h2 style="margin:0 0 6px"><span class="d"></span>AHQ Quant Lab is offline</h2>
<p>${esc(why)}</p><p>This page checks again every minute. <a href="/" target="_top">Back to AlphaHedgeQuant</a></p></div></body></html>`,503);
}

export async function GET(req){
  const a=await labAccess();
  if(!a.ok)return Response.redirect(new URL("/lab",req.url),303);
  const base=(process.env.AHQ_LAB_URL||"").replace(/\/$/,"");
  const key=process.env.AHQ_LAB_KEY||"";
  if(!base||!key)return offline("The Lab is not connected to the website yet.");
  let html="";
  try{
    const r=await fetch(`${base}/`,{headers:{"x-ahq-key":key,"x-ahq-user":a.email},cache:"no-store",signal:AbortSignal.timeout(20000)});
    if(r.status===401)return offline("The website and the Lab engine have different keys. Shrey needs to update AHQ_LAB_KEY on Vercel.");
    if(!r.ok)return offline("The engine computer is switched off or not connected. Please try again later.");
    html=await r.text();
  }catch{return offline("The engine computer is switched off or not connected. Please try again later.")}
  if(!html.includes("AHQ Quant Lab")||!html.includes("<head>")||!html.includes("<body>"))
    return offline("The engine sent an unexpected page. Please try again later.");
  const user=JSON.stringify({email:a.email,until:a.expiresAt?String(a.expiresAt).slice(0,10):null}).replace(/</g,"\\u003c");
  const head=`<head><script>window.AHQ_BASE="/api/lab";window.AHQ_USER=${user};</script><meta name="robots" content="noindex">`;
  return page(html.replace("<head>",()=>head));
}
