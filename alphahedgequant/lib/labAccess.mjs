import {auth,currentUser} from "@clerk/nextjs/server";
import {isInsightsOwner} from "@/lib/insightsOwnerAccess.mjs";
import {activeGrant} from "@/lib/labCodes.mjs";

// AHQ Quant Lab is a private team tool. Fail closed: a visitor gets in only when
//   - they are signed in with a VERIFIED email, and
//   - access was granted: they redeemed an access code (ahq_lab_grants, not revoked / expired),
//     or Clerk publicMetadata.labAccess === true, or the email is in AHQ_LAB_EMAILS, or they are the site owner.
// Later a paid plan can create a grant from the billing webhook.
export async function labAccess(){
  const {userId}=await auth();
  if(!userId)return {ok:false,reason:"signin"};
  let user;
  try{user=await currentUser()}catch{return {ok:false,reason:"error"}}
  if(!user||user.id!==userId)return {ok:false,reason:"signin"};
  const verified=(user.emailAddresses||[])
    .filter(e=>e.verification?.status==="verified")
    .map(e=>(e.emailAddress||"").trim().toLowerCase())
    .filter(Boolean);
  const primary=(user.primaryEmailAddress?.emailAddress||"").trim().toLowerCase();
  const email=verified.includes(primary)?primary:verified[0];
  if(!email)return {ok:false,reason:"unverified"};
  const list=(process.env.AHQ_LAB_EMAILS||"").split(",").map(s=>s.trim().toLowerCase()).filter(Boolean);
  if(user.publicMetadata?.labAccess===true||verified.some(e=>list.includes(e))||await isInsightsOwner())
    return {ok:true,email,userId,via:"owner"};
  let grant=null;
  try{grant=await activeGrant(userId)}catch{return {ok:false,reason:"error",email}}
  if(!grant)return {ok:false,reason:"noaccess",email,userId};
  return {ok:true,email,userId,via:"code",expiresAt:grant.expires_at||null};
}
