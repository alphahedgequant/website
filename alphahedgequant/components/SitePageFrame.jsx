"use client";
import {usePathname} from "next/navigation";
import {useEffect,useRef} from "react";
import RouteField from "./RouteField";

const CARDS=".card,.glass,.rl-card,article[class*=rounded],a[class*=rounded-xl],div[class*=rounded-xl][class*=border]";

export default function SitePageFrame({children}){
 const path=usePathname();
 const ref=useRef(null);
 // Entrances: headings sharpen into place, cards rise one after another. Only content that is already on the page is
 // hidden first, and only below the first screen, so nothing that loads later can stay invisible.
 useEffect(()=>{
  const page=ref.current;
  if(!page||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const own=el=>!el.closest(".premium-page,.tm-root,[data-no-motion]");
  const targets=[...page.querySelectorAll("h2,section > p:first-child,"+CARDS)].filter(el=>own(el)&&!el.parentElement.closest(".ahq-scroll-entry")&&el.getBoundingClientRect().top>window.innerHeight*.82);
  const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add("ahq-in-view");observer.unobserve(entry.target);setTimeout(()=>entry.target.classList.remove("ahq-scroll-entry","ahq-in-view"),1300)}}),{threshold:.04,rootMargin:"0px 0px -20px 0px"});
  targets.forEach(el=>{const i=[...el.parentElement.children].indexOf(el);el.style.setProperty("--fx-i",String(Math.min(5,i%6)));el.classList.add("ahq-scroll-entry");observer.observe(el)});
  return()=>{observer.disconnect();targets.forEach(el=>el.classList.remove("ahq-scroll-entry"))};
 },[path]);
 // A soft light follows the pointer across cards (mouse only).
 useEffect(()=>{
  if(!window.matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches)return;
  let lit=null,raf=0;
  const move=e=>{if(raf)return;raf=requestAnimationFrame(()=>{raf=0;
   const el=e.target.closest?.(CARDS);
   if(lit&&lit!==el)lit.classList.remove("fx-lit");
   lit=el&&ref.current?.contains(el)?el:null;
   if(!lit)return;
   const r=lit.getBoundingClientRect();lit.style.setProperty("--mx",(e.clientX-r.left)+"px");lit.style.setProperty("--my",(e.clientY-r.top)+"px");lit.classList.add("fx-lit");
  });};
  document.addEventListener("pointermove",move,{passive:true});
  return()=>{cancelAnimationFrame(raf);document.removeEventListener("pointermove",move)};
 },[]);
 const editorial=path==="/"||path==="/about";
 return <div className="ahq-shell">
  <RouteField path={path}/>
  <div ref={ref} key={path} data-ahq-page={editorial?"editorial":"product"} className={editorial?"ahq-page-editorial":"ahq-page-product"}>
   <div className="ahq-page-body">{children}</div>
  </div>
 </div>;
}
