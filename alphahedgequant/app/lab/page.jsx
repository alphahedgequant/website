import Link from "next/link";
import {labAccess} from "@/lib/labAccess.mjs";
import LabClient from "./LabClient";

export const dynamic="force-dynamic";
export const metadata={
  title:"AHQ Quant Lab (team) | AlphaHedgeQuant",
  robots:{index:false,follow:false}
};

// SERVER component: visitors without access never receive the lab UI. The API bridge repeats the check.
export default async function QuantLabPage(){
  const a=await labAccess();
  if(!a.ok){
    const msg=a.reason==="unverified"
      ?"Please verify your email address in your account settings first."
      :"AHQ Quant Lab is a private tool for the AHQ team and subscribers. Ask the AHQ admin to enable access for "+(a.email||"your account")+".";
    return <main className="mx-auto max-w-2xl px-5 py-20 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber">Private · AHQ Quant Lab</p>
      <h1 className="mt-3 text-3xl font-semibold text-body">Access required</h1>
      <p className="mt-4 text-muted">{msg}</p>
      <Link href="/" className="btn-primary mt-8 inline-block">Back to home</Link>
    </main>;
  }
  return <LabClient email={a.email}/>;
}
