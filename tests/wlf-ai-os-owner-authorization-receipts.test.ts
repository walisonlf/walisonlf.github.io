// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { webcrypto } from 'node:crypto';
import { createD1OwnerAuthorizationReceipts } from '../wlf-ai-os/d1-owner-authorization-receipts.mjs';
import { createD1AuditTransactionCoordinator } from '../wlf-ai-os/d1-audit-transaction-coordinator.mjs';
import { createSyntheticOwnerAttestationFixture } from './helpers/owner-principal-attestation-fixture.mjs';

const M10 = readFileSync(new URL('../migrations/0010_wlf_ai_os_provider_trust_registry.sql', import.meta.url), 'utf8');
const M11 = readFileSync(new URL('../migrations/0011_wlf_ai_os_cross_isolate_trust_guards.sql', import.meta.url), 'utf8');
const M12 = readFileSync(new URL('../migrations/0012_wlf_ai_os_human_authorization_ledger.sql', import.meta.url), 'utf8');
const M13 = readFileSync(new URL('../migrations/0013_wlf_ai_os_owner_authorization_receipts.sql', import.meta.url), 'utf8');
const M14 = readFileSync(new URL('../migrations/0014_wlf_ai_os_owner_authorization_revocations.sql', import.meta.url), 'utf8');
const M15 = readFileSync(new URL('../migrations/0016_wlf_ai_os_owner_principal_attestations.sql', import.meta.url), 'utf8');

const BASE_MIGRATIONS = [
  '0001_wlf_ai_os_queue.sql',
  '0002_wlf_ai_os_approvals.sql',
  '0003_wlf_ai_task_metadata_immutable.sql',
  '0004_wlf_ai_os_task_lifecycle_guard.sql',
  '0005_wlf_ai_os_execution_leases.sql',
  '0006_wlf_ai_lease_queue_audit_integration.sql',
  '0007_wlf_ai_os_owner_recovery_controlled_requeue.sql',
  '0008_wlf_ai_os_owner_effect_reconciliation.sql',
  '0009_wlf_ai_os_independent_effect_review.sql',
];
function applyBaseMigrations(sqlite) {
  for (const name of BASE_MIGRATIONS) {
    sqlite.exec(readFileSync(new URL('../migrations/' + name, import.meta.url), 'utf8'));
  }
}

const KEY = 'a'.repeat(64), NOW = () => new Date('2026-12-26T14:00:00.000Z');
const identity = await createSyntheticOwnerAttestationFixture({clock:NOW});
function openDb(file) {
  const sqlite = new DatabaseSync(file);
  sqlite.exec('PRAGMA busy_timeout=5000'); sqlite.exec('PRAGMA journal_mode=WAL');
  const wrap = (sql, values=[]) => ({
    bind: (...next) => wrap(sql,next),
    first: async () => sqlite.prepare(sql).get(...values) ?? null,
    all: async () => ({success:true,results:sqlite.prepare(sql).all(...values)}),
    run: () => { const r=sqlite.prepare(sql).run(...values); return {success:true,meta:{changes:Number(r.changes)}}; },
  });
  return { sqlite, db: {
    prepare: (sql) => wrap(sql),
    batch: (statements) => {
      sqlite.exec('BEGIN IMMEDIATE');
      try { const result=statements.map((s)=>s.run()); sqlite.exec('COMMIT'); return result; }
      catch(error) { sqlite.exec('ROLLBACK'); throw error; }
    },
  }, close:()=>sqlite.close() };
}
function fixture() {
  const directory=mkdtempSync(join(tmpdir(),'wlf-owner-receipts-')), file=join(directory,'owner.sqlite');
  const first=openDb(file); applyBaseMigrations(first.sqlite); first.sqlite.exec(M10); first.sqlite.exec(M11); first.sqlite.exec(M12); first.sqlite.exec(M13); first.sqlite.exec(M14); first.sqlite.exec(M15);
  const connections=[first,openDb(file),openDb(file),openDb(file)]; let now=NOW();
  const services=connections.map(({db})=>createD1OwnerAuthorizationReceipts(db,{cryptoApi:webcrypto,clock:()=>new Date(now),principalAttestationVerifier:identity.verifier}));
  return {connections,services,setNow(v){now=new Date(v);},close(){connections.forEach(c=>c.close());rmSync(directory,{recursive:true,force:true});}};
}
async function input(extra={}){
 const action=extra.action??'ROTATE_PROVIDER_KEY';
 const registrarSubject=extra.registrarSubject??'synthetic-operator-a';
 const approverSubject=extra.approverSubject??'synthetic-owner-b';
 return {action,providerId:'synthetic-provider',keyFingerprint:KEY,fencingToken:41,scope:{environment:'LOCAL_TEST',change:'rotation-2'},
  registrarAttestation:await identity.attest(registrarSubject,action),approverAttestation:await identity.attest(approverSubject,action),...extra};
}

test('emite recibo durável vinculado a ação, provedor, fingerprint, escopo e fencing token',async()=>{
  const s=fixture(); try {
    const issued=await s.services[0].issue(await input()); assert.equal(issued.status,'ISSUED');
    assert.equal(issued.action,'ROTATE_PROVIDER_KEY'); assert.equal(issued.providerId,'synthetic-provider');
    assert.equal(issued.keyFingerprint,KEY); assert.equal(issued.requeueEligible,false);
    assert.equal(issued.executionStarted,false); assert.equal(issued.automaticRetry,false);
    const snapshot=await s.services[1].inspect(); assert.equal(snapshot.receipts.length,1);
    assert.notEqual(snapshot.receipts[0].registered_by_hash,snapshot.receipts[0].approved_by_hash);
    assert.equal(snapshot.auditVerification.valid,true);
  } finally {s.close();}
});
test('jti de cada principal é de uso único e impede emitir um segundo recibo',async()=>{
  const s=await fixture();try{
    const approval=await input(),first=await s.services[0].issue(approval);
    assert.equal(first.status,'ISSUED');
    const replay=await s.services[1].issue(approval);
    assert.equal(replay.status,'BLOCKED');assert.equal(replay.reason,'owner_principal_attestation_replayed');
    const snapshot=await s.services[2].inspect();
    assert.equal(snapshot.receipts.length,1);
    assert.equal(s.connections[0].sqlite.prepare('SELECT COUNT(*) n FROM wlf_ai_owner_principal_attestation_consumptions').get().n,2);
    assert.equal(snapshot.auditVerification.valid,true);
  }finally{s.close();}
});
test('falha ao inserir recibo reverte ambos os jtis e o evento de auditoria',async()=>{
  const s=await fixture();try{
    s.connections[0].sqlite.exec("CREATE TRIGGER reject_owner_receipt BEFORE INSERT ON wlf_ai_owner_authorization_receipts BEGIN SELECT RAISE(ABORT,'injected_receipt_insert_failure'); END");
    await assert.rejects(s.services[0].issue(await input()),/injected_receipt_insert_failure/);
    assert.equal(s.connections[0].sqlite.prepare('SELECT COUNT(*) n FROM wlf_ai_owner_principal_attestation_consumptions').get().n,0);
    assert.equal(s.connections[0].sqlite.prepare('SELECT COUNT(*) n FROM wlf_ai_owner_authorization_receipts').get().n,0);
    assert.equal(s.connections[0].sqlite.prepare('SELECT COUNT(*) n FROM wlf_ai_audit_events').get().n,0);
  }finally{s.close();}
});

test('separação de funções bloqueia autoaprovação',async()=>{
  const s=fixture(); try { const r=await s.services[0].issue(await input({approverSubject:'synthetic-operator-a'}));
    assert.equal(r.status,'BLOCKED'); assert.equal(r.reason,'separation_of_duties_violation');
    assert.equal((await s.services[0].inspect()).receipts.length,0);
  } finally {s.close();}
});
test('recibo expirado não pode ser consumido',async()=>{
  const s=fixture(); try { const i=await s.services[0].issue(await input()); s.setNow('2026-12-26T14:06:00.000Z');
    const r=await s.services[1].consume({token:i.token,...await input()}); assert.equal(r.status,'BLOCKED');
    assert.equal(r.reason,'authorization_receipt_expired');
  } finally {s.close();}
});
test('divergência de ação, provedor, fingerprint, escopo ou fencing token bloqueia',async()=>{
  const s=fixture(); try { const i=await s.services[0].issue(await input());
    for (const change of [{action:'REVOKE_PROVIDER_KEY'},{providerId:'other-provider'},{keyFingerprint:'b'.repeat(64)},
      {scope:{environment:'LOCAL_TEST',change:'different'}},{fencingToken:42}]) {
      const r=await s.services[1].consume({token:i.token,...await input(change)});
      assert.equal(r.status,'BLOCKED'); assert.equal(r.reason,'authorization_receipt_scope_mismatch');
    }
  } finally {s.close();}
});
test('token adulterado é recusado',async()=>{
  const s=fixture(); try { const i=await s.services[0].issue(await input());
    const [receiptId,nonce]=i.token.split('.');const alteredNonce=(nonce[0]==='a'?'b':'a')+nonce.slice(1);
    const r=await s.services[1].consume({token:receiptId+'.'+alteredNonce,...await input()});
    assert.equal(r.status,'BLOCKED'); assert.equal(r.reason,'authorization_receipt_invalid');
  } finally {s.close();}
});
test('duas instâncias concorrentes só consomem um recibo uma vez',async()=>{
  const s=fixture(); try { const i=await s.services[0].issue(await input());
    const results=await Promise.all([s.services[1].consume({token:i.token,...await input()}),s.services[2].consume({token:i.token,...await input()})]);
    assert.deepEqual(results.map(x=>x.status).sort(),['AUTHORIZED','BLOCKED']);
    assert.equal(results.filter(x=>x.reason==='authorization_receipt_already_consumed').length,1);
    const snap=await s.services[3].inspect(); assert.equal(snap.consumptions.length,1);
    assert.equal(snap.auditVerification.valid,true); assert.equal(snap.auditVerification.eventCount,2);
  } finally {s.close();}
});
test('recibo e consumo são append-only',async()=>{
  const s=fixture(); try { const i=await s.services[0].issue(await input()); await s.services[0].consume({token:i.token,...await input()});
    assert.throws(()=>s.connections[0].sqlite.prepare('UPDATE wlf_ai_owner_authorization_receipts SET expires_at=? WHERE receipt_id=?').run('2027-01-01T00:00:00.000Z',i.receiptId),/immutable/);
    assert.throws(()=>s.connections[0].sqlite.prepare('DELETE FROM wlf_ai_owner_authorization_consumptions WHERE receipt_id=?').run(i.receiptId),/immutable/);
    assert.equal((await s.services[0].inspect()).auditVerification.valid,true);
  } finally {s.close();}
});
test('recibo revogado é bloqueado e revogação fica auditada e append-only',async()=>{
 const s=fixture(); try {
  const issued=await s.services[0].issue(await input());
  const revoked=await s.services[1].revoke({receiptId:issued.receiptId,revokedByPrincipal:'synthetic-owner-c'});
  assert.equal(revoked.status,'REVOKED');
  const consumed=await s.services[2].consume({token:issued.token,...await input()});
  assert.equal(consumed.status,'BLOCKED'); assert.equal(consumed.reason,'authorization_receipt_revoked');
  const snapshot=await s.services[3].inspect();
  assert.equal(snapshot.revocations.length,1); assert.equal(snapshot.auditVerification.valid,true);
  assert.equal(snapshot.auditVerification.eventCount,2);
  assert.throws(()=>s.connections[0].sqlite.prepare('DELETE FROM wlf_ai_owner_authorization_revocations WHERE receipt_id=?').run(issued.receiptId),/immutable/);
 } finally {s.close();}
});

test('fencing token não pode ser reutilizado e flags de execução permanecem fechadas',async()=>{
  const s=fixture(); try { const i=await s.services[0].issue(await input()); const a=await s.services[0].consume({token:i.token,...await input()});
    assert.equal(a.status,'AUTHORIZED'); assert.equal(a.fencingToken,41); assert.equal(a.requeueEligible,false);
    assert.equal(a.executionStarted,false); assert.equal(a.automaticRetry,false);
    const r=await s.services[1].consume({token:i.token,...await input()}); assert.equal(r.status,'BLOCKED');
    assert.equal(r.reason,'authorization_receipt_already_consumed');
  } finally {s.close();}
});

test('recibos não alteram efeitos RESERVED/UNKNOWN nem liberam requeue ou execução',async()=>{
  const s=fixture(); try {
    s.connections[0].sqlite.exec('CREATE TABLE wlf_ai_effect_ledger_fixture(effect_key TEXT PRIMARY KEY,state TEXT NOT NULL)');
    s.connections[0].sqlite.exec("INSERT INTO wlf_ai_effect_ledger_fixture VALUES ('reserved-effect','RESERVED'),('unknown-effect','UNKNOWN')");
    const issued=await s.services[0].issue(await input());
    const consumed=await s.services[1].consume({token:issued.token,...await input()});
    assert.equal(consumed.status,'AUTHORIZED');
    const states=s.connections[0].sqlite.prepare('SELECT effect_key,state FROM wlf_ai_effect_ledger_fixture ORDER BY effect_key').all();
    assert.deepEqual(states.map(({effect_key,state})=>({effect_key,state})),[{effect_key:'reserved-effect',state:'RESERVED'},{effect_key:'unknown-effect',state:'UNKNOWN'}]);
    assert.equal(consumed.requeueEligible,false);
    assert.equal(consumed.executionStarted,false);
    assert.equal(consumed.automaticRetry,false);
  } finally {s.close();}
});

test('migration mantém a continuidade do hash-chain de auditoria já existente',async()=>{
  const directory=mkdtempSync(join(tmpdir(),'wlf-owner-chain-upgrade-')),file=join(directory,'before-after.sqlite');
  const connection=openDb(file);
  try {
    applyBaseMigrations(connection.sqlite);
    connection.sqlite.exec(M10); connection.sqlite.exec(M11);
    const before=createD1OwnerAuthorizationReceipts(connection.db,{cryptoApi:webcrypto,clock:NOW,principalAttestationVerifier:identity.verifier});
    // Seed a legacy registry event, then apply ADR 0029, ADR 0031 and ADR 0032 in sequence.
    const {createD1AuditTransactionCoordinator}=await import('../wlf-ai-os/d1-audit-transaction-coordinator.mjs');
    const coordinator=createD1AuditTransactionCoordinator(connection.db,{cryptoApi:webcrypto,clock:NOW});
    await coordinator.commit({statements:[],events:[{eventType:'PROVIDER_REGISTERED',reasonCode:'provider_registered',detail:{providerId:'legacy-fixture'}}]});
    connection.sqlite.exec(M12);
    connection.sqlite.exec(M13);
    const after=createD1AuditTransactionCoordinator(connection.db,{cryptoApi:webcrypto,clock:NOW});
    const verified=await after.verify();
    assert.equal(verified.valid,true);
    assert.equal(verified.eventCount,1);
    await after.commit({statements:[],events:[{eventType:'OWNER_AUTHORIZATION_RECEIPT_ISSUED',reasonCode:'owner_authorization_receipt_issued',detail:{receiptId:'migration-continuity'}}]});
    assert.equal((await after.verify()).eventCount,2);
    connection.sqlite.exec(M14);
    assert.equal((await after.verify()).valid,true);
    assert.equal((await before.inspect()).auditVerification.valid,true);
  } finally {connection.close();rmSync(directory,{recursive:true,force:true});}
});
