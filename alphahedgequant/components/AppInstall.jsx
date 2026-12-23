"use client";
// "Install the app" and "Get IPO alerts" buttons. Install uses the browser's own prompt (Android, desktop Chrome/Edge)
// or shows the two-step Safari instruction on iPhone. Alerts use Web Push; on iPhone they work once the app is installed.
import {useEffect,useState} from "react";
const b64=s=>{const p="=".repeat((4-s.length%4)%4);const raw=atob((s+p).replace(/-/g,"+").replace(/_/g,"/"));return Uint8Array.from([...raw].map(c=>c.charCodeAt(0)));};
export default function AppInstall({compact=false}){
 const [env,setEnv]=useState({ready:false});
 const [msg,setMsg]=useState("");
 const [alerts,setAlerts]=useState("unknown");
 useEffect(()=>{
  const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
  const standalone=window.matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
  const push="serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window;
  const update=()=>setEnv({ready:true,ios,standalone,push,canPrompt:Boolean(window.__ahqInstall)});
  update();window.addEventListener("ahq-installable",update);
  if(push)navigator.serviceWorker.ready.then(r=>r.pushManager.getSubscription()).then(s=>setAlerts(s?"on":"off")).catch(()=>setAlerts("off"));
  return ()=>window.removeEventListener("ahq-installable",update);
 },[]);
 if(!env.ready)return null;
 const install=async()=>{
  const e=window.__ahqInstall;
  if(e){e.prompt();const r=await e.userChoice.catch(()=>null);window.__ahqInstall=null;setEnv(v=>({...v,canPrompt:false}));if(r?.outcome==="accepted")setMsg("Installed. Open AlphaHedgeQuant from your home screen.");return;}
  setMsg(env.ios?"On iPhone: tap the Share button in Safari, then “Add to Home Screen”.":"Use your browser menu and choose “Install app” or “Add to Home screen”.");
 };
 const toggleAlerts=async()=>{
  setMsg("");
  try{
   if(env.ios&&!env.standalone){setMsg("On iPhone, alerts work in the installed app: tap Share, then “Add to Home Screen”, open it, and turn alerts on there.");return;}
   const reg=await navigator.serviceWorker.ready;
   if(alerts==="on"){
    const s=await reg.pushManager.getSubscription();
    if(s){await fetch("/api/ipo-alerts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"unsubscribe",subscription:s.toJSON()})}).catch(()=>{});await s.unsubscribe();}
    setAlerts("off");setMsg("IPO alerts are off.");return;
   }
   const cfg=await fetch("/api/ipo-alerts",{cache:"no-store"}).then(r=>r.json());
   if(!cfg.enabled||!cfg.publicKey){setMsg("Alerts are not available right now.");return;}
   const perm=await Notification.requestPermission();
   if(perm!=="granted"){setMsg("Notifications are blocked for this site. Allow them in your browser settings to get alerts.");return;}
   const s=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(cfg.publicKey)});
   const r=await fetch("/api/ipo-alerts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"subscribe",subscription:s.toJSON()})});
   if(!r.ok){setMsg((await r.json().catch(()=>({}))).error||"Could not turn alerts on.");return;}
   setAlerts("on");setMsg("IPO alerts are on: a note each weekday morning and evening.");
  }catch{setMsg("Could not turn alerts on in this browser.");}
 };
 const btn={display:"inline-flex",alignItems:"center",gap:8,padding:compact?"7px 12px":"9px 14px",borderRadius:8,border:"1px solid color-mix(in srgb,var(--ahq-gold) 55%,transparent)",background:"transparent",color:"var(--ahq-gold)",fontSize:compact?13:14,fontWeight:600,cursor:"pointer"};
 return <div style={{display:"flex",flexWrap:"wrap",alignItems:"center",gap:10,margin:compact?"8px 0":"14px 0"}}>
  {!env.standalone?<button type="button" style={btn} onClick={install} data-ahq-event="app_install_clicked">
   <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M12 8v7m-3-3 3 3 3-3"/></svg>Install the app</button>:null}
  {env.push?<button type="button" style={btn} onClick={toggleAlerts} aria-pressed={alerts==="on"} data-ahq-event="ipo_alerts_clicked">
   <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>{alerts==="on"?"IPO alerts on · turn off":"Get IPO alerts"}</button>:null}
  {msg?<span role="status" style={{fontSize:13,opacity:.85,flexBasis:"100%"}}>{msg}</span>:null}
 </div>;
}
