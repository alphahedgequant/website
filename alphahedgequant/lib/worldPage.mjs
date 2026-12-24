// Server-only: stored views for the public pages, shared for 10 minutes. The pages are cached, so reads start elsewhere (cron, API routes).
import {cache} from "react";
import {unstable_cache} from "next/cache";
import {ipoDB} from "./ipoStore.mjs";
import {worldView} from "./worldFetch.mjs";
const load=unstable_cache(async job=>{const sql=ipoDB(),v=sql?await worldView(sql,job):null;if(!v)throw new Error("not built yet");return v;},["world-v2"],{revalidate:600});
export const worldPage=cache(async job=>{try{return await load(job);}catch{return null;}});
