"use client";
// Phone navigation, like an app's tab bar. Slides away while scrolling down or typing, and comes back on scroll up.
// Not shown over the full-screen tools, which need the whole screen.
import Link from "next/link";
import {usePathname} from "next/navigation";
import {useEffect,useState} from "react";

const I={
 home:<path d="M4 11.2 12 4.5l8 6.7V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"/>,
 markets:<><circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c2.6 2.3 3.8 5 3.8 8s-1.2 5.7-3.8 8c-2.6-2.3-3.8-5-3.8-8S9.400 6.300 12 4z"/></>,
 ipo:<path d="M5 20v-5M10 20V10M15 20v-7M20 20V5"/>,
 options:<path d="M3.500 6.500C7 17 17 17 20.500 6.500M12 14.300V20"/>,
 menu:<path d="M5 8h14M5 12h14M5 16h9"/>,
};
const TABS=[["/","Home","home"],["/markets","Markets","markets"],["/ipo","IPOs","ipo"],["/options","Options","options"]];
const Icon=({k})=><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{I[k]}</svg>;

export default function MobileDock(){
 const path=usePathname()||"/";
 const [away,setAway]=useState(false),[typing,setTyping]=useState(false),[menu,setMenu]=useState(false);
 useEffect(()=>{setAway(false)},[path]);
 useEffect(()=>{
  let y=window.scrollY;
  const scroll=()=>{const n=window.scrollY,end=n+window.innerHeight>document.documentElement.scrollHeight-60;if(Math.abs(n-y)<8)return;setAway(n>y&&n>160&&!end);y=n;};
  const focus=e=>setTyping(e.type==="focusin"&&/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
  const state=e=>setMenu(Boolean(e.detail));
  window.addEventListener("scroll",scroll,{passive:true});document.addEventListener("focusin",focus);document.addEventListener("focusout",focus);window.addEventListener("ahq-menu-state",state);
  return()=>{window.removeEventListener("scroll",scroll);document.removeEventListener("focusin",focus);document.removeEventListener("focusout",focus);window.removeEventListener("ahq-menu-state",state)};
 },[]);
 if(/^\/(terminal|lab\/app|admin|sign-in|sign-up)(\/|$)/.test(path))return null;
 const on=TABS.findIndex(([h])=>h==="/"?path==="/":path===h||path.startsWith(h+"/")),cur=menu?4:on;
 return <nav className={"ahq-dock lg:hidden"+((away||typing)&&!menu?" is-away":"")} aria-label="Quick navigation" style={{"--at":cur}}>
  {cur>=0&&<i aria-hidden="true"/>}
  {TABS.map(([h,l,k],i)=><Link key={h} href={h} aria-current={on===i?"page":undefined} className={cur===i?"on":""}><Icon k={k}/><span>{l}</span></Link>)}
  <button type="button" aria-expanded={menu} aria-controls="ahq-mobile-navigation" className={menu?"on":""} onClick={()=>window.dispatchEvent(new Event("ahq-menu-toggle"))}><Icon k="menu"/><span>Menu</span></button>
 </nav>;
}
