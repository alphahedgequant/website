// Public, subscribable calendar of Indian IPO dates (bidding opens, closes, listing), refreshed by calendar apps every few hours.
import {storedIpos} from "@/lib/ipoSnapshotServer.mjs";
import {buildCalendarFeed,ipoFeedEvents} from "@/lib/ipoCalendar.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(){
 try{
  const events=ipoFeedEvents([...(await storedIpos()).values()]);
  const body=buildCalendarFeed(events,{name:"Indian IPO dates · AlphaHedgeQuant",description:"Mainboard and SME IPO bidding and listing dates from NSE and BSE notices. Each event links to the IPO page."});
  return new Response(body,{headers:{"Content-Type":"text/calendar; charset=utf-8","Content-Disposition":'inline; filename="ahq-ipo-dates.ics"',"Cache-Control":"public, s-maxage=1800, stale-while-revalidate=3600"}});
 }catch(e){
  console.error("[calendar/ipo]",e instanceof Error?e.message:e);
  return new Response("Calendar temporarily unavailable",{status:503,headers:{"Cache-Control":"no-store"}});
 }
}
