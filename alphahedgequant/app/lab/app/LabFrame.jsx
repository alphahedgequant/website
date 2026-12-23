"use client";
import {useEffect,useState} from "react";
import {createPortal} from "react-dom";
import LabAlertsButton from "@/components/LabAlertsButton";

// Full-screen Lab: the frame fills everything below the site nav, the page itself does not scroll and the footer
// is hidden on this page only, so there is exactly one scrollbar (the Lab's own).
// Rendered through a portal on <body>: the site's page-entry animation puts a transform on the page wrapper, and a
// transformed ancestor would make position:fixed relative to that wrapper instead of the screen.
// The spinner sits UNDER the iframe, so nothing depends on React seeing the iframe's load event.
export default function LabFrame(){
  const [top,setTop]=useState(76);
  const [host,setHost]=useState(null);
  useEffect(()=>{
    const root=document.documentElement;
    root.classList.add("ahq-lab-full");
    const nav=document.querySelector("header.ahq-site-nav");
    const fit=()=>setTop(nav?Math.max(0,Math.round(nav.getBoundingClientRect().bottom)):76);
    fit();
    const ro=nav&&typeof ResizeObserver!=="undefined"?new ResizeObserver(fit):null;
    if(ro)ro.observe(nav);
    window.addEventListener("resize",fit);
    setHost(document.body);
    return()=>{root.classList.remove("ahq-lab-full");ro&&ro.disconnect();window.removeEventListener("resize",fit)};
  },[]);
  const frame=(
    <div className="ahq-lab-shell" style={{position:"fixed",left:0,right:0,bottom:0,top,zIndex:40,background:"var(--ahq-ink)"}}>
      <div style={{position:"absolute",inset:0,display:"grid",placeItems:"center"}} aria-hidden="true">
        <div style={{textAlign:"center"}}>
          <div className="mx-auto mb-3 h-5 w-5 animate-spin rounded-full border-2 border-amber border-t-transparent" />
          <p className="font-mono text-[11px] uppercase tracking-[.22em] text-muted">Connecting to the Lab</p>
        </div>
      </div>
      <iframe src="/lab/frame" title="AHQ Quant Lab" allow="fullscreen; clipboard-write"
        style={{position:"relative",display:"block",width:"100%",height:"100%",border:0}} />
      <LabAlertsButton/>
    </div>
  );
  return (
    <>
      <style>{`html.ahq-lab-full,html.ahq-lab-full body{overflow:hidden;height:100%}html.ahq-lab-full footer.ahq-site-footer{display:none}`}</style>
      {host?createPortal(frame,host):null}
    </>
  );
}
