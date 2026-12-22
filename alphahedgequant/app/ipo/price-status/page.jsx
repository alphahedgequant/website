// Operational status of the after-listing price store: which listed mainboard IPOs have price data, and the last
// error per symbol. No prices are shown here. Not indexed. ?run=1 runs a refresh step now (only due entries).
import {ipoDB,getValue} from "@/lib/ipoStore.mjs";
import {storedIpos} from "@/lib/ipoSnapshotServer.mjs";
import {ensureAftermarketFresh,aftermarketTargets} from "@/lib/ipoAftermarketFetch.mjs";
export const dynamic="force-dynamic";
export const maxDuration=60;
export const metadata={title:"IPO price data status | AlphaHedgeQuant",robots:{index:false,follow:false}};
export default async function PriceStatus({searchParams}){
 const sp=await searchParams;
 const sql=ipoDB();
 if(!sql)return <main style={{padding:40}}>Database not configured.</main>;
 const t=aftermarketTargets([...(await storedIpos()).values()]);
 const run=sp?.run==="1"?await ensureAftermarketFresh(t,{seconds:25,force:true}):null;
 const meta=(await getValue(sql,"ipo-after-meta").catch(()=>null))?.value||null;
 const rows=(await getValue(sql,"ipo-after").catch(()=>null))?.value?.rows||{};
 const cell={padding:"4px 10px",borderBottom:"1px solid #2a3140",fontSize:13,textAlign:"left"};
 return <main style={{maxWidth:900,margin:"0 auto",padding:"40px 20px",color:"#e8e6e1",fontFamily:"system-ui"}}>
  <h1 style={{fontSize:20}}>IPO after-listing price data</h1>
  <p style={{fontSize:13}}>Targets: {t.length}. With data: {t.filter(x=>rows[x.symbol]?.s).length}. Last run: {meta?.at||"none"}{meta?.pending!=null?`, pending ${meta.pending}`:""}{meta?.error?`, error: ${meta.error}`:""}.</p>
  {run?<p style={{fontSize:13}}>This request: {JSON.stringify(run)}</p>:null}
  <table style={{borderCollapse:"collapse",width:"100%"}}><thead><tr><th style={cell}>Symbol</th><th style={cell}>Listed</th><th style={cell}>Data</th><th style={cell}>Checked</th><th style={cell}>Last error or reason</th></tr></thead>
  <tbody>{t.map(x=>{const r=rows[x.symbol];return <tr key={x.symbol}><td style={cell}>{x.symbol}</td><td style={cell}>{x.listingDate}</td><td style={cell}>{r?.s?`yes (${r.s.sessions} sessions)`:r?"no":"not checked"}</td><td style={cell}>{r?.at?.slice(0,16)||""}</td><td style={cell}>{r?.err||r?.why||""}</td></tr>;})}</tbody></table>
 </main>;
}
