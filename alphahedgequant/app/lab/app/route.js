import {labAccess} from "@/lib/labAccess.mjs";

// The full AHQ Quant Lab (all tabs) for unlocked accounts. The page itself comes from the engine (Shrey's Mac,
// through the Cloudflare tunnel) and every call it makes goes through the /api/lab bridge, which re-checks access.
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
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#10131a;color:#e8ebf2;font:15px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Arial,sans-serif}
.b{max-width:420px;padding:28px;border:1px solid #2a3141;border-radius:16px;background:#181c25;text-align:center}.l{width:40px;height:40px;margin:0 auto 12px;border-radius:10px;background:#f2b134;color:#0d1b3e;display:grid;place-items:center;font-weight:800;font-size:20px}
.d{width:9px;height:9px;border-radius:50%;background:#f06b6b;display:inline-block;margin-right:6px}p{color:#98a2b6}a{color:#f2b134}</style></head>
<body><div class="b"><div class="l">A</div><h2 style="margin:0 0 6px"><span class="d"></span>AHQ Quant Lab is offline</h2>
<p>${esc(why)}</p><p>This page checks again every minute. <a href="/">Back to AlphaHedgeQuant</a></p></div></body></html>`,503);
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
  const head=`<head><script>window.AHQ_BASE="/api/lab";</script><meta name="robots" content="noindex">`;
  const bar=`<body><div style="display:flex;gap:14px;align-items:center;justify-content:space-between;padding:6px 18px;background:#0a1430;color:#c9d1e3;font:12px -apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Arial,sans-serif">`
    +`<a href="/" style="color:#f2b134;text-decoration:none">&larr; alphahedgequant.com</a>`
    +`<span>Signed in as ${esc(a.email)}${a.expiresAt?` &middot; access until ${esc(String(a.expiresAt).slice(0,10))}`:""}</span></div>`;
  return page(html.replace("<head>",()=>head).replace("<body>",()=>bar));
}
