// Status of the after-listing price store (when it was refreshed, how many issues have data).
// A view also starts a background refresh when the store is stale, like the IPO pages do.
import {after} from "next/server";
import {ipoDB,getValue} from "@/lib/ipoStore.mjs";
import {storedIpos} from "@/lib/ipoSnapshotServer.mjs";
import {sweepIpos} from "@/lib/ipoSweep.mjs";
import {ensureAftermarketFresh,aftermarketTargets} from "@/lib/ipoAftermarketFetch.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
export async function GET(request){
 const sql=ipoDB();
 if(!sql)return Response.json({ok:false,error:"Database not configured"},{status:503});
 const meta=(await getValue(sql,"ipo-after-meta").catch(()=>null))?.value||null;
 // Per-symbol state (no prices): whether a summary exists and the last error, for checking the refresh.
 const store=(await getValue(sql,"ipo-after").catch(()=>null))?.value?.rows||{};
 const symbols=Object.fromEntries(Object.entries(store).map(([k,v])=>[k,{data:Boolean(v?.s),at:v?.at||null,err:v?.err||null}]));
 let targets=0,run=null;
 try{
  const all=[...(await storedIpos()).values()];const t=aftermarketTargets(all);targets=t.length;
  // ?run=1 refreshes now (still only when stale and not already running) and reports the result.
  if(new URL(request.url).searchParams.get("run")==="1"){const sweep=await sweepIpos(sql,all,{seconds:28});run={...(await ensureAftermarketFresh(t,{seconds:20})),sweep};}
  else after(()=>ensureAftermarketFresh(t));
 }catch(e){run={error:String(e?.message||e).slice(0,200)};}
 return Response.json({ok:true,targets,meta,run,symbols},{headers:{"Cache-Control":"no-store"}});
}
