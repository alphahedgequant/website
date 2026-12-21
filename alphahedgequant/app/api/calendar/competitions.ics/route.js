// Public, subscribable calendar of quant, trading, hackathon and chess events listed on /competitions.
import {COMPETITIONS} from "@/lib/competitionEvents.mjs";
import {buildCalendarFeed} from "@/lib/ipoCalendar.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(){
 const base="https://www.alphahedgequant.com",today=new Date().toISOString().slice(0,10);
 const lo=new Date(Date.parse(today+"T00:00:00Z")-30*864e5).toISOString().slice(0,10);
 const events=[];
 for(const e of COMPETITIONS){
  if(!e.start||(e.end||e.start)<lo)continue;
  const where=e.mode==="Online"?"Online":[e.city,e.country].filter(Boolean).join(", ");
  events.push({uid:"comp-"+e.slug,date:e.start,end:e.end||e.start,title:e.title,description:[where,e.format,e.description].filter(Boolean).join(". ").replace(/\.\./g,"."),url:`${base}/competitions/${e.slug}`});
  if(e.registrationDeadline&&e.registrationDeadline>=lo)events.push({uid:"comp-"+e.slug+"-deadline",date:e.registrationDeadline,title:`Deadline: ${e.title}`,description:"Registration or application deadline (organiser page).",url:`${base}/competitions/${e.slug}`});
 }
 const body=buildCalendarFeed(events.sort((a,b)=>a.date.localeCompare(b.date)),{name:"Quant & trading competitions · AlphaHedgeQuant",description:"Quant, trading, hackathon and chess events with dates and deadlines. Each event links to its page."});
 return new Response(body,{headers:{"Content-Type":"text/calendar; charset=utf-8","Content-Disposition":'inline; filename="ahq-competitions.ics"',"Cache-Control":"public, s-maxage=3600, stale-while-revalidate=7200"}});
}
