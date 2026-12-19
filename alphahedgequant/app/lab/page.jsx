import {redirect} from "next/navigation";
import {labAccess} from "@/lib/labAccess.mjs";
import LabClient from "./LabClient";
import LabLocked from "./LabLocked";

export const dynamic="force-dynamic";
export const metadata={
  title:"AHQ Quant Lab | AlphaHedgeQuant",
  description:"Backtest AHQ strategies and your own Python strategies on Indian market data. Unlock with an access code.",
  alternates:{canonical:"/lab"},
};

// SERVER component: only unlocked accounts receive the lab UI. Everyone else gets the public landing with the
// code box. The API bridge (/api/lab/*) repeats the access check on every call.
// Unlocked accounts go straight to the full Lab (/lab/app). ?classic=1 keeps the older built-in view.
export default async function QuantLabPage({searchParams}){
  const a=await labAccess();
  const sp=(await searchParams)||{};
  if(a.ok&&sp.classic==="1")return <LabClient email={a.email} expiresAt={a.expiresAt||null}/>;
  if(a.ok)redirect("/lab/app");
  return <LabLocked reason={a.reason} email={a.email||""}/>;
}
