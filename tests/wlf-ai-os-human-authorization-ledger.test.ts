import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { inspectD1HumanAuthorizationLedger, verifyHumanAuthorizationLedgerSnapshot } from '../wlf-ai-os/d1-human-authorization-ledger.mjs';

const NOW = 1_798_300_000_000;
const HASH_A = 'a'.repeat(64);
const HASH_B = 'b'.repeat(64);
const HASH_C = 'c'.repeat(64);
const OWNER = '1'.repeat(64);
const REVIEWER = '2'.repeat(64);
const TASK_ID = '11111111-1111-4111-8111-111111111111';
const ATTEMPT_ID = '22222222-2222-4222-8222-222222222222';
const OWNER_EVENT_ID = '33333333-3333-4333-8333-333333333333';
const REVIEW_EVENT_ID = '44444444-4444-4444-8444-444444444444';

function sha256(value: string) {
  return createHash('sha256').update(value).digest('hex');
}
const RECORD_FIELDS = [
  'protocol', 'eventId', 'grantId', 'event', 'operation', 'decision',
  'effectDecision', 'nonceHash', 'subjectHash', 'taskId', 'attemptId',
  'fencingToken', 'effectKeyHash', 'authorizationEvidenceHash',
  'ownerEventId', 'ownerRecordHash', 'reviewEventId', 'reviewRecordHash',
  'ownerPrincipalHash', 'reviewerPrincipalHash', 'actorPrincipalHash',
  'issuedAtMs', 'expiresAtMs', 'occurredAtMs', 'previousHash',
] as const;
function digestRecord(record: Record<string, unknown>) {
  const canonical: Record<string, unknown> = {};
  for (const field of RECORD_FIELDS) canonical[field] = record[field];
  return JSON.stringify(canonical);
}

function fixtureEvents() {
  const subject = {
    taskId: TASK_ID,
    attemptId: ATTEMPT_ID,
    fencingToken: 7,
    effectKeyHash: HASH_A,
    ownerAttestationEventId: OWNER_EVENT_ID,
    ownerAttestationRecordHash: HASH_B,
    independentReviewEventId: REVIEW_EVENT_ID,
    independentReviewRecordHash: HASH_C,
    decision: 'NOT_APPLIED',
    evidenceHash: HASH_C,
  };
  const subjectHash = sha256(JSON.stringify(subject));
  const common = {
    protocol: 'WLF-AUTH/1.0',
    grantId: 'grant-synthetic-0001',
    operation: 'RECOVERY_REQUEUE',
    decision: 'APPROVE',
    effectDecision: 'NOT_APPLIED',
    nonceHash: sha256('synthetic-high-entropy-nonce'),
    subjectHash,
    taskId: TASK_ID,
    attemptId: ATTEMPT_ID,
    fencingToken: 7,
    effectKeyHash: HASH_A,
    authorizationEvidenceHash: HASH_C,
    ownerEventId: OWNER_EVENT_ID,
    ownerRecordHash: HASH_B,
    reviewEventId: REVIEW_EVENT_ID,
    reviewRecordHash: HASH_C,
    ownerPrincipalHash: OWNER,
    reviewerPrincipalHash: REVIEWER,
    actorPrincipalHash: OWNER,
    issuedAtMs: NOW,
    expiresAtMs: NOW + 60_000,
  };
  const make = (event: string, eventId: string, occurredAtMs: number, previousHash: string | null) => {
    const record = {
      ...common,
      eventId,
      event,
      occurredAtMs,
      previousHash,
    };
    return {
      sequenceNo: 0,
      ...record,
      recordHash: sha256(digestRecord(record)),
    };
  };
  const issued = make('AUTHORIZATION.GRANT_ISSUED',
    '55555555-5555-4555-8555-555555555555', NOW, null);
  const consumed = make('AUTHORIZATION.GRANT_CONSUMED',
    '66666666-6666-4666-8666-666666666666', NOW + 1_000, issued.recordHash);
  return {
    issued: { ...issued, sequenceNo: 1 },
    consumed: { ...consumed, sequenceNo: 2 },
  };
}

function toRow(event: Record<string, unknown>) {
  return {
    sequence_no: event.sequenceNo,
    event_id: event.eventId,
    protocol: event.protocol,
    grant_id: event.grantId,
    event: event.event,
    operation: event.operation,
    decision: event.decision,
    effect_decision: event.effectDecision,
    nonce_hash: event.nonceHash,
    subject_hash: event.subjectHash,
    task_id: event.taskId,
    attempt_id: event.attemptId,
    fencing_token: event.fencingToken,
    effect_key_hash: event.effectKeyHash,
    authorization_evidence_hash: event.authorizationEvidenceHash,
    owner_event_id: event.ownerEventId,
    owner_record_hash: event.ownerRecordHash,
    review_event_id: event.reviewEventId,
    review_record_hash: event.reviewRecordHash,
    owner_principal_hash: event.ownerPrincipalHash,
    reviewer_principal_hash: event.reviewerPrincipalHash,
    actor_principal_hash: event.actorPrincipalHash,
    issued_at_ms: event.issuedAtMs,
    expires_at_ms: event.expiresAtMs,
    occurred_at_ms: event.occurredAtMs,
    previous_hash: event.previousHash,
    record_hash: event.recordHash,
  };
}

function fakeD1(events: Array<Record<string, unknown>>) {
  const head = {
    head_hash: events.length ? events[events.length - 1]?.recordHash : null,
    version: events.length,
  };
  return {
    prepare(sql: string) {
      return {
        sql,
        values: [] as unknown[],
        bind(...values: unknown[]) {
          return { sql, values };
        },
      };
    },
    async batch(statements: Array<{ sql: string; values?: unknown[] }>) {
      assert.equal(statements.length, 3);
      return [
        { success: true, results: [head] },
        { success: true, results: events.map(toRow) },
        { success: true, results: [{ total_events: events.length }] },
      ];
    },
  };
}

function createMigratedDb() {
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
    '0010_wlf_ai_os_human_authorization_ledger.sql',
  ]) {
    sqlite.exec(readFileSync(new URL('../migrations/' + name, import.meta.url), 'utf8'));
  }
  const wrap = (sql: string, values: unknown[] = []) => ({
    bind: (...next: unknown[]) => wrap(sql, next),
    run: async () => {
      const normalized = sql.trimStart().toUpperCase();
      if (normalized.startsWith('SELECT') || normalized.startsWith('PRAGMA')) {
        return { success: true, results: sqlite.prepare(sql).all(...values as never[]) };
      }
      const result = sqlite.prepare(sql).run(...values as never[]);
      return { success: true, meta: { changes: Number(result.changes) } };
    },
  });
  const db = {
    prepare: (sql: string) => wrap(sql),
    batch: async (statements: Array<{ run: () => Promise<unknown> }>) => {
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

test('cadeia WLF-AUTH/1.0 válida persiste emissão e consumo como eventos distintos', async () => {
  const { issued, consumed } = fixtureEvents();
  const result = await verifyHumanAuthorizationLedgerSnapshot(
    [issued, consumed],
    { head_hash: consumed.recordHash, version: 2 },
    2,
  );
  assert.equal(result.valid, true, JSON.stringify(result.errors));
  assert.equal(result.eventCount, 2);
  assert.equal(result.headHashMatches, true);
});

test('revogação e consumo concorrentes não podem coexistir como transições terminais', async () => {
  const { issued, consumed } = fixtureEvents();
  const revoked = {
    ...consumed,
    sequenceNo: 3,
    eventId: '77777777-7777-4777-8777-777777777777',
    event: 'AUTHORIZATION.GRANT_REVOKED',
    occurredAtMs: NOW + 2_000,
    previousHash: consumed.recordHash,
  };
  revoked.recordHash = sha256(digestRecord(revoked));
  const result = await verifyHumanAuthorizationLedgerSnapshot(
    [issued, consumed, revoked],
    { head_hash: revoked.recordHash, version: 3 },
    3,
  );
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((item) => item.startsWith('authorization_ledger_transition_invalid:')));
});

test('reader rejects duplicate event IDs even when the forged chain hashes are recomputed', async () => {
  const { issued, consumed } = fixtureEvents();
  const duplicate = {
    ...consumed,
    eventId: issued.eventId,
  };
  duplicate.recordHash = sha256(digestRecord(duplicate));
  const result = await inspectD1HumanAuthorizationLedger(fakeD1([issued, duplicate]));
  assert.equal(result.valid, false);
  assert.ok(result.errors.includes('authorization_ledger_duplicate_event_id:1'));
});

test('subject alterado é detectado mesmo quando o restante do snapshot está presente', async () => {
  const { issued } = fixtureEvents();
  const tampered = { ...issued, effectKeyHash: HASH_B };
  const result = await verifyHumanAuthorizationLedgerSnapshot(
    [tampered],
    { head_hash: tampered.recordHash, version: 1 },
    1,
  );
  assert.equal(result.valid, false);
  assert.ok(result.errors.includes('authorization_ledger_subject_hash_mismatch:0'));
});

test('snapshot D1 vazio é íntegro e o inspector não realiza escrita', async () => {
  const { db, sqlite } = createMigratedDb();
  const inspector = await inspectD1HumanAuthorizationLedger(db);
  assert.equal(inspector.status, 'valid');
  assert.equal(inspector.valid, true);
  assert.equal(inspector.readOnly, true);
  assert.equal(inspector.eventCount, 0);
  const head = sqlite.prepare(
    'SELECT head_hash, version FROM wlf_ai_authorization_chain_head WHERE singleton = 1',
  ).get() as { head_hash: string | null; version: number };
  assert.deepEqual({ ...head }, { head_hash: null, version: 0 });
});

test('migração cria cadeia isolada, cabeça transacional e guardas append-only', () => {
  const { sqlite } = createMigratedDb();
  const triggers = sqlite.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'trigger' AND name LIKE 'wlf_ai_authorization_%' ORDER BY name",
  ).all() as Array<{ name: string }>;
  assert.deepEqual(triggers.map((item) => item.name), [
    'wlf_ai_authorization_advance_head',
    'wlf_ai_authorization_event_guard',
    'wlf_ai_authorization_guard_head',
    'wlf_ai_authorization_no_delete',
    'wlf_ai_authorization_no_update',
  ]);
  const columns = sqlite.prepare(
    'PRAGMA table_info(wlf_ai_authorization_events_v1)',
  ).all() as Array<{ name: string }>;
  assert.ok(columns.some((column) => column.name === 'subject_hash'));
  assert.ok(columns.some((column) => column.name === 'effect_key_hash'));
  assert.ok(columns.some((column) => column.name === 'review_record_hash'));
});
