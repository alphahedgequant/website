"use client";
import {useEffect,useState} from "react";

const field="bg-ink border border-line rounded px-2.5 py-2 text-sm text-body outline-none focus:border-amber/60";
const day=s=>s?String(s).slice(0,10):"—";

export default function LabCodesAdmin(){
  const [data,setData]=useState({codes:[],grants:[]});
  const [form,setForm]=useState({label:"",count:1,maxUses:1,accessDays:"",redeemDays:""});
  const [fresh,setFresh]=useState([]);
  const [err,setErr]=useState("");

  async function load(){
    const r=await fetch("/api/admin/lab-codes",{cache:"no-store"});
    const j=await r.json().catch(()=>({}));
    if(r.ok)setData(j);else setErr(j.error||"Could not load codes");
  }
  useEffect(()=>{load()},[]);

  async function post(body){
    setErr("");
    const r=await fetch("/api/admin/lab-codes",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});
    const j=await r.json().catch(()=>({}));
    if(!r.ok){setErr(j.error||"Failed");return null}
    return j;
  }
  async function create(){
    if(!form.label.trim()){setErr("Add a note, e.g. who the code is for");return}
    const j=await post({action:"create",...form});
    if(j){setFresh(j.codes);load()}
  }
  const set=k=>e=>setForm(f=>({...f,[k]:e.target.value}));
  const grantsFor=id=>data.grants.filter(g=>g.code_id===id);

  return <main className="mx-auto max-w-5xl px-5 py-10">
    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber">Owner only</p>
    <h1 className="mt-2 text-3xl font-semibold text-body">Quant Lab access codes</h1>
    <p className="mt-2 text-sm text-muted">Give a code to a person. They sign in at alphahedgequant.com/lab, enter it once, and their account is unlocked. Codes are stored scrambled, so copy a new code now: it can't be shown again.</p>

    <section className="card mt-8 p-5">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">Create codes</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-5">
        <label className="text-xs text-muted sm:col-span-2">Note (who it's for)<input className={field+" mt-1 w-full"} value={form.label} onChange={set("label")} placeholder="Rahul, research desk"/></label>
        <label className="text-xs text-muted">How many codes<input type="number" min="1" max="20" className={field+" mt-1 w-full"} value={form.count} onChange={set("count")}/></label>
        <label className="text-xs text-muted">Uses per code<input type="number" min="1" max="500" className={field+" mt-1 w-full"} value={form.maxUses} onChange={set("maxUses")}/></label>
        <label className="text-xs text-muted">Access lasts (days, blank = always)<input type="number" min="1" className={field+" mt-1 w-full"} value={form.accessDays} onChange={set("accessDays")}/></label>
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <label className="text-xs text-muted">Must be used within (days, blank = no limit)<input type="number" min="1" className={field+" mt-1 w-40"} value={form.redeemDays} onChange={set("redeemDays")}/></label>
        <button className="btn-primary" onClick={create}>Create</button>
      </div>
      {err&&<p className="mt-3 text-sm text-loss">{err}</p>}
      {fresh.length>0&&<div className="mt-4 rounded border border-amber/50 bg-amber/10 p-3">
        <p className="text-sm text-body">New codes. Copy them now:</p>
        {fresh.map(c=><div key={c} className="mt-2 flex items-center gap-3">
          <code className="text-lg tracking-wider text-amber">{c}</code>
          <button className="text-xs text-muted underline" onClick={()=>navigator.clipboard?.writeText(c)}>Copy</button>
        </div>)}
      </div>}
    </section>

    <section className="card mt-6 p-5">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">Codes and who used them</h2>
      {data.codes.length===0?<p className="mt-3 text-sm text-muted">No codes yet.</p>:
      <div className="mt-3 overflow-x-auto"><table className="w-full text-sm">
        <thead><tr className="border-b border-line text-left text-xs text-muted"><th className="py-2">Note</th><th>Used</th><th>Access</th><th>Created</th><th>Unlocked accounts</th><th></th></tr></thead>
        <tbody>{data.codes.map(c=><tr key={c.id} className="border-b border-line/60 align-top">
          <td className="py-2 text-body">{c.label||"—"}{c.revoked&&<span className="ml-2 text-xs text-loss">revoked</span>}</td>
          <td>{c.uses}/{c.max_uses}</td>
          <td>{c.access_days?`${c.access_days} days`:"always"}</td>
          <td className="text-muted">{day(c.created_at)}</td>
          <td>{grantsFor(c.id).map(g=><div key={g.user_id} className="flex items-center gap-2">
            <span className={g.revoked?"text-muted line-through":"text-body"}>{g.email}</span>
            <span className="text-xs text-muted">{g.expires_at?`until ${day(g.expires_at)}`:""}</span>
            {!g.revoked&&<button className="text-xs text-loss underline" onClick={async()=>{if(confirm(`Lock ${g.email} out of Quant Lab?`)&&await post({action:"revoke_grant",userId:g.user_id}))load()}}>remove</button>}
          </div>)}</td>
          <td>{!c.revoked&&<button className="text-xs text-loss underline" onClick={async()=>{if(confirm("Revoke this code? Everyone who used it loses access.")&&await post({action:"revoke_code",id:c.id}))load()}}>revoke</button>}</td>
        </tr>)}</tbody>
      </table></div>}
    </section>
  </main>;
}
