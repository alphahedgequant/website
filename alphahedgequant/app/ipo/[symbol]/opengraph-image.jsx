import {ogCard,OG_SIZE} from "@/lib/ogCard";
import {storedIpos} from "@/lib/ipoSnapshotServer.mjs";
export const runtime="nodejs";
export const size=OG_SIZE;
export const contentType="image/png";
export const alt="IPO key facts: price band, bidding dates and listing";
const num=x=>typeof x==="number"&&Number.isFinite(x)?x:null;
const day=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}/.test(d)?new Date(d.slice(0,10)+"T00:00:00Z").toLocaleDateString("en-IN",{day:"numeric",month:"short",timeZone:"UTC"}):null;
const STAGE={open:"Open now",upcoming:"Upcoming",closed:"Bidding closed",listed:"Listed"};
export default async function Image({params}){
 const {symbol}=await params;
 let ipo=null;try{ipo=(await storedIpos()).get(symbol)||null;}catch{}
 if(!ipo)return ogCard({kicker:"INDIAN IPOS",title:"IPO dates, price bands and listing data",foot:"alphahedgequant.com/ipo"});
 const listed=ipo.status==="listed"&&num(ipo.listingGain)!==null;
 return ogCard({
  kicker:`INDIAN IPO · ${String(ipo.segment||"").toUpperCase()==="SME"?"SME":"MAINBOARD"}`,
  title:`${ipo.name} IPO`,
  badge:STAGE[ipo.status]||null,
  facts:[
   ["Price band",ipo.priceBand||null],
   ["Bidding",day(ipo.open)&&day(ipo.close)?`${day(ipo.open)} – ${day(ipo.close)}`:null],
   listed?["Listing gain",(ipo.listingGain>0?"+":"")+ipo.listingGain.toFixed(1)+"%"]:["Listing",day(ipo.listingDate)],
   num(ipo.subscription)!==null?["Subscribed",ipo.subscription.toLocaleString("en-IN",{maximumFractionDigits:1})+"×"]:["Issue size",num(ipo.issueSize)!==null?"₹"+ipo.issueSize.toLocaleString("en-IN")+" Cr":null],
  ],
  foot:"Dates, lot size, subscription and listing data",
 });
}
