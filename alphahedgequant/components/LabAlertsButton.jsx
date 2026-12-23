"use client";
// Bell button on the Quant Lab page: turns paper-trade alerts on this phone or computer on or off (Web Push through
// the AHQ app's service worker). On iPhone it works in the installed AHQ app (Add to Home Screen).
import {useEffect,useState} from "react";
const b64=s=>{const p="=".repeat((4-s.length%4)%4);const raw=atob((s+p).replace(/-/g,"+").replace(/_/g,"/"));return Uint8Array.from([...raw].map(c=>c.charCodeAt(0)));};
const post=body=>fetch("/api/engine-alerts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
export default function LabAlertsButton(){
 const [state,setState]=useState("loading");
 const [msg,setMsg]=useState("");
 const [open,setOpen]=useState(false);
 useEffect(()=>{
  if(!("serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window)){setState("unsupported");return;}
  navigator.serviceWorker.ready.then(r=>r.pushManager.getSubscription()).then(async s=>{
   if(!s){setState("off");return;}
   const r=await post({action:"status",subscription:s.toJSON()}).then(r=>r.json()).catch(()=>({}));
   setState(r.subscribed?"on":"off");
  }).catch(()=>setState("off"));
 },[]);
 const toggle=async()=>{
  setMsg("");
  const ios=/iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone=window.matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
  if(state==="unsupported"||(ios&&!standalone)){setMsg("On iPhone, open the installed AHQ app (Share, then Add to Home Screen) and turn alerts on there.");setOpen(true);return;}
  try{
   const reg=await navigator.serviceWorker.ready;
   if(state==="on"){const s=await reg.pushManager.getSubscription();if(s)await post({action:"unsubscribe",subscription:s.toJSON()});setState("off");setMsg("Lab alerts are off on this device.");setOpen(true);return;}
   const cfg=await fetch("/api/engine-alerts",{cache:"no-store"}).then(r=>r.json());
   if(!cfg.enabled||!cfg.publicKey){setMsg("Alerts are not available right now.");setOpen(true);return;}
   if(await Notification.requestPermission()!=="granted"){setMsg("Notifications are blocked for this site. Allow them in your browser or phone settings.");setOpen(true);return;}
   const s=(await reg.pushManager.getSubscription())||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(cfg.publicKey)});
   const r=await post({action:"subscribe",subscription:s.toJSON()});
   if(!r.ok){setMsg((await r.json().catch(()=>({}))).error||"Could not turn alerts on.");setOpen(true);return;}
   setState("on");setMsg("Lab alerts are on: orders, exits, risk warnings and errors, grouped per batch. A test note was sent.");setOpen(true);
  }catch{setMsg("Could not turn alerts on in this browser.");setOpen(true);}
 };
 if(state==="loading")return null;
 const on=state==="on";
 return <div style={{position:"fixed",right:14,bottom:14,zIndex:60,display:"flex",flexDirection:"column",alignItems:"flex-end",gap:8}}>
  {open&&msg?<div role="status" style={{maxWidth:300,background:"#131924",border:"1px solid rgba(215,180,119,.45)",borderRadius:8,padding:"10px 12px",fontSize:13,color:"#f2efe9",lineHeight:1.45}}>{msg}<button type="button" onClick={()=>setOpen(false)} aria-label="Close" style={{marginLeft:8,background:"none",border:0,color:"#d7b477",cursor:"pointer"}}>Close</button></div>:null}
  <button type="button" onClick={toggle} aria-pressed={on} title={on?"Lab alerts on this device: on":"Get Lab alerts on this device"}
   style={{display:"inline-flex",alignItems:"center",gap:7,padding:"8px 12px",borderRadius:999,border:"1px solid rgba(215,180,119,.6)",background:on?"#d7b477":"#131924",color:on?"#131924":"#d7b477",fontSize:13,fontWeight:600,cursor:"pointer",boxShadow:"0 8px 24px -10px rgba(0,0,0,.6)"}}>
   <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>
   {on?"Lab alerts on":"Lab alerts"}</button>
 </div>;
}
