import test from 'node:test';
import assert from 'node:assert/strict';
import { createAuditRecord } from '../wlf-ai-os/audit.mjs';
import {
  inspectD1AuditSnapshot,
  readD1AuditSnapshot,
} from '../wlf-ai-os/d1-audit-reader.mjs';

const TASK_ID = 'e8c2d61c-b392-4db8-84d3-5f3fc1bc9a44';

function makeRecords() {
  const first = createAuditRecord({
    taskId: TASK_ID,
    event: 'TASK.PLANNED',
    actor: 'central',
    decision: 'READY',
    reasonCode: 'within_autonomy_policy',
    occurredAt: '2026-12-25T12:00:00.000Z',
  });
  const second = createAuditRecord({
    taskId: TASK_ID,
    event: 'APPROVAL.REQUESTED',
    actor: 'central',
    decision: 'WAITING_APPROVAL',
    reasonCode: 'human_approval_required',
    occurredAt: '2026-12-25T12:01:00.000Z',
    previousHash: first.recordHash,
  });
  return [first, second];
}

type AuditRecord = ReturnType<typeof createAuditRecord>;
type D1Query = { sql: string; values: unknown[] };
type FakeD1Options = {
  records?: readonly AuditRecord[];
  head?: { head_hash: string | null; version: number } | null;
  totalRecords?: number;
  batchError?: Error;
};

function toD1Row(record: AuditRecord): Record<string, unknown> {
  return {
    protocol: record.protocol,
    event_id: record.eventId,
    task_id: record.taskId,
    event: record.event,
    actor: record.actor,
    decision: record.decision,
    reason_code: record.reasonCode,
    occurred_at: record.occurredAt,
    previous_hash: record.previousHash,
    record_hash: record.recordHash,
  };
}

function fakeD1({ records = makeRecords(), head, totalRecords, batchError }: FakeD1Options = {}) {
  const queries: D1Query[] = [];
  const rows = records.map(toD1Row);
  const resolvedHead = head !== undefined ? head : {
    head_hash: records.at(-1)?.recordHash ?? null,
    version: records.length,
  };
  const resolvedCount = totalRecords ?? records.length;
  return {
    queries,
    prepare(sql: string) {
      return {
        sql,
        values: [],
        bind(...values: unknown[]) {
          return { sql, values };
        },
      };
    },
    async batch(statements: D1Query[]) {
      queries.push(...statements);
      if (batchError) throw batchError;
      const eventLimit = Number(statements[1]?.values?.[0] ?? 0);
      return [
        { success: true, results: resolvedHead ? [resolvedHead] : [] },
        { success: true, results: rows.slice(0, eventLimit) },
        { success: true, results: [{ total_records: resolvedCount }] },
      ];
    },
  };
}

test('D1 audit reader: loads events and head in one read-only batch and maps fields', async () => {
  const records = makeRecords();
  const db = fakeD1({ records });
  const snapshot = await readD1AuditSnapshot(db);

  assert.equal(snapshot.status, 'complete');
  assert.equal(snapshot.totalRecords, 2);
  assert.equal(snapshot.records.length, 2);
  assert.deepEqual(snapshot.records, records);
  assert.equal(snapshot.head?.head_hash, records.at(-1)?.recordHash);
  assert.equal(snapshot.head?.version, 2);
  assert.equal(db.queries.length, 3);
  assert.ok(db.queries.every((query) => /^\s*SELECT\b/i.test(query.sql)));
  assert.equal(db.queries[1]?.values?.[0], 5001);
});

test('D1 audit reader: verifies the real WLF-AUDIT snapshot and persisted head together', async () => {
  const records = makeRecords();
  const result = await inspectD1AuditSnapshot(fakeD1({ records }));

  assert.equal(result.status, 'valid');
  assert.equal(result.valid, true);
  assert.equal(result.recordCount, 2);
  assert.equal(result.headVersion, 2);
  assert.equal(result.headHashMatches, true);
  assert.equal(result.source, 'd1_read_only_snapshot');
  assert.equal(result.readOnly, true);
});

test('D1 audit reader: refuses to validate a truncated chain', async () => {
  const records = makeRecords();
  const db = fakeD1({ records, totalRecords: 9 });
  const snapshot = await readD1AuditSnapshot(db, { maxRecords: 2 });
  const result = await inspectD1AuditSnapshot(db, { maxRecords: 2 });

  assert.equal(snapshot.status, 'truncated');
  assert.equal(snapshot.records.length, 0);
  assert.equal(snapshot.totalRecords, 9);
  assert.equal(result.status, 'unavailable');
  assert.equal(result.valid, false);
  assert.ok(result.errors.includes('audit_snapshot_limit_exceeded'));
  assert.equal(result.firstFailureIndex, null);
});

test('D1 audit reader: refuses an inconsistent count instead of validating a partial result', async () => {
  const records = makeRecords();
  const db = fakeD1({ records, totalRecords: 1 });
  const snapshot = await readD1AuditSnapshot(db);
  const result = await inspectD1AuditSnapshot(db);

  assert.equal(snapshot.status, 'unavailable');
  assert.equal(snapshot.records.length, 0);
  assert.deepEqual(snapshot.errors, ['audit_snapshot_incomplete']);
  assert.equal(result.status, 'unavailable');
  assert.equal(result.valid, false);
  assert.deepEqual(result.errors, ['audit_snapshot_incomplete']);
});

test('D1 audit reader: preserves an invalid chain and locates the first failure', async () => {
  const records = makeRecords();
  const tampered = [{ ...records[0]!, reasonCode: 'manual_audit_alert' }, records[1]!];
  const result = await inspectD1AuditSnapshot(fakeD1({ records: tampered }));

  assert.equal(result.status, 'invalid');
  assert.equal(result.valid, false);
  assert.equal(result.firstFailureIndex, 0);
  assert.ok(result.errors.includes('record_hash_mismatch:0'));
});

test('D1 audit reader: marks an absent persisted head as unavailable', async () => {
  const records = makeRecords();
  const result = await inspectD1AuditSnapshot(fakeD1({ records, head: null }));

  assert.equal(result.status, 'unavailable');
  assert.equal(result.valid, false);
  assert.ok(result.errors.includes('audit_head_unavailable'));
});

test('D1 audit reader: validates limits and rejects an invalid D1 binding', async () => {
  const db = fakeD1();
  await assert.rejects(readD1AuditSnapshot(db, { maxRecords: 0 }), /invalid_audit_snapshot_limit/);
  await assert.rejects(readD1AuditSnapshot(db, { maxRecords: 10001 }), /invalid_audit_snapshot_limit/);
  await assert.rejects(readD1AuditSnapshot(db, { maxRecords: 1.5 }), /invalid_audit_snapshot_limit/);
  await assert.rejects(readD1AuditSnapshot({}), /invalid_d1_binding/);
});

test('D1 audit reader: fails closed and does not leak storage errors', async () => {
  const db = fakeD1({ batchError: new Error('database-secret-detail') });
  const result = await inspectD1AuditSnapshot(db);

  assert.equal(result.status, 'unavailable');
  assert.equal(result.valid, false);
  assert.deepEqual(result.errors, ['audit_snapshot_read_failed']);
  assert.equal(JSON.stringify(result).includes('database-secret-detail'), false);
});
