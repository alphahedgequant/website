import TrackerTabs from "@/components/TrackerTabs";
export const metadata={
 title:"Trust Tracker — Analyst Calls & Research Firm Outcomes | AlphaHedgeQuant",
 description:"Explore source-reviewed analyst and brokerage stock recommendations, their historical targets, time horizons and independently calculated outcomes, with full original-publication references.",
 alternates:{canonical:"/tracker"},
 robots:{index:true,follow:true},
 openGraph:{title:"Trust Tracker | AlphaHedgeQuant",
  description:"Research accountability through dated analyst recommendations, original sources and measured historical outcomes.",
  type:"website",url:"/tracker",siteName:"AlphaHedgeQuant"}
};
export default function Layout({children}){return <><TrackerTabs/>{children}</>}
