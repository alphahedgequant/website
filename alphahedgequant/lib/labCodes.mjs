// AHQ Quant Lab access codes. The owner hands a code to a person; the person, signed in, enters it once and
// their account is unlocked. Only an HMAC of each code is stored, so a database leak reveals no working code.
import {createHmac,randomInt} from "node:crypto";
import {neon} from "@neondatabase/serverless";

const ALPHABET="23456789ABCDEFGHJKLMNPQRSTUVWXYZ";   // no 0/O or 1/I: easy to read out over the phone
let schema=null;

function db(){
  const url=process.env.NEON_DATABASE_URL;
  if(!url)throw Error("Database is not configured");
  return neon(url);
}

async function ready(sql){
  schema??=(async()=>{
    await sql`CREATE TABLE IF NOT EXISTS ahq_lab_codes(
      id SERIAL PRIMARY KEY,
      code_hash CHAR(64) NOT NULL UNIQUE,
      label TEXT NOT NULL DEFAULT '',
      max_uses INTEGER NOT NULL DEFAULT 1,
      uses INTEGER NOT NULL DEFAULT 0,
      access_days INTEGER,
      redeem_by TIMESTAMPTZ,
      revoked BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
    await sql`CREATE TABLE IF NOT EXISTS ahq_lab_grants(
      user_id TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      code_id INTEGER REFERENCES ahq_lab_codes(id),
      granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      expires_at TIMESTAMPTZ,
      revoked BOOLEAN NOT NULL DEFAULT false)`;
  })().catch(e=>{schema=null;throw e});
  await schema;
}

function key(){
  const k=process.env.AHQ_LAB_CODE_SECRET||process.env.NEON_DATABASE_URL;
  if(!k)throw Error("Code signing key is not configured");
  return k;
}

export function normalizeCode(input){
  const raw=String(input||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
  const body=raw.startsWith("AHQ")?raw.slice(3):raw;
  if(body.length!==8||[...body].some(c=>!ALPHABET.includes(c)))return null;
  return `AHQ-${body.slice(0,4)}-${body.slice(4)}`;
}

export function hashCode(code){
  return createHmac("sha256",key()).update("ahq-lab-code\0"+code,"utf8").digest("hex");
}

export function newCode(){
  let s="";
  for(let i=0;i<8;i++)s+=ALPHABET[randomInt(ALPHABET.length)];
  return `AHQ-${s.slice(0,4)}-${s.slice(4)}`;
}

/** Active grant for this user, or null. */
export async function activeGrant(userId){
  if(!userId||!process.env.NEON_DATABASE_URL)return null;
  const sql=db();await ready(sql);
  const rows=await sql`SELECT g.email,g.expires_at,c.label FROM ahq_lab_grants g LEFT JOIN ahq_lab_codes c ON c.id=g.code_id
    WHERE g.user_id=${userId} AND NOT g.revoked AND (c.id IS NULL OR NOT c.revoked)
      AND (g.expires_at IS NULL OR g.expires_at>now())`;
  return rows[0]||null;
}

/** Redeem a code for a signed-in user. Returns {ok:true,expiresAt} or {ok:false}. */
export async function redeem(userId,email,input){
  const code=normalizeCode(input);
  if(!code)return {ok:false};
  const sql=db();await ready(sql);
  const rows=await sql`UPDATE ahq_lab_codes SET uses=uses+1
    WHERE code_hash=${hashCode(code)} AND NOT revoked AND uses<max_uses AND (redeem_by IS NULL OR redeem_by>now())
    RETURNING id,access_days`;
  const c=rows[0];
  if(!c)return {ok:false};
  const exp=c.access_days?new Date(Date.now()+c.access_days*86400000).toISOString():null;
  await sql`INSERT INTO ahq_lab_grants(user_id,email,code_id,expires_at)
    VALUES(${userId},${email},${c.id},${exp})
    ON CONFLICT(user_id) DO UPDATE SET email=EXCLUDED.email,code_id=EXCLUDED.code_id,granted_at=now(),
      expires_at=EXCLUDED.expires_at,revoked=false`;
  return {ok:true,expiresAt:exp};
}

// ------------------------------------------------------------------ owner tools
export async function createCodes({count=1,label="",maxUses=1,accessDays=null,redeemDays=null}){
  const n=Math.min(Math.max(parseInt(count)||1,1),20);
  const uses=Math.min(Math.max(parseInt(maxUses)||1,1),500);
  const days=accessDays?Math.min(Math.max(parseInt(accessDays),1),3650):null;
  const by=redeemDays?new Date(Date.now()+Math.min(Math.max(parseInt(redeemDays),1),365)*86400000).toISOString():null;
  const sql=db();await ready(sql);
  const out=[];
  for(let i=0;i<n;i++){
    const code=newCode();
    await sql`INSERT INTO ahq_lab_codes(code_hash,label,max_uses,access_days,redeem_by)
      VALUES(${hashCode(code)},${String(label).slice(0,80)},${uses},${days},${by})`;
    out.push(code);            // shown to the owner once; never stored in plain text
  }
  return out;
}

export async function listCodes(){
  const sql=db();await ready(sql);
  const codes=await sql`SELECT id,label,max_uses,uses,access_days,redeem_by,revoked,created_at FROM ahq_lab_codes ORDER BY id DESC LIMIT 200`;
  const grants=await sql`SELECT user_id,email,code_id,granted_at,expires_at,revoked FROM ahq_lab_grants ORDER BY granted_at DESC LIMIT 500`;
  return {codes,grants};
}

export async function revokeCode(id){
  const sql=db();await ready(sql);
  await sql`UPDATE ahq_lab_codes SET revoked=true WHERE id=${parseInt(id)}`;
}

export async function revokeGrant(userId){
  const sql=db();await ready(sql);
  await sql`UPDATE ahq_lab_grants SET revoked=true WHERE user_id=${String(userId)}`;
}
