"use client";
// Company page for every market outside India. Data: /api/company (prices, statements, dividends, peers, SEC filings).
import {useEffect,useMemo,useRef,useState} from "react";
import Link from "next/link";
import Flag from "@/components/Flag";
import CompanySearch from "@/components/CompanySearch";
import {localPrice,usd,pct} from "@/lib/marketFormat.mjs";
import {Move} from "@/components/UsBigPlayers";
import {filingUrl} from "@/lib/secInsiders.mjs";
import {SLUG_OF,MARKET_TITLE} from "@/lib/marketSummary.mjs";
import "./company-page.css";

const ok=x=>typeof x==="number"&&Number.isFinite(x);
const tone=x=>!ok(x)||x===0?"text-muted":x>0?"tick-up":"tick-down";
const big=x=>{if(!ok(x))return "—";const a=Math.abs(x),f=(v,s)=>(x<0?"−":"")+(v>=100?v.toFixed(0):v.toFixed(1))+s;return a>=1e12?(x<0?"−":"")+(a/1e12).toFixed(2)+"T":a>=1e9?f(a/1e9,"B"):a>=1e6?f(a/1e6,"M"):(x<0?"−":"")+Math.round(a).toLocaleString("en-US");};
const plain=(x,u="")=>ok(x)?(u==="x"?x.toFixed(1)+"×":u==="%"?x.toFixed(1)+"%":x.toLocaleString("en-US",{maximumFractionDigits:2})):"—";
const month=d=>new Date(d+"T00:00:00Z").toLocaleDateString("en-GB",{month:"short",year:"numeric",timeZone:"UTC"});
const day=t=>new Date(t).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
export const companyHref=(symbol,market)=>`/stock/${encodeURIComponent(symbol)}?market=${market}`;

const RANGES=[["1M",31],["6M",183],["1Y",366],["5Y",1900]];
function PriceChart({d,price}){
 const [range,setRange]=useState("1Y"),[at,setAt]=useState(null),box=useRef(null);
 const pts=useMemo(()=>{const src=range==="5Y"?d.weekly:d.daily,end=src.at(-1)?.[0]||0,days=RANGES.find(r=>r[0]===range)[1];return src.filter(p=>p[0]>=end-days*864e5);},[d,range]);
 if(d.daily.length<5&&d.weekly.length<5)return null;
 const W=1000,H=260,ys=pts.map(p=>p[1]),lo=Math.min(...ys),hi=Math.max(...ys),pad=(hi-lo)*.06||1;
 const x=i=>pts.length>1?i/(pts.length-1)*W:0,y=v=>H-(v-lo+pad)/(hi-lo+2*pad)*H;
 const line=pts.map((p,i)=>(i?"L":"M")+x(i).toFixed(1)+","+y(p[1]).toFixed(1)).join("");
 const move=pts.length>1?(pts.at(-1)[1]/pts[0][1]-1)*100:null,p=at!==null?pts[at]:null;
 const hover=e=>{const r=box.current.getBoundingClientRect();setAt(Math.max(0,Math.min(pts.length-1,Math.round((e.clientX-r.left)/r.width*(pts.length-1)))));};
 return <section className="cp-card" aria-labelledby="cp-chart">
  <div className="cp-head"><h2 id="cp-chart">Price</h2>
   <p className="cp-read">{p?<><b>{price(p[1])}</b> <span className="text-muted">{day(p[0])}</span></>:move!==null&&<><b className={tone(move)}>{pct(move,1)}</b> <span className="text-muted">over {range==="1M"?"1 month":range==="6M"?"6 months":range==="1Y"?"1 year":"5 years"}</span></>}</p>
   <div className="cp-seg" role="group" aria-label="Chart range">{RANGES.map(([r])=><button key={r} type="button" data-ahq-event="company_tab_selected" aria-pressed={r===range} onClick={()=>{setRange(r);setAt(null);}}>{r}</button>)}</div></div>
  {pts.length>1?<div className="cp-chart" ref={box} onPointerMove={hover} onPointerDown={hover} onPointerLeave={()=>setAt(null)}>
   <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Price from ${day(pts[0][0])} to ${day(pts.at(-1)[0])}, low ${price(lo)}, high ${price(hi)}`}>
    <defs><linearGradient id="cp-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--ahq-gold)" stopOpacity=".26"/><stop offset="1" stopColor="var(--ahq-gold)" stopOpacity="0"/></linearGradient></defs>
    <path d={`${line}L${W},${H}L0,${H}Z`} fill="url(#cp-fill)"/><path d={line} fill="none" stroke="var(--ahq-gold)" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round"/></svg>
   {p&&<><i className="cp-cross" style={{left:x(at)/W*100+"%"}}/><i className="cp-dot" style={{left:x(at)/W*100+"%",top:y(p[1])/H*100+"%"}}/></>}
   <span className="cp-hi">{price(hi)}</span><span className="cp-lo">{price(lo)}</span></div>:<p className="cp-none">No prices for this range.</p>}
  <div className="cp-axis"><span>{pts[0]&&day(pts[0][0])}</span><span>{pts.length>1&&day(pts.at(-1)[0])}</span></div>
 </section>;
}

const ROWS=[["revenue","Revenue"],["revenueGrowth","Growth on a year earlier","%"],["gross","Gross profit"],["operating","Operating profit"],["ebitda","EBITDA"],["net","Net profit"],["netGrowth","Growth on a year earlier","%"],["operatingMargin","Operating margin","%"],["netMargin","Net margin","%"],["roe","Return on equity","%"],
 ["cfo","Operating cash flow"],["capex","Capital spending"],["fcf","Free cash flow"],["assets","Total assets"],["equity","Shareholders' equity"],["debt","Total debt"],["cash","Cash"]];
function Bars({list}){
 const vals=list.flatMap(p=>[p.revenue,p.net]).filter(ok),max=Math.max(...vals,0),min=Math.min(...vals,0),span=max-min||1,h=v=>Math.abs(v)/span*100,zero=-min/span*100;
 return <div className="cp-bars" role="img" aria-label={list.map(p=>`${month(p.date)}: revenue ${big(p.revenue)}, net profit ${big(p.net)}`).join("; ")}>{list.map(p=><div key={p.date}><div className="cp-pair">
  {[["rev",p.revenue],["net",p.net]].map(([k,v])=><i key={k} className={"cp-bar "+k+(v<0?" neg":"")} style={ok(v)?{height:Math.max(.6,h(v))+"%",bottom:(v<0?zero-h(v):zero)+"%"}:{display:"none"}}/>)}</div>
  <span>{month(p.date)}</span></div>)}</div>;
}
function Financials({d}){
 const [tab,setTab]=useState(d.annual.length?"annual":"quarterly"),list=d[tab];
 if(!d.annual.length&&!d.quarterly.length)return <section className="cp-card"><div className="cp-head"><h2>Financials</h2></div><p className="cp-none">Reported financials for this company are not available from our source right now.</p></section>;
 const rows=ROWS.filter(([k])=>list.some(p=>ok(p[k])));
 return <section className="cp-card" aria-labelledby="cp-fin">
  <div className="cp-head"><h2 id="cp-fin">Financials</h2><p className="cp-read text-muted">{d.currency?`All amounts in ${d.currency}`:""}</p>
   <div className="cp-seg" role="group" aria-label="Period"><button type="button" data-ahq-event="company_tab_selected" aria-pressed={tab==="annual"} disabled={!d.annual.length} onClick={()=>setTab("annual")}>Annual</button><button type="button" data-ahq-event="company_tab_selected" aria-pressed={tab==="quarterly"} disabled={!d.quarterly.length} onClick={()=>setTab("quarterly")}>Quarterly</button></div></div>
  <Bars list={list}/>
  <p className="cp-key"><span><i className="rev"/>Revenue</span><span><i className="net"/>Net profit</span></p>
  <div className="cp-scroll"><table className="cp-table cp-fin"><thead><tr><th scope="col">Period ending</th>{list.map(p=><th scope="col" key={p.date}>{month(p.date)}</th>)}</tr></thead>
   <tbody>{rows.map(([k,label,u])=><tr key={k} className={u?"sub":""}><th scope="row">{label}</th>{list.map(p=><td key={p.date} className={/Growth/.test(k)?tone(p[k]):p[k]<0&&k!=="capex"?"tick-down":""}>{u?plain(p[k],u):big(p[k])}</td>)}</tr>)}</tbody></table></div>
  {!d.quarterly.length&&<p className="cp-note">Quarterly figures are not available for this company. Many companies here report twice a year.</p>}
  {tab==="quarterly"&&<p className="cp-note">A quarter the source does not carry is left out, so the periods may not run one after another.</p>}
 </section>;
}

function Compare({d,name}){
 if(!d.compare.length)return null;
 const sector=d.row.sector;
 return <section className="cp-card" aria-labelledby="cp-cmp"><div className="cp-head"><h2 id="cp-cmp">How it compares</h2></div>
  <div className="cp-scroll"><table className="cp-table"><thead><tr><th scope="col">Measure</th><th scope="col">{d.symbol}</th><th scope="col">{sector?`${sector} median`:"Sector median"}</th><th scope="col">{name} median</th></tr></thead>
   <tbody>{d.compare.map(c=><tr key={c.key}><th scope="row">{c.label}</th><td><b>{plain(c.value,c.unit)}</b></td><td>{plain(c.sector,c.unit)}</td><td>{plain(c.market,c.unit)}</td></tr>)}</tbody></table></div>
  <p className="cp-note">Medians are of the large companies AHQ tracks in this market, without {d.symbol} itself.</p></section>;
}
function Peers({d,price}){
 if(!d.peers.length)return null;
 return <section className="cp-card" aria-labelledby="cp-peers"><div className="cp-head"><h2 id="cp-peers">Similar companies</h2></div>
  <div className="cp-scroll"><table className="cp-table"><thead><tr><th scope="col">Company</th><th scope="col">Price</th><th scope="col">Today</th><th scope="col">Market cap</th><th scope="col">P/E</th><th scope="col">ROE</th><th scope="col">1 year</th></tr></thead>
   <tbody>{d.peers.map(p=><tr key={p.symbol}><th scope="row"><Link href={companyHref(p.symbol,d.market)}>{p.name}</Link><small>{p.symbol}</small></th><td>{price(p.price,p.currency)}</td><td className={tone(p.changePct)}>{pct(p.changePct)}</td><td>{usd(p.marketCap)}</td><td>{plain(p.pe,"x")}</td><td>{plain(p.roe,"%")}</td><td className={tone(p.perfYear)}>{pct(p.perfYear,1)}</td></tr>)}</tbody></table></div></section>;
}
function Dividends({d,price}){
 const v=d.dividends;if(!v)return null;
 return <section className="cp-card" aria-labelledby="cp-div"><div className="cp-head"><h2 id="cp-div">Dividends</h2></div>
  <dl className="cp-two"><div><dt>Paid in the last 12 months</dt><dd>{ok(v.paid12m)?price(v.paid12m):"None"}</dd></div><div><dt>Yield on today's price</dt><dd>{plain(v.yield12m,"%")}</dd></div></dl>
  <ul className="cp-list">{v.list.slice(0,8).map(x=><li key={x.date}><span>{day(x.date)}</span><b>{price(x.amount)}</b></li>)}</ul>
  <p className="cp-note">Per share, by ex-dividend date, adjusted for later splits.</p></section>;
}
function Filings({f}){
 const tabs=[["reports","Results"],["events","Company events"],["holders","Large holders"],["proxy","Proxy"]].filter(([k])=>f.groups[k]?.length);
 const [tab,setTab]=useState(tabs[0]?.[0]);
 if(!tabs.length)return null;
 return <section className="cp-card" aria-labelledby="cp-sec"><div className="cp-head"><h2 id="cp-sec">SEC filings</h2><div className="cp-seg" role="group" aria-label="Filing type">{tabs.map(([k,l])=><button key={k} type="button" data-ahq-event="company_tab_selected" aria-pressed={k===tab} onClick={()=>setTab(k)}>{l}</button>)}</div></div>
  <ul className="cp-list cp-files">{f.groups[tab].map(x=><li key={x.url}><a href={x.url} target="_blank" rel="noopener noreferrer">{x.title}</a><span>{x.form}</span><span>{day(x.date+"T00:00:00Z")}</span></li>)}</ul>
  <p className="cp-note">Source: SEC EDGAR. <a href={f.url} target="_blank" rel="noopener noreferrer">See every filing</a></p></section>;
}
function Insiders({symbol}){
 const [rows,setRows]=useState(null);
 useEffect(()=>{let on=true;setRows(null);fetch("/api/us-insiders?symbol="+encodeURIComponent(symbol)).then(r=>r.ok?r.json():null).then(j=>on&&setRows(j?.ok?j.rows:false)).catch(()=>on&&setRows(false));return()=>{on=false;};},[symbol]);
 if(!rows)return null;
 return <section className="cp-card" aria-labelledby="cp-ins"><div className="cp-head"><h2 id="cp-ins">Insider trades</h2></div>
  {rows.length?<div className="cp-scroll"><table className="cp-table"><thead><tr><th scope="col">Insider</th><th scope="col">Trade</th><th scope="col">Value</th><th scope="col">Average price</th><th scope="col">Filed</th></tr></thead>
   <tbody>{rows.slice(0,10).map(r=><tr key={r.adsh}><th scope="row"><a href={filingUrl(r.issuerCik,r.adsh)} target="_blank" rel="noopener noreferrer">{r.owner||"Name not given"}</a><small>{r.role}</small></th><td>{r.side==="BUY"?"Buy":"Sell"}{r.plan10b51?" (planned)":""}</td><td>{usd(r.value)}</td><td>{ok(r.price)?"$"+r.price.toFixed(2):"—"}</td><td>{r.filed?day(r.filed+"T00:00:00Z"):"—"}</td></tr>)}</tbody></table></div>
   :<p className="cp-none">No open-market insider buys or sells in the filings we hold from the last 45 days.</p>}
  <p className="cp-note"><Link href="/tracker/us-insiders">All US insider trades</Link></p></section>;
}

function Holders({h}){
 if(!h?.rows.length)return null;
 return <section className="cp-card" aria-labelledby="cp-own"><div className="cp-head"><h2 id="cp-own">Famous investors who own it</h2></div>
  <div className="cp-scroll"><table className="cp-table"><thead><tr><th scope="col">Investor</th><th scope="col">Value</th><th scope="col">Share of its portfolio</th><th scope="col">Change in shares</th></tr></thead>
   <tbody>{h.rows.map(r=><tr key={r.id}><th scope="row"><Link href={"/tracker/us-big-players/"+r.id}>{r.name}</Link><small>{r.person}</small></th><td>{usd(r.value)}</td><td>{r.weight.toFixed(1)}%</td><td><Move p={r}/></td></tr>)}</tbody></table></div>
  <p className="cp-note">From SEC 13F filings, holdings at the quarter ending {month(h.period)}. They may have traded since.</p></section>;
}

function Shorts({rows}){
 return <section className="cp-card" aria-labelledby="cp-sh"><div className="cp-head"><h2 id="cp-sh">Short sellers</h2><p className="cp-read text-muted">{rows.reduce((a,r)=>a+r.pct,0).toFixed(2)}% of the company sold short by named funds</p></div>
  <ul className="cp-list">{rows.map(r=><li key={r.holder}><span className="cp-grow">{r.holder}<small>{day(r.date+"T00:00:00Z")}{ok(r.prev)&&r.prev!==r.pct?`, ${r.pct>r.prev?"up":"down"} from ${r.prev.toFixed(2)}%`:""}</small></span><b>{r.pct.toFixed(2)}%</b></li>)}</ul>
  <p className="cp-note">Positions of 0.5% or more, from the official register. <Link href="/tracker/short-sellers">All short sellers in Europe</Link></p></section>;
}
function SwedenInsiders({v}){
 return <section className="cp-card" aria-labelledby="cp-se"><div className="cp-head"><h2 id="cp-se">Insider trades</h2></div><div className="cp-scroll"><table className="cp-table"><thead><tr><th scope="col">Insider</th><th scope="col">Trade</th><th scope="col">Value</th><th scope="col">Average price</th><th scope="col">Traded</th></tr></thead>
  <tbody>{v.rows.map(t=><tr key={t.person+t.date+t.side}><th scope="row">{t.person}<small>{t.role}</small></th><td>{t.side==="BUY"?"Buy":"Sell"}</td><td>SEK {big(t.value)}</td><td>{t.price.toFixed(2)} {t.ccy}</td><td>{day(t.date+"T00:00:00Z")}</td></tr>)}</tbody></table></div>
  <p className="cp-note">Reported to Finansinspektionen in the last 30 days. <Link href="/tracker/sweden-insiders">All Swedish insider trades</Link></p></section>;
}
function TaiwanSales({s}){
 const m=x=>month(x+"-01"),d=[["Sales in "+m(s.month),"NT$"+big(s.sales)],["On a year earlier",pct(s.yoy,1)],["On the month before",pct(s.mom,1)],["Year so far",pct(s.ytdYoy,1)]];
 return <section className="cp-card" aria-labelledby="cp-tw"><div className="cp-head"><h2 id="cp-tw">Monthly sales</h2></div><dl className="cp-stats cp-four">{d.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
  {s.history.length>2&&<div className="cp-scroll" style={{marginTop:16}}><table className="cp-table"><thead><tr><th scope="col">Month</th>{s.history.slice(-12).map(h=><th scope="col" key={h[0]}>{m(h[0])}</th>)}</tr></thead><tbody><tr><th scope="row">Sales, NT$</th>{s.history.slice(-12).map(h=><td key={h[0]}>{big(h[1])}</td>)}</tr></tbody></table></div>}
  <p className="cp-note">Source: Taiwan Stock Exchange open data. <Link href="/markets/taiwan/monthly-sales">Every company&apos;s monthly sales</Link></p></section>;
}

export default function CompanyPage({symbol,market}){
 const [d,setD]=useState(null),[err,setErr]=useState(null),[n,setN]=useState(0);
 useEffect(()=>{const c=new AbortController();setD(null);setErr(null);
  fetch(`/api/company?market=${market}&symbol=${encodeURIComponent(symbol)}`,{signal:c.signal}).then(async r=>{const j=await r.json().catch(()=>null);if(j?.ok)setD(j);else setErr(r.status===404?"missing":"down");}).catch(e=>{if(e.name!=="AbortError")setErr("down");});
  return()=>c.abort();},[symbol,market,n]);
 const name=MARKET_TITLE[market]||market;
 useEffect(()=>{if(d)document.title=`${d.row.name} (${d.symbol}) | AlphaHedgeQuant`;},[d]);
 const crumbs=<nav aria-label="Breadcrumb" className="cp-crumbs"><Link href="/markets">Global markets</Link> / <Link href={"/markets/"+SLUG_OF[market]}>{name}</Link> / <span>{symbol}</span></nav>;
 if(err)return <div className="cp">{crumbs}<div className="cp-card cp-state"><h1>{err==="missing"?`We don't cover ${symbol} yet`:"This company didn't load"}</h1>
  <p>{err==="missing"?`AHQ tracks the largest listed companies in ${name}. Pick one from the list.`:"The price source did not answer. Try again in a minute."}</p>
  {err==="missing"?<Link className="btn-primary" href={"/markets/"+SLUG_OF[market]}>See {name} companies</Link>:<button type="button" className="btn-primary" onClick={()=>setN(n+1)}>Try again</button>}</div></div>;
 if(!d)return <div className="cp" aria-busy="true">{crumbs}<div className="cp-card cp-state"><p role="status">Loading {symbol}…</p></div></div>;
 const r=d.row,price=(v,c=r.currency)=>localPrice(v,market,d.quoteUnit,c);
 const pos=r.high52w>r.low52w?Math.max(0,Math.min(1,(r.price-r.low52w)/(r.high52w-r.low52w))):null,h=d.highlights;
 const stats=[["Market cap",usd(r.marketCap)],["P/E",plain(r.pe,"x")],["P/B",plain(r.pb,"x")],["EV / EBITDA",plain(r.evEbitda,"x")],["Return on equity",plain(r.roe,"%")],["Net margin",plain(r.netMargin,"%")],["Dividend yield",plain(d.dividends?.yield12m,"%")],["Debt / equity",plain(r.debtEquity,"x")],["RSI (14 days)",ok(r.rsi14)?r.rsi14.toFixed(0):"—"],["From 200-day average",pct(r.distSma200,1)],["Volume against usual",plain(r.relVolume,"x")],["Year to date",pct(r.perfYtd,1)]];
 return <div className="cp"><div className="cp-topbar">{crumbs}<CompanySearch compact label="Find another company"/></div>
  <header className="cp-top"><div className="cp-id"><Flag code={market} size={40}/><div><h1>{r.name}</h1><p>{[d.symbol,r.exchange,r.industry||r.sector].filter(Boolean).join(" · ")}</p></div></div>
   <div className="cp-px"><b>{price(r.price)}</b><span className={tone(r.changePct)}>{pct(r.changePct)} today</span></div></header>
  <PriceChart d={d} price={price}/>
  <section className="cp-card" aria-label="Key figures"><dl className="cp-stats">{stats.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
   {pos!==null&&<div className="cp-range"><span>{price(r.low52w)}</span><div><i style={{left:pos*100+"%"}}/></div><span>{price(r.high52w)}</span><small>52-week range</small></div>}
   {d.shareNote&&<p className="cp-note">{d.shareNote}</p>}</section>
  {(h.good.length>0||h.watch.length>0)&&<section className="cp-card cp-hl" aria-label="What stands out">{[["Working in its favour",h.good],["Worth checking",h.watch]].map(([t,l])=><div key={t}><h2>{t}</h2>{l.length?<ul>{l.map(x=><li key={x}>{x}</li>)}</ul>:<p className="text-muted">Nothing stands out in the figures we have.</p>}</div>)}</section>}
  <Financials key={d.symbol} d={d}/>
  <Compare d={d} name={name}/><Peers d={d} price={price}/>
  {d.world?.sales&&<TaiwanSales s={d.world.sales}/>}{d.world?.shorts&&<Shorts rows={d.world.shorts}/>}{d.world?.insiders&&<SwedenInsiders v={d.world.insiders}/>}
  {d.holders&&<Holders h={d.holders}/>}
  {market==="US"&&<Insiders symbol={d.symbol}/>}
  {d.filings&&<Filings key={"f"+d.symbol} f={d.filings}/>}
  <Dividends d={d} price={price}/>
  <p className="cp-src">Prices, dividends and reported financials: Yahoo Finance, delayed. Ratios, medians and highlights are calculated by AHQ{r.latestAnnualPeriod?` from accounts to ${month(r.latestAnnualPeriod)} and later quarters where reported`:""}. Market cap is in US dollars.{r.priceAsOf?` Price as of ${new Date(r.priceAsOf).toUTCString().slice(5,22)} UTC.`:""} Research and education only; not investment advice.</p>
 </div>;
}
