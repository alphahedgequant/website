"use client";
// Registers the app service worker (offline copies of public pages, IPO alerts) and keeps the browser's
// install prompt so an "Install the app" button can show it later.
import {useEffect} from "react";
export default function PwaRegister(){
 useEffect(()=>{
  if(typeof window==="undefined")return;
  const keep=e=>{e.preventDefault();window.__ahqInstall=e;window.dispatchEvent(new Event("ahq-installable"));};
  window.addEventListener("beforeinstallprompt",keep);
  if("serviceWorker" in navigator&&location.protocol==="https:")navigator.serviceWorker.register("/sw.js",{scope:"/"}).catch(()=>{});
  return ()=>window.removeEventListener("beforeinstallprompt",keep);
 },[]);
 return null;
}
