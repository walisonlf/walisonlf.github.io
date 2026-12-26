import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { createAuditRecord, verifyAuditChain } from '../wlf-ai-os/audit.mjs';
import { readD1AuditSnapshot } from '../wlf-ai-os/d1-audit-reader.mjs';
import { interpretNeuraleseHistory } from '../wlf-ai-os/neuralese-runtime.mjs';
import { inspectD1RecoveryReviewDossier } from '../wlf-ai-os/d1-recovery-review-reader.mjs';
import { createD1LeaseStorage } from '../wlf-ai-os/d1-lease-storage.mjs';
import { createD1OwnerRecoveryStorage } from '../wlf-ai-os/d1-owner-recovery-storage.mjs';
import { createD1OwnerEffectReconciliationStorage } from '../wlf-ai-os/d1-owner-effect-reconciliation-storage.mjs';
import { createD1IndependentEffectReviewStorage } from '../wlf-ai-os/d1-independent-effect-review-storage.mjs';
import { evaluateRecoveryEvidenceGate } from '../wlf-ai-os/recovery-evidence-gate.mjs';
import { EVIDENCE_PROVIDER_PROTOCOL, normalizeEvidenceProviderEnvelope } from '../wlf-ai-os/evidence-provider-contract.mjs';
import { createD1HumanAuthorizationLedgerStorage, inspectD1HumanAuthorizationLedger } from '../wlf-ai-os/d1-human-authorization-ledger.mjs';
import { inspectD1AuthorizationRecoveryDossier } from '../wlf-ai-os/d1-authorization-recovery-reader.mjs';
import {
  TEST_OWNER_ACCESS_CONFIG,
  TEST_REVIEWER_ACCESS_CONFIG,
  createTestOwnerAccessJwt,
  createTestReviewerAccessJwt,
} from '../scripts/wlf-ai-os/access-jwt-fixture.mjs';

const T0 = new Date('2026-12-26T12:00:00.000Z');
const at = (ms: number) => new Date(T0.getTime() + ms);
let sequence = 0;
const allowSyntheticExecution = (): { allowed: true; reason: 'authorized_no_execution_started'; executionStarted: false } => ({
  allowed: true,
  reason: 'authorized_no_execution_started',
  executionStarted: false,
});


function createDb() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  for (const name of [
    '0001_wlf_ai_os_queue.sql',
    '0002_wlf_ai_os_approvals.sql',
    '0003_wlf_ai_task_metadata_immutable.sql',
    '0004_wlf_ai_os_task_lifecycle_guard.sql',
    '0005_wlf_ai_os_execution_leases.sql',
    '0006_wlf_ai_lease_queue_audit_integration.sql',
    '0007_wlf_ai_os_owner_recovery_controlled_requeue.sql',
    '0008_wlf_ai_os_owner_effect_reconciliation.sql',
    '0009_wlf_ai_os_independent_effect_review.sql',
    '0012_wlf_ai_os_human_authorization_ledger.sql',
  ]) {
    sqlite.exec(readFileSync(new URL('../migrations/' + name, import.meta.url), 'utf8'));
  }
  const wrap = (sql: string, values: unknown[] = []) => ({
    bind: (...next: unknown[]) => wrap(sql, next),
    first: async () => sqlite.prepare(sql).get(...(values as never[])) ?? null,
    all: async () => ({ success: true, results: sqlite.prepare(sql).all(...(values as never[])) }),
    run: async () => {
      const normalizedSql = sql.trimStart().toUpperCase();
      if (normalizedSql.startsWith('SELECT') || normalizedSql.startsWith('WITH') || normalizedSql.startsWith('PRAGMA')) {
        return { success: true, results: sqlite.prepare(sql).all(...(values as never[])) };
      }
      const info = sqlite.prepare(sql).run(...(values as never[]));
      return { success: true, meta: { changes: Number(info.changes) } };
    },
  });
  const db = {
    prepare: (sql: string) => wrap(sql),
    batch: async (statements: Array<ReturnType<typeof wrap>>) => {
      sqlite.exec('BEGIN');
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

function seedTask(sqlite: DatabaseSync) {
  sequence += 1;
  const taskId = '21111111-1111-4111-8111-' + String(sequence).padStart(12, '0');
  const createdAt = T0.toISOString();
  sqlite.prepare(
    "INSERT INTO wlf_ai_tasks (" +
    "task_id, action, agent, risk, state, requires_approval, approval_status, " +
    "idempotency_key, payload_ref, evidence_json, created_at, expires_at" +
    ") VALUES (?, 'test_action', 'central', 'R1', 'READY', 0, 'not_required', ?, 'wlf://test/payload', '[]', ?, '2026-12-27T12:00:00.000Z')",
  ).run(taskId, 'owner-effect-reconciliation-' + sequence, createdAt);

  const head = sqlite.prepare(
    'SELECT head_hash FROM wlf_ai_audit_chain_head WHERE singleton = 1 LIMIT 1',
  ).get() as { head_hash: string | null } | undefined;
  const planned = createAuditRecord({
    taskId,
    event: 'TASK.PLANNED',
    actor: 'central',
    decision: 'READY',
    reasonCode: 'within_autonomy_policy',
    occurredAt: createdAt,
    previousHash: head?.head_hash ?? null,
  });
  sqlite.prepare(
    'INSERT INTO wlf_ai_audit_events (event_id, protocol, task_id, event, actor, decision, reason_code, ' +
    'occurred_at, previous_hash, record_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  ).run(
    planned.eventId, planned.protocol, planned.taskId, planned.event, planned.actor,
    planned.decision, planned.reasonCode, planned.occurredAt, planned.previousHash, planned.recordHash,
  );
  return taskId;
}

async function prepareReview(
  state: ReturnType<typeof createDb>,
  ledgerState: 'RESERVED' | 'UNKNOWN' | 'COMMITTED',
  extraEffectCount = 0,
) {
  const taskId = seedTask(state.sqlite);
  const effectKey = 'owner-effect-recon-' + String(sequence).padStart(4, '0');
  const effectKeys = [effectKey];
  const leases = createD1LeaseStorage(state.db, { authorizeExecution: allowSyntheticExecution });
  const claim = await leases.claimTask({ taskId, leaseMs: 60_000, now: T0 });
  assert.equal(claim.claimed, true);
  assert.equal((await leases.reserveEffect({
    attemptId: claim.attemptId,
    fencingToken: claim.fencingToken,
    effectKey,
    now: at(1_000),
  })).reserved, true);
  for (let index = 1; index <= extraEffectCount; index += 1) {
    const extraEffectKey = effectKey + '-extra-' + index;
    assert.equal((await leases.reserveEffect({
      attemptId: claim.attemptId,
      fencingToken: claim.fencingToken,
      effectKey: extraEffectKey,
      now: at(1_000 + index),
    })).reserved, true);
    effectKeys.push(extraEffectKey);
  }
  if (ledgerState !== 'RESERVED') {
    for (let index = 0; index < effectKeys.length; index += 1) {
      assert.equal((await leases.resolveEffect({
        attemptId: claim.attemptId,
        fencingToken: claim.fencingToken,
        effectKey: effectKeys[index],
        outcome: ledgerState,
        now: at(2_000 + index),
      })).resolved, true);
    }
  }
  const recovery = await leases.recoverExpiredAttempts({ now: at(61_000) });
  assert.ok(recovery.some((item) => item.taskId === taskId && item.state === 'REVIEW_REQUIRED'));
  return { taskId, attemptId: claim.attemptId, fencingToken: claim.fencingToken, effectKey, effectKeys, leases };
}

function createReconciler(state: ReturnType<typeof createDb>, clock: () => Date) {
  return createD1OwnerEffectReconciliationStorage(state.db, {
    ownerAccess: TEST_OWNER_ACCESS_CONFIG,
    clock,
  });
}

async function prepareAuthorizationGrant(state: ReturnType<typeof createDb>) {
  const review = await prepareReview(state, 'UNKNOWN');
  const now = at(62_000);
  const ownerToken = await createTestOwnerAccessJwt({ now });
  const evidenceHash = 'e'.repeat(64);
  const ownerResult = await createReconciler(state, () => now).recordReconciliation({
    taskId: review.taskId,
    attemptId: review.attemptId,
    effectKey: review.effectKey,
    decision: 'NOT_APPLIED',
    evidenceHash,
    evidenceKind: 'MANUAL_REVIEW',
    accessToken: ownerToken,
  });
  assert.equal(ownerResult.recorded, true);

  const ownerEvent = state.sqlite.prepare(
    'SELECT event_id, record_hash, owner_principal_hash FROM wlf_ai_audit_events_v13 ' +
    'WHERE task_id = ? AND effect_key = ? ORDER BY reconciliation_no DESC LIMIT 1',
  ).get(review.taskId, review.effectKey) as {
    event_id: string; record_hash: string; owner_principal_hash: string;
  };

  const reviewerToken = await createTestReviewerAccessJwt({ now });
  const reviewerResult = await createD1IndependentEffectReviewStorage(state.db, {
    reviewerAccess: TEST_REVIEWER_ACCESS_CONFIG,
    clock: () => now,
  }).reviewEffect({
    taskId: review.taskId,
    attemptId: review.attemptId,
    effectKey: review.effectKey,
    targetEventId: ownerEvent.event_id,
    targetRecordHash: ownerEvent.record_hash,
    decision: 'CONFIRMED',
    evidenceHash,
    evidenceKind: 'MANUAL_REVIEW',
    accessToken: reviewerToken,
  });
  assert.equal(reviewerResult.recorded, true);

  const reviewEvent = state.sqlite.prepare(
    'SELECT event_id, record_hash, decision, reviewer_principal_hash, evidence_hash ' +
    'FROM wlf_ai_audit_events_v14 WHERE target_event_id = ? LIMIT 1',
  ).get(ownerEvent.event_id) as {
    event_id: string; record_hash: string; decision: string;
    reviewer_principal_hash: string; evidence_hash: string;
  };
  assert.equal(reviewEvent.decision, 'CONFIRMED');

  const effectKeyHash = createHash('sha256').update(review.effectKey).digest('hex');
  const expectedSubject = {
    taskId: review.taskId,
    attemptId: review.attemptId,
    fencingToken: review.fencingToken,
    effectKeyHash,
    ownerAttestationEventId: ownerEvent.event_id,
    ownerAttestationRecordHash: ownerEvent.record_hash,
    independentReviewEventId: reviewEvent.event_id,
    independentReviewRecordHash: reviewEvent.record_hash,
    decision: 'NOT_APPLIED',
    evidenceHash: reviewEvent.evidence_hash,
  };
  const grant = {
    grantId: 'grant-synthetic-' + String(sequence).padStart(4, '0'),
    operation: 'RECOVERY_REQUEUE',
    decision: 'APPROVE',
    revoked: false,
    nonce: 'c'.repeat(64),
    ownerIdentity: ownerEvent.owner_principal_hash,
    reviewerIdentity: reviewEvent.reviewer_principal_hash,
    independentReviewActorIdentity: reviewEvent.reviewer_principal_hash,
    authorizationEvidenceHash: reviewEvent.evidence_hash,
    issuedAtMs: now.getTime(),
    expiresAtMs: now.getTime() + 60_000,
    subject: { ...expectedSubject },
  };
  const evidenceGate = {
    status: 'VERIFIED_AWAITING_OWNER_AUTHORIZATION',
    blocked: true,
    ownerAuthorizationRequired: true,
    requeueEligible: false,
    executionStarted: false,
    sideEffects: false,
    automaticRetry: false,
  };
  return { review, now, ownerToken, expectedSubject, grant, evidenceGate };
}

test('proprietário registra reconciliação append-only, sem alterar ledger, desbloquear ou executar', async () => {
  const state = createDb();
  const review = await prepareReview(state, 'UNKNOWN');
  let now = at(62_000);
  const token = await createTestOwnerAccessJwt({ now });
  const reconciler = createReconciler(state, () => now);
  const first = await reconciler.recordReconciliation({
    taskId: review.taskId,
    attemptId: review.attemptId,
    effectKey: review.effectKey,
    decision: 'UNRESOLVED',
    evidenceHash: 'a'.repeat(64),
    evidenceKind: 'MANUAL_REVIEW',
    accessToken: token,
  });
  assert.equal(first.recorded, true);
  assert.equal(first.reconciliationNo, 1);
  assert.equal(first.state, 'BLOCKED');
  assert.equal(first.recoveryStatus, 'REVIEW_REQUIRED');
  assert.equal(first.requeueAuthorized, false);
  assert.equal(first.executionStarted, false);
  assert.equal(first.sideEffects, false);
  assert.equal('effectKey' in first, false);

  now = at(63_000);
  const secondToken = await createTestOwnerAccessJwt({ now });
  const second = await reconciler.recordReconciliation({
    taskId: review.taskId,
    attemptId: review.attemptId,
    effectKey: review.effectKey,
    decision: 'NOT_APPLIED',
    evidenceHash: 'b'.repeat(64),
    evidenceKind: 'PROVIDER_CONFIRMATION',
    accessToken: secondToken,
  });
  assert.equal(second.recorded, true);
  assert.equal(second.reconciliationNo, 2);

  const task = state.sqlite.prepare(
    'SELECT state, recovery_status FROM wlf_ai_tasks WHERE task_id = ?',
  ).get(review.taskId) as { state: string; recovery_status: string };
  assert.deepEqual({ ...task }, { state: 'BLOCKED', recovery_status: 'REVIEW_REQUIRED' });
  const effect = state.sqlite.prepare(
    'SELECT state, resolved_at FROM wlf_ai_effect_ledger WHERE effect_key = ?',
  ).get(review.effectKey) as { state: string; resolved_at: string | null };
  assert.deepEqual({ ...effect }, { state: 'UNKNOWN', resolved_at: at(2_000).toISOString() });

  const ownerRequeue = createD1OwnerRecoveryStorage(state.db, {
    ownerAccess: TEST_OWNER_ACCESS_CONFIG,
    clock: () => at(64_000),
  });
  const requeue = await ownerRequeue.requeueTask({
    taskId: review.taskId,
    decision: 'APPROVE_REQUEUE',
    accessToken: secondToken,
  });
  assert.equal(requeue.requeued, false);
  assert.equal(requeue.reason, 'recovery_review_required');

  const snapshot = await readD1AuditSnapshot(state.db);
  assert.equal(snapshot.status, 'complete');
  const chainVerification = verifyAuditChain(snapshot.records);
  assert.equal(chainVerification.valid, true, JSON.stringify({
    errors: chainVerification.errors,
    v13: snapshot.records.filter((item: Record<string, unknown>) => item.protocol === 'WLF-AUDIT/1.3'),
  }));
  const records = (snapshot.records as Array<Record<string, unknown>>)
    .filter((item: Record<string, unknown>) => item.protocol === 'WLF-AUDIT/1.3');
  assert.equal(records.length, 2);
  assert.deepEqual(records.map((item: Record<string, unknown>) => item.reconciliationNo), [1, 2]);
  assert.ok(records.every((item: Record<string, unknown>) => item.event === 'EFFECT.OWNER_RECONCILED'
    && item.actor === 'owner' && item.effectKey === review.effectKey));
  assert.ok(records.every((item: Record<string, unknown>) => item.ownerPrincipalHash !== TEST_OWNER_ACCESS_CONFIG.ownerEmail));
  assert.equal(snapshot.head?.version, snapshot.records.length);

  const dossier = await inspectD1RecoveryReviewDossier(state.db, { taskId: review.taskId });
  assert.equal(dossier.valid, true);
  assert.equal(dossier.audit.reconciliationCount, 2);
  assert.deepEqual(dossier.audit.reconciliations.map((item: { reconciliationNo: number }) => item.reconciliationNo), [1, 2]);
  assert.equal(dossier.blocked, true);
  assert.equal(dossier.manualReviewRequired, true);
  assert.equal(dossier.effectReconciliation.status,
    'OWNER_ATTESTED_NOT_APPLIED_TECHNICAL_LEDGER_UNRESOLVED');
  assert.equal(dossier.effectReconciliation.allEffectsHaveOwnerDecision, true);
  assert.equal(dossier.effectReconciliation.allLatestNotApplied, true);
  assert.equal(dossier.effectReconciliation.requeueEligible, false);
  assert.equal(dossier.effectReconciliation.blocked, true);
  assert.equal(dossier.effects[0].ownerReconciliation.latest.decision, 'NOT_APPLIED');
  assert.equal('effectKey' in dossier.effects[0], false);

  const runtime = interpretNeuraleseHistory(snapshot.records);
  assert.equal(runtime.valid, true);
  const projected = runtime.tasks.find((item) => item.taskId === review.taskId);
  assert.equal(projected?.state, 'BLOCKED');
  assert.equal(projected?.recoveryStatus, 'REVIEW_REQUIRED');
  assert.equal(projected?.reviewRequired, true);
});


test('parecer de recuperação cobre todos os efeitos e nunca converte atestação em autorização', async () => {
  const state = createDb();
  const review = await prepareReview(state, 'UNKNOWN', 1);
  const reconciler = createReconciler(state, () => at(62_000));
  let now = at(62_000);

  const record = async (effectKey: string, decision: 'APPLIED' | 'NOT_APPLIED' | 'UNRESOLVED', offset: number) => {
    now = at(62_000 + offset);
    const accessToken = await createTestOwnerAccessJwt({ now });
    return reconciler.recordReconciliation({
      taskId: review.taskId,
      attemptId: review.attemptId,
      effectKey,
      decision,
      evidenceHash: (String(offset).padStart(2, '0')).repeat(32),
      evidenceKind: 'PROVIDER_CONFIRMATION',
      accessToken,
    });
  };

  assert.equal((await record(review.effectKeys[0]!, 'NOT_APPLIED', 0)).recorded, true);
  let dossier = await inspectD1RecoveryReviewDossier(state.db, { taskId: review.taskId });
  assert.equal(dossier.valid, true);
  assert.equal(dossier.effectReconciliation.status, 'OWNER_RECONCILIATION_INCOMPLETE');
  assert.equal(dossier.effectReconciliation.effectCount, 2);
  assert.equal(dossier.effectReconciliation.reconciledCount, 1);
  assert.equal(dossier.effectReconciliation.awaitingOwnerDecisionCount, 1);
  assert.equal(dossier.effectReconciliation.requeueEligible, false);

  assert.equal((await record(review.effectKeys[1]!, 'UNRESOLVED', 1)).recorded, true);
  dossier = await inspectD1RecoveryReviewDossier(state.db, { taskId: review.taskId });
  assert.equal(dossier.effectReconciliation.status, 'OWNER_REVIEW_UNRESOLVED');
  assert.equal(dossier.effectReconciliation.unresolvedCount, 1);
  assert.equal(dossier.effectReconciliation.awaitingOwnerDecisionCount, 0);
  assert.equal(dossier.effectReconciliation.requeueEligible, false);

  assert.equal((await record(review.effectKeys[1]!, 'NOT_APPLIED', 2)).recorded, true);
  dossier = await inspectD1RecoveryReviewDossier(state.db, { taskId: review.taskId });
  assert.equal(dossier.effectReconciliation.status,
    'OWNER_ATTESTED_NOT_APPLIED_TECHNICAL_LEDGER_UNRESOLVED');
  assert.equal(dossier.effectReconciliation.allLatestNotApplied, true);
  assert.equal(dossier.effectReconciliation.reconciledCount, 2);
  assert.equal(dossier.audit.reconciliationCount, 3);
  assert.deepEqual(
    dossier.audit.reconciliations.map((item: { reconciliationNo: number; decision: string }) => ({
      reconciliationNo: item.reconciliationNo,
      decision: item.decision,
    })),
    [
      { reconciliationNo: 1, decision: 'NOT_APPLIED' },
      { reconciliationNo: 1, decision: 'UNRESOLVED' },
      { reconciliationNo: 2, decision: 'NOT_APPLIED' },
    ],
  );
  assert.equal(dossier.effects[0].ownerReconciliation.count, 1);
  assert.equal(dossier.effects[0].ownerReconciliation.latest.decision, 'NOT_APPLIED');
  assert.equal(dossier.effects[1].ownerReconciliation.count, 2);
  assert.equal(dossier.effects[1].ownerReconciliation.latest.reconciliationNo, 2);
  assert.equal(dossier.effects[1].ownerReconciliation.latest.decision, 'NOT_APPLIED');
  assert.equal(dossier.effectReconciliation.requeueEligible, false);
  assert.equal(dossier.blocked, true);
  assert.equal(dossier.manualReviewRequired, true);
  assert.ok(dossier.effects.every((effect: { state: string }) => effect.state === 'UNKNOWN'));
  assert.ok(dossier.effects.every((effect: Record<string, unknown>) => !('effectKey' in effect)));
  const task = state.sqlite.prepare(
    'SELECT state, recovery_status FROM wlf_ai_tasks WHERE task_id = ?',
  ).get(review.taskId) as { state: string; recovery_status: string };
  assert.deepEqual({ ...task }, { state: 'BLOCKED', recovery_status: 'REVIEW_REQUIRED' });
});


test('segundo revisor confirma ou contesta a última atestação sem desbloquear a tarefa', async () => {
  const state = createDb();
  const review = await prepareReview(state, 'UNKNOWN');
  let now = at(62_000);
  const ownerToken = await createTestOwnerAccessJwt({ now });
  const ownerStorage = createReconciler(state, () => now);
  const firstOwnerAttestation = await ownerStorage.recordReconciliation({
    taskId: review.taskId,
    attemptId: review.attemptId,
    effectKey: review.effectKey,
    decision: 'UNRESOLVED',
    evidenceHash: 'a'.repeat(64),
    evidenceKind: 'MANUAL_REVIEW',
    accessToken: ownerToken,
  });
  assert.equal(firstOwnerAttestation.recorded, true);

  const firstOwnerEvent = state.sqlite.prepare(
    'SELECT event_id, record_hash, owner_principal_hash FROM wlf_ai_audit_events_v13 ' +
    'WHERE task_id = ? AND effect_key = ? ORDER BY reconciliation_no DESC LIMIT 1',
  ).get(review.taskId, review.effectKey) as {
    event_id: string; record_hash: string; owner_principal_hash: string;
  };
  const reviewerStorage = createD1IndependentEffectReviewStorage(state.db, {
    reviewerAccess: TEST_REVIEWER_ACCESS_CONFIG,
    clock: () => now,
  });

  const samePrincipal = await createD1IndependentEffectReviewStorage(state.db, {
    reviewerAccess: TEST_OWNER_ACCESS_CONFIG,
    clock: () => now,
  }).reviewEffect({
    taskId: review.taskId,
    attemptId: review.attemptId,
    effectKey: review.effectKey,
    targetEventId: firstOwnerEvent.event_id,
    targetRecordHash: firstOwnerEvent.record_hash,
    decision: 'CONFIRMED',
    evidenceHash: 'b'.repeat(64),
    evidenceKind: 'PROVIDER_CONFIRMATION',
    accessToken: ownerToken,
  });
  assert.deepEqual({ ...samePrincipal }, {
    recorded: false, reason: 'reviewer_must_be_independent',
  });

  const unauthorizedToken = await createTestReviewerAccessJwt({
    now, email: 'unapproved@example.test', subject: 'wlf-test-unapproved-reviewer',
  });
  const unauthorized = await reviewerStorage.reviewEffect({
    taskId: review.taskId,
    attemptId: review.attemptId,
    effectKey: review.effectKey,
    targetEventId: firstOwnerEvent.event_id,
    targetRecordHash: firstOwnerEvent.record_hash,
    decision: 'CONFIRMED',
    evidenceHash: 'c'.repeat(64),
    evidenceKind: 'PROVIDER_CONFIRMATION',
    accessToken: unauthorizedToken,
  });
  assert.deepEqual({ ...unauthorized }, {
    recorded: false, reason: 'reviewer_access_identity_invalid',
  });

  const tampered = await reviewerStorage.reviewEffect({
    taskId: review.taskId,
    attemptId: review.attemptId,
    effectKey: review.effectKey,
    targetEventId: firstOwnerEvent.event_id,
    targetRecordHash: 'f'.repeat(64),
    decision: 'CONFIRMED',
    evidenceHash: 'd'.repeat(64),
    evidenceKind: 'PROVIDER_CONFIRMATION',
    accessToken: await createTestReviewerAccessJwt({ now }),
  });
  assert.deepEqual({ ...tampered }, {
    recorded: false, reason: 'owner_reconciliation_not_found',
  });

  const reviewerToken = await createTestReviewerAccessJwt({ now });
  const confirmed = await reviewerStorage.reviewEffect({
    taskId: review.taskId,
    attemptId: review.attemptId,
    effectKey: review.effectKey,
    targetEventId: firstOwnerEvent.event_id,
    targetRecordHash: firstOwnerEvent.record_hash,
    decision: 'CONFIRMED',
    evidenceHash: 'e'.repeat(64),
    evidenceKind: 'PROVIDER_CONFIRMATION',
    accessToken: reviewerToken,
  });
  assert.equal(confirmed.recorded, true);
  assert.equal(confirmed.reviewerIsIndependent, true);
  assert.equal(confirmed.decision, 'CONFIRMED');
  assert.equal(confirmed.requeueAuthorized, false);
  assert.equal(confirmed.executionStarted, false);
  assert.equal(confirmed.sideEffects, false);
  assert.equal('effectKey' in confirmed, false);

  now = at(64_000);
  const secondOwnerToken = await createTestOwnerAccessJwt({ now });
  const secondOwnerAttestation = await createReconciler(state, () => now).recordReconciliation({
    taskId: review.taskId,
    attemptId: review.attemptId,
    effectKey: review.effectKey,
    decision: 'NOT_APPLIED',
    evidenceHash: '1'.repeat(64),
    evidenceKind: 'INTERNAL_TRACE',
    accessToken: secondOwnerToken,
  });
  assert.equal(secondOwnerAttestation.recorded, true);
  assert.equal(secondOwnerAttestation.reconciliationNo, 2);

  const secondOwnerEvent = state.sqlite.prepare(
    'SELECT event_id, record_hash FROM wlf_ai_audit_events_v13 ' +
    'WHERE task_id = ? AND effect_key = ? ORDER BY reconciliation_no DESC LIMIT 1',
  ).get(review.taskId, review.effectKey) as { event_id: string; record_hash: string };
  now = at(65_000);
  const staleTarget = await reviewerStorage.reviewEffect({
    taskId: review.taskId,
    attemptId: review.attemptId,
    effectKey: review.effectKey,
    targetEventId: firstOwnerEvent.event_id,
    targetRecordHash: firstOwnerEvent.record_hash,
    decision: 'CONFIRMED',
    evidenceHash: '3'.repeat(64),
    evidenceKind: 'MANUAL_REVIEW',
    accessToken: await createTestReviewerAccessJwt({ now }),
  });
  assert.deepEqual({ ...staleTarget }, {
    recorded: false, reason: 'target_reconciliation_not_latest',
  });

  const challenged = await reviewerStorage.reviewEffect({
    taskId: review.taskId,
    attemptId: review.attemptId,
    effectKey: review.effectKey,
    targetEventId: secondOwnerEvent.event_id,
    targetRecordHash: secondOwnerEvent.record_hash,
    decision: 'CHALLENGED',
    evidenceHash: '2'.repeat(64),
    evidenceKind: 'MANUAL_REVIEW',
    accessToken: await createTestReviewerAccessJwt({ now }),
  });
  assert.equal(challenged.recorded, true);
  assert.equal(challenged.decision, 'CHALLENGED');

  const snapshot = await readD1AuditSnapshot(state.db);
  assert.equal(snapshot.status, 'complete');
  const chain = verifyAuditChain(snapshot.records);
  assert.equal(chain.valid, true, JSON.stringify(chain.errors));
  const v14 = (snapshot.records as Array<Record<string, unknown>>)
    .filter((record) => record.protocol === 'WLF-AUDIT/1.4');
  assert.equal(v14.length, 2);
  assert.ok(v14.every((record) => record.actor === 'reviewer'
    && record.event === 'EFFECT.INDEPENDENTLY_REVIEWED'
    && record.ownerPrincipalHash !== record.reviewerPrincipalHash));
  assert.throws(() => state.sqlite.prepare(
    "UPDATE wlf_ai_audit_events_v14 SET decision = 'CONFIRMED'",
  ).run(), /wlf_audit_events_are_immutable/);
  assert.throws(() => state.sqlite.prepare(
    'DELETE FROM wlf_ai_audit_events_v14',
  ).run(), /wlf_audit_events_are_immutable/);
  assert.equal(snapshot.head?.version, snapshot.records.length);

  const dossier = await inspectD1RecoveryReviewDossier(state.db, { taskId: review.taskId });
  assert.equal(dossier.valid, true);
  assert.equal(dossier.audit.independentReviewCount, 2);
  assert.equal(dossier.effects[0].independentReview.count, 2);
  assert.equal(dossier.effects[0].independentReview.latest.decision, 'CHALLENGED');
  assert.equal(dossier.effectIndependentReview.status, 'INDEPENDENT_REVIEW_CHALLENGED');
  assert.equal(dossier.effectIndependentReview.confirmedCount, 0);
  assert.equal(dossier.effectIndependentReview.challengedCount, 1);
  assert.equal(dossier.effectIndependentReview.allLatestOwnerAttestationsReviewed, true);
  assert.equal(dossier.effectIndependentReview.requeueEligible, false);
  assert.equal(dossier.blocked, true);
  assert.equal(dossier.manualReviewRequired, true);
  assert.equal('effectKey' in dossier.effects[0], false);

  const task = state.sqlite.prepare(
    'SELECT state, recovery_status FROM wlf_ai_tasks WHERE task_id = ?',
  ).get(review.taskId) as { state: string; recovery_status: string };
  const effect = state.sqlite.prepare(
    'SELECT state, resolved_at FROM wlf_ai_effect_ledger WHERE effect_key = ?',
  ).get(review.effectKey) as { state: string; resolved_at: string | null };
  assert.deepEqual({ ...task }, { state: 'BLOCKED', recovery_status: 'REVIEW_REQUIRED' });
  assert.deepEqual({ ...effect }, { state: 'UNKNOWN', resolved_at: at(2_000).toISOString() });

  const requeue = await createD1OwnerRecoveryStorage(state.db, {
    ownerAccess: TEST_OWNER_ACCESS_CONFIG,
    clock: () => at(66_000),
  }).requeueTask({
    taskId: review.taskId,
    decision: 'APPROVE_REQUEUE',
    accessToken: secondOwnerToken,
  });
  assert.equal(requeue.requeued, false);
  assert.equal(requeue.reason, 'recovery_review_required');

  const runtime = interpretNeuraleseHistory(snapshot.records);
  assert.equal(runtime.valid, true);
  const projected = runtime.tasks.find((item) => item.taskId === review.taskId);
  assert.equal(projected?.state, 'BLOCKED');
  assert.equal(projected?.recoveryStatus, 'REVIEW_REQUIRED');
  assert.equal(projected?.reviewRequired, true);
});

test('identidade não autorizada e evidência inválida falham sem gravar evento', async () => {
  const state = createDb();
  const review = await prepareReview(state, 'RESERVED');
  const reconciler = createReconciler(state, () => at(62_000));
  const before = state.sqlite.prepare(
    'SELECT head_hash, version FROM wlf_ai_audit_chain_head WHERE singleton = 1',
  ).get();

  const nonOwnerToken = await createTestOwnerAccessJwt({
    now: at(62_000), email: 'not-owner@example.test',
  });
  const denied = await reconciler.recordReconciliation({
    taskId: review.taskId,
    attemptId: review.attemptId,
    effectKey: review.effectKey,
    decision: 'UNRESOLVED',
    evidenceHash: 'c'.repeat(64),
    evidenceKind: 'MANUAL_REVIEW',
    accessToken: nonOwnerToken,
  });
  assert.equal(denied.recorded, false);
  assert.equal(denied.reason, 'owner_access_identity_invalid');

  await assert.rejects(reconciler.recordReconciliation({
    taskId: review.taskId,
    attemptId: review.attemptId,
    effectKey: review.effectKey,
    decision: 'UNRESOLVED',
    evidenceHash: 'not-a-hash',
    evidenceKind: 'MANUAL_REVIEW',
    accessToken: nonOwnerToken,
  }), /invalid_owner_effect_reconciliation_fields/);

  const after = state.sqlite.prepare(
    'SELECT head_hash, version FROM wlf_ai_audit_chain_head WHERE singleton = 1',
  ).get();
  assert.deepEqual(after, before);
  assert.equal(state.sqlite.prepare('SELECT COUNT(*) AS n FROM wlf_ai_audit_events_v13').get()
    && (state.sqlite.prepare('SELECT COUNT(*) AS n FROM wlf_ai_audit_events_v13').get() as { n: number }).n, 0);
});

test('efeito COMMITTED não pode ser declarado NOT_APPLIED e permanece bloqueado', async () => {
  const state = createDb();
  const review = await prepareReview(state, 'COMMITTED');
  const now = at(62_000);
  const token = await createTestOwnerAccessJwt({ now });
  const reconciler = createReconciler(state, () => now);

  const conflict = await reconciler.recordReconciliation({
    taskId: review.taskId,
    attemptId: review.attemptId,
    effectKey: review.effectKey,
    decision: 'NOT_APPLIED',
    evidenceHash: 'd'.repeat(64),
    evidenceKind: 'PROVIDER_CONFIRMATION',
    accessToken: token,
  });
  assert.deepEqual({ ...conflict }, {
    recorded: false, reason: 'committed_effect_cannot_be_reclassified',
  });

  const applied = await reconciler.recordReconciliation({
    taskId: review.taskId,
    attemptId: review.attemptId,
    effectKey: review.effectKey,
    decision: 'APPLIED',
    evidenceHash: 'e'.repeat(64),
    evidenceKind: 'PROVIDER_CONFIRMATION',
    accessToken: token,
  });
  assert.equal(applied.recorded, true);
  assert.equal(applied.reconciliationNo, 1);

  assert.throws(() => state.sqlite.prepare(
    "UPDATE wlf_ai_audit_events_v13 SET decision = 'UNRESOLVED'",
  ).run(), /wlf_audit_events_are_immutable/);
  assert.throws(() => state.sqlite.prepare(
    'DELETE FROM wlf_ai_audit_events_v13',
  ).run(), /wlf_audit_events_are_immutable/);
  const task = state.sqlite.prepare(
    'SELECT state, recovery_status FROM wlf_ai_tasks WHERE task_id = ?',
  ).get(review.taskId) as { state: string; recovery_status: string };
  assert.deepEqual({ ...task }, { state: 'BLOCKED', recovery_status: 'REVIEW_REQUIRED' });
});


test('revisões concorrentes do mesmo evento produzem um único registro WLF-AUDIT/1.4', async () => {
  const state = createDb();
  const review = await prepareReview(state, 'UNKNOWN');
  let now = at(62_000);
  const ownerToken = await createTestOwnerAccessJwt({ now });
  const owner = await createReconciler(state, () => now).recordReconciliation({
    taskId: review.taskId,
    attemptId: review.attemptId,
    effectKey: review.effectKey,
    decision: 'NOT_APPLIED',
    evidenceHash: 'a'.repeat(64),
    evidenceKind: 'INTERNAL_TRACE',
    accessToken: ownerToken,
  });
  assert.equal(owner.recorded, true);
  const target = state.sqlite.prepare(
    'SELECT event_id, record_hash FROM wlf_ai_audit_events_v13 WHERE task_id = ? AND effect_key = ?',
  ).get(review.taskId, review.effectKey) as { event_id: string; record_hash: string };

  // D1 serializes batches. Both callers read the same head before either append;
  // the global chain-head guard and unique target_event_id must admit one winner.
  const originalBatch = state.db.batch.bind(state.db);
  let batchTail: Promise<unknown> = Promise.resolve();
  state.db.batch = (statements) => {
    const operation = batchTail.then(() => originalBatch(statements));
    batchTail = operation.then(() => undefined, () => undefined);
    return operation;
  };

  now = at(63_000);
  const reviewerStorage = createD1IndependentEffectReviewStorage(state.db, {
    reviewerAccess: TEST_REVIEWER_ACCESS_CONFIG,
    clock: () => now,
  });
  const reviewerToken = await createTestReviewerAccessJwt({ now });
  const reviewInput = {
    taskId: review.taskId,
    attemptId: review.attemptId,
    effectKey: review.effectKey,
    targetEventId: target.event_id,
    targetRecordHash: target.record_hash,
    decision: 'CONFIRMED' as const,
    evidenceHash: 'b'.repeat(64),
    evidenceKind: 'PROVIDER_CONFIRMATION' as const,
    accessToken: reviewerToken,
  };
  const results = await Promise.all([
    reviewerStorage.reviewEffect(reviewInput),
    reviewerStorage.reviewEffect(reviewInput),
  ]);
  assert.equal(results.filter((result) => result.recorded).length, 1);
  assert.equal(results.filter((result) => !result.recorded).length, 1);
  assert.ok(results.some((result) => !result.recorded
    && result.reason === 'independent_effect_review_conflict'));

  const snapshot = await readD1AuditSnapshot(state.db);
  assert.equal(snapshot.status, 'complete');
  assert.equal(verifyAuditChain(snapshot.records).valid, true);
  assert.equal(snapshot.records.filter((record: Record<string, unknown>) =>
    record.protocol === 'WLF-AUDIT/1.4').length, 1);
  const dossier = await inspectD1RecoveryReviewDossier(state.db, { taskId: review.taskId });
  assert.equal(dossier.valid, true);
  assert.equal(dossier.effects[0].independentReview.count, 1);
  assert.equal(dossier.blocked, true);
  assert.equal(dossier.effectIndependentReview.requeueEligible, false);
  assert.equal(dossier.effects[0].state, 'UNKNOWN');
});

test('integração D1 WLF-AUDIT/1.4 + provider contract exige duas revisões e mantém RESERVED/UNKNOWN bloqueados', async () => {
  for (const ledgerState of ['UNKNOWN', 'RESERVED'] as const) {
    const state = createDb();
    const review = await prepareReview(state, ledgerState);
    let now = at(62_000);
    const ownerResult = await createReconciler(state, () => now).recordReconciliation({
      taskId: review.taskId,
      attemptId: review.attemptId,
      effectKey: review.effectKey,
      decision: 'NOT_APPLIED',
      evidenceHash: 'a'.repeat(64),
      evidenceKind: 'INTERNAL_TRACE',
      accessToken: await createTestOwnerAccessJwt({ now }),
    });
    assert.equal(ownerResult.recorded, true);

    const ownerEvent = state.sqlite.prepare(
      'SELECT event_id, record_hash FROM wlf_ai_audit_events_v13 WHERE task_id = ? AND effect_key = ?',
    ).get(review.taskId, review.effectKey) as { event_id: string; record_hash: string };
    now = at(63_000);
    const reviewerResult = await createD1IndependentEffectReviewStorage(state.db, {
      reviewerAccess: TEST_REVIEWER_ACCESS_CONFIG,
      clock: () => now,
    }).reviewEffect({
      taskId: review.taskId,
      attemptId: review.attemptId,
      effectKey: review.effectKey,
      targetEventId: ownerEvent.event_id,
      targetRecordHash: ownerEvent.record_hash,
      decision: 'CONFIRMED',
      evidenceHash: 'b'.repeat(64),
      evidenceKind: 'PROVIDER_CONFIRMATION',
      accessToken: await createTestReviewerAccessJwt({ now }),
    });
    assert.equal(reviewerResult.recorded, true);

    const dossier = await inspectD1RecoveryReviewDossier(state.db, { taskId: review.taskId });
    assert.equal(dossier.valid, true);
    assert.equal(dossier.effects[0].independentReview.latest.decision, 'CONFIRMED');
    const effect = dossier.effects[0];
    const evidenceHash = 'c'.repeat(64);
    const subject = {
      taskId: review.taskId,
      attemptId: effect.attemptId,
      fencingToken: effect.fencingToken,
      effectKeyHash: effect.effectKeyHash,
      ownerAttestationEventId: effect.ownerReconciliation.latest.eventId,
      ownerAttestationRecordHash: effect.ownerReconciliation.latest.recordHash,
      independentReviewEventId: effect.independentReview.latest.eventId,
      independentReviewRecordHash: effect.independentReview.latest.recordHash,
      decision: 'NOT_APPLIED',
      evidenceHash,
    };
    const providerEnvelope = {
      protocol: EVIDENCE_PROVIDER_PROTOCOL,
      providerId: 'local-fixture-provider',
      evidenceId: '21111111-1111-4111-8111-' + (ledgerState === 'UNKNOWN' ? '000000000091' : '000000000092'),
      issuedAt: at(63_000).toISOString(),
      expiresAt: at(68_000).toISOString(),
      subject,
      signatureAlgorithm: 'Ed25519',
      signature: 'A'.repeat(86),
    };
    const normalized = await normalizeEvidenceProviderEnvelope(providerEnvelope, {
      allowedProviderIds: ['local-fixture-provider'],
      verifySignature: async ({ payload, signature }: { providerId: string; algorithm: string; payload: string; signature: string }) =>
        payload.length > 0 && signature === providerEnvelope.signature,
      clock: () => at(64_000),
    });
    assert.equal(normalized.valid, true);
    if (!normalized.valid) continue;

    const result = await evaluateRecoveryEvidenceGate({
      dossier,
      evidence: [{
        effectKeyHash: effect.effectKeyHash,
        attemptId: effect.attemptId,
        fencingToken: effect.fencingToken,
        decision: 'NOT_APPLIED',
        evidenceHash,
        ownerAttestationHash: effect.ownerReconciliation.latest.evidenceHash,
        independentReviewEventId: effect.independentReview.latest.eventId,
        independentReviewRecordHash: effect.independentReview.latest.recordHash,
      }],
      verifyEvidence: async (_item, gateSubject) => ({
        verified: JSON.stringify(normalized.evidence.subject) === JSON.stringify(gateSubject),
        subject: normalized.evidence.subject,
      }),
    });
    assert.equal(result.status, 'TECHNICAL_LEDGER_UNRESOLVED');
    assert.equal(result.verifiedEvidenceCount, 1);
    assert.equal(result.blocked, true);
    assert.equal(result.requeueEligible, false);
    assert.equal(result.ownerAuthorizationRequired, true);
    assert.equal(result.executionStarted, false);
    assert.equal(result.sideEffects, false);
    assert.equal(result.automaticRetry, false);

    const persistedTask = state.sqlite.prepare(
      'SELECT state, recovery_status FROM wlf_ai_tasks WHERE task_id = ?',
    ).get(review.taskId) as { state: string; recovery_status: string };
    const persistedEffect = state.sqlite.prepare(
      'SELECT state FROM wlf_ai_effect_ledger WHERE effect_key = ?',
    ).get(review.effectKey) as { state: string };
    assert.deepEqual({ ...persistedTask }, { state: 'BLOCKED', recovery_status: 'REVIEW_REQUIRED' });
    assert.equal(persistedEffect.state, ledgerState);
  }
});

test('ledger D1 persiste grant, consome uma única vez e mantém a tarefa bloqueada', async () => {
  const state = createDb();
  const fixture = await prepareAuthorizationGrant(state);
  const storage = createD1HumanAuthorizationLedgerStorage(state.db, {
    ownerAccess: TEST_OWNER_ACCESS_CONFIG,
    evidenceGateVerifier: async () => fixture.evidenceGate,
    clock: () => fixture.now,
  });
  const issued = await storage.issueGrant({
    grant: fixture.grant,
    expectedSubject: fixture.expectedSubject,
    accessToken: fixture.ownerToken,
  });
  assert.equal(issued.status, 'HUMAN_AUTHORIZATION_PERSISTED');
  assert.equal('authorizationDecisionPersisted' in issued
    && issued.authorizationDecisionPersisted, true);
  assert.equal(issued.executionPermitted, false);
  assert.equal(issued.requeueEligible, false);
  assert.equal(issued.sideEffects, false);
  assert.equal(issued.automaticRetry, false);

  const stored = state.sqlite.prepare(
    'SELECT nonce_hash, subject_hash, task_id, attempt_id, fencing_token, effect_key_hash ' +
    'FROM wlf_ai_authorization_events_v1 WHERE grant_id = ?',
  ).get(fixture.grant.grantId) as {
    nonce_hash: string; subject_hash: string; task_id: string; attempt_id: string;
    fencing_token: number; effect_key_hash: string;
  };
  assert.equal(stored.nonce_hash, createHash('sha256').update(fixture.grant.nonce).digest('hex'));
  assert.notEqual(stored.nonce_hash, fixture.grant.nonce);
  assert.equal(stored.task_id, fixture.review.taskId);
  assert.equal(stored.attempt_id, fixture.review.attemptId);
  assert.equal(stored.fencing_token, fixture.review.fencingToken);
  assert.equal(stored.effect_key_hash, fixture.expectedSubject.effectKeyHash);

  const verifiedAfterIssue = await inspectD1HumanAuthorizationLedger(state.db);
  assert.equal(verifiedAfterIssue.valid, true, JSON.stringify(verifiedAfterIssue.errors));
  assert.equal(verifiedAfterIssue.eventCount, 1);

  const duplicateIssue = await storage.issueGrant({
    grant: fixture.grant,
    expectedSubject: fixture.expectedSubject,
    accessToken: fixture.ownerToken,
  });
  assert.equal(duplicateIssue.status, 'GRANT_REPLAY_DETECTED');
  assert.equal(state.sqlite.prepare(
    'SELECT COUNT(*) AS total FROM wlf_ai_authorization_events_v1',
  ).get() && (state.sqlite.prepare(
    'SELECT COUNT(*) AS total FROM wlf_ai_authorization_events_v1',
  ).get() as { total: number }).total, 1);

  assert.throws(() => state.sqlite.prepare(
    "UPDATE wlf_ai_authorization_events_v1 SET decision = 'REJECT' WHERE grant_id = ?",
  ).run(fixture.grant.grantId), /wlf_authorization_events_are_immutable/);
  assert.throws(() => state.sqlite.prepare(
    'DELETE FROM wlf_ai_authorization_events_v1 WHERE grant_id = ?',
  ).run(fixture.grant.grantId), /wlf_authorization_events_are_immutable/);

  const consumedAt = at(63_000);
  const consumed = await createD1HumanAuthorizationLedgerStorage(state.db, {
    ownerAccess: TEST_OWNER_ACCESS_CONFIG,
    evidenceGateVerifier: async () => fixture.evidenceGate,
    clock: () => consumedAt,
  }).consumeGrant({
    grantId: fixture.grant.grantId,
    expectedSubject: fixture.expectedSubject,
    accessToken: await createTestOwnerAccessJwt({ now: consumedAt }),
  });
  assert.equal(consumed.status, 'HUMAN_AUTHORIZATION_CONSUMED');
  assert.equal(consumed.executionPermitted, false);
  assert.equal(consumed.requeueEligible, false);
  assert.equal(consumed.sideEffects, false);
  assert.equal(consumed.automaticRetry, false);

  const replay = await createD1HumanAuthorizationLedgerStorage(state.db, {
    ownerAccess: TEST_OWNER_ACCESS_CONFIG,
    evidenceGateVerifier: async () => fixture.evidenceGate,
    clock: () => at(64_000),
  }).consumeGrant({
    grantId: fixture.grant.grantId,
    expectedSubject: fixture.expectedSubject,
    accessToken: await createTestOwnerAccessJwt({ now: at(64_000) }),
  });
  assert.equal(replay.status, 'GRANT_NOT_ACTIVE');

  const finalLedger = await inspectD1HumanAuthorizationLedger(state.db);
  assert.equal(finalLedger.valid, true, JSON.stringify(finalLedger.errors));
  assert.deepEqual(finalLedger.events.map((item: { event: string }) => item.event), [
    'AUTHORIZATION.GRANT_ISSUED',
    'AUTHORIZATION.GRANT_CONSUMED',
  ]);
  const task = state.sqlite.prepare(
    'SELECT state, recovery_status FROM wlf_ai_tasks WHERE task_id = ?',
  ).get(fixture.review.taskId) as { state: string; recovery_status: string };
  const effect = state.sqlite.prepare(
    'SELECT state FROM wlf_ai_effect_ledger WHERE effect_key = ?',
  ).get(fixture.review.effectKey) as { state: string };
  assert.deepEqual({ ...task }, { state: 'BLOCKED', recovery_status: 'REVIEW_REQUIRED' });
  assert.equal(effect.state, 'UNKNOWN');
});


test('ledger D1 recusa consumo expirado mas mantém revogação segura disponível', async () => {
  const state = createDb();
  const fixture = await prepareAuthorizationGrant(state);
  const issued = await createD1HumanAuthorizationLedgerStorage(state.db, {
    ownerAccess: TEST_OWNER_ACCESS_CONFIG,
    evidenceGateVerifier: async () => fixture.evidenceGate,
    clock: () => fixture.now,
  }).issueGrant({
    grant: fixture.grant,
    expectedSubject: fixture.expectedSubject,
    accessToken: fixture.ownerToken,
  });
  assert.equal(issued.status, 'HUMAN_AUTHORIZATION_PERSISTED');

  const expiredAt = at(123_000);
  const expiredStorage = createD1HumanAuthorizationLedgerStorage(state.db, {
    ownerAccess: TEST_OWNER_ACCESS_CONFIG,
    evidenceGateVerifier: async () => fixture.evidenceGate,
    clock: () => expiredAt,
  });
  const expiredConsume = await expiredStorage.consumeGrant({
    grantId: fixture.grant.grantId,
    expectedSubject: fixture.expectedSubject,
    accessToken: await createTestOwnerAccessJwt({ now: expiredAt }),
  });
  assert.equal(expiredConsume.status, 'GRANT_EXPIRED');
  assert.equal(expiredConsume.executionPermitted, false);

  const revoked = await expiredStorage.revokeGrant({
    grantId: fixture.grant.grantId,
    expectedSubject: fixture.expectedSubject,
    accessToken: await createTestOwnerAccessJwt({ now: expiredAt }),
  });
  assert.equal(revoked.status, 'HUMAN_AUTHORIZATION_REVOKED');
  assert.equal(revoked.executionPermitted, false);
  assert.equal(revoked.requeueEligible, false);

  const ledger = await inspectD1HumanAuthorizationLedger(state.db);
  assert.equal(ledger.valid, true, JSON.stringify(ledger.errors));
  assert.deepEqual(ledger.events.map((item: { event: string }) => item.event), [
    'AUTHORIZATION.GRANT_ISSUED',
    'AUTHORIZATION.GRANT_REVOKED',
  ]);
});

test('ledger D1 serializa consumo e revogação concorrentes em uma única transição terminal', async () => {
  const state = createDb();
  const fixture = await prepareAuthorizationGrant(state);
  const issued = await createD1HumanAuthorizationLedgerStorage(state.db, {
    ownerAccess: TEST_OWNER_ACCESS_CONFIG,
    evidenceGateVerifier: async () => fixture.evidenceGate,
    clock: () => fixture.now,
  }).issueGrant({
    grant: fixture.grant,
    expectedSubject: fixture.expectedSubject,
    accessToken: fixture.ownerToken,
  });
  assert.equal(issued.status, 'HUMAN_AUTHORIZATION_PERSISTED');

  const terminalAt = at(63_000);
  const terminalToken = await createTestOwnerAccessJwt({ now: terminalAt });
  const storage = createD1HumanAuthorizationLedgerStorage(state.db, {
    ownerAccess: TEST_OWNER_ACCESS_CONFIG,
    evidenceGateVerifier: async () => fixture.evidenceGate,
    clock: () => terminalAt,
  });
  const results = await Promise.all([
    storage.consumeGrant({
      grantId: fixture.grant.grantId,
      expectedSubject: fixture.expectedSubject,
      accessToken: terminalToken,
    }),
    storage.revokeGrant({
      grantId: fixture.grant.grantId,
      expectedSubject: fixture.expectedSubject,
      accessToken: terminalToken,
    }),
  ]);
  assert.equal(results.filter((item) => item.status === 'HUMAN_AUTHORIZATION_CONSUMED'
    || item.status === 'HUMAN_AUTHORIZATION_REVOKED').length, 1);
  assert.equal(results.filter((item) => item.status !== 'HUMAN_AUTHORIZATION_CONSUMED'
    && item.status !== 'HUMAN_AUTHORIZATION_REVOKED').length, 1);

  const ledger = await inspectD1HumanAuthorizationLedger(state.db);
  assert.equal(ledger.valid, true, JSON.stringify(ledger.errors));
  assert.equal(ledger.eventCount, 2);
  assert.equal(ledger.events.filter((item: { event: string }) =>
    item.event === 'AUTHORIZATION.GRANT_CONSUMED'
    || item.event === 'AUTHORIZATION.GRANT_REVOKED').length, 1);
  assert.ok(results.every((item) => item.executionPermitted === false
    && item.requeueEligible === false && item.sideEffects === false
    && item.automaticRetry === false));
});

test('projeção classifica ausência, concessão ativa e concessão superada pela nova atestação', async () => {
  const state = createDb();
  const fixture = await prepareAuthorizationGrant(state);

  const emptyProjection = await inspectD1AuthorizationRecoveryDossier(state.db, {
    taskId: fixture.review.taskId,
    now: fixture.now,
  });
  assert.equal(emptyProjection.status, 'NO_HUMAN_AUTHORIZATION');
  assert.equal(emptyProjection.authorizations[0].authorization.status, 'MISSING');
  assert.equal(emptyProjection.executionPermitted, false);
  assert.equal(emptyProjection.requeueEligible, false);

  const storage = createD1HumanAuthorizationLedgerStorage(state.db, {
    ownerAccess: TEST_OWNER_ACCESS_CONFIG,
    evidenceGateVerifier: async () => fixture.evidenceGate,
    clock: () => fixture.now,
  });
  const issued = await storage.issueGrant({
    grant: fixture.grant,
    expectedSubject: fixture.expectedSubject,
    accessToken: fixture.ownerToken,
  });
  assert.equal(issued.status, 'HUMAN_AUTHORIZATION_PERSISTED');

  const activeProjection = await inspectD1AuthorizationRecoveryDossier(state.db, {
    taskId: fixture.review.taskId,
    now: fixture.now,
  });
  assert.equal(activeProjection.status, 'HUMAN_AUTHORIZATION_ACTIVE_NON_EXECUTABLE');
  assert.equal(activeProjection.authorizations[0].authorization.status, 'ACTIVE_NON_EXECUTABLE');
  assert.equal(activeProjection.authorizations[0].authorization.subjectIsCurrent, true);
  assert.equal(activeProjection.executionPermitted, false);
  assert.equal(activeProjection.requeueEligible, false);
  assert.equal(activeProjection.sideEffects, false);
  assert.equal(activeProjection.automaticRetry, false);
  assert.equal(activeProjection.snapshotConsistency, 'sequential_independent_snapshots');
  assert.equal(activeProjection.crossLedgerAtomic, false);
  assert.equal(activeProjection.freshReviewRequiredBeforeHumanDecision, true);

  const expiredProjection = await inspectD1AuthorizationRecoveryDossier(state.db, {
    taskId: fixture.review.taskId,
    now: at(123_000),
  });
  assert.equal(expiredProjection.status, 'HUMAN_AUTHORIZATION_EXPIRED');
  assert.equal(expiredProjection.authorizations[0].authorization.status, 'EXPIRED');
  assert.equal(expiredProjection.executionPermitted, false);
  assert.equal(expiredProjection.requeueEligible, false);

  const supersedingAt = at(63_000);
  const superseding = await createReconciler(state, () => supersedingAt).recordReconciliation({
    taskId: fixture.review.taskId,
    attemptId: fixture.review.attemptId,
    effectKey: fixture.review.effectKey,
    decision: 'NOT_APPLIED',
    evidenceHash: 'd'.repeat(64),
    evidenceKind: 'MANUAL_REVIEW',
    accessToken: await createTestOwnerAccessJwt({ now: supersedingAt }),
  });
  assert.equal(superseding.recorded, true);

  const supersededProjection = await inspectD1AuthorizationRecoveryDossier(state.db, {
    taskId: fixture.review.taskId,
    now: supersedingAt,
  });
  assert.equal(supersededProjection.status, 'HUMAN_AUTHORIZATION_SUPERSEDED');
  assert.equal(supersededProjection.authorizations[0].authorization.status, 'SUPERSEDED');
  assert.equal(supersededProjection.authorizations[0].authorization.subjectIsCurrent, false);
  assert.equal(supersededProjection.executionPermitted, false);
  assert.equal(supersededProjection.requeueEligible, false);
});

test('projeção falha fechada quando a integridade da cadeia de autorização não confere', async () => {
  const state = createDb();
  const fixture = await prepareAuthorizationGrant(state);
  const issued = await createD1HumanAuthorizationLedgerStorage(state.db, {
    ownerAccess: TEST_OWNER_ACCESS_CONFIG,
    evidenceGateVerifier: async () => fixture.evidenceGate,
    clock: () => fixture.now,
  }).issueGrant({
    grant: fixture.grant,
    expectedSubject: fixture.expectedSubject,
    accessToken: fixture.ownerToken,
  });
  assert.equal(issued.status, 'HUMAN_AUTHORIZATION_PERSISTED');

  state.sqlite.prepare(
    "UPDATE wlf_ai_authorization_chain_head SET head_hash = ? WHERE singleton = 1",
  ).run('f'.repeat(64));
  const projection = await inspectD1AuthorizationRecoveryDossier(state.db, {
    taskId: fixture.review.taskId,
    now: fixture.now,
  });
  assert.equal(projection.status, 'AUTHORIZATION_LEDGER_UNVERIFIED');
  assert.equal(projection.valid, false);
  assert.equal(projection.blocked, true);
  assert.equal(projection.executionPermitted, false);
  assert.equal(projection.requeueEligible, false);
  assert.equal(projection.sideEffects, false);
});
