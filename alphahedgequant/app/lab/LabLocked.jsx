"use client";
import {useState} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";

const PREVIEW=[
  ["Data & stock screener","2,490 NSE stocks: sector, ADV, gamma, IV, P/E, growth, any filter",false],
  ["ETF overnight","Buy strong ETFs at 15:25, sell next morning"],
  ["F&O overnight momentum","Top 5 futures by overnight drift"],
  ["Time-series momentum","13 ETFs, monthly trend"],
  ["Nifty expiry-eve strangle","Sell the day before weekly expiry"],
  ["Your own Python script","Write a strategy, get the same reports",false],
  ["PDF and Excel reports","Tearsheet, yearly returns, every trade",false],
];

export default function LabLocked({reason,email}){
  const router=useRouter();
  const [code,setCode]=useState("");
  const [msg,setMsg]=useState("");
  const [busy,setBusy]=useState(false);
  const signedIn=reason!=="signin";

  async function unlock(e){
    e.preventDefault();
    if(!code.trim()){setMsg("Enter your code first");return}
    setBusy(true);setMsg("");
    try{
      const r=await fetch("/api/lab-access/redeem",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({code})});
      const j=await r.json().catch(()=>({}));
      if(r.ok){setMsg("Unlocked. Opening the lab…");router.refresh();return}
      setMsg(j.error||"That code didn't work. Check it and try again.");
    }catch{setMsg("Network problem. Try again.")}
    setBusy(false);
  }

  return <main className="mx-auto max-w-4xl px-5 py-14">
    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber">AHQ Quant Lab</p>
    <h1 className="mt-3 text-3xl font-semibold text-body md:text-4xl">Backtest like the AHQ desk</h1>
    <p className="mt-3 max-w-2xl text-muted">Explore 2,490 NSE stocks with any filter, then run AHQ's strategies or your own Python script on them: the last two years, every cost included, with a PDF tearsheet and an Excel workbook for every run.</p>

    <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {PREVIEW.map(([t,d,locked=true])=><div key={t} className="card p-4">
        <p className="text-sm font-semibold text-body">{t}</p>
        <p className="mt-1 text-xs text-muted">{d}</p>
        {locked&&<p className="mt-2 text-xs text-muted">🔒 Sharpe ·· · CAGR ··</p>}
      </div>)}
    </div>

    <section className="card mx-auto mt-10 max-w-md p-6 text-center">
      <p className="text-lg font-semibold text-body">Unlock with an access code</p>
      {!signedIn&&<>
        <p className="mt-2 text-sm text-muted">Sign in first, then enter the code you were given. One code unlocks one account.</p>
        <Link href="/sign-in?redirect_url=/lab" className="btn-primary mt-5 inline-block">Sign in to unlock</Link>
      </>}
      {signedIn&&reason==="unverified"&&<p className="mt-2 text-sm text-muted">Verify your email address in your account settings, then come back.</p>}
      {signedIn&&reason!=="unverified"&&<form onSubmit={unlock}>
        <p className="mt-2 text-sm text-muted">Signed in as {email}. Got a code from AHQ? Enter it below.</p>
        <div className="mt-4 flex gap-2">
          <input value={code} onChange={e=>{setCode(e.target.value);setMsg("")}} placeholder="AHQ-7K3P-Q9XD" autoComplete="off" spellCheck={false}
            className="min-w-0 flex-1 rounded border border-line bg-ink px-3 py-2 font-mono uppercase tracking-wider text-body outline-none focus:border-amber/60"/>
          <button className="btn-primary disabled:opacity-50" disabled={busy}>Unlock</button>
        </div>
        {msg&&<p className={`mt-3 text-sm ${msg.startsWith("Unlocked")?"text-gain":"text-loss"}`}>{msg}</p>}
        <p className="mt-4 text-xs text-muted">No code? Write to the AHQ team to request access.</p>
      </form>}
    </section>
  </main>;
}
