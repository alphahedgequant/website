import {redirect} from "next/navigation";
import {labAccess} from "@/lib/labAccess.mjs";
import LabFrame from "./LabFrame";

export const dynamic="force-dynamic";
export const metadata={
  title:"AHQ Quant Lab | AlphaHedgeQuant",
  robots:{index:false,follow:false},
};

// The full AHQ Quant Lab, full screen under the site nav. Only unlocked accounts get here; the Lab document
// (/lab/frame) and every call it makes (/api/lab/*) re-check access on the server.
export default async function LabAppPage(){
  const a=await labAccess();
  if(!a.ok)redirect("/lab");
  return <LabFrame/>;
}
