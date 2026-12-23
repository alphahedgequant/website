// Shown by the app when there is no connection and the page was not opened before.
export const metadata={title:"You are offline | AlphaHedgeQuant",robots:{index:false,follow:false}};
export default function Offline(){
 return <main style={{minHeight:"70vh",display:"grid",placeItems:"center",padding:"40px 20px",textAlign:"center"}}>
  <div style={{maxWidth:460}}>
   <h1 style={{fontSize:28,margin:"0 0 10px"}}>No connection right now</h1>
   <p style={{lineHeight:1.6,opacity:.8,margin:"0 0 18px"}}>Pages you opened before are still available. Live IPO and market figures will update as soon as you are back online.</p>
   <p><a href="/ipo/today" style={{color:"#d7b477"}}>Try IPOs today</a> · <a href="/" style={{color:"#d7b477"}}>Home</a></p>
  </div>
 </main>;
}
