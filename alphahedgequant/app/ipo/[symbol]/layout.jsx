import {verifiedIpoReference,IPO_REFERENCE_AS_OF} from "@/lib/ipoVerifiedEvents.mjs";
import {storedIpos} from "@/lib/ipoSnapshotServer.mjs";
import {ipoSeo,indexable,faqJsonLd} from "@/lib/ipoSeo.mjs";
import {ipoComparison,comparisonSentences} from "@/lib/ipoCompare.mjs";
import {ShareBar,CalendarSubscribe} from "@/components/ShareAndSubscribe";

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
 const title=seo?seo.title+" | AlphaHedgeQuant":name?name+" IPO — Dates, Price Band, GMP, Subscription & Listing | AlphaHedgeQuant":"IPO Issue Details — Dates, GMP and Listing | AlphaHedgeQuant";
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
function IpoFacts({ipo,seo,cmp}){
 const rows=[
  ["Status",STAGE[ipo.status]||null],["Board",ipo.segment],["Price band",ipo.priceBand],
  ["Lot size",num(ipo.lotSize)!==null?ipo.lotSize.toLocaleString("en-IN")+" shares":null],
  ["Minimum application",rs(ipo.minimumInvestment)?rs(ipo.minimumInvestment)+(ipo.minimumLots>1?" ("+ipo.minimumLots+" lots, upper band)":" (1 lot, upper band)"):null],["Issue size",num(ipo.issueSize)!==null?"₹"+ipo.issueSize.toLocaleString("en-IN")+" Cr":null],
  ["Bidding opens",day(ipo.open)],["Bidding closes",day(ipo.close)],["Listing date",day(ipo.listingDate)],
  ["Subscription (NSE + BSE)",num(ipo.subscription)!==null?ipo.subscription.toLocaleString("en-IN",{maximumFractionDigits:2})+"×":null],
  ["Reported GMP (unofficial)",!ipo.gmpDisputed&&num(ipo.gmp)!==null?rs(ipo.gmp)+(pct(ipo.gmpPct)?" ("+pct(ipo.gmpPct)+")":""):null],
  ["GMP implied listing price",!ipo.gmpDisputed&&ipo.status!=="listed"?rs(ipo.estimatedListingPrice):null],
  ["Listing price",rs(ipo.listingPrice)],["Listing gain vs issue price",pct(ipo.listingGain)],
  ["Issue type",ipo.issue?.issueType],["Face value",num(ipo.issue?.faceValue)!==null?"₹"+ipo.issue.faceValue+" per share":null],
  ["Book running lead managers",ipo.issue?.leadManagers],["Registrar",ipo.issue?.registrar],
  ["Data source",ipo.source]
 ].filter(([,v])=>v);
 const box={maxWidth:1100,margin:"0 auto",padding:"0 20px 48px",color:"var(--ipo-text,#e8e6e1)"};
 const cell={padding:"8px 10px",borderBottom:"1px solid var(--ipo-line,#2a3140)",fontSize:14,textAlign:"left",verticalAlign:"top"};
 return <section aria-labelledby="ipo-key-facts" style={box}>
  <h2 id="ipo-key-facts" style={{fontSize:20,margin:"8px 0 6px"}}>{ipo.name} IPO: key facts</h2>
  <p style={{color:"var(--ipo-muted,#9aa3b2)",fontSize:14,lineHeight:1.6,margin:"0 0 14px"}}>{seo.description}</p>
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
 const ld=indexable(ipo)?faqJsonLd(seo.faq,"https://www.alphahedgequant.com/ipo/"+encodeURIComponent(slug)):null;
 return <>{ld?<script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(ld).replace(/</g,"\\u003c")}}/>:null}{children}{ipo&&seo?<IpoFacts ipo={ipo} seo={seo} cmp={cmp}/>:null}</>;
}
