import {isInsightsOwner} from "@/lib/insightsOwnerAccess.mjs";
import {createCodes,listCodes,revokeCode,revokeGrant} from "@/lib/labCodes.mjs";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"}});

// Owner only: create, list and revoke AHQ Quant Lab access codes.
export async function GET(){
  if(!await isInsightsOwner())return reply({error:"Not found"},404);
  try{return reply(await listCodes())}catch{return reply({error:"Database unavailable"},503)}
}

export async function POST(req){
  if(!await isInsightsOwner())return reply({error:"Not found"},404);
  let b={};
  try{b=await req.json()}catch{}
  try{
    if(b.action==="create")return reply({codes:await createCodes(b)});
    if(b.action==="revoke_code"){await revokeCode(b.id);return reply({ok:true})}
    if(b.action==="revoke_grant"){await revokeGrant(b.userId);return reply({ok:true})}
    return reply({error:"Unknown action"},400);
  }catch{return reply({error:"Database unavailable"},503)}
}
