import {notFound} from "next/navigation";
import {isInsightsOwner} from "@/lib/insightsOwnerAccess.mjs";
import LabCodesAdmin from "./LabCodesAdmin";
export const dynamic="force-dynamic";
export const metadata={title:"Quant Lab codes | AlphaHedgeQuant",robots:{index:false,follow:false}};
// SERVER component: only the site owner receives this page. The JSON endpoint repeats the check.
export default async function LabCodesPage(){
  if(!await isInsightsOwner())notFound();
  return <LabCodesAdmin/>;
}
