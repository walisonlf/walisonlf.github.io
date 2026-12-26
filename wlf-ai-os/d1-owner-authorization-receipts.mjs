import { createD1AuditTransactionCoordinator } from './d1-audit-transaction-coordinator.mjs';

const HEX_256=/^[0-9a-f]{64}$/;
const ACTION=/^[A-Z][A-Z0-9_]{2,79}$/;
function isRecord(v){return v!==null&&typeof v==='object'&&!Array.isArray(v);}
function toHex(b){return Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');}
async function sha256(v,cryptoApi){return toHex(await cryptoApi.subtle.digest('SHA-256',new TextEncoder().encode(v)));}
function canonical(v){if(Array.isArray(v))return v.map(canonical);if(!isRecord(v))return v;return Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])]));}
function scopeFor({action,providerId,keyFingerprint,fencingToken=null,scope={}}){
 if(!ACTION.test(String(action))||typeof providerId!=='string'||!/^[a-z0-9][a-z0-9._-]{1,79}$/.test(providerId)
 ||!HEX_256.test(String(keyFingerprint))||!isRecord(scope)||(fencingToken!==null&&(!Number.isSafeInteger(fencingToken)||fencingToken<1)))throw new TypeError('invalid_owner_authorization_scope');
 return Object.freeze({action,providerId,keyFingerprint,fencingToken,scope:canonical(scope)});
}
function blocked(reason){return Object.freeze({status:'BLOCKED',reason,blocked:true,requeueEligible:false,executionStarted:false,automaticRetry:false});}
function uuid(v){return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);}
export function createD1OwnerAuthorizationReceipts(db,{cryptoApi=globalThis.crypto,clock=()=>new Date()}={}){
 if(!isRecord(db)||typeof db.prepare!=='function'||typeof db.batch!=='function')throw new TypeError('invalid_d1_binding');
 if(!cryptoApi||typeof cryptoApi.randomUUID!=='function'||typeof cryptoApi.subtle?.digest!=='function')throw new TypeError('web_crypto_unavailable');
 const coordinator=createD1AuditTransactionCoordinator(db,{cryptoApi,clock});
 async function issue({action,providerId,keyFingerprint,fencingToken=null,scope={},registeredByPrincipal,approvedByPrincipal,ttlMs=300000}={}){
  const target=scopeFor({action,providerId,keyFingerprint,fencingToken,scope});
  if(typeof registeredByPrincipal!=='string'||!registeredByPrincipal||typeof approvedByPrincipal!=='string'||!approvedByPrincipal
   ||!Number.isSafeInteger(ttlMs)||ttlMs<1000||ttlMs>900000)throw new TypeError('invalid_owner_authorization_approval');
  const registeredByHash=await sha256(registeredByPrincipal,cryptoApi),approvedByHash=await sha256(approvedByPrincipal,cryptoApi);
  if(registeredByHash===approvedByHash)return blocked('separation_of_duties_violation');
  const now=clock();if(!(now instanceof Date)||!Number.isFinite(now.getTime()))throw new TypeError('invalid_owner_authorization_clock');
  const issuedAt=now.toISOString(),expiresAt=new Date(now.getTime()+ttlMs).toISOString();
  const receiptId=cryptoApi.randomUUID(),nonce=cryptoApi.randomUUID(),nonceHash=await sha256(nonce,cryptoApi);
  const scopeHash=await sha256(JSON.stringify(target),cryptoApi);
  const committed=await coordinator.commit({statements:[db.prepare('INSERT INTO wlf_ai_owner_authorization_receipts(receipt_id,action,provider_id,key_fingerprint,scope_hash,nonce_hash,registered_by_hash,approved_by_hash,issued_at,expires_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
   .bind(receiptId,target.action,target.providerId,target.keyFingerprint,scopeHash,nonceHash,registeredByHash,approvedByHash,issuedAt,expiresAt)],
   events:[{eventType:'OWNER_AUTHORIZATION_RECEIPT_ISSUED',providerId:target.providerId,reasonCode:'owner_authorization_receipt_issued',
    detail:{receiptId,action:target.action,keyFingerprint:target.keyFingerprint,scopeHash,registeredByHash,approvedByHash,issuedAt,expiresAt}}]});
  return Object.freeze({status:'ISSUED',receiptId,token:receiptId+'.'+nonce,action:target.action,providerId:target.providerId,
   keyFingerprint:target.keyFingerprint,scopeHash,issuedAt,expiresAt,auditEventId:committed.events[0].eventId,
   requeueEligible:false,executionStarted:false,automaticRetry:false});
 }
 async function prepareConsumption({token,action,providerId,keyFingerprint,fencingToken=null,scope={}}={}){
  let target;try{target=scopeFor({action,providerId,keyFingerprint,fencingToken,scope});}catch{return blocked('authorization_scope_invalid');}
  if(typeof token!=='string')return blocked('authorization_receipt_required');
  const sep=token.indexOf('.');if(sep<1||sep===token.length-1)return blocked('authorization_receipt_invalid');
  const receiptId=token.slice(0,sep),nonce=token.slice(sep+1);if(!uuid(receiptId)||!uuid(nonce))return blocked('authorization_receipt_invalid');
  const nonceHash=await sha256(nonce,cryptoApi);
  const receipt=await db.prepare('SELECT receipt_id,action,provider_id,key_fingerprint,scope_hash,nonce_hash,expires_at FROM wlf_ai_owner_authorization_receipts WHERE receipt_id=?').bind(receiptId).first();
  if(!receipt||receipt.nonce_hash!==nonceHash)return blocked('authorization_receipt_invalid');
  const scopeHash=await sha256(JSON.stringify(target),cryptoApi);
  if(receipt.action!==target.action||receipt.provider_id!==target.providerId||receipt.key_fingerprint!==target.keyFingerprint||receipt.scope_hash!==scopeHash)return blocked('authorization_receipt_scope_mismatch');
  const now=clock();if(!(now instanceof Date)||!Number.isFinite(now.getTime()))throw new TypeError('invalid_owner_authorization_clock');
  const consumedAt=now.toISOString();if(consumedAt>=receipt.expires_at)return blocked('authorization_receipt_expired');
  const revoked=await db.prepare('SELECT receipt_id FROM wlf_ai_owner_authorization_revocations WHERE receipt_id=?').bind(receiptId).first();
  if(revoked)return blocked('authorization_receipt_revoked');
  const consumed=await db.prepare('SELECT receipt_id FROM wlf_ai_owner_authorization_consumptions WHERE receipt_id=?').bind(receiptId).first();
  if(consumed)return blocked('authorization_receipt_already_consumed');
  return Object.freeze({status:'AUTHORIZED',receiptId,action:target.action,providerId:target.providerId,keyFingerprint:target.keyFingerprint,
   fencingToken:target.fencingToken,requeueEligible:false,executionStarted:false,automaticRetry:false,
   statement:db.prepare('INSERT INTO wlf_ai_owner_authorization_consumptions(receipt_id,consumed_at,action,provider_id,key_fingerprint,scope_hash,fencing_token) VALUES (?,?,?,?,?,?,?)')
    .bind(receiptId,consumedAt,target.action,target.providerId,target.keyFingerprint,scopeHash,target.fencingToken),
   event:{eventType:'OWNER_AUTHORIZATION_RECEIPT_CONSUMED',providerId:target.providerId,reasonCode:'owner_authorization_receipt_consumed',
    detail:{receiptId,action:target.action,keyFingerprint:target.keyFingerprint,scopeHash,fencingToken:target.fencingToken,consumedAt}}});
 }
 async function consume(input={}){
  const plan=await prepareConsumption(input);if(plan.status!=='AUTHORIZED')return plan;
  try{const committed=await coordinator.commit({statements:[plan.statement],events:[plan.event]});
   return Object.freeze({status:'AUTHORIZED',receiptId:plan.receiptId,action:plan.action,providerId:plan.providerId,keyFingerprint:plan.keyFingerprint,
    fencingToken:plan.fencingToken,auditEventId:committed.events[0].eventId,requeueEligible:false,executionStarted:false,automaticRetry:false});
  }catch(error){const m=String(error?.message??error).toLowerCase();if(m.includes('unique')||m.includes('constraint'))return blocked('authorization_receipt_already_consumed');
   if(m.includes('receipt_revoked'))return blocked('authorization_receipt_revoked');throw error;}
 }
 async function revoke({receiptId,revokedByPrincipal,reason='owner_revoked'}={}){
  if(!uuid(String(receiptId))||typeof revokedByPrincipal!=='string'||!revokedByPrincipal||typeof reason!=='string'||!reason)return blocked('invalid_receipt_revocation');
  const used=await db.prepare('SELECT receipt_id FROM wlf_ai_owner_authorization_consumptions WHERE receipt_id=?').bind(receiptId).first();
  if(used)return blocked('authorization_receipt_already_consumed');
  const exists=await db.prepare('SELECT receipt_id,provider_id FROM wlf_ai_owner_authorization_receipts WHERE receipt_id=?').bind(receiptId).first();
  if(!exists)return blocked('authorization_receipt_invalid');
  const revokedAt=clock().toISOString(),revokedByHash=await sha256(revokedByPrincipal,cryptoApi),reasonHash=await sha256(reason,cryptoApi);
  try{const committed=await coordinator.commit({statements:[db.prepare('INSERT INTO wlf_ai_owner_authorization_revocations(receipt_id,revoked_at,revoked_by_hash,reason_hash) VALUES (?,?,?,?)')
    .bind(receiptId,revokedAt,revokedByHash,reasonHash)],
    events:[{eventType:'OWNER_AUTHORIZATION_RECEIPT_REVOKED',providerId:exists.provider_id,reasonCode:'owner_authorization_receipt_revoked',
     detail:{receiptId,revokedAt,revokedByHash,reasonHash}}]});
   return Object.freeze({status:'REVOKED',receiptId,auditEventId:committed.events[0].eventId,requeueEligible:false,executionStarted:false,automaticRetry:false});
  }catch(error){const m=String(error?.message??error).toLowerCase();if(m.includes('already_consumed'))return blocked('authorization_receipt_already_consumed');if(m.includes('unique')||m.includes('constraint'))return blocked('authorization_receipt_already_revoked');throw error;}
 }
 return Object.freeze({issue,prepareConsumption,consume,revoke,async inspect(){
  const [receipts,consumptions,revocations,auditVerification]=await Promise.all([
   db.prepare('SELECT receipt_id,action,provider_id,key_fingerprint,scope_hash,registered_by_hash,approved_by_hash,issued_at,expires_at FROM wlf_ai_owner_authorization_receipts ORDER BY issued_at,receipt_id').all(),
   db.prepare('SELECT receipt_id,consumed_at,action,provider_id,key_fingerprint,scope_hash,fencing_token FROM wlf_ai_owner_authorization_consumptions ORDER BY consumed_at,receipt_id').all(),
   db.prepare('SELECT receipt_id,revoked_at,revoked_by_hash,reason_hash FROM wlf_ai_owner_authorization_revocations ORDER BY revoked_at,receipt_id').all(),
   coordinator.verify()]);
  return Object.freeze({receipts:receipts.results,consumptions:consumptions.results,revocations:revocations.results,auditVerification,
   requeueEligible:false,executionStarted:false,automaticRetry:false});
 }});
}
