/* AlphaHedgeQuant app service worker.
   - Public pages: network first, saved copy when offline (signed-in areas, APIs and auth are never stored).
   - Built assets (/_next/static, icons): served from cache, they never change once published.
   - IPO alerts: shows push notifications sent by /api/cron/ipo-alerts. */
const VERSION="ahq-app-v1";
const PAGES="ahq-pages-"+VERSION, ASSETS="ahq-assets-"+VERSION;
const OFFLINE="/offline";
const PUBLIC_PAGES=/^\/($|\?|ipo(\/|$|\?)|markets(\/|$|\?)|dark-pool|tracker(\/|$|\?)|learn\/(what-is-quantitative-trading|reading-an-option-chain|candlesticks-without-mythology|position-sizing|cointegration-pairs-trading|options-greeks)|library|competitions|about|offline)/;

self.addEventListener("install",event=>{
 event.waitUntil(caches.open(PAGES).then(c=>c.addAll([OFFLINE,"/icons/icon-192.png"])).then(()=>self.skipWaiting()));
});
self.addEventListener("activate",event=>{
 event.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith("ahq-")&&!k.endsWith(VERSION))await caches.delete(k);
  await self.clients.claim();
 })());
});
self.addEventListener("fetch",event=>{
 const req=event.request;
 if(req.method!=="GET")return;
 const url=new URL(req.url);
 if(url.origin!==self.location.origin)return;
 if(url.pathname.startsWith("/_next/static/")||url.pathname.startsWith("/icons/")){
  event.respondWith(caches.open(ASSETS).then(async c=>{const hit=await c.match(req);if(hit)return hit;const res=await fetch(req);if(res.ok)c.put(req,res.clone());return res;}));
  return;
 }
 // Only full page loads of public pages; app-router data requests (RSC) and everything else go straight to the network.
 if(req.mode!=="navigate"||req.headers.get("RSC")||url.searchParams.has("_rsc"))return;
 if(!PUBLIC_PAGES.test(url.pathname+url.search))return;
 event.respondWith((async()=>{
  try{
   const res=await fetch(req);
   if(res.ok&&res.type==="basic"&&!res.headers.get("set-cookie")){const c=await caches.open(PAGES);c.put(url.pathname,res.clone());}
   return res;
  }catch{
   const c=await caches.open(PAGES);
   return (await c.match(url.pathname))||(await c.match(OFFLINE))||Response.error();
  }
 })());
});

self.addEventListener("push",event=>{
 let p={title:"AlphaHedgeQuant",body:"New IPO update",url:"/ipo/today",tag:"ahq-ipo"};
 try{if(event.data)p={...p,...event.data.json()};}catch{}
 const url=typeof p.url==="string"&&p.url.startsWith("/")&&!p.url.startsWith("//")?p.url:"/ipo/today";
 event.waitUntil(self.registration.showNotification(String(p.title).slice(0,120),{
  body:String(p.body||"").slice(0,300),icon:"/icons/icon-192.png",badge:"/icons/icon-192.png",
  tag:String(p.tag||"ahq-ipo").slice(0,80),data:{url},timestamp:Date.now()
 }));
});
self.addEventListener("notificationclick",event=>{
 event.notification.close();
 const target=new URL(event.notification.data?.url||"/ipo/today",self.location.origin).href;
 event.waitUntil((async()=>{
  const wins=await self.clients.matchAll({type:"window",includeUncontrolled:true});
  const w=wins.find(x=>x.url.startsWith(self.location.origin));
  if(w){await w.focus();if("navigate" in w)await w.navigate(target);return;}
  await self.clients.openWindow(target);
 })());
});
