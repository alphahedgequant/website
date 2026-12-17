import {labAccess} from "@/lib/labAccess.mjs";
import {redeem} from "@/lib/labCodes.mjs";
import {useRequestQuota,quotaResponse} from "@/lib/serverRateLimit.mjs";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});

// Signed-in users enter an access code to unlock AHQ Quant Lab. 5 tries per 10 minutes per account.
export async function POST(req){
  const a=await labAccess();
  if(a.ok)return reply({ok:true,already:true});
  if(a.reason==="signin")return reply({error:"Sign in first, then enter your code."},401);
  if(a.reason==="unverified")return reply({error:"Verify your email address first."},403);
  if(a.reason!=="noaccess")return reply({error:"Unlocking is temporarily unavailable. Try again shortly."},503);
  const userId=a.userId;
  try{
    const q=await useRequestQuota({namespace:"lab-redeem",identity:userId,limit:5,windowSeconds:600});
    if(!q.allowed)return quotaResponse(q);
  }catch{return reply({error:"Unlocking is temporarily unavailable. Try again shortly."},503)}
  let body={};
  try{body=await req.json()}catch{}
  const code=String(body.code||"").slice(0,40);
  try{
    const r=await redeem(userId,a.email,code);
    if(!r.ok)return reply({error:"That code isn't valid, has expired, or was already used."},400);
    return reply({ok:true,expiresAt:r.expiresAt});
  }catch{return reply({error:"Unlocking is temporarily unavailable. Try again shortly."},503)}
}
