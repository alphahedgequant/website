export async function generateMetadata({params}){
 const raw=String((await params)?.symbol||"").toUpperCase();
 const sym=/^[A-Z0-9&._-]{1,40}$/.test(raw)?raw:"Stock";
 const title=`${sym} Share Price, Financials, Ratios & Announcements | AlphaHedgeQuant`;
 const description=`${sym}: share price chart, quarterly and annual results, key ratios (ROE, margins, debt), similar companies and filings.`;
 return {title,description,alternates:{canonical:`/stock/${sym}`},openGraph:{title:`${sym} | AlphaHedgeQuant`,description,type:"website",url:`/stock/${sym}`,siteName:"AlphaHedgeQuant"}};
}
export default function Layout({children}){return children}
