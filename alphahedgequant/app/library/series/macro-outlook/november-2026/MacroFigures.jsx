import React from "react";

// Values reproduce the approved November 2026 publication (data cut-off
// 1 December 2026). These charts are static research exhibits, not a live feed.
// Palette and exhibit frame match the October 2026 report.
const COLORS={navy:"#263449",gold:"#88632d",ink:"#263449",muted:"#52627b",teal:"#8a7a63",red:"#a52c31",line:"#d7cbb8",track:"#E8E4DC"};
function Exhibit({number,title,dek,source,children,footnote}){
 return <figure className="macro-figure" aria-label={"Figure "+number+": "+title}>
  <figcaption className="macro-figure-head"><div><span>FIGURE {number} / NOVEMBER 2026</span><h3>{title}</h3><p>{dek}</p></div></figcaption>
  <div className="macro-figure-visual">{children}</div>
  <div className="macro-figure-foot"><span>SOURCE: {source}</span>{footnote&&<span>{footnote}</span>}</div>
 </figure>;
}
function Label({x,y,children,anchor="middle",size=12,color=COLORS.muted,weight=500}){
 return <text x={x} y={y} textAnchor={anchor} fill={color} fontSize={size} fontWeight={weight} fontFamily="DM Sans, system-ui, sans-serif">{children}</text>;
}
const pct=v=>(v>0?"+":v<0?"−":"")+Math.abs(v).toFixed(1)+"%";
const crore=v=>(v<0?"−₹":"₹")+Math.abs(v).toLocaleString("en-IN")+" cr";
// Horizontal bars on one shared, zero-based scale. Negative values extend left
// of the zero line; an optional reference line marks a benchmark.
function HBars({rows,min=0,max,format=pct,reference,referenceLabel,legend}){
 const left=250,width=410,rowH=40,top=legend?46:22,h=top+rows.length*rowH+30;
 const x=v=>left+width*(v-min)/(max-min),zero=x(0);
 return <svg viewBox={"0 0 760 "+h} role="img" aria-label={rows.map(r=>r[0]+" "+format(r[1])).join("; ")}>
  {legend&&legend.map(([name,color],i)=><g key={name}><rect x={left+i*170} y="12" width="14" height="10" rx="2" fill={color}/><Label x={left+20+i*170} y={21} anchor="start" size={11}>{name}</Label></g>)}
  {rows.map(([name,v,color],i)=>{const y=top+i*rowH,bx=v>=0?zero:x(v),bw=Math.abs(x(v)-zero);return <g key={name}>
   <Label x={left-14} y={y+18} anchor="end" size={12} color={COLORS.ink} weight={600}>{name}</Label>
   <rect x={left} y={y} width={width} height="26" rx="3" fill={COLORS.track}/>
   <rect x={bx} y={y} width={Math.max(bw,1.5)} height="26" rx="3" fill={color||COLORS.navy}/>
   <Label x={v>=0?bx+bw+8:zero+8} y={y+18} anchor="start" size={12.5} color={COLORS.ink} weight={750}>{format(v)}</Label>
  </g>})}
  {min<0&&<line x1={zero} x2={zero} y1={top-6} y2={top+rows.length*rowH} stroke={COLORS.ink} strokeWidth="1"/>}
  {reference!=null&&<g><line x1={x(reference)} x2={x(reference)} y1={top-8} y2={top+rows.length*rowH} stroke={COLORS.red} strokeWidth="1.6" strokeDasharray="5 5"/><Label x={x(reference)} y={top+rows.length*rowH+18} size={11} color={COLORS.red} weight={700}>{referenceLabel}</Label></g>}
 </svg>;
}
export function GDPChart(){
 const rows=[["Exports",15.3,COLORS.gold],["Finance, real estate",11.8,COLORS.navy],["Utilities",10.8,COLORS.navy],["Investment (GFCF)",10.4,COLORS.gold],["Construction",9.8,COLORS.navy],["Manufacturing",9.3,COLORS.navy],["Household spending",7.1,COLORS.gold],["Trade, hotels, transport",6.9,COLORS.navy]];
 return <Exhibit number="01" title="Investment and exports grew faster than the economy" dek="Real growth by spending component (gold) and producing sector (navy). The dashed line is headline GDP growth of 7.9%." source="MoSPI, Q2 FY2026-27 GDP estimates, 30 November 2026" footnote="Year-on-year change, % · constant 2022-23 prices">
  <HBars rows={rows} max={17} reference={7.9} referenceLabel="GDP 7.9%" legend={[["Who spent it",COLORS.gold],["Who produced it",COLORS.navy]]}/>
 </Exhibit>;
}
export function IndustryChart(){
 const rows=[["IIP: electricity",23.3,COLORS.navy],["IIP: capital goods",22.5,COLORS.navy],["IIP: consumer durables",21.4,COLORS.navy],["IIP: manufacturing",14.3,COLORS.navy],["IIP: overall",13.2,COLORS.navy],["Core: coal",23.1,COLORS.gold],["Core: electricity",21.6,COLORS.gold],["Core: cement",15.4,COLORS.gold],["Core: overall",10.9,COLORS.gold],["Core: steel",7.3,COLORS.gold],["Core: fertilisers",-12.2,COLORS.red]];
 return <Exhibit number="02" title="October output jumped across industry, from a weak base" dek="Factory output (IIP) and the eight core industries. October 2025 IIP fell 0.9% and core grew only 0.8%, so part of this jump is a base effect." source="MoSPI October 2026 IIP quick estimates; DPIIT October 2026 core industries" footnote="Year-on-year change, % · provisional">
  <HBars rows={rows} min={-15} max={26} legend={[["Factory output (IIP)",COLORS.navy],["Core industries",COLORS.gold]]}/>
 </Exhibit>;
}
export function InflationChart(){
 const months=["JAN","JUL","AUG","SEP","OCT"],cpi=[2.74,4.5,4.8,5.54,6.09],xs=[120,330,430,530,630];
 const y=v=>262-v*32;
 return <Exhibit number="03" title="Retail inflation has climbed past the repo rate" dek="CPI inflation in 2026 against the RBI repo rate and the 2–6% tolerance band. February–June are not shown because they were not in the sources read." source="MoSPI CPI releases; RBI policy statements" footnote="Year-on-year CPI, % · dashed segment spans unshown months">
  <svg viewBox="0 0 760 310" role="img" aria-label="CPI inflation 2.74% in January, about 4.5% in July, 4.8% in August, 5.54% in September and 6.09% in October 2026. Repo rate 5.25% until 7 October, then 5.50%.">
   <rect x="90" y={y(6)} width="580" height={y(2)-y(6)} fill="#F0ECE3"/>
   {[0,2,4,6].map(t=><g key={t}><line x1="90" x2="670" y1={y(t)} y2={y(t)} stroke={COLORS.line}/><Label x={80} y={y(t)+4} anchor="end" size={11}>{t}%</Label></g>)}
   <Label x={676} y={y(6)+4} anchor="start" size={11} color={COLORS.ink} weight={700}>6% limit</Label>
   <path d={"M90 "+y(5.25)+" H600 V"+y(5.5)+" H670"} stroke={COLORS.navy} strokeWidth="2.5" fill="none"/>
   <Label x={676} y={y(5.5)+16} anchor="start" size={11} color={COLORS.navy} weight={700}>Repo 5.50%</Label>
   <path d={"M"+xs[0]+" "+y(cpi[0])+" L"+xs[1]+" "+y(cpi[1])} stroke={COLORS.red} strokeWidth="2.5" strokeDasharray="5 6" fill="none"/>
   <path d={"M"+xs.slice(1).map((x,i)=>x+" "+y(cpi[i+1])).join(" L")} stroke={COLORS.red} strokeWidth="3.5" fill="none" strokeLinecap="round"/>
   {xs.map((x,i)=><g key={i}><circle cx={x} cy={y(cpi[i])} r="6" fill={COLORS.red} stroke="#fff" strokeWidth="2"/><Label x={x} y={286} size={11} color={COLORS.ink} weight={700}>{months[i]}</Label></g>)}
   <Label x={xs[0]} y={y(cpi[0])-14} size={13} color={COLORS.red} weight={750}>2.74%</Label>
   <Label x={xs[3]} y={y(cpi[3])-14} size={13} color={COLORS.red} weight={750}>5.54%</Label>
   <Label x={xs[4]} y={y(cpi[4])-14} size={14} color={COLORS.red} weight={750}>6.09%</Label>
  </svg>
 </Exhibit>;
}
export function GSTChart(){
 const rows=[["Gross, imports",40.7,COLORS.navy],["Gross, total",27.2,COLORS.navy],["Gross, domestic",22.2,COLORS.navy],["Refunds paid",113.6,COLORS.red],["Net, total",16.8,COLORS.gold],["Net, 8 months (Apr–Nov)",13.1,COLORS.gold]];
 return <Exhibit number="04" title="Import tax grew fastest; refunds more than doubled" dek="November 2026 GST against November 2025, which grew only 0.7% after rate cuts. The eight-month net figure is the better gauge of the economy." source="GSTN provisional November 2026 statement, 1 December" footnote="Gross ₹2,16,547 cr · refunds ₹38,865 cr · net ₹1,77,682 cr · YoY %">
  <HBars rows={rows} max={125} legend={[["Collections",COLORS.navy],["Refunds",COLORS.red],["Net",COLORS.gold]]}/>
 </Exhibit>;
}
export function FiscalChart(){
 const rows=[["Capital expenditure",57.7,COLORS.navy],["Fiscal deficit",56.3,COLORS.red],["Total spending",54.3,COLORS.navy],["Total receipts",53.4,COLORS.gold],["Net tax revenue",47.3,COLORS.gold]];
 return <Exhibit number="05" title="Spending and capex on schedule; tax collection lagging" dek="Share of the full-year FY27 budget used in April–October. Seven months are 58.3% of the year: bars short of the line are behind schedule." source="Controller General of Accounts, April–October FY27, 30 November 2026" footnote="% of budget estimate · deficit ₹9.54 lakh crore · capex ₹7.05 lakh crore">
  <HBars rows={rows} max={70} format={v=>v.toFixed(1)+"%"} reference={58.3} referenceLabel="58.3% of year gone" legend={[["Spending",COLORS.navy],["Income",COLORS.gold],["Deficit",COLORS.red]]}/>
 </Exhibit>;
}
export function MarketChart(){
 const rows=[["Realty",21.0,COLORS.gold],["Bank Nifty",18.5,COLORS.navy],["Nifty 50",13.4,COLORS.navy],["Midcap 100",9.9,COLORS.navy],["Smallcap 100",6.5,COLORS.navy],["IT",2.6,COLORS.gold],["Metal",1.7,COLORS.gold],["Telecom",-2.2,COLORS.red]];
 return <Exhibit number="06" title="Banks and property led; IT and telecom were left behind" dek="Index returns in November 2026. The Nifty 50 closed at 26,150.55, its best month since 2020." source="NSE index data, November 2026" footnote="Change over the month, %">
  <HBars rows={rows} min={-5} max={24} legend={[["Broad index",COLORS.navy],["Sector",COLORS.gold]]}/>
 </Exhibit>;
}
export function FlowsChart(){
 const rows=[["Foreign · September",-35861,COLORS.red],["Foreign · October",-34843,COLORS.red],["Foreign · November",135884,COLORS.navy],["Domestic funds · November",-57760,COLORS.red]];
 return <Exhibit number="07" title="Foreigners flipped from steady sellers to record buyers" dek="Net buying (+) or selling (−) of Indian shares in the cash market. Domestic institutions sold into the rally." source="Depository data (Sep, Oct) and exchange data (Nov)" footnote="₹ crore · other tallies put November FPI buying at ₹1.54–1.58 lakh crore">
  <HBars rows={rows} min={-80000} max={170000} format={v=>(v<0?"−₹":"+₹")+Math.abs(v).toLocaleString("en-IN")+" cr"}/>
 </Exhibit>;
}
export function FundsChart(){
 const rows=[["SIP contributions",32160,COLORS.gold],["Equity funds",32994,COLORS.navy],["Equity ETFs",12974,COLORS.navy],["Large & mid-cap funds",8484,COLORS.navy],["Small-cap funds",6408,COLORS.navy],["Gold ETFs",3474,COLORS.gold],["Silver ETFs",3092,COLORS.gold]];
 return <Exhibit number="08" title="SIPs held near a record as lump-sum equity flows cooled" dek="Mutual fund flows in October 2026, the latest AMFI month at cut-off. November data are due around 10 December." source="AMFI, October 2026 monthly data" footnote="₹ crore · net inflows">
  <HBars rows={rows} max={40000} format={crore}/>
 </Exhibit>;
}
export function ValuationChart(){
 const cases=[["BEAR · 25%",23500,COLORS.red,"16.5x"],["BASE LOW",24900,COLORS.navy,"17.5x"],["NOW",26151,COLORS.teal,"18.4x"],["BASE HIGH",27100,COLORS.navy,"19x"],["BULL · 20%",27800,COLORS.gold,"19.5x"]];
 const lo=22500,hi=28500,y=v=>250-200*(v-lo)/(hi-lo);
 return <Exhibit number="09" title="Fair value with a thin margin of safety" dek="Dots, not bars: the scale starts at 22,500 to show the spread. Hypothetical Nifty levels from FY28 earnings of about ₹1,425 per share at different P/E multiples. Scenarios, not forecasts or price targets." source="AlphaHedgeQuant scenario assumptions; analyst FY28 EPS consensus" footnote="Nifty 50 index level · base case probability 55%">
  <svg viewBox="0 0 760 310" role="img" aria-label="Bear 23,500 at 16.5 times; base range 24,900 to 27,100 at 17.5 to 19 times; current 26,151 at 18.4 times; bull 27,800 at 19.5 times.">
   {[23000,24000,25000,26000,27000,28000].map(t=><g key={t}><line x1="80" x2="700" y1={y(t)} y2={y(t)} stroke={COLORS.line}/><Label x={70} y={y(t)+4} anchor="end" size={11}>{t.toLocaleString("en-IN")}</Label></g>)}
   {cases.map(([name,v,color,pe],i)=>{const x=120+i*128;return <g key={name}>
    <line x1={x+39} x2={x+39} y1={y(v)} y2="250" stroke={COLORS.line} strokeWidth="2" strokeDasharray="3 4"/><circle cx={x+39} cy={y(v)} r="11" fill={color} stroke="#fff" strokeWidth="2.5"/>
    <Label x={x+39} y={y(v)-20} size={13} color={COLORS.ink} weight={750}>{v.toLocaleString("en-IN")}</Label>
    <Label x={x+39} y={272} size={11} color={COLORS.ink} weight={700}>{name}</Label>
    <Label x={x+39} y={290} size={11}>{pe}</Label>
   </g>})}
  </svg>
 </Exhibit>;
}
export function MacroFigures({section}){
 if(section==="gdp")return <GDPChart/>;
 if(section==="industry")return <IndustryChart/>;
 if(section==="inflation")return <InflationChart/>;
 if(section==="gst")return <GSTChart/>;
 if(section==="fiscal")return <FiscalChart/>;
 if(section==="markets")return <><MarketChart/><FlowsChart/></>;
 if(section==="funds")return <FundsChart/>;
 if(section==="valuation")return <ValuationChart/>;
 return null;
}
