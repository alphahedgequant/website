// Server-only: the stored view for the /tracker/us-big-players pages, shared for 10 minutes.
import {cache} from "react";
import {unstable_cache} from "next/cache";
import {ipoDB} from "./ipoStore.mjs";
import {view13f,ensure13f,TTL} from "./us13fFetch.mjs";
const load=unstable_cache(async()=>{const sql=ipoDB(),v=sql?await view13f(sql):null;if(!v)throw new Error("not built yet");return v;},["us-13f-v1"],{revalidate:600});
export const bigPlayersView=cache(async()=>{try{return await load();}catch{return null;}});
export const isOld=v=>!v||Date.now()-Date.parse(v.at)>TTL;
export async function fill13f(){const sql=ipoDB();if(sql)await ensure13f(sql);}
