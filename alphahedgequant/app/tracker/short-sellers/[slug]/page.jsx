import Link from "next/link";
import {notFound} from "next/navigation";
import {worldPage} from "@/lib/worldPage.mjs";
import {SHORT_COUNTRIES,slugOf,shortBoards} from "@/lib/shorts.mjs";
import {day,p2,Co,ShortMove,Waiting} from "@/components/WorldBits";
export const revalidate=600;
export const runtime="nodejs";
async function find(slug){
 const v=await worldPage("shorts"),c=Object.values(SHORT_COUNTRIES).find(x=>x.slug===slug);
 if(c)return {country:c,v,rows:(v?.countries[c.code]?.rows||[]).map(r=>({...r,cc:c.code}))};
 if(!v||!/^[a-z0-9-]{2,80}$/.test(slug))return null;
 const rows=Object.entries(v.countries).flatMap(([cc,x])=>x.rows.filter(r=>slugOf(r.holder)===slug).map(r=>({...r,cc})));
 return rows.length?{fund:v.boards.funds.find(f=>f.slug===slug)?.holder||rows[0].holder,v,rows}:null;
}
export async function generateMetadata({params}){
 const {slug}=await params,d=await find(slug);if(!d)return {title:"Not found | AlphaHedgeQuant",robots:{index:false}};
 const top=[...d.rows].sort((a,b)=>b.pct-a.pct);
 const title=d.country?`Most Shorted Stocks in ${d.country.name}: Short Sellers by Name`:`${d.fund} Short Positions: ${d.rows.length} European ${d.rows.length===1?"Company":"Companies"}`;
 const description=d.country?`Every short position of 0.5% or more in ${d.country.name}, by hedge fund and company, from the ${d.country.regulator} register.`:`${d.fund} has reported short positions in ${top.slice(0,4).map(r=>r.issuer).join(", ")}${top.length>4?" and others":""}, from the official French, Dutch, Norwegian and Swedish registers.`;
 return {title:title+" | AlphaHedgeQuant",description,alternates:{canonical:"/tracker/short-sellers/"+slug},openGraph:{title,description,url:"/tracker/short-sellers/"+slug,type:"website",siteName:"AlphaHedgeQuant"}};
}
export default async function Page({params}){
 const {slug}=await params,d=await find(slug);if(!d)notFound();
 const c=d.country,rows=[...d.rows],b=shortBoards(rows),at=isin=>rows.find(r=>r.isin===isin);
 return <main className="ahq-page-product"><div className="cp cp-wide">
  <nav aria-label="Breadcrumb" className="cp-crumbs"><Link href="/tracker/short-sellers">Short sellers in Europe</Link> / {c?c.name:d.fund}</nav>
  <header><h1 className="cp-title">{c?`Most shorted stocks in ${c.name}`:d.fund}</h1><p className="cp-lead">{c?`Named short positions of 0.5% or more, from the ${c.regulator} register.`:`Short positions of 0.5% or more that this fund has reported in France, the Netherlands, Norway and Sweden.`}{rows.length?` ${rows.length} ${rows.length===1?"position":"positions"} open.`:""}</p></header>
  {!rows.length?<Waiting what={c?`the ${c.regulator} register`:"the official registers"}/>:<>
   {c&&<section className="cp-card"><div className="cp-head"><h2>By company</h2></div><div className="cp-scroll"><table className="cp-table"><thead><tr><th scope="col">Company</th><th scope="col">Named shorts, total</th><th scope="col">Funds</th><th scope="col">Largest</th><th scope="col">Last report</th></tr></thead><tbody>{b.companies.slice(0,60).map(x=><tr key={x.isin}><th scope="row"><Co name={x.issuer} ticker={at(x.isin).ticker} market={at(x.isin).market}/></th><td><b>{p2(x.total)}</b></td><td>{x.n}</td><td>{x.top.holder} {p2(x.top.pct)}</td><td>{day(x.last)}</td></tr>)}</tbody></table></div></section>}
   <section className="cp-card"><div className="cp-head"><h2>{c?"Latest reports":"Open positions"}</h2></div><div className="cp-scroll"><table className="cp-table"><thead><tr>{c?<th scope="col">Fund</th>:null}<th scope="col">Company</th>{!c&&<th scope="col">Country</th>}<th scope="col">Short</th><th scope="col">Change</th><th scope="col">Reported for</th></tr></thead>
    <tbody>{(c?rows.slice(0,150):rows.sort((a,z)=>z.pct-a.pct)).map(r=><tr key={r.holder+r.isin}>{c?<th scope="row"><Link href={"/tracker/short-sellers/"+slugOf(r.holder)}>{r.holder}</Link></th>:null}{c?<td><Co name={r.issuer} ticker={r.ticker} market={r.market}/></td>:<th scope="row"><Co name={r.issuer} ticker={r.ticker} market={r.market}/></th>}{!c&&<td>{SHORT_COUNTRIES[r.cc].name}</td>}<td><b>{p2(r.pct)}</b></td><td><ShortMove p={r}/></td><td>{day(r.date)}</td></tr>)}</tbody></table></div>
    {c&&rows.length>150&&<p className="cp-note">The 150 most recent of {rows.length}.</p>}</section></>}
  <p className="cp-src">Source: {(c?[c]:Object.values(SHORT_COUNTRIES)).map((x,i)=><span key={x.code}>{i?"; ":""}<a href={x.url} target="_blank" rel="noopener noreferrer">{x.source}</a>{d.v?.countries[x.code]?`, read ${day(d.v.countries[x.code].at.slice(0,10))}`:""}</span>)}. A short can be part of a hedge, and positions under 0.5% are not published. Research and education only; not investment advice.</p>
 </div></main>;
}
