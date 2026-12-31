// IPO today: a dated daily page for the Indian IPO market — issues closing, opening and listing today, with our own
// figures (AHQ Expected Premium, AHQ demand score). Rebuilt every 10 minutes from the stored NSE-checked records.
import "../ipo-intro.css";
import {storedIpos} from "@/lib/ipoSnapshotServer.mjs";
import {allNseSubs,demandFor} from "@/lib/ipoDemandServer.mjs";
import {subsFromNse} from "@/lib/ipoDemand.mjs";
import {premiumModel,premiumModelBefore,expectedPremium} from "@/lib/ipoPremiumServer.mjs";
import {todayGroups,todayHeadline,istToday} from "@/lib/ipoToday.mjs";
import {ShareBar,CalendarSubscribe} from "@/components/ShareAndSubscribe";
import AppInstall from "@/components/AppInstall";

export const revalidate=600;
const BASE="https://www.alphahedgequant.com";
const longDay=d=>new Date(d+"T00:00:00Z").toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
const shortDay=d=>d?new Date(d+"T00:00:00Z").toLocaleDateString("en-IN",{day:"numeric",month:"short",timeZone:"UTC"}):"—";
const rs=x=>typeof x==="number"&&Number.isFinite(x)?"₹"+x.toLocaleString("en-IN",{maximumFractionDigits:2}):"—";
const sp=x=>typeof x==="number"&&Number.isFinite(x)?(x>0?"+":"")+(Math.round(x*10)/10)+"%":"—";

async function load(){
 const today=istToday();
 try{
  const [idx,nse,pm,before]=await Promise.all([storedIpos(),allNseSubs(),premiumModel(),premiumModelBefore(today)]);
  const all=[...idx.values()].map(x=>{
   const e=x.symbol?nse[x.symbol]:null;
   // On listing day the estimate stays visible next to the actual price, from the model as it stood before today.
   const debut=x.listingDate===today&&x.status==="listed";
   return {...x,ahqDemand:demandFor(x,nse),ahqPremium:expectedPremium(debut?before:pm,debut?{...x,status:"closed"}:x,e?subsFromNse(e.subs).qib:null)};
  });
  return {today,g:todayGroups(all,today),model:pm};
 }catch{return {today,g:todayGroups([],today),model:null};}
}

export async function generateMetadata(){
 const {today,g}=await load();
 const head=todayHeadline(g);
 const title=`IPO Today (${shortDay(today)} ${today.slice(0,4)}): ${head.charAt(0).toUpperCase()+head.slice(1)} | AlphaHedgeQuant`;
 const names=[...g.closingToday,...g.listingToday,...g.openingToday].slice(0,4).map(x=>x.name.replace(/\s+Limited$/i,"")).join(", ");
 const description=`Indian IPOs on ${longDay(today)}: ${head}${names?` (${names})`:""}. Our own expected listing premium and demand score from NSE subscription, dates and links for every issue. Updated through the day.`;
 return {title,description,alternates:{canonical:"/ipo/today"},robots:{index:true,follow:true},
  openGraph:{title,description,url:BASE+"/ipo/today",type:"website"},twitter:{card:"summary_large_image",title,description}};
}

// Why a figure is missing, in plain words.
const trust=x=>/\b(invit|reit)\b/i.test(x.name||"");
const noPremium=x=>x.segment!=="Mainboard"?"No estimate for SME":trust(x)?"No estimate for trusts":x.status==="open"?"After QIB bids":"Not available";
const noDemand=x=>!x.symbol?"BSE-only issue: no bid data from NSE":x.status==="open"?"No bids yet":"Not available";
function Row({x,show}){
 const p=x.ahqPremium,d=x.ahqDemand;
 return <tr>
  <th scope="row" style={cell}><a href={"/ipo/"+encodeURIComponent(x.id)} style={{color:"var(--ipo-text)",fontWeight:600}}>{x.name}</a><br/><small style={{color:"var(--ipo-muted)"}}>{x.segment}{x.priceBand?" · "+x.priceBand:""}</small></th>
  {show==="listed"?<>
   <td style={cell}>{rs(x.listingPrice)}</td>
   <td style={cell}>{sp(x.listingGain)}</td>
  </>:<>
   {show==="debut"?<td style={cell}>{typeof x.listingPrice==="number"?<><strong>{rs(x.listingPrice)}</strong><br/><small style={{color:x.listingGain<0?"var(--ipo-negative)":"var(--ipo-gold)"}}>{sp(x.listingGain)}</small></>:<small style={{color:"var(--ipo-muted)"}}>Not in yet</small>}</td>:null}
   <td style={cell}>{p?<><strong style={{color:p.pct<0?"var(--ipo-negative)":"var(--ipo-gold)"}}>{sp(p.pct)}</strong><br/><small style={{color:"var(--ipo-muted)"}}>{rs(p.price)} · likely {sp(p.lowPct)} to {sp(p.highPct)}</small></>:<small style={{color:"var(--ipo-muted)"}}>{noPremium(x)}</small>}</td>
   <td style={cell}>{d?<>{d.score}/100 · {d.label}</>:<small style={{color:"var(--ipo-muted)"}}>{noDemand(x)}</small>}</td>
  </>}
  <td style={cell}>{show==="upcoming"?`Opens ${shortDay(x.open)}, closes ${shortDay(x.close)}`:show==="listed"?`Listed ${shortDay(x.listingDate)}`:x.listingDate?`Lists ${shortDay(x.listingDate)}`:x.close?`Closes ${shortDay(x.close)}`:"—"}</td>
 </tr>;
}
const cell={padding:"10px 12px",borderBottom:"1px solid var(--ipo-line)",fontSize:14,textAlign:"left",verticalAlign:"top"};
const head={...cell,color:"var(--ipo-muted)",fontWeight:500,fontSize:12};
function Block({title,intro,rows,show}){
 if(!rows.length)return null;
 const cols=show==="listed"?["IPO","Listing price","Listing gain","When"]:show==="debut"?["IPO","Listed at","AHQ Expected Premium (before listing)","AHQ demand score","When"]:["IPO","AHQ Expected Premium","AHQ demand score","When"];
 return <section style={{margin:"28px 0"}}>
  <h2 style={{fontSize:20,margin:"0 0 6px"}}>{title} <span style={{color:"var(--ipo-muted)",fontSize:14,fontWeight:400}}>({rows.length})</span></h2>
  {intro?<p style={{color:"var(--ipo-muted)",fontSize:14,margin:"0 0 10px",lineHeight:1.6}}>{intro}</p>:null}
  <div style={{overflowX:"auto",background:"var(--ipo-panel)",border:"1px solid var(--ipo-line)",borderRadius:10}}><table style={{width:"100%",borderCollapse:"collapse",minWidth:620}}>
   <thead><tr>{cols.map(c=><th key={c} scope="col" style={head}>{c}</th>)}</tr></thead>
   <tbody>{rows.map(x=><Row key={x.id} x={x} show={show}/>)}</tbody>
  </table></div>
 </section>;
}

export default async function IpoToday(){
 const {today,g,model}=await load();
 const stamp=new Date().toLocaleString("en-IN",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",timeZone:"Asia/Kolkata"});
 const lead=g.closingToday.filter(x=>x.ahqPremium).sort((a,b)=>b.ahqPremium.pct-a.ahqPremium.pct)[0];
 const items=[...g.closingToday,...g.openingToday,...g.listingToday,...g.open].slice(0,20);
 const ld={"@context":"https://schema.org","@type":"WebPage",name:`Indian IPOs today, ${longDay(today)}`,url:BASE+"/ipo/today",dateModified:new Date().toISOString(),isAccessibleForFree:true,
  publisher:{"@type":"Organization",name:"AlphaHedgeQuant",url:BASE},
  mainEntity:{"@type":"ItemList",itemListElement:items.map((x,i)=>({"@type":"ListItem",position:i+1,url:BASE+"/ipo/"+encodeURIComponent(x.id),name:x.name}))}};
 return <main className="ahq-ipo-page"><div style={{maxWidth:1100,margin:"0 auto",padding:"40px 20px 64px",color:"var(--ipo-text)"}}>
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(ld).replace(/</g,"\\u003c")}}/>
  <p style={{color:"var(--ipo-gold)",fontSize:13,margin:0}}><a href="/ipo" style={{color:"var(--ipo-gold)"}}>IPO Intelligence</a> / Today</p>
  <h1 style={{fontSize:34,margin:"8px 0 6px",lineHeight:1.15}}>IPOs today: {longDay(today)}</h1>
  <p style={{fontSize:16,lineHeight:1.6,margin:"0 0 6px"}}>{todayHeadline(g).charAt(0).toUpperCase()+todayHeadline(g).slice(1)}.{lead?` Highest expected premium among issues closing today: ${lead.name} at ${sp(lead.ahqPremium.pct)}.`:""}</p>
  <p style={{color:"var(--ipo-muted)",fontSize:13,margin:"0 0 14px"}}>Updated {stamp} IST from NSE-checked issue data. Premium and demand figures are our own calculations from subscription on NSE and BSE combined, with no grey-market input.</p>
  <ShareBar url={BASE+"/ipo/today"} text={`Indian IPOs today (${shortDay(today)}): ${todayHeadline(g)}`}/>
  <AppInstall/>
  <Block title="Last day to apply" intro="Bidding closes today. Institutions usually bid on the last day, so the expected premium firms up through the day." rows={g.closingToday}/>
  <Block title="Opening today" rows={g.openingToday}/>
  <Block title="Listing today" intro="Shares start trading today, usually at 10 am. The opening price appears next to our estimate from before listing." rows={g.listingToday} show="debut"/>
  <Block title="Allotment today" intro={<>Usually published by the registrar in the evening. <a href="/ipo/allotment-status" style={{color:"var(--ipo-gold)"}}>Registrar links and your chances</a></>} rows={g.allotmentToday}/>
  <Block title="Open for bidding" rows={g.open}/>
  <Block title="Listed in the last session" rows={g.listedYesterday} show="listed"/>
  <Block title="Listing this week" rows={g.nextListings}/>
  <Block title="Opening in the next 7 days" rows={g.comingWeek} show="upcoming"/>
  {model?<p style={{color:"var(--ipo-muted)",fontSize:12,lineHeight:1.6,marginTop:24}}>AHQ Expected Premium: our estimate from QIB subscription (NSE and BSE combined), fitted on {model.n} past mainboard listings. Average miss on IPOs it had not seen: {model.mae} percentage points (a plain guess missed by {model.naiveMae}). An estimate, not a guarantee or advice.</p>:null}
  <CalendarSubscribe feed="ipo"/>
  <p style={{fontSize:14,marginTop:20}}><a href="/ipo" style={{color:"var(--ipo-gold)"}}>All IPOs, the expected premium chart and listing results</a></p>
 </div></main>;
}
