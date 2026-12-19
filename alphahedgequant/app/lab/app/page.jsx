import {redirect} from "next/navigation";
import {labAccess} from "@/lib/labAccess.mjs";
import LabFrame from "./LabFrame";

export const dynamic="force-dynamic";
export const metadata={
  title:"AHQ Quant Lab | AlphaHedgeQuant",
  robots:{index:false,follow:false},
};

// The full AHQ Quant Lab inside the normal site layout (nav, footer, theme). Only unlocked accounts get here;
// the Lab document itself (/lab/frame) and every call it makes (/api/lab/*) re-check access on the server.
export default async function LabAppPage(){
  const a=await labAccess();
  if(!a.ok)redirect("/lab");
  const until=a.expiresAt?String(a.expiresAt).slice(0,10):null;
  return (
    <section className="max-w-shell mx-auto px-5 md:px-10 pt-8 md:pt-10 pb-12">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
        <div>
          <p className="eyebrow">AHQ Quant Lab</p>
          <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight mt-2">Backtest like the AHQ desk</h1>
          <p className="text-muted text-sm mt-2 max-w-2xl">Our Indian market data, exact NSE charges, and a full tear sheet with PDF and Excel for every run.</p>
        </div>
        <div className="flex flex-col items-end gap-1.5 text-right">
          <span className="inline-flex items-center gap-2 rounded-md border border-amber/40 bg-amber/10 px-3 py-1.5 text-[12px] font-semibold text-body">
            <span className="h-1.5 w-1.5 rounded-full bg-gain" aria-hidden="true" />Access granted
          </span>
          <span className="font-mono text-[11px] tracking-wide text-muted">{a.email}{until?` · until ${until}`:""}</span>
        </div>
      </div>
      <LabFrame/>
    </section>
  );
}
