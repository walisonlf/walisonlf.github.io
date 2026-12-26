// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { webcrypto } from 'node:crypto';
import { createD1EvidenceProviderTrustRegistry } from '../wlf-ai-os/d1-evidence-provider-trust-registry.mjs';
import { createD1OwnerAuthorizationReceipts } from '../wlf-ai-os/d1-owner-authorization-receipts.mjs';
import { createD1AuditTransactionCoordinator } from '../wlf-ai-os/d1-audit-transaction-coordinator.mjs';
import { createSyntheticOwnerAttestationFixture } from './helpers/owner-principal-attestation-fixture.mjs';

const M = ['0010_wlf_ai_os_provider_trust_registry.sql','0011_wlf_ai_os_cross_isolate_trust_guards.sql',
 '0012_wlf_ai_os_human_authorization_ledger.sql','0013_wlf_ai_os_owner_authorization_receipts.sql','0014_wlf_ai_os_owner_authorization_revocations.sql','0015_wlf_ai_os_registry_mutation_idempotency.sql','0016_wlf_ai_os_owner_principal_attestations.sql'];
const NOW = '2026-12-26T14:00:00.000Z';
const identity = await createSyntheticOwnerAttestationFixture({clock:()=>new Date(NOW)});
const KEY_A = '-----BEGIN PUBLIC KEY-----\n'+'A'.repeat(48)+'\n-----END PUBLIC KEY-----';
const KEY_B = '-----BEGIN PUBLIC KEY-----\n'+'B'.repeat(48)+'\n-----END PUBLIC KEY-----';
const hash = async value => Array.from(new Uint8Array(await webcrypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');

function connection(file, fault = { after: -1, afterCommit: false }) {
 const sqlite = new DatabaseSync(file);
 sqlite.exec('PRAGMA busy_timeout=5000'); sqlite.exec('PRAGMA journal_mode=WAL'); sqlite.exec('PRAGMA foreign_keys=ON');
 const wrap=(sql,values=[])=>({bind:(...next)=>wrap(sql,next),first:async()=>sqlite.prepare(sql).get(...values)??null,
  all:async()=>({success:true,results:sqlite.prepare(sql).all(...values)}),
  run:()=>{const r=sqlite.prepare(sql).run(...values);return {success:true,meta:{changes:Number(r.changes)}};}});
 const db={prepare:sql=>wrap(sql),batch:statements=>{
  sqlite.exec('BEGIN IMMEDIATE');
  let committed=false;
  try{const out=[];for(let i=0;i<statements.length;i++){out.push(statements[i].run());if(fault.after===i){fault.after=-1;throw new Error('injected_mid_transaction_failure');}}
   sqlite.exec('COMMIT');committed=true;
   if(fault.afterCommit){fault.afterCommit=false;throw new Error('injected_post_commit_response_loss');}
   return out;
  }catch(error){if(!committed)sqlite.exec('ROLLBACK');throw error;}
 }};
 return {sqlite,db,close:()=>sqlite.close()};
}
function fixture({shared=false,fault={after:-1,afterCommit:false}}={}) {
 const dir=mkdtempSync(join(tmpdir(),'wlf-receipt-gated-registry-')),file=join(dir,'registry.sqlite');
 const first=connection(file,fault); for(const migration of ["0001_wlf_ai_os_queue.sql","0002_wlf_ai_os_approvals.sql","0003_wlf_ai_task_metadata_immutable.sql","0004_wlf_ai_os_task_lifecycle_guard.sql","0005_wlf_ai_os_execution_leases.sql","0006_wlf_ai_lease_queue_audit_integration.sql","0007_wlf_ai_os_owner_recovery_controlled_requeue.sql","0008_wlf_ai_os_owner_effect_reconciliation.sql","0009_wlf_ai_os_independent_effect_review.sql"]) first.sqlite.exec(readFileSync(new URL('../migrations/'+migration,import.meta.url),'utf8')); if(!shared) for(const migration of M) first.sqlite.exec(readFileSync(new URL('../migrations/'+migration,import.meta.url),'utf8'));
 else for(const migration of M) first.sqlite.exec(readFileSync(new URL('../migrations/'+migration,import.meta.url),'utf8'));
 const connections=[first],clocks=[new Date(NOW)];
 const add=()=>{const c=connection(file);connections.push(c);clocks.push(new Date(NOW));return c;};
 const services=connections.map((c,i)=>createD1OwnerAuthorizationReceipts(c.db,{cryptoApi:webcrypto,clock:()=>new Date(clocks[i]),principalAttestationVerifier:identity.verifier}));
 const registries=connections.map((c,i)=>createD1EvidenceProviderTrustRegistry(c.db,{
  ownerAuthorizationReceipts:services[i],cryptoApi:webcrypto,clock:()=>new Date(clocks[i]),
  verifySignature:async()=>true,verifySubjectBinding:async()=>true,
 }));
 return {dir,file,connections,services,registries,clocks,add(){
  const c=add();services.push(createD1OwnerAuthorizationReceipts(c.db,{cryptoApi:webcrypto,clock:()=>new Date(clocks[connections.length-1]),principalAttestationVerifier:identity.verifier}));
  registries.push(createD1EvidenceProviderTrustRegistry(c.db,{ownerAuthorizationReceipts:services[services.length-1],cryptoApi:webcrypto,
   clock:()=>new Date(clocks[connections.length-1]),verifySignature:async()=>true,verifySubjectBinding:async()=>true}));
  return {connection:c,receipts:services.at(-1),registry:registries.at(-1)};
 },close(){connections.forEach(c=>c.close());rmSync(dir,{recursive:true,force:true});}};
}
const registration = (extra={})=>({providerId:'synthetic-provider',keyId:'ed25519-main',publicKeyPem:KEY_A,
 validFrom:'2026-12-26T13:00:00.000Z',validUntil:'2026-12-26T16:00:00.000Z',...extra});
async function issue(receipts,options={}){
 const action=options.action??'REGISTER_PROVIDER',providerId=options.providerId??'synthetic-provider';
 const keyFingerprint=options.keyFingerprint??await hash(KEY_A);
 const scope=options.scope??{keyId:'ed25519-main',validFrom:'2026-12-26T13:00:00.000Z',validUntil:'2026-12-26T16:00:00.000Z'};
 const fencingToken=options.fencingToken??null;
 return receipts.issue({action,providerId,keyFingerprint,scope,fencingToken,registrarAttestation:await identity.attest('synthetic-registrar-a',action),approverAttestation:await identity.attest('synthetic-owner-b',action)});
}
async function registered(f) {
 const i=await issue(f.services[0]);
 const result=await f.registries[0].registerProvider({...registration(),authorizationToken:i.token});
 assert.equal(result.registered,true);
 return result;
}

test('sem recibo, registro é bloqueado sem mutação nem evento',async()=>{
 const f=fixture();try{
  const r=await f.registries[0].registerProvider(registration());
  assert.equal(r.status,'BLOCKED');assert.match(r.reason,/authorization_receipt/);
  assert.equal(f.connections[0].sqlite.prepare('SELECT COUNT(*) n FROM wlf_ai_evidence_providers').get().n,0);
  assert.equal(f.connections[0].sqlite.prepare('SELECT COUNT(*) n FROM wlf_ai_evidence_registry_events').get().n,0);
 }finally{f.close();}
});

test('rotação, revogação de chave e revogação de provedor também bloqueiam sem recibo',async()=>{
 const f=fixture();try{
  await registered(f);
  const rotate=await f.registries[0].rotateKey({providerId:'synthetic-provider',keyId:'ed25519-main',publicKeyPem:KEY_B,
   validFrom:'2026-12-26T14:00:00.000Z',validUntil:'2026-12-26T17:00:00.000Z'});
  const revokeKey=await f.registries[0].revokeKey({providerId:'synthetic-provider',keyId:'ed25519-main',keyVersion:1});
  const revokeProvider=await f.registries[0].revokeProvider({providerId:'synthetic-provider'});
  for(const result of [rotate,revokeKey,revokeProvider]){
   assert.equal(result.status,'BLOCKED');assert.equal(result.reason,'authorization_receipt_required');
  }
  const snapshot=await f.registries[0].inspect();
  assert.equal(snapshot.providers[0].status,'ACTIVE');assert.equal(snapshot.keys[0].status,'ACTIVE');
  assert.equal((await f.services[0].inspect()).consumptions.length,1);
 }finally{f.close();}
});

test('recibo de escopo exato autoriza registro e consumo+mutação+auditoria ficam na mesma cadeia',async()=>{
 const f=fixture();try{
  const i=await issue(f.services[0]);
  const r=await f.registries[0].registerProvider({...registration(),authorizationToken:i.token});
  assert.equal(r.registered,true);
  const snapshot=await f.registries[0].inspect();
  assert.deepEqual(snapshot.events.map(e=>e.event_type),['OWNER_AUTHORIZATION_RECEIPT_ISSUED','OWNER_AUTHORIZATION_RECEIPT_CONSUMED','PROVIDER_REGISTERED','KEY_PINNED']);
  assert.equal(snapshot.auditVerification.valid,true);
  assert.equal((await f.services[0].inspect()).consumptions.length,1);
 }finally{f.close();}
});

test('ação, provedor, fingerprint, escopo e fencing token divergentes falham fechados',async()=>{
 const cases=[
  {action:'ROTATE_PROVIDER_KEY'},
  {providerId:'other-provider'},
  {keyFingerprint:await hash(KEY_B)},
  {scope:{keyId:'other-key',validFrom:'2026-12-26T13:00:00.000Z',validUntil:'2026-12-26T16:00:00.000Z'}},
  {fencingToken:9},
 ];
 for(const change of cases){const f=fixture();try{
  const i=await issue(f.services[0],{action:change.action??'REGISTER_PROVIDER',fencingToken:7});
  const r=await f.registries[0].registerProvider({...registration(),authorizationToken:i.token,...(change.providerId?{providerId:change.providerId}:{}),
   ...(change.keyFingerprint?{publicKeyPem:KEY_B}:{}),fencingToken:change.fencingToken??7,
   ...(change.scope?{keyId:'other-key'}:{})});
  assert.equal(r.status,'BLOCKED');
  assert.equal(f.connections[0].sqlite.prepare('SELECT COUNT(*) n FROM wlf_ai_evidence_providers').get().n,0);
 }finally{f.close();}}
});

test('recibo expirado, revogado ou token inválido não altera o registry',async()=>{
 for(const mode of ['expired','revoked','invalid']){const f=fixture();try{
  const i=await issue(f.services[0]);
  let token=i.token;
  if(mode==='expired')f.clocks[0]=new Date('2026-12-26T14:06:00.000Z');
  if(mode==='revoked'){const r=await f.services[0].revoke({receiptId:i.receiptId,revokedByPrincipal:'synthetic-owner-c'});assert.equal(r.status,'REVOKED');}
  if(mode==='invalid')token=token.slice(0,-1)+(token.endsWith('0')?'1':'0');
  const result=await f.registries[0].registerProvider({...registration(),authorizationToken:token});
  assert.equal(result.status,'BLOCKED');
  assert.equal(f.connections[0].sqlite.prepare('SELECT COUNT(*) n FROM wlf_ai_evidence_providers').get().n,0);
 }finally{f.close();}}
});

test('separação de funções é obrigatória também no fluxo integrado',async()=>{
 const f=fixture();try{
  const denied=await f.services[0].issue({action:'REGISTER_PROVIDER',providerId:'synthetic-provider',keyFingerprint:await hash(KEY_A),
   scope:{keyId:'ed25519-main',validFrom:'2026-12-26T13:00:00.000Z',validUntil:'2026-12-26T16:00:00.000Z'},
   registrarAttestation:await identity.attest('same-person','REGISTER_PROVIDER'),approverAttestation:await identity.attest('same-person','REGISTER_PROVIDER')});
  assert.equal(denied.status,'BLOCKED');
  const r=await f.registries[0].registerProvider({...registration(),authorizationToken:denied.token});
  assert.equal(r.status,'BLOCKED');
 }finally{f.close();}
});

test('jti de atestação não pode emitir dois recibos, mesmo com tokens criptograficamente válidos',async()=>{
 const f=fixture();try{
  const action='REGISTER_PROVIDER',registrarAttestation=await identity.attest('synthetic-registrar-a',action),
   approverAttestation=await identity.attest('synthetic-owner-b',action);
  const input={action,providerId:'synthetic-provider',keyFingerprint:await hash(KEY_A),
   scope:{keyId:'ed25519-main',validFrom:'2026-12-26T13:00:00.000Z',validUntil:'2026-12-26T16:00:00.000Z'},
   registrarAttestation,approverAttestation};
  const first=await f.services[0].issue(input);
  assert.equal(first.status,'ISSUED');
  const replay=await f.services[0].issue(input);
  assert.equal(replay.status,'BLOCKED');
  assert.equal(replay.reason,'owner_principal_attestation_replayed');
  const snapshot=await f.services[0].inspect();
  assert.equal(snapshot.receipts.length,1);
  assert.equal(snapshot.auditVerification.valid,true);
 }finally{f.close();}
});

test('registro, rotação, revogação de chave e revogação de provedor exigem recibos próprios',async()=>{
 const f=fixture();try{
  await registered(f);
  const rotationScope={keyId:'ed25519-main',validFrom:'2026-12-26T14:00:00.000Z',validUntil:'2026-12-26T17:00:00.000Z'};
  const rotation=await issue(f.services[0],{action:'ROTATE_PROVIDER_KEY',keyFingerprint:await hash(KEY_B),scope:rotationScope});
  const rotated=await f.registries[0].rotateKey({providerId:'synthetic-provider',keyId:'ed25519-main',publicKeyPem:KEY_B,
   validFrom:rotationScope.validFrom,validUntil:rotationScope.validUntil,authorizationToken:rotation.token});
  assert.equal(rotated.rotated,true);
  const keyRevoke=await issue(f.services[0],{action:'REVOKE_PROVIDER_KEY',keyFingerprint:await hash(KEY_B),
   scope:{keyId:'ed25519-main',keyVersion:2}});
  const revoked=await f.registries[0].revokeKey({providerId:'synthetic-provider',keyId:'ed25519-main',keyVersion:2,authorizationToken:keyRevoke.token});
  assert.equal(revoked.revoked,true);
  const providerFingerprint=await hash((await f.registries[0].inspect()).keys.filter(k=>k.status==='ACTIVE').map(k=>k.public_key_hash).sort().join(':'));
  const providerRevoke=await issue(f.services[0],{action:'REVOKE_PROVIDER',keyFingerprint:providerFingerprint,scope:{activeKeyFingerprints:[]}});
  const providerResult=await f.registries[0].revokeProvider({providerId:'synthetic-provider',authorizationToken:providerRevoke.token});
  assert.equal(providerResult.status,'BLOCKED'); // no active keys: no provider-wide authority can be formed
 }finally{f.close();}
});

test('revogação de provedor com fingerprint agregado exato é autorizada',async()=>{
 const f=fixture();try{
  await registered(f);
  const keys=await f.connections[0].db.prepare('SELECT public_key_hash FROM wlf_ai_evidence_provider_keys WHERE provider_id=? AND status=? ORDER BY public_key_hash')
   .bind('synthetic-provider','ACTIVE').all();
  const fingerprints=keys.results.map(k=>k.public_key_hash),providerFingerprint=await hash(fingerprints.join(':'));
  const receipt=await issue(f.services[0],{action:'REVOKE_PROVIDER',keyFingerprint:providerFingerprint,scope:{activeKeyFingerprints:fingerprints}});
  const r=await f.registries[0].revokeProvider({providerId:'synthetic-provider',authorizationToken:receipt.token});
  assert.equal(r.revoked,true);
  const snapshot=await f.registries[0].inspect();assert.equal(snapshot.providers[0].status,'REVOKED');
  assert.equal(snapshot.keys[0].status,'REVOKED');assert.equal(snapshot.auditVerification.valid,true);
 }finally{f.close();}
});

test('falha intermediária reverte mutação, consumo do recibo e evento de auditoria',async()=>{
 const f=fixture();try{
  const i=await issue(f.services[0]);
  const original=f.connections[0].db.batch;
  f.connections[0].db.batch=(statements)=>{f.connections[0].sqlite.exec('BEGIN IMMEDIATE');try{
   const receiptConsumption=statements[0].run();
   const registryMutation=statements[1].run();
   throw new Error('injected_mid_transaction_failure_after_consumption_and_mutation');
  }catch(e){f.connections[0].sqlite.exec('ROLLBACK');throw e;}};
  await assert.rejects(()=>f.registries[0].registerProvider({...registration(),authorizationToken:i.token}),/injected_mid_transaction_failure_after_consumption_and_mutation/);
  f.connections[0].db.batch=original;
  assert.equal(f.connections[0].sqlite.prepare('SELECT COUNT(*) n FROM wlf_ai_evidence_providers').get().n,0);
  assert.equal(f.connections[0].sqlite.prepare('SELECT COUNT(*) n FROM wlf_ai_owner_authorization_consumptions').get().n,0);
  assert.equal(f.connections[0].sqlite.prepare('SELECT COUNT(*) n FROM wlf_ai_evidence_registry_events').get().n,1);
  assert.equal((await f.registries[0].inspect()).auditVerification.valid,true);
 }finally{f.close();}
});

test('replay sequencial do recibo não executa uma segunda mutação',async()=>{
 const f=fixture();try{
  await registered(f);
  const scope={keyId:'ed25519-main',validFrom:'2026-12-26T14:00:00.000Z',validUntil:'2026-12-26T17:00:00.000Z'};
  const i=await issue(f.services[0],{action:'ROTATE_PROVIDER_KEY',keyFingerprint:await hash(KEY_B),scope});
  const input={providerId:'synthetic-provider',keyId:'ed25519-main',publicKeyPem:KEY_B,...scope,authorizationToken:i.token};
  assert.equal((await f.registries[0].rotateKey(input)).rotated,true);
  const replay=await f.registries[0].rotateKey(input);
  assert.equal(replay.rotated,true);assert.equal(replay.keyVersion,2);
  assert.equal(f.connections[0].sqlite.prepare('SELECT MAX(key_version) v FROM wlf_ai_evidence_provider_keys WHERE provider_id=? AND key_id=?')
   .get('synthetic-provider','ed25519-main').v,2);
 }finally{f.close();}
});

test('replay concorrente cross-isolate consome um recibo e aplica uma única rotação',async()=>{
 const f=fixture();try{
  await registered(f);
  const second=f.add();
  const scope={keyId:'ed25519-main',validFrom:'2026-12-26T14:00:00.000Z',validUntil:'2026-12-26T17:00:00.000Z'};
  const i=await issue(f.services[0],{action:'ROTATE_PROVIDER_KEY',keyFingerprint:await hash(KEY_B),scope});
  const input={providerId:'synthetic-provider',keyId:'ed25519-main',publicKeyPem:KEY_B,...scope,authorizationToken:i.token};
  const results=await Promise.all([f.registries[0].rotateKey(input),second.registry.rotateKey(input)]);
  assert.ok(results.every(x=>x.rotated===true));
  assert.equal(f.connections[0].sqlite.prepare('SELECT COUNT(*) n FROM wlf_ai_owner_authorization_consumptions').get().n,2);
  assert.equal(f.connections[0].sqlite.prepare('SELECT MAX(key_version) v FROM wlf_ai_evidence_provider_keys WHERE provider_id=? AND key_id=?')
   .get('synthetic-provider','ed25519-main').v,2);
  const independent=createD1AuditTransactionCoordinator(second.connection.db,{cryptoApi:webcrypto,clock:()=>new Date(NOW)});
  assert.equal((await independent.verify()).valid,true);
 }finally{f.close();}
});

test('falha de fencing token e RESERVED/UNKNOWN preservam todos os bloqueios operacionais',async()=>{
 const f=fixture();try{
  f.connections[0].sqlite.exec('CREATE TABLE effect_fixture(effect_key TEXT PRIMARY KEY,state TEXT NOT NULL)');
  f.connections[0].sqlite.exec("INSERT INTO effect_fixture VALUES ('r','RESERVED'),('u','UNKNOWN')");
  const i=await issue(f.services[0],{fencingToken:41});
  const mismatch=await f.registries[0].registerProvider({...registration(),authorizationToken:i.token,fencingToken:42});
  assert.equal(mismatch.status,'BLOCKED');
  const valid=await f.registries[0].registerProvider({...registration(),authorizationToken:i.token,fencingToken:41});
  assert.equal(valid.registered,true);
  const states=f.connections[0].sqlite.prepare('SELECT effect_key,state FROM effect_fixture ORDER BY effect_key').all();
  assert.deepEqual(states.map(x=>({effect_key:x.effect_key,state:x.state})),[{effect_key:'r',state:'RESERVED'},{effect_key:'u',state:'UNKNOWN'}]);
  assert.equal(valid.requeueEligible,false);
  assert.equal(valid.executionStarted,false);
  assert.equal(valid.automaticRetry,false);
  assert.equal((await f.services[0].inspect()).requeueEligible,false);
  assert.equal((await f.services[0].inspect()).executionStarted,false);
  assert.equal((await f.services[0].inspect()).automaticRetry,false);
 }finally{f.close();}
});

test('verificador independente detecta adulteração da cadeia append-only',async()=>{
 const f=fixture();try{
  await registered(f);
  const second=f.add();
  const verifier=createD1AuditTransactionCoordinator(second.connection.db,{cryptoApi:webcrypto,clock:()=>new Date(NOW)});
  assert.equal((await verifier.verify()).valid,true);
  f.connections[0].sqlite.exec('DROP TRIGGER wlf_ai_evidence_registry_events_no_update');
  f.connections[0].sqlite.prepare('UPDATE wlf_ai_evidence_registry_events SET reason_code=? WHERE event_type=?').run('tampered','PROVIDER_REGISTERED');
  const result=await verifier.verify();
  assert.equal(result.valid,false);assert.equal(result.reason,'record_hash_mismatch');
 }finally{f.close();}
});

test('retry após perda da resposta recupera resultado sem consumir novamente o recibo',async()=>{
 const fault={after:-1,afterCommit:false},f=fixture({fault});
 try{
  const receipt=await issue(f.services[0]),input={...registration(),authorizationToken:receipt.token};
  fault.afterCommit=true;
  await assert.rejects(()=>f.registries[0].registerProvider(input),/injected_post_commit_response_loss/);
  const replay=await f.registries[0].registerProvider(input);
  assert.equal(replay.registered,true);
  assert.equal(f.connections[0].sqlite.prepare('SELECT COUNT(*) n FROM wlf_ai_evidence_providers').get().n,1);
  assert.equal(f.connections[0].sqlite.prepare('SELECT COUNT(*) n FROM wlf_ai_owner_authorization_consumptions').get().n,1);
  assert.equal(f.connections[0].sqlite.prepare('SELECT COUNT(*) n FROM wlf_ai_registry_mutation_idempotency').get().n,1);
  assert.equal((await f.registries[0].inspect()).auditVerification.valid,true);
 }finally{f.close();}
});
test('replay concorrente cross-isolate não duplica mutação nem consumo',async()=>{
 const f=fixture();try{
  const second=f.add(),receipt=await issue(f.services[0]),input={...registration(),authorizationToken:receipt.token};
  const results=await Promise.all([f.registries[0].registerProvider(input),second.registry.registerProvider(input)]);
  assert.ok(results.every(result=>result.registered===true));
  assert.equal(f.connections[0].sqlite.prepare('SELECT COUNT(*) n FROM wlf_ai_evidence_providers').get().n,1);
  assert.equal(f.connections[0].sqlite.prepare('SELECT COUNT(*) n FROM wlf_ai_owner_authorization_consumptions').get().n,1);
  assert.equal(f.connections[0].sqlite.prepare('SELECT COUNT(*) n FROM wlf_ai_registry_mutation_idempotency').get().n,1);
  assert.equal((await second.registry.inspect()).auditVerification.valid,true);
 }finally{f.close();}
});
test('mesmo recibo com fingerprint diferente falha fechado',async()=>{
 const f=fixture();try{
  const receipt=await issue(f.services[0]);
  assert.equal((await f.registries[0].registerProvider({...registration(),authorizationToken:receipt.token})).registered,true);
  const alteredToken=receipt.token.slice(0,-1)+(receipt.token.endsWith('0')?'1':'0');
  const forgedReplay=await f.registries[0].registerProvider({...registration(),authorizationToken:alteredToken});
  assert.equal(forgedReplay.status,'BLOCKED');assert.equal(forgedReplay.reason,'authorization_receipt_invalid');
  const changed=await f.registries[0].registerProvider({...registration({publicKeyPem:KEY_B}),authorizationToken:receipt.token});
  assert.equal(changed.status,'BLOCKED');assert.equal(changed.reason,'registry_mutation_idempotency_conflict');
  assert.equal(f.connections[0].sqlite.prepare('SELECT COUNT(*) n FROM wlf_ai_evidence_providers').get().n,1);
  assert.equal(f.connections[0].sqlite.prepare('SELECT COUNT(*) n FROM wlf_ai_owner_authorization_consumptions').get().n,1);
 }finally{f.close();}
});
