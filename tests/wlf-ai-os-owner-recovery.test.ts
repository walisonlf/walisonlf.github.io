import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createAuditRecord, verifyAuditChain } from '../wlf-ai-os/audit.mjs';
import { readD1AuditSnapshot } from '../wlf-ai-os/d1-audit-reader.mjs';
import { interpretNeuraleseHistory } from '../wlf-ai-os/neuralese-runtime.mjs';
import { createD1LeaseStorage } from '../wlf-ai-os/d1-lease-storage.mjs';
import { createD1OwnerRecoveryStorage } from '../wlf-ai-os/d1-owner-recovery-storage.mjs';
import { inspectD1RecoveryReviewDossier } from '../wlf-ai-os/d1-recovery-review-reader.mjs';
import {
  TEST_OWNER_ACCESS_CONFIG,
  createTestOwnerAccessJwt,
} from '../scripts/wlf-ai-os/access-jwt-fixture.mjs';

const T0 = new Date('2026-12-26T12:00:00.000Z');
const at = (ms: number) => new Date(T0.getTime() + ms);
type AuditRecord = {
  protocol: string;
  event: string;
  actor: string;
  decision: string;
  attemptId: string;
  fencingToken: number;
  nextFencingToken: number;
  effectCount: number;
  ownerPrincipalHash: string;
};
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
  ]) {
    sqlite.exec(readFileSync(new URL('../migrations/' + name, import.meta.url), 'utf8'));
  }

  const wrap = (sql: string, values: unknown[] = []) => ({
    bind: (...next: unknown[]) => wrap(sql, next),
    first: async () => sqlite.prepare(sql).get(...(values as never[])) ?? null,
    all: async () => ({ success: true, results: sqlite.prepare(sql).all(...(values as never[])) }),
    run: async () => {
      if (/^\s*(SELECT|WITH|PRAGMA)\b/i.test(sql)) {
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
  const taskId = '11111111-1111-4111-8111-' + String(sequence).padStart(12, '0');
  const createdAt = T0.toISOString();
  const expiresAt = '2026-12-27T12:00:00.000Z';
  sqlite.prepare(
    "INSERT INTO wlf_ai_tasks (" +
    "task_id, action, agent, risk, state, requires_approval, approval_status, " +
    "idempotency_key, payload_ref, evidence_json, created_at, expires_at" +
    ") VALUES (?, 'test_action', 'central', 'R1', 'READY', 0, 'not_required', ?, 'wlf://test/payload', '[]', ?, ?)"
  ).run(taskId, 'owner-recovery-' + sequence, createdAt, expiresAt);

  const chainHead = sqlite.prepare(
    'SELECT head_hash FROM wlf_ai_audit_chain_head WHERE singleton = 1 LIMIT 1',
  ).get() as { head_hash: string | null } | undefined;
  const initial = createAuditRecord({
    taskId,
    event: 'TASK.PLANNED',
    actor: 'central',
    decision: 'READY',
    reasonCode: 'within_autonomy_policy',
    occurredAt: createdAt,
    previousHash: chainHead?.head_hash ?? null,
  });
  sqlite.prepare(
    "INSERT INTO wlf_ai_audit_events (" +
    "event_id, protocol, task_id, event, actor, decision, reason_code, occurred_at, " +
    "previous_hash, record_hash" +
    ") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(
    initial.eventId, initial.protocol, initial.taskId, initial.event, initial.actor,
    initial.decision, initial.reasonCode, initial.occurredAt, initial.previousHash, initial.recordHash,
  );
  return taskId;
}

async function prepareAbandoned(db: ReturnType<typeof createDb>, taskId: string) {
  const leases = createD1LeaseStorage(db.db, { authorizeExecution: allowSyntheticExecution });
  const first = await leases.claimTask({ taskId, leaseMs: 60_000, now: T0 });
  assert.equal(first.claimed, true);
  const recovered = await leases.recoverExpiredAttempts({ now: at(61_000) });
  assert.ok(recovered.some((item) => item.taskId === taskId
    && item.state === 'ABANDONED'
    && item.classification === 'recoverable_no_effects'));
  return { leases, attemptId: first.attemptId, fencingToken: first.fencingToken };
}

test('proprietário Access reabre somente a tarefa sem efeitos e o próximo claim usa fencing token novo', async () => {
  const state = createDb();
  const taskId = seedTask(state.sqlite);
  const { leases, attemptId, fencingToken } = await prepareAbandoned(state, taskId);
  assert.equal(fencingToken, 1);

  const token = await createTestOwnerAccessJwt({ now: at(62_000) });
  const owner = createD1OwnerRecoveryStorage(state.db, {
    ownerAccess: TEST_OWNER_ACCESS_CONFIG,
    clock: () => at(62_000),
  });
  const result = await owner.requeueTask({
    taskId,
    decision: 'APPROVE_REQUEUE',
    accessToken: token,
  });

  assert.equal(result.requeued, true);
  assert.equal(result.state, 'READY');
  assert.equal(result.recoveryStatus, 'NONE');
  assert.equal(result.priorAttemptId, attemptId);
  assert.equal(result.priorFencingToken, 1);
  assert.equal(result.nextFencingToken, 2);
  assert.equal(result.automaticExecution, false);

  const row = state.sqlite.prepare(
    'SELECT state, recovery_status FROM wlf_ai_tasks WHERE task_id = ?',
  ).get(taskId) as { state: string; recovery_status: string };
  assert.deepEqual({ ...row }, { state: 'READY', recovery_status: 'NONE' });

  const next = await leases.claimTask({ taskId, leaseMs: 60_000, now: at(63_000) });
  assert.equal(next.claimed, true);
  assert.equal(next.fencingToken, 2);

  const attempts = state.sqlite.prepare(
    'SELECT fencing_token FROM wlf_ai_task_attempts WHERE task_id = ? ORDER BY fencing_token',
  ).all(taskId) as Array<{ fencing_token: number }>;
  assert.deepEqual(attempts.map((item) => item.fencing_token), [1, 2]);

  const audit = await readD1AuditSnapshot(state.db);
  assert.equal(audit.status, 'complete');
  assert.equal(verifyAuditChain(audit.records).valid, true);
  const ownerEvent = audit.records.find((item: AuditRecord) => item.protocol === 'WLF-AUDIT/1.2');
  assert.ok(ownerEvent);
  assert.equal(ownerEvent.event, 'EXECUTION.OWNER_REQUEUE_APPROVED');
  assert.equal(ownerEvent.actor, 'owner');
  assert.equal(ownerEvent.decision, 'REQUEUE_APPROVED');
  assert.equal(ownerEvent.attemptId, attemptId);
  assert.equal(ownerEvent.fencingToken, 1);
  assert.equal(ownerEvent.nextFencingToken, 2);
  assert.equal(ownerEvent.effectCount, 0);
  assert.match(ownerEvent.ownerPrincipalHash, /^[a-f0-9]{64}$/i);
  assert.equal(JSON.stringify(ownerEvent).includes(TEST_OWNER_ACCESS_CONFIG.ownerEmail), false);

  const runtime = interpretNeuraleseHistory(audit.records);
  assert.equal(runtime.valid, true);
  const task = runtime.tasks.find((item) => item.taskId === taskId);
  assert.ok(task);
  assert.equal(task.state, 'RUNNING');
  assert.equal(task.recoveryStatus, 'NONE');
});

test('decisão ausente, identidade inválida, audiência errada e assinatura adulterada falham fechadas', async () => {
  const state = createDb();
  const taskId = seedTask(state.sqlite);
  await prepareAbandoned(state, taskId);
  const owner = createD1OwnerRecoveryStorage(state.db, {
    ownerAccess: TEST_OWNER_ACCESS_CONFIG,
    clock: () => at(62_000),
  });

  const noDecision = await owner.requeueTask({
    taskId,
    accessToken: 'unused',
  } as never);
  assert.deepEqual({ ...noDecision }, {
    requeued: false, reason: 'explicit_owner_decision_required',
  });

  const nonOwnerToken = await createTestOwnerAccessJwt({
    now: at(62_000), email: 'not-owner@example.test',
  });
  const nonOwner = await owner.requeueTask({
    taskId,
    decision: 'APPROVE_REQUEUE',
    accessToken: nonOwnerToken,
  });
  assert.equal(nonOwner.requeued, false);
  assert.equal(nonOwner.reason, 'owner_access_identity_invalid');

  const wrongAudienceToken = await createTestOwnerAccessJwt({
    now: at(62_000), audience: 'another-application-audience',
  });
  const wrongAudience = await owner.requeueTask({
    taskId,
    decision: 'APPROVE_REQUEUE',
    accessToken: wrongAudienceToken,
  });
  assert.equal(wrongAudience.requeued, false);
  assert.equal(wrongAudience.reason, 'owner_access_identity_invalid');

  const validToken = await createTestOwnerAccessJwt({ now: at(62_000) });
  const segments = validToken.split('.');
  segments[2] = segments[2]!.slice(0, -2) + 'AA';
  const tampered = await owner.requeueTask({
    taskId,
    decision: 'APPROVE_REQUEUE',
    accessToken: segments.join('.'),
  });
  assert.equal(tampered.requeued, false);
  assert.equal(tampered.reason, 'owner_access_identity_invalid');

  const row = state.sqlite.prepare(
    'SELECT state, recovery_status FROM wlf_ai_tasks WHERE task_id = ?',
  ).get(taskId) as { state: string; recovery_status: string };
  assert.deepEqual({ ...row }, {
    state: 'BLOCKED', recovery_status: 'RECOVERABLE_NO_EFFECTS',
  });
});

test('REVIEW_REQUIRED gera dossiê read-only consistente e mantém RESERVED, COMMITTED e UNKNOWN bloqueados', async () => {
  const state = createDb();
  const reservedTaskId = seedTask(state.sqlite);
  const unknownTaskId = seedTask(state.sqlite);
  const committedTaskId = seedTask(state.sqlite);
  const leases = createD1LeaseStorage(state.db, { authorizeExecution: allowSyntheticExecution });

  const reservedClaim = await leases.claimTask({
    taskId: reservedTaskId, leaseMs: 60_000, now: T0,
  });
  assert.equal(reservedClaim.claimed, true);
  assert.equal((await leases.reserveEffect({
    attemptId: reservedClaim.attemptId,
    fencingToken: reservedClaim.fencingToken,
    effectKey: 'owner-recovery-reserved-0001',
    now: at(10_000),
  })).reserved, true);

  const unknownClaim = await leases.claimTask({
    taskId: unknownTaskId, leaseMs: 60_000, now: T0,
  });
  assert.equal(unknownClaim.claimed, true);
  assert.equal((await leases.reserveEffect({
    attemptId: unknownClaim.attemptId,
    fencingToken: unknownClaim.fencingToken,
    effectKey: 'owner-recovery-unknown-0001',
    now: at(10_000),
  })).reserved, true);
  assert.equal((await leases.resolveEffect({
    attemptId: unknownClaim.attemptId,
    fencingToken: unknownClaim.fencingToken,
    effectKey: 'owner-recovery-unknown-0001',
    outcome: 'UNKNOWN',
    now: at(20_000),
  })).resolved, true);

  const committedClaim = await leases.claimTask({
    taskId: committedTaskId, leaseMs: 60_000, now: T0,
  });
  assert.equal(committedClaim.claimed, true);
  assert.equal((await leases.reserveEffect({
    attemptId: committedClaim.attemptId,
    fencingToken: committedClaim.fencingToken,
    effectKey: 'owner-recovery-committed-0001',
    now: at(10_000),
  })).reserved, true);
  assert.equal((await leases.resolveEffect({
    attemptId: committedClaim.attemptId,
    fencingToken: committedClaim.fencingToken,
    effectKey: 'owner-recovery-committed-0001',
    outcome: 'COMMITTED',
    now: at(20_000),
  })).resolved, true);

  const recovered = await leases.recoverExpiredAttempts({ now: at(61_000) });
  assert.equal(recovered.length, 3);
  assert.ok(recovered.every((item) => item.state === 'REVIEW_REQUIRED'));

  const token = await createTestOwnerAccessJwt({ now: at(62_000) });
  const owner = createD1OwnerRecoveryStorage(state.db, {
    ownerAccess: TEST_OWNER_ACCESS_CONFIG,
    clock: () => at(62_000),
  });
  const headBefore = state.sqlite.prepare(
    'SELECT head_hash, version FROM wlf_ai_audit_chain_head WHERE singleton = 1',
  ).get();

  for (const [taskId, expectedState] of [
    [reservedTaskId, 'RESERVED'],
    [unknownTaskId, 'UNKNOWN'],
    [committedTaskId, 'COMMITTED'],
  ] as const) {
    const dossier = await inspectD1RecoveryReviewDossier(state.db, { taskId });
    assert.equal(dossier.status, 'valid');
    assert.equal(dossier.valid, true);
    assert.equal(dossier.readOnly, true);
    assert.equal(dossier.blocked, true);
    assert.equal(dossier.manualReviewRequired, true);
    assert.equal(dossier.historyConsistent, true);
    assert.equal(dossier.executionStarted, false);
    assert.equal(dossier.sideEffects, false);
    assert.equal(dossier.task?.state, 'BLOCKED');
    assert.equal(dossier.task?.recoveryStatus, 'REVIEW_REQUIRED');
    assert.equal(dossier.latestAttempt?.state, 'REVIEW_REQUIRED');
    assert.equal(dossier.latestAttempt?.recoveryClassification, 'review_effects_present');
    assert.deepEqual(dossier.effectCounts, {
      total: 1,
      reserved: expectedState === 'RESERVED' ? 1 : 0,
      committed: expectedState === 'COMMITTED' ? 1 : 0,
      unknown: expectedState === 'UNKNOWN' ? 1 : 0,
    });
    assert.equal(dossier.effects[0]?.state, expectedState);
    assert.match(dossier.effects[0]?.effectKeyHash ?? '', /^[a-f0-9]{64}$/i);
    assert.ok(dossier.effects[0]?.audit.reserved);
    assert.equal(
      dossier.effects[0]?.audit.resolved?.event,
      expectedState === 'UNKNOWN' ? 'EFFECT.UNKNOWN'
        : expectedState === 'COMMITTED' ? 'EFFECT.COMMITTED' : undefined,
    );
    assert.equal(JSON.stringify(dossier).includes(
      'owner-recovery-' + expectedState.toLowerCase() + '-0001',
    ), false);
    assert.equal(JSON.stringify(dossier).includes(TEST_OWNER_ACCESS_CONFIG.ownerEmail), false);

    const denied = await owner.requeueTask({
      taskId,
      decision: 'APPROVE_REQUEUE',
      accessToken: token,
    });
    assert.equal(denied.requeued, false);
    assert.equal(denied.reason, 'recovery_review_required');
    const row = state.sqlite.prepare(
      'SELECT state, recovery_status FROM wlf_ai_tasks WHERE task_id = ?',
    ).get(taskId) as { state: string; recovery_status: string };
    assert.deepEqual({ ...row }, { state: 'BLOCKED', recovery_status: 'REVIEW_REQUIRED' });
  }

  const headAfter = state.sqlite.prepare(
    'SELECT head_hash, version FROM wlf_ai_audit_chain_head WHERE singleton = 1',
  ).get();
  assert.deepEqual(headAfter, headBefore, 'read-only dossier must not mutate the audit chain');

  const inconsistentDb = {
    prepare: state.db.prepare,
    batch: async (statements: Parameters<typeof state.db.batch>[0]) => {
      const results = await state.db.batch(statements);
      const effectRows = results[3] as { success: boolean; results: Array<Record<string, unknown>> };
      results[3] = ({
        ...effectRows,
        results: effectRows.results.map((row, index) => index === 0
          ? { ...row, effect_key: 'tampered-effect-key-0001' } : row),
      }) as never;
      return results;
    },
  };
  const inconsistent = await inspectD1RecoveryReviewDossier(inconsistentDb, {
    taskId: reservedTaskId,
  });
  assert.equal(inconsistent.valid, false);
  assert.equal(inconsistent.status, 'inconsistent');
  assert.equal(inconsistent.blocked, true);
  assert.equal(inconsistent.manualReviewRequired, true);
  assert.equal(inconsistent.historyConsistent, false);
  assert.ok(inconsistent.errors.includes('recovery_review_effect_reservation_audit_mismatch'));
  assert.ok(inconsistent.errors.includes('recovery_review_orphan_effect_audit_event'));
});


test('D1 impede requeue manual sem evento WLF-AUDIT/1.2 e mantém histórico append-only', async () => {
  const state = createDb();
  const taskId = seedTask(state.sqlite);
  await prepareAbandoned(state, taskId);

  assert.throws(() => state.sqlite.prepare(
    "UPDATE wlf_ai_tasks SET state = 'READY', recovery_status = 'NONE' WHERE task_id = ?",
  ).run(taskId), /wlf_ai_task_state_transition_not_authorized/);

  const token = await createTestOwnerAccessJwt({ now: at(62_000) });
  const owner = createD1OwnerRecoveryStorage(state.db, {
    ownerAccess: TEST_OWNER_ACCESS_CONFIG,
    clock: () => at(62_000),
  });
  const result = await owner.requeueTask({
    taskId, decision: 'APPROVE_REQUEUE', accessToken: token,
  });
  assert.equal(result.requeued, true);

  assert.throws(() => state.sqlite.prepare(
    "UPDATE wlf_ai_audit_events_v12 SET decision = 'REJECTED'",
  ).run(), /wlf_audit_events_are_immutable/);
  assert.throws(() => state.sqlite.prepare(
    'DELETE FROM wlf_ai_audit_events_v12',
  ).run(), /wlf_audit_events_are_immutable/);
});
