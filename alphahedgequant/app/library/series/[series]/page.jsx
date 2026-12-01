import Link from "next/link";
import {notFound} from "next/navigation";
import {PUBLIC_RESEARCH_SERIES,RESEARCH_PREVIEWS,PREVIEW_RELEASE_DATE,findResearchSeries} from "@/lib/publicResearchPreviews.mjs";
import {UnlockResearch,SeriesBreadcrumb} from "../components.jsx";
import "../../library.css";
import "../preview.css";
const root="https://www.alphahedgequant.com";
export const dynamicParams=false;
export function generateStaticParams(){return PUBLIC_RESEARCH_SERIES.map(x=>({series:x.id}));}
export async function generateMetadata({params}){
 const {series:id}=await params;const category=findResearchSeries(id);
 if(!category)return {};
 return {
  title:category.title+" | AlphaHedgeQuant Research",
  description:category.summary+" Explore the research questions, methods and published notes.",
  alternates:{canonical:"/library/series/"+category.id},
  openGraph:{title:category.title+" — AlphaHedgeQuant Open Research",description:category.summary,url:"/library/series/"+category.id,type:"website"}
 };
}
export default async function SeriesLanding({params}){
 const {series:id}=await params;const category=findResearchSeries(id);if(!category)notFound();
 const articles=RESEARCH_PREVIEWS.filter(x=>x.series===category.id);
 const path=root+"/library/series/"+category.id;
 const schema={"@context":"https://schema.org","@type":"CollectionPage",name:category.title+" — Public Research Previews",description:category.summary,url:path,isAccessibleForFree:true,datePublished:PREVIEW_RELEASE_DATE,hasPart:[...articles.map(x=>({"@type":"WebPage",url:path+"/"+x.slug,name:x.title})),...(category.id==="macro-outlook"?[{"@type":"Article",url:path+"/november-2026",name:"India Macro Monthly — November 2026"},{"@type":"Article",url:path+"/october-2026",name:"India Macro Monthly — October 2026"}]:[])]};
 return <div className="rl-site rp-site">
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,"\\u003c")}}/>
  <SeriesBreadcrumb/>
  <header className="rp-series-hero"><div className="rl-shell">
   <p className="rl-eyebrow">{category.eyebrow} / RESEARCH SERIES</p>
   <h1>{category.title}<em>.</em></h1>
   <p className="rp-series-sub">{category.intro}</p>
   <div className="rp-hero-data"><span>{articles.length+(category.id==="macro-outlook"?2:0)} RESEARCH NOTES</span><span>METHODS &amp; EVIDENCE</span><span>THE READING LIST</span></div>
  </div></header>
  <main className="rl-shell rp-catalogue">
    <div className="rp-catalogue-header"><div><p className="rl-eyebrow">The reading list</p><h2>Explore the <em>questions.</em></h2><p>{category.subject}</p></div><Link href="/library">← All public research</Link></div>
    <div className="rp-cards">
    {category.id==="macro-outlook"&&<article className="rp-card" aria-label="Featured November 2026 macro research">
      <div className="rp-card-index"><span>FEATURED / NOVEMBER 2026</span><span>LATEST RESEARCH</span></div>
      <h3><Link href="/library/series/macro-outlook/november-2026">India Macro Monthly — November 2026</Link></h3>
      <p>7.9% GDP growth, inflation above the RBI’s limit, GST up 27% and a record month of foreign buying, explained in plain language.</p>
      <p className="rp-card-excerpt">Explore key charts and the research questions, then continue into the complete report after signing in.</p>
      <div className="rp-card-bottom"><Link href="/library/series/macro-outlook/november-2026">Explore November report ↗</Link><span>ALPHAHEDGEQUANT RESEARCH</span></div>
    </article>}
    {category.id==="macro-outlook"&&<article className="rp-card" aria-label="Featured October 2026 macro research">
      <div className="rp-card-index"><span>ARCHIVE / OCTOBER 2026</span><span>OCTOBER RESEARCH</span></div>
      <h3><Link href="/library/series/macro-outlook/october-2026">India Macro Monthly — October 2026</Link></h3>
      <p>Record merchandise exports, pressure from food inflation, and the path from India’s growth story to corporate cash flows.</p>
      <p className="rp-card-excerpt">Explore key charts and the research questions, then continue into the complete report after signing in.</p>
      <div className="rp-card-bottom"><Link href="/library/series/macro-outlook/october-2026">Explore October report ↗</Link><span>ALPHAHEDGEQUANT RESEARCH</span></div>
    </article>}
    {articles.map((item,i)=><article key={item.slug} className="rp-card">
      <div className="rp-card-index"><span>{String(i+1).padStart(2,"0")} / {item.label}</span><span>{item.reading}</span></div>
      <h3><Link href={path.replace(root,"")+"/"+item.slug}>{item.title}</Link></h3>
      <p>{item.subtitle}</p>
      <p className="rp-card-excerpt">{item.intro[0]}</p>
      <div className="rp-card-bottom"><Link href={"/library/series/"+category.id+"/"+item.slug}>Explore research note <span aria-hidden="true">↗</span></Link><span>ALPHAHEDGEQUANT RESEARCH</span></div>
    </article>)}</div>
    <div className="rp-collection-note"><p className="rl-eyebrow">Editorial note</p><p>{category.notice}</p></div>
    <UnlockResearch href={category.fullRoute} label={category.fullLabel} notice={category.notice} compact/>
  </main>
 </div>;
}
