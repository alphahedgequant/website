// Share preview images (1200×630) for WhatsApp, X, LinkedIn and Telegram: one design for the whole site.
// Fonts: Manrope (SIL Open Font License) from assets/og-fonts. The ₹ sign is only in the latin-ext files, which are
// registered under a second family name so the renderer falls back to them glyph by glyph.
import {ImageResponse} from "next/og";
import {readFile} from "node:fs/promises";
import {join} from "node:path";

export const OG_SIZE={width:1200,height:630};
let fontsP=null;
function fonts(){
 if(!fontsP){
  const f=n=>readFile(join(process.cwd(),"assets/og-fonts",n));
  fontsP=Promise.all([f("manrope-latin-500-normal.woff"),f("manrope-latin-ext-500-normal.woff"),f("manrope-latin-800-normal.woff"),f("manrope-latin-ext-800-normal.woff")])
   .then(([a,b,c,d])=>[{name:"Manrope",data:a,weight:500},{name:"Manrope",data:c,weight:800},{name:"ManropeExt",data:b,weight:500},{name:"ManropeExt",data:d,weight:800}])
   .catch(e=>{fontsP=null;throw e;});
 }
 return fontsP;
}

const NAVY="#0e141f",PANEL="#151d2b",GOLD="#d7b477",TEXT="#f2efe9",MUTED="#9aa3b2",LINE="#2a3446";

/**
 * kicker: small label above the title ("INDIAN IPO · SME"); title: the headline; facts: up to 4 [label, value];
 * badge: optional status pill; foot: short line at the bottom.
 */
export async function ogCard({kicker,title,facts=[],badge,foot}){
 const f=facts.filter(([,v])=>v).slice(0,4);
 const size=title.length>46?54:title.length>30?64:74;
 return new ImageResponse(
  <div style={{width:"100%",height:"100%",display:"flex",flexDirection:"column",background:NAVY,color:TEXT,fontFamily:"Manrope, ManropeExt",padding:"56px 64px",position:"relative"}}>
   <div style={{position:"absolute",top:0,left:0,right:0,height:8,background:GOLD,display:"flex"}}/>
   <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
    <div style={{display:"flex",fontSize:24,letterSpacing:4,color:GOLD,fontWeight:800}}>{kicker}</div>
    {badge?<div style={{display:"flex",fontSize:22,fontWeight:800,color:NAVY,background:GOLD,borderRadius:999,padding:"8px 20px"}}>{badge}</div>:null}
   </div>
   <div style={{display:"flex",fontSize:size,fontWeight:800,lineHeight:1.08,marginTop:30,maxWidth:1060}}>{title}</div>
   <div style={{display:"flex",flexWrap:"wrap",marginTop:"auto",gap:18}}>
    {f.map(([k,v])=><div key={k} style={{display:"flex",flexDirection:"column",background:PANEL,border:`2px solid ${LINE}`,borderRadius:16,padding:"16px 22px",minWidth:230}}>
     <div style={{display:"flex",fontSize:20,color:MUTED,fontWeight:500}}>{k}</div>
     <div style={{display:"flex",fontSize:34,fontWeight:800,marginTop:6}}>{v}</div>
    </div>)}
   </div>
   <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginTop:30,fontSize:22,color:MUTED}}>
    <div style={{display:"flex"}}>{foot||""}</div>
    <div style={{display:"flex",fontWeight:800,color:TEXT}}>Alpha<span style={{color:GOLD}}>Hedge</span>Quant</div>
   </div>
  </div>,
  {...OG_SIZE,fonts:await fonts(),headers:{"Cache-Control":"public, s-maxage=21600, stale-while-revalidate=86400"}}
 );
}
