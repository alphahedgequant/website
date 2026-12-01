import {verifiedIpoReference,IPO_REFERENCE_AS_OF} from "@/lib/ipoVerifiedEvents.mjs";
import {storedIpos} from "@/lib/ipoSnapshotServer.mjs";
import {ipoSeo,indexable,faqJsonLd} from "@/lib/ipoSeo.mjs";

async function lookup(slug){
 try{return (await storedIpos()).get(slug)||null;}catch{return null;}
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
export default async function PublicIpoDetailLayout({children,params}){
 const {symbol}=await params;
 const slug=String(symbol||"");
 const ipo=await lookup(slug);
 const ld=indexable(ipo)?faqJsonLd(ipoSeo(ipo).faq,"https://www.alphahedgequant.com/ipo/"+encodeURIComponent(slug)):null;
 return <>{ld?<script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(ld).replace(/</g,"\\u003c")}}/>:null}{children}</>;
}
