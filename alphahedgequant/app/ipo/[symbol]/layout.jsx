import {verifiedIpoReference,IPO_REFERENCE_AS_OF} from "@/lib/ipoVerifiedEvents.mjs";
import {storedIpos} from "@/lib/ipoSnapshotServer.mjs";
import {ipoSeo,indexable,faqJsonLd} from "@/lib/ipoSeo.mjs";
import {ipoComparison,comparisonSentences} from "@/lib/ipoCompare.mjs";
import {ShareBar,CalendarSubscribe} from "@/components/ShareAndSubscribe";
import {after} from "next/server";
import {applicationSizes,allotmentOdds,aftermarketSentences,aftermarketPeers} from "@/lib/ipoInsights.mjs";
import {storedAftermarket,storedCategorySubs,ensureAftermarketFresh,aftermarketTargets} from "@/lib/ipoAftermarketFetch.mjs";
import {allNseSubs,demandFor,demandTrackRecord} from "@/lib/ipoDemandServer.mjs";
import {demandSentence,DEMAND_BANDS,subsFromNse} from "@/lib/ipoDemand.mjs";
import {registrarInfo,NSE_CHECK,BSE_CHECK} from "@/lib/ipoAllotment.mjs";
import {premiumModel,expectedPremium} from "@/lib/ipoPremiumServer.mjs";

async function lookup(slug){
 try{return (await storedIpos()).get(slug)||null;}catch{return null;}
}
async function lookupAll(slug){
 try{const m=await storedIpos();return {ipo:m.get(slug)||null,all:[...m.values()]};}catch{return {ipo:null,all:[]};}
}
export async function generateMetadata({params}){
 const {symbol}=await params;
 const slug=String(symbol||"");
 const verified=verifiedIpoReference(slug);
 const ipo=await lookup(slug);
 const seo=ipoSeo(ipo);
 const name=ipo?.name||verified?.name;
 const title=seo?seo.title+" | AlphaHedgeQuant":name?name+" IPO — Dates, Price Band, Expected Premium, Subscription & Listing | AlphaHedgeQuant":"IPO Issue Details — Dates, Expected Premium and Listing | AlphaHedgeQuant";
 const description=seo?seo.description:verified
  ?verified.name+" IPO overview: issuer-referenced bidding schedule, issue details, unofficial GMP observations, and actual listing information when available. Updated provider data is date-checked."
  :"Public Indian IPO issue details, price-band information, subscription, reported GMP and listing outcomes. Source dates and data limitations are shown.";
 const url="https://www.alphahedgequant.com/ipo/"+encodeURIComponent(slug);
 return {
   title,description,alternates:{canonical:"/ipo/"+encodeURIComponent(slug)},
   robots:{index:Boolean(verified)||indexable(ipo),follow:true},
   openGraph:{title,description,url,type:"website"},
   other:verified?{"source-reviewed-on":IPO_REFERENCE_AS_OF}:{}
 };
}
const num=x=>typeof x==="number"&&Number.isFinite(x)?x:null;
const rs=x=>num(x)===null?null:"₹"+x.toLocaleString("en-IN",{maximumFractionDigits:2});
const pct=x=>num(x)===null?null:(x>0?"+":"")+x.toFixed(2).replace(/\.?0+$/,"")+"%";
const day=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}/.test(d)?new Date(d.slice(0,10)+"T00:00:00Z").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}):null;
const STAGE={open:"Open for bidding",upcoming:"Upcoming",closed:"Bidding closed, awaiting listing",listed:"Listed",pipeline:"Awaiting dates",other:"Status unconfirmed"};

// Server-rendered facts, so the page has its content in the first HTML response (search engines
// and slow connections) instead of only after the client fetch. Only values present in the record.
/** The sentence that travels with a shared link: the facts someone in a group chat wants. */
function shareText(ipo){
 const bits=[`${ipo.name} IPO`];
 if(ipo.priceBand)bits.push(`price band ${ipo.priceBand}`);
 if(day(ipo.open)&&day(ipo.close))bits.push(`bidding ${day(ipo.open)} to ${day(ipo.close)}`);
 if(ipo.status==="listed"&&pct(ipo.listingGain))bits.push(`listed ${pct(ipo.listingGain)} vs issue price`);
 return bits.join(", ")+". Dates, lot size, subscription and listing data:";
}
// Capture time in IST as "YYYY-MM-DDTHH:MM", comparable with the bidding close.
const istStamp=iso=>typeof iso==="string"&&iso&&Number.isFinite(Date.parse(iso))?new Date(Date.parse(iso)+19800000).toISOString().slice(0,16):null;
/** Everything the extra sections need; each part is null when its data is missing. */
async function insightsFor(ipo,all){
 const sizes=applicationSizes(ipo);
 let odds=null;
 if(ipo.segment==="Mainboard"&&ipo.symbol&&ipo.status!=="upcoming"){
  const cs=await storedCategorySubs(ipo.symbol).catch(()=>null);
  const at=istStamp(cs?.at);
  // Final only once bidding has ended (status no longer open, captured after 5 pm IST on the closing day);
  // while the issue is open the figures are shown as live.
  const final=Boolean(ipo.status!=="open"&&at&&ipo.close&&at>=ipo.close+"T17:00");
  if(cs&&(final||ipo.status==="open")){const o=allotmentOdds(ipo,cs.subs);if(o.length)odds={rows:o,at:cs.at,final,combined:cs.subs.some(z=>/NSE \+ BSE/.test(z.category))};}
 }
 let am=null,peers=null;
 if(ipo.status==="listed"&&ipo.symbol){
  const st=await storedAftermarket().catch(()=>({map:{}}));
  am=st.map[ipo.symbol]||null;
  if(am)peers=aftermarketPeers(ipo,all,st.map);
 }
 let demand=null,track=null,premium=null,pmodel=null;
 if(ipo.status!=="upcoming"&&ipo.status!=="pipeline"){
  try{
   const nse=await allNseSubs();
   demand=demandFor(ipo,nse);
   pmodel=await premiumModel();
   const e=ipo.symbol?nse[ipo.symbol]:null;
   premium=expectedPremium(pmodel,ipo,e?subsFromNse(e.subs).qib:null);
  }catch{}
  if(demand){try{track=(await demandTrackRecord([...all].filter(x=>x.status==="listed")))[demand.segment];}catch{}}
 }
 return sizes||odds||am||demand||premium?{sizes,odds,after:am,peers,demand,track,premium,pmodel}:null;
}
function insightFaq(ipo,ins){
 const out=[];
 if(ins.after){const t=aftermarketSentences(ipo.name,ins.after);if(t.length)out.push([`How has ${ipo.name} traded since listing?`,t.join(" ")]);}
 if(ins.premium&&ins.pmodel)out.push([`What is the AHQ Expected Premium for the ${ipo.name} IPO?`,`Our estimate is ${ins.premium.pct>0?"+":""}${ins.premium.pct}% over the ₹${ipo.issuePrice.toLocaleString("en-IN")} issue price (about ₹${ins.premium.price.toLocaleString("en-IN")} per share), likely between ${ins.premium.lowPct}% and ${ins.premium.highPct}%. It is AlphaHedgeQuant's own calculation from QIB subscription (NSE and BSE combined), fitted on ${ins.pmodel.n} past mainboard listings, with no grey-market input. It is not a guarantee of the listing price.`]);
 if(ins.demand)out.push([`What is the AHQ demand score for the ${ipo.name} IPO?`,demandSentence(ipo.name,ins.demand)+" It is AlphaHedgeQuant's own calculation from NSE subscription figures, with no grey-market (GMP) input."]);
 const r=ins.sizes?.[0];
 if(r)out.push([`How much do you need to apply for the ${ipo.name} IPO?`,`A retail investor applies for 1 to ${r.maxLots} lots (${r.minShares.toLocaleString("en-IN")} to ${r.maxShares.toLocaleString("en-IN")} shares), that is ₹${r.minAmount.toLocaleString("en-IN")} to ₹${r.maxAmount.toLocaleString("en-IN")} at the upper price.`+(ins.sizes[1]?` Small NIIs (above ₹2 lakh) start at ${ins.sizes[1].minLots} lots (₹${ins.sizes[1].minAmount.toLocaleString("en-IN")}).`:"")]);
 const ro=ins.odds?.rows.find(x=>x.category==="Retail");
 if(ro&&ins.odds.final)out.push([`What are the chances of getting ${ipo.name} IPO shares?`,ro.full?`The retail portion was subscribed ${ro.timesSub}×, so every valid retail application should get shares.`:`The retail portion was subscribed ${ro.timesSub}×. If every retail applicant bid for one lot, roughly ${ro.oneIn?`1 in ${ro.oneIn}`:Math.round(ro.chancePct)+"%"} of applications would get shares; bids for more lots raise the figure without adding applicants, so the real odds per application are usually somewhat better.`]);
 return out;
}
function Spark({s}){
 const v=s.spark;if(!v||v.length<3)return null;
 const W=640,H=120,P=6;
 const lo=Math.min(...v,s.issuePrice),hi=Math.max(...v,s.issuePrice),span=hi-lo||1;
 const x=i=>P+(W-2*P)*i/(v.length-1),y=p=>H-P-(H-2*P)*(p-lo)/span;
 const d=v.map((p,i)=>(i?"L":"M")+x(i).toFixed(1)+" "+y(p).toFixed(1)).join(" ");
 return <figure style={{margin:"6px 0 14px"}}>
  <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Daily closing price since listing, with the issue price as a dashed line`} style={{width:"100%",height:"auto",display:"block",border:"1px solid var(--ipo-line,#2a3140)",borderRadius:8}}>
   <line x1={P} x2={W-P} y1={y(s.issuePrice)} y2={y(s.issuePrice)} stroke="var(--ipo-muted,#9aa3b2)" strokeDasharray="4 4" strokeWidth="1"/>
   <path d={d} fill="none" stroke="var(--ipo-gold,#c9a45c)" strokeWidth="2" strokeLinejoin="round"/>
  </svg>
  <figcaption style={{fontSize:12,color:"var(--ipo-muted,#9aa3b2)",marginTop:4}}>Daily closes from {day(s.listingDate)} to {day(s.lastDay)}. Dashed line: issue price ₹{s.issuePrice.toLocaleString("en-IN")}.</figcaption>
 </figure>;
}
function IpoInsights({ipo,ins}){
 if(!ins)return null;
 const cell={padding:"8px 10px",borderBottom:"1px solid var(--ipo-line,#2a3140)",fontSize:14,textAlign:"left",verticalAlign:"top"};
 const head={...cell,color:"var(--ipo-muted,#9aa3b2)",fontWeight:500};
 const inr=x=>"₹"+x.toLocaleString("en-IN",{maximumFractionDigits:0});
 const h2={fontSize:18,margin:"18px 0 8px"};
 const p={fontSize:14,lineHeight:1.7,margin:"0 0 10px"};
 const note={fontSize:12,color:"var(--ipo-muted,#9aa3b2)",lineHeight:1.6,margin:"0 0 10px"};
 const sp=x=>(x>0?"+":"")+x.toFixed(1).replace(/\.0$/,"")+"%";
 const {after:a,peers,sizes,odds,demand:dm,track}=ins;
 const bandText=DEMAND_BANDS.map(([min,l],i)=>i===0?`${l} ${min}+`:`${l} ${min}–${DEMAND_BANDS[i-1][0]-1}`).join(", ");
 const pr=ins.premium,pm=ins.pmodel;
 const sg=x=>(x>0?"+":"")+x+"%";
 return <>
  {pr&&pm?<><h2 style={h2}>AHQ Expected Premium: {sg(pr.pct)} (about ₹{pr.price.toLocaleString("en-IN")})</h2>
   <p style={p}>Our own estimate of where {ipo.name} may list, from how much institutions (QIBs) bid on NSE and BSE combined: {pr.qib.toLocaleString("en-IN",{maximumFractionDigits:2})}× subscribed. That points to a premium of {pr.premium>=0?"₹":"−₹"}{Math.abs(pr.premium).toLocaleString("en-IN",{maximumFractionDigits:2})} per share over the ₹{ipo.issuePrice.toLocaleString("en-IN")} issue price, with a likely range of {sg(pr.lowPct)} to {sg(pr.highPct)} (₹{pr.lowPrice.toLocaleString("en-IN")} to ₹{pr.highPrice.toLocaleString("en-IN")}).</p>
   {pr.weak?<p style={p}>QIB demand is below 10×. At that level past listings were mostly flat, and this estimate has been no better than a plain guess, so treat it as a weak signal.</p>:null}
   {ipo.status==="open"?<p style={p}>Bidding is still open. Institutions usually bid on the last day, so the estimate firms up at the close.</p>:null}
   <p style={note}>How it works: listing gain % = {pm.a} + {pm.b} × ln(1 + QIB times subscribed), a robust fit on {pm.n} past mainboard IPOs (listing price = first-session open on NSE). Tested on each past IPO with a fit that had not seen it, the average miss was {pm.mae} percentage points, against {pm.naiveMae} for a plain guess; {pm.inRangePct}% of listings fell inside the likely range. No grey-market (GMP) input. An estimate, not a guarantee or advice.</p></>:null}
  {dm?<><h2 style={h2}>AHQ demand score: {dm.score}/100 ({dm.label})</h2>
   <p style={p}>{demandSentence(ipo.name,dm)} {dm.final?"These are the final figures after bidding closed.":"Bidding is still open, so the score moves with each update."}</p>
   {dm.basis==="categories"?<div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",marginBottom:10,minWidth:420}}>
    <thead><tr><th scope="col" style={head}>Category</th><th scope="col" style={head}>Subscribed</th><th scope="col" style={head}>Points (0–100)</th><th scope="col" style={head}>Weight</th></tr></thead>
    <tbody>{dm.parts.map(r=><tr key={r.category}><th scope="row" style={{...cell,fontWeight:500}}>{r.category}</th><td style={cell}>{r.timesSub.toLocaleString("en-IN",{maximumFractionDigits:2})}×</td><td style={cell}>{r.points}</td><td style={cell}>{Math.round(r.weight*100)}%</td></tr>)}</tbody>
   </table></div>:null}
   {track&&track.length?<p style={p}>How past {dm.segment==="SME"?"SME":"mainboard"} IPOs did by score: {track.map(t=>`${t.label}: ${t.abovePct}% of ${t.count} listed above the issue price, median listing gain ${t.medianGain>0?"+":""}${t.medianGain}%`).join("; ")}.</p>:null}
   <p style={note}>Our own calculation, with no grey-market (GMP) input. Each category's times-subscribed is scored on a log scale ({dm.segment==="SME"?"QIB 20%, NII 45%, retail 35% for SME issues":"QIB 50%, NII 30%, retail 20% for mainboard issues"}), and an issue not fully subscribed scores at most 30. Bands: {bandText}. A demand reading, not a price forecast or advice.</p></>:null}
  {a?<><h2 style={h2}>{ipo.name} after listing</h2>
   {aftermarketSentences(ipo.name,a).map((t,i)=><p key={i} style={p}>{t}</p>)}
   <Spark s={a}/>
   {peers?<p style={p}>For context: of {peers.count} mainboard IPOs listed within {Math.round(peers.windowDays/30)} months of this one that we track, {peers.above} trade above their issue price at the latest close, and the median return since issue is {sp(peers.median)}. Holding periods differ, so newer listings have had less time to move.</p>:null}
   <p style={note}>Prices: {a.src==="NSE"?"NSE historical trade data":"NSE daily closes via Yahoo Finance"}, refreshed every few hours. Past performance does not indicate future returns.</p></>:null}
  {sizes?<><h2 style={h2}>How much you need to apply</h2>
   <p style={p}>Amounts at the upper price of ₹{ipo.issuePrice.toLocaleString("en-IN")} with a lot of {ipo.lotSize.toLocaleString("en-IN")} shares. Each investor category has its own bid limits under SEBI rules.</p>
   <div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",marginBottom:10,minWidth:520}}>
    <thead><tr><th scope="col" style={head}>Category</th><th scope="col" style={head}>Minimum</th><th scope="col" style={head}>Maximum</th></tr></thead>
    <tbody>{sizes.map(r=><tr key={r.category}><th scope="row" style={{...cell,fontWeight:500}}>{r.category}</th>
     <td style={cell}>{r.minLots} {r.minLots===1?"lot":"lots"} · {r.minShares.toLocaleString("en-IN")} shares · {inr(r.minAmount)}</td>
     <td style={cell}>{r.maxLots===null?"No upper limit within the category":`${r.maxLots} lots · ${r.maxShares.toLocaleString("en-IN")} shares · ${inr(r.maxAmount)}`}</td></tr>)}</tbody>
   </table></div>
   <p style={note}>Retail bids are capped at ₹2 lakh, small NII bids run above ₹2 lakh up to ₹10 lakh, and big NII bids are above ₹10 lakh. Check the final terms in the offer document.</p></>:null}
  {odds?<><h2 style={h2}>Chances of getting shares</h2>
   <p style={p}>When a category is oversubscribed, retail and small NII investors are allotted the minimum application size by lottery. If every applicant bid only the minimum, the chance per application is about 1 divided by the times subscribed.</p>
   <div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",marginBottom:10,minWidth:460}}>
    <thead><tr><th scope="col" style={head}>Category</th><th scope="col" style={head}>Subscribed</th><th scope="col" style={head}>Chance per minimum application</th></tr></thead>
    <tbody>{odds.rows.map(r=><tr key={r.category}><th scope="row" style={{...cell,fontWeight:500}}>{r.category}</th><td style={cell}>{r.timesSub.toLocaleString("en-IN",{maximumFractionDigits:2})}×</td>
     <td style={cell}>{r.full?"Every valid application gets shares":r.oneIn?`About 1 in ${r.oneIn.toLocaleString("en-IN")}`:`About ${Math.round(r.chancePct)}%`}</td></tr>)}</tbody>
   </table></div>
   <p style={note}>{odds.final?"Final":"Live"} category-wise subscription {odds.combined?"from NSE, with NSE and BSE bids combined":"from NSE (NSE bids only)"}{odds.at?`, captured ${new Date(odds.at).toLocaleString("en-IN",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",timeZone:"Asia/Kolkata"})} IST`:""}. Bids for more than the minimum raise the times-subscribed figure without adding applicants, so the real odds per application are usually somewhat better than shown. {odds.final?"":"Figures change until bidding closes."}</p></>:null}
 </>;
}
/** Where and when to check allotment, from close of bidding until listing. */
function Allotment({ipo,ins}){
 if(!["open","closed"].includes(ipo.status)||!ipo.allotmentDate)return null;
 const gold={color:"var(--ipo-gold,#c9a45c)"},p={fontSize:14,lineHeight:1.7,margin:"0 0 10px"};
 const reg=registrarInfo(ipo.issue?.registrar),ro=ins?.odds?.rows.find(x=>x.category==="Retail");
 const link=(href,t)=><a href={href} target="_blank" rel="noopener noreferrer" style={gold}>{t}</a>;
 return <><h2 id="allotment" style={{fontSize:18,margin:"18px 0 8px"}}>{ipo.name} IPO allotment status</h2>
  <p style={p}>Allotment is expected on {day(ipo.allotmentDate)}, usually in the evening. {reg?<>The registrar is {reg.url?link(reg.url,reg.name):reg.name}. </>:null}You can check {reg?<>there{ipo.symbol?" or ":""}</>:null}{ipo.symbol?<>on {link(NSE_CHECK,"NSE")}</>:null}{ipo.segment==="Mainboard"||!ipo.symbol?<>{reg||ipo.symbol?" or ":""}on {link(BSE_CHECK,"BSE")}</>:null} with your PAN or application number.{ro?ro.full?" The retail portion was not oversubscribed, so valid retail applications should get shares.":` Retail is subscribed ${ro.timesSub}×, so the chance of one lot is ${ro.oneIn?`about 1 in ${ro.oneIn}`:`about ${Math.round(ro.chancePct)}%`}.`:""}</p>
  <p style={p}><a href="/ipo/allotment-status" style={gold}>All IPO allotment dates and registrar links</a></p></>;
}
function IpoFacts({ipo,seo,cmp,ins}){
 const rows=[
  ["Status",STAGE[ipo.status]||null],["Board",ipo.segment],["Price band",ipo.priceBand],
  ["Lot size",num(ipo.lotSize)!==null?ipo.lotSize.toLocaleString("en-IN")+" shares":null],
  ["Minimum application",rs(ipo.minimumInvestment)?rs(ipo.minimumInvestment)+(ipo.minimumLots>1?" ("+ipo.minimumLots+" lots, upper band)":" (1 lot, upper band)"):null],["Issue size",num(ipo.issueSize)!==null?"₹"+ipo.issueSize.toLocaleString("en-IN")+" Cr":null],
  ["Bidding opens",day(ipo.open)],["Bidding closes",day(ipo.close)],[ipo.status==="listed"?null:"Expected allotment",ipo.status==="listed"?null:day(ipo.allotmentDate)],["Listing date",day(ipo.listingDate)],
  ["Subscription (NSE + BSE)",num(ipo.subscription)!==null?ipo.subscription.toLocaleString("en-IN",{maximumFractionDigits:2})+"×":null],
  ["AHQ demand score (our calculation)",ins?.demand?`${ins.demand.score}/100 · ${ins.demand.label}${ins.demand.final?"":" (live, bidding open)"}`:null],
  ["AHQ Expected Premium (our estimate)",ins?.premium?`${ins.premium.premium>=0?"+":"−"}₹${Math.abs(ins.premium.premium).toLocaleString("en-IN",{maximumFractionDigits:2})} per share (${ins.premium.pct>0?"+":""}${ins.premium.pct}%), likely ${ins.premium.lowPct>0?"+":""}${ins.premium.lowPct}% to ${ins.premium.highPct>0?"+":""}${ins.premium.highPct}%`:null],
  ["AHQ expected listing price",ins?.premium?rs(ins.premium.price):null],
  ["Reported GMP (third-party, unofficial)",!ipo.gmpDisputed&&num(ipo.gmp)!==null?rs(ipo.gmp)+(pct(ipo.gmpPct)?" ("+pct(ipo.gmpPct)+")":""):null],
  ["GMP implied listing price",!ipo.gmpDisputed&&ipo.status!=="listed"?rs(ipo.estimatedListingPrice):null],
  ["Listing price",rs(ipo.listingPrice)?rs(ipo.listingPrice)+(ipo.listingSource?" (first-session open)":""):null],["Listing gain vs issue price",pct(ipo.listingGain)],
  ["Issue type",ipo.issue?.issueType],["Face value",num(ipo.issue?.faceValue)!==null?"₹"+ipo.issue.faceValue+" per share":null],
  ["Book running lead managers",ipo.issue?.leadManagers],["Registrar",ipo.issue?.registrar],
  ["Data source",ipo.source]
 ].filter(([,v])=>v);
 const box={maxWidth:1100,margin:"0 auto",padding:"0 20px 48px",color:"var(--ipo-text,#e8e6e1)"};
 const cell={padding:"8px 10px",borderBottom:"1px solid var(--ipo-line,#2a3140)",fontSize:14,textAlign:"left",verticalAlign:"top"};
 return <section aria-labelledby="ipo-key-facts" style={box}>
  <h2 id="ipo-key-facts" style={{fontSize:20,margin:"8px 0 6px"}}>{ipo.name} IPO: key facts</h2>
  <p style={{color:"var(--ipo-muted,#9aa3b2)",fontSize:14,lineHeight:1.6,margin:"0 0 14px"}}>{seo.description}</p>
  <p style={{fontSize:12,color:"var(--ipo-muted,#9aa3b2)",margin:"0 0 10px"}}>Figures as of {new Date().toLocaleString("en-IN",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",timeZone:"Asia/Kolkata"})} IST · <a href="/ipo/today" style={{color:"var(--ipo-gold,#c9a45c)"}}>All IPOs closing, opening and listing today</a></p>
  <ShareBar url={"https://www.alphahedgequant.com/ipo/"+encodeURIComponent(ipo.id)} text={shareText(ipo)} label="Share this IPO"/>
  <table style={{width:"100%",borderCollapse:"collapse",marginBottom:20}}><tbody>
   {rows.map(([k,v])=><tr key={k}><th scope="row" style={{...cell,color:"var(--ipo-muted,#9aa3b2)",fontWeight:500,width:"38%"}}>{k}</th><td style={cell}>{v}</td></tr>)}
  </tbody></table>
  {cmp&&comparisonSentences(ipo,cmp).length?<><h2 style={{fontSize:18,margin:"0 0 8px"}}>How the {ipo.name} IPO compares</h2>
   {comparisonSentences(ipo,cmp).map((t,i)=><p key={i} style={{fontSize:14,lineHeight:1.7,margin:"0 0 10px"}}>{t}</p>)}</>:null}
  {cmp?.related?.length?<nav aria-label="Related IPOs" style={{margin:"18px 0 22px"}}><h2 style={{fontSize:18,margin:"0 0 8px"}}>Other {cmp.board} IPOs around the same time</h2>
   <ul style={{listStyle:"none",padding:0,margin:0,display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(250px,1fr))",gap:"6px 18px"}}>
    {cmp.related.map(r=><li key={r.id} style={{fontSize:14}}><a href={"/ipo/"+encodeURIComponent(r.id)} style={{color:"var(--ipo-gold,#c9a45c)"}}>{r.name} IPO</a>
     <span style={{color:"var(--ipo-muted,#9aa3b2)"}}>{r.status==="listed"&&r.listingGain!==null?` · listed ${(r.listingGain>0?"+":"")+r.listingGain.toFixed(1)}%`:day(r.open)?` · ${r.open.slice(0,10)<new Date().toISOString().slice(0,10)?"opened":"opens"} ${day(r.open)}`:""}</span></li>)}
   </ul></nav>:null}
  <Allotment ipo={ipo} ins={ins}/>
  <IpoInsights ipo={ipo} ins={ins}/>
  <CalendarSubscribe feed="ipo" title="Get every IPO's dates in your calendar" note="Subscribe once: bidding, closing and listing dates for every upcoming IPO appear automatically and stay up to date."/>
  {seo.faq.length?<><h2 style={{fontSize:18,margin:"0 0 8px"}}>Questions about the {ipo.name} IPO</h2>
   {seo.faq.map(([q,a])=><div key={q} style={{marginBottom:12}}><h3 style={{fontSize:15,margin:"0 0 4px"}}>{q}</h3><p style={{fontSize:14,lineHeight:1.6,margin:0,color:"var(--ipo-muted,#9aa3b2)"}}>{a}</p></div>)}</>:null}
  <p style={{fontSize:12,color:"var(--ipo-muted,#9aa3b2)",marginTop:16}}>GMP is unofficial and not published by NSE, BSE or SEBI. Verify issue terms on the exchanges and in the offer document. Not investment advice. <a href="/ipo" style={{color:"var(--ipo-gold,#c9a45c)"}}>All IPOs: GMP board and listing results</a></p>
 </section>;
}
export default async function PublicIpoDetailLayout({children,params}){
 const {symbol}=await params;
 const slug=String(symbol||"");
 const {ipo,all}=await lookupAll(slug);
 const seo=ipo?ipoSeo(ipo):null;
 let cmp=null;try{cmp=ipo?ipoComparison(ipo,all):null;if(cmp)cmp.related=cmp.related.filter(r=>indexable(all.find(x=>x.id===r.id)));}catch{cmp=null;}
 const ins=ipo?await insightsFor(ipo,all):null;
 if(seo&&ins)seo.faq=[...seo.faq,...insightFaq(ipo,ins)];
 // Short steps on page views (the function may stop soon after the response); progress is saved as it goes.
 if(ipo)after(()=>ensureAftermarketFresh(aftermarketTargets(all),{seconds:6}));
 const ld=indexable(ipo)?faqJsonLd(seo.faq,"https://www.alphahedgequant.com/ipo/"+encodeURIComponent(slug)):null;
 return <>{ld?<script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(ld).replace(/</g,"\\u003c")}}/>:null}{children}{ipo&&seo?<IpoFacts ipo={ipo} seo={seo} cmp={cmp} ins={ins}/>:null}</>;
}
