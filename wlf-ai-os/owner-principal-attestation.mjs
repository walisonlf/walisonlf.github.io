const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const KID=/^[A-Za-z0-9._-]{1,80}$/;
const ACTION=/^[A-Z][A-Z0-9_]{2,79}$/;
const isRecord=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
function decode(value){if(typeof value!=='string'||!/^[A-Za-z0-9_-]+$/.test(value))throw new TypeError('invalid_attestation_encoding');const s=value.replace(/-/g,'+').replace(/_/g,'/');const raw=atob(s+'='.repeat((4-s.length%4)%4));return Uint8Array.from(raw,c=>c.charCodeAt(0));}
function encode(value){return btoa(String.fromCharCode(...new Uint8Array(value))).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');}
function parse(value){try{return JSON.parse(new TextDecoder().decode(decode(value)));}catch{throw new TypeError('invalid_attestation_payload');}}
function blocked(reason){return Object.freeze({status:'BLOCKED',reason,verified:false});}
async function digest(value,cryptoApi){const bytes=await cryptoApi.subtle.digest('SHA-256',new TextEncoder().encode(value));return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');}
export function createOwnerPrincipalAttestationVerifier({trustedKeys,issuer,audience,cryptoApi=globalThis.crypto,clock=()=>new Date(),maxTtlSeconds=300}={}){
 if(!isRecord(trustedKeys)||!Object.keys(trustedKeys).length||typeof issuer!=='string'||!issuer||typeof audience!=='string'||!audience
  ||!cryptoApi?.subtle?.importKey||!cryptoApi?.subtle?.verify||typeof clock!=='function'||!Number.isSafeInteger(maxTtlSeconds)||maxTtlSeconds<30||maxTtlSeconds>900)throw new TypeError('invalid_owner_attestation_verifier_config');
 const keys=new Map(Object.entries(trustedKeys));
 for(const [kid,key] of keys)if(!KID.test(kid)||typeof key!=='string')throw new TypeError('invalid_owner_attestation_trust_key');
 async function verify(token,{action}={}){
  if(typeof token!=='string'||token.length>8192)return blocked('owner_attestation_invalid');
  const parts=token.split('.');if(parts.length!==3)return blocked('owner_attestation_invalid');
  let header,payload,signature;
  try{header=parse(parts[0]);payload=parse(parts[1]);signature=decode(parts[2]);}catch{return blocked('owner_attestation_invalid');}
  if(!isRecord(header)||header.alg!=='EdDSA'||header.typ!=='WLF-OWNER-ATTESTATION'||!KID.test(String(header.kid)))return blocked('owner_attestation_header_invalid');
  const rawKey=keys.get(header.kid);if(!rawKey)return blocked('owner_attestation_key_untrusted');
  if(!isRecord(payload)||typeof payload.sub!=='string'||!payload.sub.trim()||payload.sub.length>256
   ||payload.iss!==issuer||payload.aud!==audience||payload.action!==action||!ACTION.test(String(action))
   ||!UUID.test(String(payload.jti))||!Number.isSafeInteger(payload.iat)||!Number.isSafeInteger(payload.exp))return blocked('owner_attestation_claims_invalid');
  const now=clock();if(!(now instanceof Date)||!Number.isFinite(now.getTime()))throw new TypeError('invalid_owner_attestation_clock');
  const nowSeconds=Math.floor(now.getTime()/1000);
  if(payload.iat>nowSeconds+5)return blocked('owner_attestation_not_yet_valid');
  if(payload.exp<=nowSeconds)return blocked('owner_attestation_expired');
  if(payload.exp<=payload.iat||payload.exp-payload.iat>maxTtlSeconds||payload.iat>nowSeconds)return blocked('owner_attestation_lifetime_invalid');
  let valid=false;
  try{const key=await cryptoApi.subtle.importKey('raw',decode(rawKey),{name:'Ed25519'},false,['verify']);
   valid=await cryptoApi.subtle.verify({name:'Ed25519'},key,signature,new TextEncoder().encode(parts[0]+'.'+parts[1]));}catch{return blocked('owner_attestation_signature_invalid');}
  if(!valid)return blocked('owner_attestation_signature_invalid');
  return Object.freeze({status:'VERIFIED',verified:true,principal:payload.sub,issuer:payload.iss,audience:payload.aud,action:payload.action,
   jti:payload.jti,issuedAt:new Date(payload.iat*1000).toISOString(),expiresAt:new Date(payload.exp*1000).toISOString(),
   attestationHash:await digest(token,cryptoApi)});
 }
 return Object.freeze({verify});
}
export function encodeOwnerPrincipalAttestationPart(value){return encode(new TextEncoder().encode(JSON.stringify(value)));}
