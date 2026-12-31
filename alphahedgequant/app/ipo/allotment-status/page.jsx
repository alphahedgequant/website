// IPO allotment status: which issues are being allotted, on what day, by which registrar, the chance of getting shares and
// where to check. We link to the registrar and the exchanges; we never ask for a PAN or application number.
import "../ipo-intro.css";
import {storedIpos} from "@/lib/ipoSnapshotServer.mjs";
import {allNseSubs} from "@/lib/ipoDemandServer.mjs";
import {subsFromNse} from "@/lib/ipoDemand.mjs";
import {premiumModel,expectedPremium} from "@/lib/ipoPremiumServer.mjs";
import {allotmentOdds} from "@/lib/ipoInsights.mjs";
import {istToday} from "@/lib/ipoToday.mjs";
import {allotmentGroups,registrarInfo,REGISTRAR_LIST,NSE_CHECK,BSE_CHECK} from "@/lib/ipoAllotment.mjs";
import {ShareBar,CalendarSubscribe} from "@/components/ShareAndSubscribe";
import AppInstall from "@/components/AppInstall";

export const revalidate=600;
const BASE="https://www.alphahedgequant.com",URL_=BASE+"/ipo/allotment-status";
const d3=d=>d?new Date(d+"T00:00:00Z").toLocaleDateString("en-IN",{weekday:"short",day:"numeric",month:"short",timeZone:"UTC"}):"—";
const dLong=d=>new Date(d+"T00:00:00Z").toLocaleDateString("en-IN",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
const short=n=>String(n||"").replace(/\s+(limited|ltd\.?)$/i,"");
const sp=x=>(x>0?"+":"")+(Math.round(x*10)/10)+"%";

async function load(){
 const today=istToday();
 try{
  const [idx,nse,pm]=await Promise.all([storedIpos(),allNseSubs(),premiumModel()]);
  const rows=[...idx.values()].map(x=>{
   const e=x.symbol?nse[x.symbol]:null;
   return {...x,reg:registrarInfo(x.issue?.registrar),odds:e?allotmentOdds(x,e.subs).find(o=>o.category==="Retail")||null:null,
    premium:expectedPremium(pm,x,e?subsFromNse(e.subs).qib:null)};
  });
  return {today,g:allotmentGroups(rows,today)};
 }catch{return {today,g:allotmentGroups([],today)};}
}
const FAQ=[
 ["When is IPO allotment announced?","Under SEBI's three-day listing timeline, allotment is finalised on the first working day after bidding closes. Registrars usually publish it in the evening. Money for shares you did not get is released on the next working day, and trading starts the day after that."],
 ["How do I check my IPO allotment status?","Open the registrar's page for the issue, pick the company, and enter your PAN, application number or demat (DP and client) ID. You can also check on the NSE or BSE website. Your broker's app shows it too, often a little later."],
 ["What are my chances of getting an IPO allotment?","In an oversubscribed mainboard issue, retail investors get one lot by lottery. If every applicant bid for one lot, the chance is about 1 divided by the retail times-subscribed: 5× means about 1 in 5. Some people bid for more lots, so the real chance is usually a little better."],
 ["Does applying for more lots improve my retail chances?","No, not when the retail portion is oversubscribed. Each valid retail application counts once in the lottery, whatever its size."],
 ["Why does the page say no record found?","The registrar may not have uploaded the result yet, or a detail does not match your application. Try again later in the evening, or use your application number."],
 ["Does AlphaHedgeQuant ask for my PAN?","No. We only link to the registrar and the exchanges. Do not type your PAN into any page that is not theirs or your broker's."],
];
export async function generateMetadata(){
 const {today,g}=await load();
 const names=[...g.today,...g.done].slice(0,3).map(x=>short(x.name)).join(", ");
 const title=`IPO Allotment Status (${dLong(today)})${names?": "+names:": Dates, Registrar Links & Chances"} | AlphaHedgeQuant`;
 const description=`${g.today.length?`Allotment today: ${g.today.map(x=>short(x.name)).join(", ")}. `:""}Allotment dates, official registrar links, NSE and BSE checks, retail chances and listing dates for every current Indian IPO.`;
 return {title,description,alternates:{canonical:"/ipo/allotment-status"},robots:{index:true,follow:true},openGraph:{title,description,url:URL_,type:"website"},twitter:{card:"summary_large_image",title,description}};
}
const cell={padding:"12px 12px",borderBottom:"1px solid var(--ipo-line)",fontSize:14,textAlign:"left",verticalAlign:"top"};
const head={...cell,color:"var(--ipo-muted)",fontWeight:500,fontSize:12};
const gold={color:"var(--ipo-gold)"},mute={color:"var(--ipo-muted)"};
const Ext=({href,children})=><a href={href} target="_blank" rel="noopener noreferrer" style={gold}>{children}</a>;
function Block({title,intro,rows}){
 if(!rows.length)return null;
 return <section style={{margin:"28px 0"}}>
  <h2 style={{fontSize:20,margin:"0 0 6px"}}>{title} <span style={{...mute,fontSize:14,fontWeight:400}}>({rows.length})</span></h2>
  {intro?<p style={{...mute,fontSize:14,margin:"0 0 10px",lineHeight:1.6}}>{intro}</p>:null}
  <div style={{overflowX:"auto",background:"var(--ipo-panel)",border:"1px solid var(--ipo-line)",borderRadius:10}}><table style={{width:"100%",borderCollapse:"collapse",minWidth:680}}>
   <thead><tr>{["IPO","Expected allotment","Where to check","Retail chance (one lot)","Lists"].map(c=><th key={c} scope="col" style={head}>{c}</th>)}</tr></thead>
   <tbody>{rows.map(x=><tr key={x.id}>
    <th scope="row" style={cell}><a href={"/ipo/"+encodeURIComponent(x.id)} style={{color:"var(--ipo-text)",fontWeight:600}}>{x.name}</a><br/><small style={mute}>{x.segment}{x.premium?` · our estimate ${sp(x.premium.pct)}`:""}</small></th>
    <td style={cell}>{d3(x.allotment)}</td>
    <td style={cell}>{x.reg?x.reg.url?<Ext href={x.reg.url}>{x.reg.name}</Ext>:x.reg.name:<span style={mute}>Registrar not confirmed yet</span>}<br/><small>{x.symbol?<><Ext href={NSE_CHECK}>NSE</Ext>{x.segment==="Mainboard"?" · ":""}</>:null}{x.segment==="Mainboard"||!x.symbol?<Ext href={BSE_CHECK}>BSE</Ext>:null}</small></td>
    <td style={cell}>{x.odds?x.odds.full?"Every valid application":<><strong>{x.odds.oneIn?`About 1 in ${x.odds.oneIn}`:`About ${Math.round(x.odds.chancePct)}%`}</strong><br/><small style={mute}>Retail {x.odds.timesSub.toLocaleString("en-IN",{maximumFractionDigits:2})}×</small></>:<small style={mute}>{x.segment==="SME"?"No category data for SME":"Not available"}</small>}</td>
    <td style={cell}>{d3(x.listingDate)}</td>
   </tr>)}</tbody>
  </table></div>
 </section>;
}
export default async function AllotmentStatus(){
 const {today,g}=await load();
 const n=g.today.length+g.done.length+g.next.length;
 const ld=[{"@context":"https://schema.org","@type":"FAQPage",url:URL_,mainEntity:FAQ.map(([q,a])=>({"@type":"Question",name:q,acceptedAnswer:{"@type":"Answer",text:a}}))},
  {"@context":"https://schema.org","@type":"WebPage",name:"IPO allotment status",url:URL_,dateModified:new Date().toISOString(),isAccessibleForFree:true,publisher:{"@type":"Organization",name:"AlphaHedgeQuant",url:BASE}}];
 return <main className="ahq-ipo-page"><div style={{maxWidth:1100,margin:"0 auto",padding:"40px 20px 64px",color:"var(--ipo-text)"}}>
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(ld).replace(/</g,"\\u003c")}}/>
  <p style={{...gold,fontSize:13,margin:0}}><a href="/ipo" style={gold}>IPO Intelligence</a> / Allotment status</p>
  <h1 style={{fontSize:34,margin:"8px 0 6px",lineHeight:1.15}}>IPO allotment status</h1>
  <p style={{fontSize:16,lineHeight:1.6,margin:"0 0 6px"}}>{g.today.length?`Allotment is expected today, ${dLong(today)}, for ${g.today.map(x=>short(x.name)).join(", ")}.`:g.done.length?`Allotment is done for ${g.done.map(x=>short(x.name)).join(", ")}; ${g.done.length===1?"it has":"they have"} not listed yet.`:"No Indian IPO is waiting for allotment today."}</p>
  <p style={{...mute,fontSize:13,margin:"0 0 14px"}}>Check your result on the registrar's or exchange's own site. We never ask for your PAN or application number.</p>
  <ShareBar url={URL_} text={g.today.length?`IPO allotment today: ${g.today.map(x=>short(x.name)).join(", ")}. Registrar links and chances:`:"IPO allotment dates, registrar links and chances:"}/>
  <AppInstall/>
  <Block title="Allotment today" intro="Usually published by the registrar in the evening." rows={g.today}/>
  <Block title="Allotted, waiting to list" intro="Results should be out. Blocked money for shares you did not get is released on the working day after allotment." rows={g.done}/>
  <Block title="Allotment coming up" intro="Bidding is still open. The chance moves with each subscription update." rows={g.next}/>
  {!n?<p style={{fontSize:14}}>New issues appear here as soon as bidding opens. <a href="/ipo/today" style={gold}>See IPOs today</a></p>:null}
  <section style={{margin:"32px 0"}}><h2 style={{fontSize:20,margin:"0 0 8px"}}>Registrar pages</h2>
   <ul style={{listStyle:"none",padding:0,margin:0,display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(240px,1fr))",gap:"8px 18px",fontSize:14}}>{REGISTRAR_LIST.map(r=><li key={r.name}><Ext href={r.url}>{r.name}</Ext></li>)}</ul></section>
  <section style={{margin:"32px 0"}}><h2 style={{fontSize:20,margin:"0 0 8px"}}>Questions about allotment</h2>
   {FAQ.map(([q,a])=><div key={q} style={{marginBottom:14}}><h3 style={{fontSize:15,margin:"0 0 4px"}}>{q}</h3><p style={{...mute,fontSize:14,lineHeight:1.6,margin:0,maxWidth:760}}>{a}</p></div>)}</section>
  <CalendarSubscribe feed="ipo"/>
  <p style={{...mute,fontSize:12,lineHeight:1.6,marginTop:20}}>Allotment dates are the first working day after bidding closes, and can move if the registrar needs more time. For information only, not advice. <a href="/ipo/today" style={gold}>IPOs today</a> · <a href="/ipo" style={gold}>All IPOs</a></p>
 </div></main>;
}
