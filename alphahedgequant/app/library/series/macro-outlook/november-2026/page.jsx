import Link from "next/link";
import {auth} from "@clerk/nextjs/server";
import {UnlockResearch} from "../../components.jsx";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import {MacroFigures} from "./MacroFigures.jsx";
import "../../../library.css";
import "../../preview.css";
import "../october-2026/macro-report.css";

export const dynamic="force-dynamic";
export const revalidate=0;
const route="/library/series/macro-outlook/november-2026";
const title="India Macro Monthly — November 2026 | India Is Running Hot, and the RBI Isn't Done";
const dek="7.9% GDP growth, a 31-month high in factory output, GST up 27% and inflation above the RBI's limit: what November's numbers mean for rates, bonds, equities and valuations, explained in plain language.";
export const metadata={
 title,description:dek,robots:{index:true,follow:true},
 alternates:{canonical:route},
 openGraph:{title,description:dek,url:route,type:"article",publishedTime:"2026-12-01T12:30:00.000Z",siteName:"AlphaHedgeQuant"},
 twitter:{card:"summary_large_image",title,description:dek}
};
function extractBlocks(markdown){
 const lines=markdown.split(/\r?\n/),blocks=[];
 for(let i=0;i<lines.length;){
  const line=lines[i].trim();
  if(!line||line==="---"){i++;continue}
  if((line.startsWith("# ")||line.startsWith("## "))&&(line.includes("ALPHAHEDGEQUANT | MONTHLY")||line.includes("November 2026 — India Is Running Hot"))){i++;continue}
  if(line==="AlphaHedgeQuant Research Desk"){i++;continue}
  const source=line.match(/^\[(S\d{2})\]\s+(.+)$/);
  if(source){blocks.push({type:"source",id:source[1].toLowerCase(),text:source[2]});i++;continue}
  const heading=line.match(/^(#{1,3}) (.+)$/);
  if(heading){blocks.push({type:"heading",level:heading[1].length,text:heading[2],id:heading[2].match(/^(\d{2})\s+\//)?.[1]||null});i++;continue}
  if(line.startsWith("|")&&i+1<lines.length&&lines[i+1].trim().startsWith("|---")){
   const headers=line.split("|").slice(1,-1).map(x=>x.trim());i+=2;const rows=[];
   while(i<lines.length&&lines[i].trim().startsWith("|")){rows.push(lines[i].split("|").slice(1,-1).map(x=>x.trim()));i++}
   blocks.push({type:"table",headers,rows});continue
  }
  if(line.startsWith("- ")){
   const items=[];while(i<lines.length&&lines[i].trim().startsWith("- ")){items.push(lines[i].trim().slice(2));i++}
   blocks.push({type:"list",items});continue
  }
  const p=[line];i++;
  while(i<lines.length&&lines[i].trim()&&!/^#{1,3} |^[-] |^\||^---$|^\[S\d{2}\]/.test(lines[i].trim())){p.push(lines[i].trim());i++}
  blocks.push({type:"paragraph",text:p.join(" ")});
 }
 return blocks;
}
function Inline({text}){
 const re=/(\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^)]+\)|\[[Ss]\d{2}(?:,\s*[Ss]\d{2})*\]|https?:\/\/[^\s;]+)/g;
 return <>{String(text).split(re).filter(Boolean).map((p,i)=>{
  if(p.startsWith("**")&&p.endsWith("**"))return <strong key={i}>{p.slice(2,-2)}</strong>;
  const mdLink=p.match(/^\[([^\]]+)\]\((https:\/\/[^)]+)\)$/);
  if(mdLink)return <a key={i} href={mdLink[2]} target="_blank" rel="noopener noreferrer">{mdLink[1]} ↗</a>;
  if(/^\[S\d{2}(?:,\s*S\d{2})*\]$/i.test(p)){
   const ids=p.slice(1,-1).split(/,\s*/);
   return <span className="macro-source-cites" key={i}>{ids.map((id,j)=><a href={"#source-"+id.toLowerCase()} key={id}>{id}{j<ids.length-1?", ":""}</a>)}</span>;
  }
  if(p.startsWith("https://")){const url=p.replace(/[).,]+$/,"");return <span key={i}><a href={url} target="_blank" rel="noopener noreferrer">Source ↗</a>{p.slice(url.length)}</span>;}
  return <span key={i}>{p}</span>;
 })}</>;
}
const figureFor={"01":"gdp","02":"industry","03":"inflation","04":"gst","05":"fiscal","07":"markets","08":"funds","09":"valuation"};
function BodyBlock({block}){
 switch(block.type){
  case "heading":
   return block.level===1?<h2 className="macro-section-heading" id="sources">{block.text}</h2>:
    block.level===2?<h2 className="macro-section-heading" id={block.id?"section-"+block.id:undefined}>{block.text}</h2>:
    <h3 className="macro-subheading">{block.text}</h3>;
  case "paragraph":return <p className="macro-copy"><Inline text={block.text}/></p>;
  case "list":return <ul className="macro-list">{block.items.map((s,i)=><li key={i}><Inline text={s}/></li>)}</ul>;
  case "table":return <div className="macro-table-scroll" role="region" aria-label="Research data table" tabIndex={0}><table><thead><tr>{block.headers.map((h,i)=><th key={i} scope="col"><Inline text={h}/></th>)}</tr></thead><tbody>{block.rows.map((r,i)=><tr key={i}>{r.map((col,j)=><td key={j}><Inline text={col}/></td>)}</tr>)}</tbody></table></div>;
  case "source":return <div className="macro-source-entry" id={"source-"+block.id}><span>{block.id.toUpperCase()}</span><p><Inline text={block.text}/></p></div>;
  default:return null;
 }
}
const absolute="https://www.alphahedgequant.com"+route;
export default async function NovemberMacroReport(){
 // Access is enforced while rendering on the server. Public visitors never
 // receive the complete article in the HTML or a downloadable page payload.
 const {userId}=await auth();
 const signedIn=Boolean(userId);
 const blocks=signedIn?extractBlocks(readFileSync(join(process.cwd(),"content","november-2026-india-macro.md"),"utf8")):[];
 const sections=signedIn?blocks.filter(b=>b.type==="heading"&&b.id):[];
 const schema={"@context":"https://schema.org","@type":"Article",
  headline:"India Macro Monthly — November 2026: India Is Running Hot, and the RBI Isn't Done",
  description:dek,datePublished:"2026-12-01T12:30:00+00:00",dateModified:"2026-12-01T12:30:00+00:00",
  mainEntityOfPage:absolute,url:absolute,isAccessibleForFree:false,inLanguage:"en-IN",
  author:{"@type":"Organization",name:"AlphaHedgeQuant Research Desk"},
  publisher:{"@type":"Organization",name:"AlphaHedgeQuant",url:"https://www.alphahedgequant.com"}};
 return <div className="rl-site rp-site rp-article ahq-macro-report">
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,"\\u003c")}}/>
  <div className="rl-shell rp-breadcrumb"><Link href="/">AlphaHedgeQuant</Link><span>/</span><Link href="/library">Research Library</Link><span>/</span><Link href="/library/series/macro-outlook">Macro Outlook</Link><span>/</span><span>November 2026</span></div>
  <header className="rp-article-top"><div className="rl-shell">
   <p className="rl-eyebrow">INDIA MACRO / MONTHLY REPORT / NOVEMBER 2026</p>
   <h1>India is running hot. <em>The RBI isn't done.</em></h1>
   <p className="rp-article-lead">{dek}</p>
   <div className="rp-meta"><span>ALPHAHEDGEQUANT RESEARCH DESK</span><span>1 DEC 2026</span><span>{signedIn?"COMPLETE RESEARCH":"PUBLIC RESEARCH PREVIEW"}</span></div>
   <div className="macro-hero-stats" aria-label="November India macro highlights">
    {[["7.9%","REAL GDP GROWTH","Jul–Sep 2026 · investment +10.4%"],["6.09%","OCTOBER CPI","Above the 6% limit · food 8.94%"],["₹2.16L cr","NOVEMBER GROSS GST","+27.2% YoY · net +16.8%"],["+13.4%","NIFTY 50 IN NOVEMBER","Best month since 2020"]].map(x=><div key={x[1]}><strong>{x[0]}</strong><span>{x[1]}</span><small>{x[2]}</small></div>)}
   </div>
  </div></header>
  <main className="rp-paper"><article className="rp-paper-shell">
   <div className="rp-note-label"><span>01 / {signedIn?"COMPLETE MACRO RESEARCH":"OPEN RESEARCH PREVIEW"}</span><span>RESEARCH CUT-OFF / 1 DEC 2026</span></div>
   <div className="rp-lead-note"><p>The economy is not the worry; inflation is. Strong growth gives the RBI every reason to keep raising rates.</p><span>THE CENTRAL RESEARCH QUESTION</span></div>
   {!signedIn&&<div className="macro-public-preview" aria-label="November 2026 research introduction">
    <p className="macro-preview-kicker">THE NOVEMBER STORY / THREE LINKED QUESTIONS</p>
    <h2>Fast growth. Rising prices. A record rush of foreign money.</h2>
    <p>India's economy grew <strong>7.9%</strong> in July–September, faster than expected, with investment up 10.4% and exports up 15.3%. Factory output rose <strong>13.2%</strong> in October and November GST collections jumped <strong>27.2%</strong> to ₹2.16 lakh crore.</p>
    <p>But retail inflation reached <strong>6.09%</strong>, above both the RBI's 6% limit and its 5.50% repo rate. When inflation runs above the policy rate, borrowing is effectively free after inflation, so the RBI is expected to keep raising rates. Meanwhile foreign investors bought a record amount of Indian shares and the Nifty had its best month since 2020.</p>
    <MacroFigures section="gdp"/>
    <div className="macro-preview-takeaways">
     <h3>What the complete research examines</h3>
     <ol>
      <li><strong>Growth and industry:</strong> why 7.9% GDP is strong but not accelerating, and how much of October's factory jump is a base effect.</li>
      <li><strong>Inflation, GST and government finances:</strong> what MoSPI, GSTN and CGA data say about prices, tax collections, capex and the fiscal deficit.</li>
      <li><strong>Rates and bonds:</strong> what the RBI is likely to do on 4 December and what that means for bond yields and loans.</li>
      <li><strong>Equities and valuation:</strong> who bought and sold in November, and whether shares are cheap or expensive after the rally.</li>
     </ol>
    </div>
    <div className="macro-preview-gate">
     <div className="rp-next-list"><span>01</span><span>Complete data tables and monthly sector narrative</span><span aria-hidden="true">↗</span></div>
     <div className="rp-next-list"><span>02</span><span>All nine research exhibits, scenarios and the December calendar</span><span aria-hidden="true">↗</span></div>
     <div className="rp-next-list"><span>03</span><span>Plain-language glossary, self-check questions and 35-source register</span><span aria-hidden="true">↗</span></div>
    </div>
   </div>}
   {!signedIn&&<UnlockResearch href={"/sign-in?redirect_url="+encodeURIComponent(route)} label="Read complete November report"
      notice="Research figures are dated to the stated publication cut-off. Provisional releases and historical scenarios should be read in their original time context."/>}
   {signedIn&&<>
   <nav className="macro-toc" aria-label="In this report"><span>RESEARCH INDEX</span><div>{sections.map(s=><a href={"#section-"+s.id} key={s.id}>{s.text.replace(/^\d{2}\s+\//,"").trim()}</a>)}<a href="#sources">Source register</a></div></nav>
   <section className="rp-article-body macro-article-body" aria-label="Full November macro research">
    {blocks.map((block,i)=><div className="macro-block" key={i}><BodyBlock block={block}/>{block.type==="heading"&&figureFor[block.id]&&<MacroFigures section={figureFor[block.id]}/>}</div>)}
   </section>
   </>}
   <div className="macro-report-end"><strong>ALPHAHEDGEQUANT RESEARCH</strong><p>Research and educational analysis, not investment advice. Provisional releases, base effects, data not yet published at cut-off and hypothetical valuation scenarios are explicitly identified in the article.</p><Link href="/library/series/macro-outlook">← Return to Macro Outlook</Link></div>
  </article></main>
 </div>;
}
