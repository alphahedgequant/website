// Status of the after-listing price store (when it was refreshed, how many issues have data).
// A view also starts a background refresh when the store is stale, like the IPO pages do.
import {after} from "next/server";
import {ipoDB,getValue} from "@/lib/ipoStore.mjs";
import {storedIpos} from "@/lib/ipoSnapshotServer.mjs";
import {ensureAftermarketFresh,aftermarketTargets} from "@/lib/ipoAftermarketFetch.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
export async function GET(){
 const sql=ipoDB();
 if(!sql)return Response.json({ok:false,error:"Database not configured"},{status:503});
 const meta=(await getValue(sql,"ipo-after-meta").catch(()=>null))?.value||null;
 let targets=0;
 try{const all=[...(await storedIpos()).values()];const t=aftermarketTargets(all);targets=t.length;after(()=>ensureAftermarketFresh(t));}catch{}
 return Response.json({ok:true,targets,meta},{headers:{"Cache-Control":"no-store"}});
}
