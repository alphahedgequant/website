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
export default async function QuantLabPage(){
  const a=await labAccess();
  if(a.ok)return <LabClient email={a.email} expiresAt={a.expiresAt||null}/>;
  return <LabLocked reason={a.reason} email={a.email||""}/>;
}
