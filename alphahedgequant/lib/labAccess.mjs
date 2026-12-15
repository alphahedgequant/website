import {auth,currentUser} from "@clerk/nextjs/server";
import {isInsightsOwner} from "@/lib/insightsOwnerAccess.mjs";

// AHQ Quant Lab is a private team tool. Fail closed: a visitor gets in only when
//   - they are signed in with a VERIFIED email, and
//   - the owner granted access: Clerk publicMetadata.labAccess === true (set per user in the Clerk dashboard),
//     or the verified email is listed in AHQ_LAB_EMAILS (comma separated), or they are the site owner.
// Later a paid plan can simply set publicMetadata.labAccess from the billing webhook.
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
  const granted=user.publicMetadata?.labAccess===true||verified.some(e=>list.includes(e))||await isInsightsOwner();
  if(!granted)return {ok:false,reason:"noaccess",email};
  return {ok:true,email,userId};
}
