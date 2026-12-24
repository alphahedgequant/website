"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
// Trust Tracker sections: brokerage calls and their outcomes, big-player filings (India) and US insider trades (SEC Form 4).
const TABS=[["/tracker","Analyst calls"],["/tracker/big-players","Big players"],["/tracker/us-insiders","US insiders"],["/tracker/us-big-players","US big players"],["/tracker/short-sellers","Europe short sellers"],["/tracker/sweden-insiders","Sweden insiders"]];
export default function TrackerTabs(){
 const path=usePathname()||"";
 if(path.startsWith("/tracker/discovery"))return null;
 return <nav aria-label="Trust Tracker sections" className="ahq-tabs mx-auto flex max-w-[1440px] gap-2 overflow-x-auto px-5 pt-6 md:px-10">
  <span className="mr-2 hidden self-center font-mono text-[11px] sm:inline tracking-[.16em] text-muted">TRUST TRACKER</span>
  {TABS.map(([href,label])=>{const on=href==="/tracker"?path==="/tracker":path.startsWith(href);
   return <Link key={href} href={href} aria-current={on?"page":undefined} className={"shrink-0 whitespace-nowrap rounded border px-3.5 py-2 text-sm "+(on?"border-amber/40 bg-amber/10 text-amber":"border-line text-muted hover:text-ink")}>{label}</Link>;})}
 </nav>;
}
