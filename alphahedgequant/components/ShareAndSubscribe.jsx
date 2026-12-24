"use client";
// Share a page (WhatsApp, X, LinkedIn, Telegram, copy, or the phone's share sheet) and subscribe to AHQ calendar feeds.
import {useEffect,useState} from "react";

const GOLD="var(--ipo-gold,#d7b477)",LINE="rgba(119,136,160,.32)",MUTED="var(--ipo-muted,#a5a9b4)";
const btn={display:"inline-flex",alignItems:"center",gap:7,padding:"7px 12px",borderRadius:8,border:`1px solid ${LINE}`,background:"transparent",color:"inherit",fontSize:13,lineHeight:1,textDecoration:"none",cursor:"pointer"};
const ico={width:15,height:15,flex:"none"};

const I={
 share:<svg viewBox="0 0 24 24" style={ico} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>,
 wa:<svg viewBox="0 0 24 24" style={ico} fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7a2.8 2.8 0 0 0 1.8-1.3 2.3 2.3 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3z"/></svg>,
 x:<svg viewBox="0 0 24 24" style={ico} fill="currentColor" aria-hidden="true"><path d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.8-6.3L5.5 21H2.4l7.3-8.3L2 3h6.4l4.4 5.8L17.8 3zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5z"/></svg>,
 li:<svg viewBox="0 0 24 24" style={ico} fill="currentColor" aria-hidden="true"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.5h4V21H3V9.5zm7 0h3.8v1.6h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.6 4.8 6.1V21h-4v-5.1c0-1.2 0-2.8-1.7-2.8s-2 1.3-2 2.7V21h-4V9.5z"/></svg>,
 tg:<svg viewBox="0 0 24 24" style={ico} fill="currentColor" aria-hidden="true"><path d="M21.9 4.6 18.7 19.7c-.2 1-.9 1.3-1.7.8l-4.8-3.5-2.3 2.2c-.3.3-.5.5-1 .5l.3-4.9 8.9-8c.4-.3-.1-.5-.6-.2L6.5 13.5 1.8 12c-1-.3-1-1 .2-1.5L20.6 3.4c.9-.3 1.6.2 1.3 1.2z"/></svg>,
 link:<svg viewBox="0 0 24 24" style={ico} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>,
 cal:<svg viewBox="0 0 24 24" style={ico} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>,
};

function useCopied(){const [c,setC]=useState(false);useEffect(()=>{if(!c)return;const t=setTimeout(()=>setC(false),1800);return()=>clearTimeout(t);},[c]);return [c,setC];}
async function copy(text,setC){try{await navigator.clipboard.writeText(text);setC(true);}catch{window.prompt("Copy this link",text);}}

/** url: absolute page URL; text: the sentence that goes with it (the key fact, not a slogan). */
export function ShareBar({url,text,label="Share"}){
 const [canNative,setNative]=useState(false);const [copied,setCopied]=useCopied();
 useEffect(()=>{setNative(typeof navigator!=="undefined"&&typeof navigator.share==="function"&&window.matchMedia("(pointer:coarse)").matches);},[]);
 const u=encodeURIComponent(url),t=encodeURIComponent(text);
 const links=[["WhatsApp",I.wa,`https://wa.me/?text=${encodeURIComponent(text+" "+url)}`],["X",I.x,`https://twitter.com/intent/tweet?text=${t}&url=${u}`],["LinkedIn",I.li,`https://www.linkedin.com/sharing/share-offsite/?url=${u}`],["Telegram",I.tg,`https://t.me/share/url?url=${u}&text=${t}`]];
 return <div role="group" aria-label={label} style={{display:"flex",flexWrap:"wrap",alignItems:"center",gap:8,margin:"14px 0"}}>
  <span style={{fontSize:12,color:MUTED,marginRight:2}}>{label}</span>
  {canNative&&<button type="button" data-ahq-event="page_shared" style={{...btn,color:GOLD,borderColor:GOLD}} onClick={()=>navigator.share({title:text,text,url}).catch(()=>{})}>{I.share}Share</button>}
  {links.map(([n,i,h])=><a key={n} href={h} target="_blank" rel="noopener noreferrer" data-ahq-event="page_shared" style={btn} aria-label={`Share on ${n}`}>{i}<span>{n}</span></a>)}
  <button type="button" data-ahq-event="page_shared" style={btn} onClick={()=>copy(url,setCopied)} aria-live="polite">{I.link}{copied?"Link copied":"Copy link"}</button>
 </div>;
}

const FEEDS={ipo:"/api/calendar/ipo.ics",competitions:"/api/calendar/competitions.ics"};
/** Subscribe once; new dates then appear in the user's calendar automatically, each linking back here. */
export function CalendarSubscribe({feed="ipo",title,note}){
 const [copied,setCopied]=useCopied();
 const host="www.alphahedgequant.com",path=FEEDS[feed]||FEEDS.ipo;
 const https=`https://${host}${path}`,webcal=`webcal://${host}${path}`;
 return <div style={{display:"flex",flexWrap:"wrap",alignItems:"center",gap:8,margin:"16px 0"}}>
  <span style={{display:"inline-flex",alignItems:"center",gap:7,fontSize:13,color:GOLD}}>{I.cal}{title||"Get these dates in your calendar"}</span>
  <a href={`https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`} target="_blank" rel="noopener noreferrer" style={btn}>Google Calendar</a>
  <a href={webcal} style={btn}>Apple / Outlook</a>
  <button type="button" style={btn} onClick={()=>copy(https,setCopied)}>{I.link}{copied?"Feed link copied":"Copy feed link"}</button>
  {note&&<span style={{fontSize:12,color:MUTED,flexBasis:"100%"}}>{note}</span>}
 </div>;
}
