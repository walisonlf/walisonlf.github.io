// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { webcrypto } from 'node:crypto';
import { createD1EvidenceProviderTrustRegistry } from '../wlf-ai-os/d1-evidence-provider-trust-registry.mjs';
import { createD1OwnerAuthorizationReceipts } from '../wlf-ai-os/d1-owner-authorization-receipts.mjs';
import { evaluateRecoveryEvidenceGate } from '../wlf-ai-os/recovery-evidence-gate.mjs';
import { createSyntheticOwnerAttestationFixture } from './helpers/owner-principal-attestation-fixture.mjs';

const NOW = new Date('2026-12-26T14:00:00.000Z');
const identity = await createSyntheticOwnerAttestationFixture({clock:()=>new Date(NOW)});
const UUID = '21111111-1111-4111-8111-000000000001';
const HASH = 'a'.repeat(64);
const PUBLIC_KEY_1 = '-----BEGIN PUBLIC KEY-----\n' + 'A'.repeat(48) + '\n-----END PUBLIC KEY-----';
const PUBLIC_KEY_2 = '-----BEGIN PUBLIC KEY-----\n' + 'B'.repeat(48) + '\n-----END PUBLIC KEY-----';

function createDb() {
  const sqlite = new DatabaseSync(':memory:');
  for (const migration of ["0001_wlf_ai_os_queue.sql","0002_wlf_ai_os_approvals.sql","0003_wlf_ai_task_metadata_immutable.sql","0004_wlf_ai_os_task_lifecycle_guard.sql","0005_wlf_ai_os_execution_leases.sql","0006_wlf_ai_lease_queue_audit_integration.sql","0007_wlf_ai_os_owner_recovery_controlled_requeue.sql","0008_wlf_ai_os_owner_effect_reconciliation.sql","0009_wlf_ai_os_independent_effect_review.sql","0010_wlf_ai_os_provider_trust_registry.sql","0011_wlf_ai_os_cross_isolate_trust_guards.sql","0012_wlf_ai_os_human_authorization_ledger.sql","0013_wlf_ai_os_owner_authorization_receipts.sql","0014_wlf_ai_os_owner_authorization_revocations.sql","0015_wlf_ai_os_registry_mutation_idempotency.sql","0016_wlf_ai_os_owner_principal_attestations.sql"]) {
    sqlite.exec(readFileSync(new URL('../migrations/' + migration, import.meta.url), 'utf8'));
  }
  const wrap = (sql: string, values: unknown[] = []) => ({
    bind: (...next: unknown[]) => wrap(sql, next),
    first: async () => sqlite.prepare(sql).get(...(values as never[])) ?? null,
    all: async () => ({ success: true, results: sqlite.prepare(sql).all(...(values as never[])) }),
    run: async () => {
      const result = sqlite.prepare(sql).run(...(values as never[]));
      return { success: true, meta: { changes: Number(result.changes) } };
    },
  });
  const db = {
    prepare: (sql: string) => wrap(sql),
    batch: async (statements: Array<ReturnType<typeof wrap>>) => {
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        const results = [];
        for (const statement of statements) results.push(await statement.run());
        sqlite.exec('COMMIT');
        return results;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return { sqlite, db };
}

function createRegistry(state: ReturnType<typeof createDb>, options: {
  authorized?: boolean;
  subjectValid?: boolean;
  clock?: () => Date;
} = {}): any {
  const clock = options.clock ?? (() => NOW);
  const receipts = createD1OwnerAuthorizationReceipts(state.db, { cryptoApi: webcrypto as unknown as Crypto, clock: () => NOW, principalAttestationVerifier: identity.verifier });
  const raw = createD1EvidenceProviderTrustRegistry(state.db, {
    ownerAuthorizationReceipts: receipts,
    verifySignature: async ({ publicKeyPem, signature, payload }: { publicKeyPem: string; signature: string; payload: string }) =>
      (publicKeyPem === PUBLIC_KEY_1 || publicKeyPem === PUBLIC_KEY_2)
      && signature === 'S'.repeat(86) && payload.length > 0,
    verifySubjectBinding: async (subject: { taskId: string; attemptId: string; fencingToken: number }) =>
      options.subjectValid !== false && subject.taskId === UUID
      && subject.attemptId === '21111111-1111-4111-8111-000000000002'
      && subject.fencingToken === 7,
    cryptoApi: webcrypto as unknown as Crypto, clock,
  });
  const hash = async (value: string) => Array.from(new Uint8Array(await webcrypto.subtle.digest('SHA-256', new TextEncoder().encode(value))),
    (byte) => byte.toString(16).padStart(2, '0')).join('');
  const issue = async (action: string, providerId: string, keyFingerprint: string, scope: Record<string, unknown>) => {
    if (options.authorized === false) return null;
    const receipt = await receipts.issue({ action, providerId, keyFingerprint, scope,
      registrarAttestation: await identity.attest('synthetic-registrar',action), approverAttestation: await identity.attest('synthetic-owner',action) });
    return receipt.token;
  };
  return Object.freeze({
    ...raw,
    async registerProvider(input: any) {
      const token = await issue('REGISTER_PROVIDER', input.providerId, await hash(input.publicKeyPem),
        { keyId: input.keyId, validFrom: input.validFrom, validUntil: input.validUntil });
      return raw.registerProvider({ ...input, authorizationToken: token });
    },
    async rotateKey(input: any) {
      const token = await issue('ROTATE_PROVIDER_KEY', input.providerId, await hash(input.publicKeyPem),
        { keyId: input.keyId, validFrom: input.validFrom, validUntil: input.validUntil });
      return raw.rotateKey({ ...input, authorizationToken: token });
    },
    async revokeKey(input: any) {
      const key = await state.db.prepare('SELECT public_key_hash FROM wlf_ai_evidence_provider_keys WHERE provider_id=? AND key_id=? AND key_version=? AND status=?')
        .bind(input.providerId, input.keyId, input.keyVersion, 'ACTIVE').first();
      const token = key ? await issue('REVOKE_PROVIDER_KEY', input.providerId, key.public_key_hash,
        { keyId: input.keyId, keyVersion: input.keyVersion }) : null;
      return raw.revokeKey({ ...input, authorizationToken: token });
    },
    async revokeProvider(input: any) {
      const keys = await state.db.prepare('SELECT public_key_hash FROM wlf_ai_evidence_provider_keys WHERE provider_id=? AND status=? ORDER BY public_key_hash')
        .bind(input.providerId, 'ACTIVE').all();
      const fingerprints = keys.results.map((key: any) => key.public_key_hash);
      const fingerprint = fingerprints.length ? await hash(fingerprints.join(':')) : '';
      const token = fingerprints.length ? await issue('REVOKE_PROVIDER', input.providerId, fingerprint,
        { activeKeyFingerprints: fingerprints }) : null;
      return raw.revokeProvider({ ...input, authorizationToken: token });
    },
    receipts,
  });
}

async function register(registry: ReturnType<typeof createRegistry>, keyPem = PUBLIC_KEY_1) {
  return registry.registerProvider({
    providerId: 'fixture-provider',
    keyId: 'fixture-ed25519',
    publicKeyPem: keyPem,
    validFrom: '2026-12-26T13:00:00.000Z',
    validUntil: '2026-12-26T15:00:00.000Z',
  });
}

function evidence(evidenceId = '21111111-1111-4111-8111-000000000005', overrides: Record<string, unknown> = {}) {
  return {
    providerId: 'fixture-provider',
    evidenceId,
    keyId: 'fixture-ed25519',
    keyVersion: 1,
    evidence: {
      protocol: 'WLF-EVIDENCE/1.0',
      providerId: 'fixture-provider',
      evidenceId,
      issuedAt: '2026-12-26T13:59:00.000Z',
      expiresAt: '2026-12-26T14:05:00.000Z',
      subject: {
        taskId: UUID,
        attemptId: '21111111-1111-4111-8111-000000000002',
        fencingToken: 7,
        effectKeyHash: HASH,
        ownerAttestationEventId: '21111111-1111-4111-8111-000000000003',
        ownerAttestationRecordHash: 'b'.repeat(64),
        independentReviewEventId: '21111111-1111-4111-8111-000000000004',
        independentReviewRecordHash: 'c'.repeat(64),
        decision: 'NOT_APPLIED',
        evidenceHash: 'd'.repeat(64),
      },
      signatureAlgorithm: 'Ed25519',
      signature: 'S'.repeat(86),
    },
    ...overrides,
  };
}

test('registro exige autorização humana explícita e não auto-registra provedor', async () => {
  const state = createDb();
  const result = await register(createRegistry(state, { authorized: false }));
  assert.equal(result.status, 'BLOCKED');
  assert.equal(result.reason, 'authorization_receipt_required');
  assert.equal(state.sqlite.prepare('SELECT COUNT(*) AS count FROM wlf_ai_evidence_providers').get()!.count, 0);
});

test('registro fixa fingerprint pública, versão inicial e eventos append-only', async () => {
  const state = createDb();
  const registry = createRegistry(state);
  const result = await register(registry);
  assert.equal(result.registered, true);
  assert.equal(result.keyVersion, 1);
  assert.match(result.publicKeyHash, /^[a-f0-9]{64}$/);
  const snapshot = await registry.inspect();
  assert.equal(snapshot.providers[0].status, 'ACTIVE');
  assert.equal(snapshot.keys[0].status, 'ACTIVE');
  assert.equal(snapshot.keys[0].public_key_hash, result.publicKeyHash);
  assert.equal(snapshot.head.version, 4);
  assert.deepEqual(snapshot.events.map((item: any) => item.event_type), [
    'OWNER_AUTHORIZATION_RECEIPT_ISSUED','OWNER_AUTHORIZATION_RECEIPT_CONSUMED','PROVIDER_REGISTERED','KEY_PINNED',
  ]);
  assert.throws(() => state.sqlite.prepare('UPDATE wlf_ai_evidence_registry_events SET reason_code = ?').run('tamper'));
  assert.throws(() => state.sqlite.prepare('DELETE FROM wlf_ai_evidence_registry_events').run());
});

test('rotação revoga versão anterior e fixa nova versão sem aceitar chave antiga', async () => {
  const state = createDb();
  const registry = createRegistry(state);
  await register(registry);
  const rotated = await registry.rotateKey({
    providerId: 'fixture-provider', keyId: 'fixture-ed25519', publicKeyPem: PUBLIC_KEY_2,
    validFrom: '2026-12-26T14:00:00.000Z', validUntil: '2026-12-26T16:00:00.000Z',
  });
  assert.equal(rotated.rotated, true);
  assert.equal(rotated.previousVersion, 1);
  assert.equal(rotated.keyVersion, 2);
  const snapshot = await registry.inspect();
  assert.deepEqual(snapshot.keys.map((key: any) => key.status), ['REVOKED', 'ACTIVE']);
  assert.equal((await registry.verifyAndRecordEvidence(evidence('21111111-1111-4111-8111-000000000006'))).reason, 'key_not_authorized');
  const current = evidence('21111111-1111-4111-8111-000000000007', { keyVersion: 2 });
  current.keyVersion = 2;
  current.evidence.evidenceId = '21111111-1111-4111-8111-000000000007';
  const accepted = await registry.verifyAndRecordEvidence(current);
  assert.equal(accepted.status, 'ACCEPTED');
});

test('evidenceId aceito é persistente e replay sequencial é rejeitado sem sobrescrever o ledger', async () => {
  const state = createDb();
  const registry = createRegistry(state);
  await register(registry);
  const input = evidence();
  assert.equal((await registry.verifyAndRecordEvidence(input)).status, 'ACCEPTED');
  const replay = await registry.verifyAndRecordEvidence(input);
  assert.equal(replay.status, 'REJECTED');
  assert.equal(replay.reason, 'evidence_replay_detected');
  const snapshot = await registry.inspect();
  assert.equal(snapshot.replay.length, 1);
  assert.equal(snapshot.replay[0].status, 'ACCEPTED');
  assert.equal(snapshot.events.filter((item: any) => item.event_type === 'EVIDENCE_REJECTED').length, 1);
});

test('duas submissões simultâneas do mesmo evidenceId produzem uma aceitação e uma rejeição auditada', async () => {
  const state = createDb();
  const registry = createRegistry(state);
  await register(registry);
  const input = evidence('21111111-1111-4111-8111-000000000008');
  const results = await Promise.all([
    registry.verifyAndRecordEvidence(input),
    registry.verifyAndRecordEvidence(input),
  ]);
  assert.deepEqual(results.map((item) => item.status).sort(), ['ACCEPTED', 'REJECTED']);
  assert.equal(results.filter((item) => item.reason === 'evidence_replay_detected').length, 1);
  const snapshot = await registry.inspect();
  assert.equal(snapshot.replay.length, 1);
  assert.equal(snapshot.events.filter((item: any) =>
    item.event_type === 'EVIDENCE_ACCEPTED' || item.event_type === 'EVIDENCE_REJECTED').length, 2);
  for (let index = 1; index < snapshot.events.length; index += 1) {
    assert.equal(snapshot.events[index].previous_hash, snapshot.events[index - 1].record_hash);
  }
  assert.equal(snapshot.head.head_hash, snapshot.events.at(-1)!.record_hash);
});

test('provedor desconhecido e chave revogada falham fechados', async () => {
  const state = createDb();
  const registry = createRegistry(state);
  const unknown = await registry.verifyAndRecordEvidence(evidence('21111111-1111-4111-8111-000000000009'));
  assert.equal(unknown.reason, 'provider_not_authorized');
  await register(registry);
  const revoked = await registry.revokeKey({
    providerId: 'fixture-provider', keyId: 'fixture-ed25519', keyVersion: 1,
  });
  assert.equal(revoked.revoked, true);
  const rejected = await registry.verifyAndRecordEvidence(evidence('21111111-1111-4111-8111-000000000010'));
  assert.equal(rejected.reason, 'key_not_authorized');
});

test('chave expirada não verifica evidência mesmo com assinatura válida', async () => {
  const state = createDb();
  const registry = createRegistry(state, { clock: () => new Date('2026-12-26T15:01:00.000Z') });
  await register(registry);
  const result = await registry.verifyAndRecordEvidence(evidence('21111111-1111-4111-8111-000000000011'));
  assert.equal(result.reason, 'key_expired_or_not_yet_valid');
});

test('fencing token divergente é rejeitado e não entra como evidência aceita', async () => {
  const state = createDb();
  const registry = createRegistry(state, { subjectValid: false });
  await register(registry);
  const result = await registry.verifyAndRecordEvidence(evidence('21111111-1111-4111-8111-000000000012'));
  assert.equal(result.reason, 'evidence_subject_mismatch');
  const snapshot = await registry.inspect();
  assert.equal(snapshot.replay[0].status, 'REJECTED');
});

test('evidência aceita não autoriza RESERVED/UNKNOWN nem inicia execução ou retry', async () => {
  for (const ledgerState of ['RESERVED', 'UNKNOWN']) {
    const state = createDb();
    const registry = createRegistry(state);
    await register(registry);
    const accepted = await registry.verifyAndRecordEvidence(evidence(
      ledgerState === 'RESERVED' ? '21111111-1111-4111-8111-000000000013' : '21111111-1111-4111-8111-000000000014',
    ));
    assert.equal(accepted.status, 'ACCEPTED');
    const owner = {
      decision: 'NOT_APPLIED', evidenceHash: 'b'.repeat(64), eventId: '21111111-1111-4111-8111-000000000003',
      recordHash: 'b'.repeat(64),
    };
    const independent = {
      decision: 'CONFIRMED', targetEventId: owner.eventId, targetRecordHash: owner.recordHash,
      eventId: '21111111-1111-4111-8111-000000000004', recordHash: 'c'.repeat(64),
    };
    const subject = {
      taskId: UUID, attemptId: '21111111-1111-4111-8111-000000000002', fencingToken: 7,
      effectKeyHash: HASH, ownerAttestationEventId: owner.eventId, ownerAttestationRecordHash: owner.recordHash,
      independentReviewEventId: independent.eventId, independentReviewRecordHash: independent.recordHash,
      decision: 'NOT_APPLIED', evidenceHash: 'd'.repeat(64),
    };
    const dossier = {
      valid: true, blocked: true, manualReviewRequired: true,
      audit: { chainValid: true, headHashMatches: true },
      task: { taskId: UUID },
      effectReconciliation: { requeueEligible: false },
      effects: [{
        state: ledgerState, attemptId: subject.attemptId, fencingToken: 7, effectKeyHash: HASH,
        ownerReconciliation: { latest: owner }, independentReview: { latest: independent },
      }],
    };
    const gate = await evaluateRecoveryEvidenceGate({
      dossier,
      evidence: [{
        effectKeyHash: HASH, attemptId: subject.attemptId, fencingToken: 7,
        decision: 'NOT_APPLIED', evidenceHash: subject.evidenceHash,
        ownerAttestationHash: owner.evidenceHash,
        independentReviewEventId: independent.eventId,
        independentReviewRecordHash: independent.recordHash,
      }],
      verifyEvidence: async () => ({ verified: true, subject }),
    });
    assert.equal(gate.status, 'TECHNICAL_LEDGER_UNRESOLVED');
    assert.equal(gate.requeueEligible, false);
    assert.equal(gate.executionStarted, false);
    assert.equal(gate.automaticRetry, false);
    assert.equal(gate.ownerAuthorizationRequired, true);
  }
});

test('revogação de provedor invalida suas chaves e registra evento', async () => {
  const state = createDb();
  const registry = createRegistry(state);
  await register(registry);
  const result = await registry.revokeProvider({ providerId: 'fixture-provider' });
  assert.equal(result.revoked, true);
  const snapshot = await registry.inspect();
  assert.equal(snapshot.providers[0].status, 'REVOKED');
  assert.equal(snapshot.keys[0].status, 'REVOKED');
  assert.equal(snapshot.events.at(-1)!.event_type, 'PROVIDER_REVOKED');
});
