// Web app manifest: makes the site installable ("Add to Home Screen") on Android, iPhone and desktop.
export default function manifest(){
 return {
  id:"/",
  name:"AlphaHedgeQuant",
  short_name:"AHQ",
  description:"Indian IPOs with our own expected listing premium, global markets, dark-pool and insider trackers, and quant learning.",
  start_url:"/?source=app",
  scope:"/",
  display:"standalone",
  orientation:"portrait",
  background_color:"#0d1219",
  theme_color:"#0d1219",
  categories:["finance","education","news"],
  lang:"en-IN",
  icons:[
   {src:"/icons/icon-192.png",sizes:"192x192",type:"image/png",purpose:"any"},
   {src:"/icons/icon-512.png",sizes:"512x512",type:"image/png",purpose:"any"},
   {src:"/icons/maskable-512.png",sizes:"512x512",type:"image/png",purpose:"maskable"}
  ],
  shortcuts:[
   {name:"IPOs today",short_name:"Today",url:"/ipo/today?source=app",icons:[{src:"/icons/icon-192.png",sizes:"192x192"}]},
   {name:"All IPOs",short_name:"IPOs",url:"/ipo?source=app",icons:[{src:"/icons/icon-192.png",sizes:"192x192"}]},
   {name:"Global markets",short_name:"Markets",url:"/markets?source=app",icons:[{src:"/icons/icon-192.png",sizes:"192x192"}]}
  ]
 };
}
