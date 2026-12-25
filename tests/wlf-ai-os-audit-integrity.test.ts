import test from 'node:test';
import assert from 'node:assert/strict';
import { createAuditRecord } from '../wlf-ai-os/audit.mjs';
import { inspectAuditSnapshot } from '../wlf-ai-os/audit-integrity.mjs';

const TASK_ID = 'e8c2d61c-b392-4db8-84d3-5f3fc1bc9a44';

function auditChain() {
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

test('audit integrity: accepts an empty initialized chain', () => {
  const result = inspectAuditSnapshot([], { head_hash: null, version: 0 });
  assert.equal(result.status, 'valid');
  assert.equal(result.valid, true);
  assert.equal(result.recordCount, 0);
  assert.equal(result.headHashMatches, true);
  assert.equal(result.firstFailureIndex, null);
  assert.deepEqual(result.errors, []);
});

test('audit integrity: validates records and matches the persisted chain head', () => {
  const records = auditChain();
  const result = inspectAuditSnapshot(records, {
    head_hash: records.at(-1)!.recordHash,
    version: records.length,
  });
  assert.equal(result.status, 'valid');
  assert.equal(result.valid, true);
  assert.equal(result.recordCount, 2);
  assert.equal(result.headVersion, 2);
  assert.equal(result.headHashMatches, true);
  assert.equal(result.lastRecordHash, records.at(-1)!.recordHash);
  assert.equal(result.firstFailureIndex, null);
});

test('audit integrity: identifies a persisted head hash divergence', () => {
  const records = auditChain();
  const result = inspectAuditSnapshot(records, {
    head_hash: 'a'.repeat(64),
    version: records.length,
  });
  assert.equal(result.status, 'invalid');
  assert.equal(result.valid, false);
  assert.equal(result.headHashMatches, false);
  assert.ok(result.errors.includes('audit_head_hash_mismatch'));
});

test('audit integrity: identifies a persisted head version divergence', () => {
  const records = auditChain();
  const result = inspectAuditSnapshot(records, {
    head_hash: records.at(-1)!.recordHash,
    version: records.length + 1,
  });
  assert.equal(result.status, 'invalid');
  assert.equal(result.valid, false);
  assert.ok(result.errors.includes('audit_head_version_mismatch'));
});

test('audit integrity: reports the first record index with a chain error', () => {
  const records = auditChain();
  records[0] = { ...records[0]!, reasonCode: 'manual_audit_alert' };
  const result = inspectAuditSnapshot(records, {
    head_hash: records.at(-1)!.recordHash,
    version: records.length,
  });
  assert.equal(result.status, 'invalid');
  assert.equal(result.firstFailureIndex, 0);
  assert.ok(result.errors.includes('record_hash_mismatch:0'));
});

test('audit integrity: rejects an invalid or unavailable chain-head snapshot', () => {
  const records = auditChain();
  const invalid = inspectAuditSnapshot(records, {
    head_hash: records.at(-1)!.recordHash,
    version: -1,
  });
  const missing = inspectAuditSnapshot(records, null);
  assert.equal(invalid.status, 'invalid');
  assert.ok(invalid.errors.includes('audit_head_version_invalid'));
  assert.equal(missing.status, 'unavailable');
  assert.ok(missing.errors.includes('audit_head_unavailable'));
});

test('audit integrity: does not mutate the supplied snapshot', () => {
  const records = auditChain();
  const original = structuredClone(records);
  const head = { head_hash: records.at(-1)!.recordHash, version: records.length };
  const originalHead = { ...head };
  inspectAuditSnapshot(records, head);
  assert.deepEqual(records, original);
  assert.deepEqual(head, originalHead);
});


test('audit integrity: locates a non-array snapshot failure separately from the chain head', () => {
  const result = inspectAuditSnapshot(null as unknown as object[], { head_hash: null, version: 0 });
  assert.equal(result.status, 'invalid');
  assert.equal(result.failureLocation, 'snapshot');
  assert.ok(result.errors.includes('audit_chain_not_array'));
});

test('audit integrity: rejects a malformed persisted head hash', () => {
  const records = auditChain();
  const result = inspectAuditSnapshot(records, { head_hash: 'not-a-sha256', version: records.length });
  assert.equal(result.status, 'invalid');
  assert.equal(result.headHashMatches, null);
  assert.ok(result.errors.includes('audit_head_hash_invalid'));
});


test('audit integrity: does not hide a known chain failure when the head is unavailable', () => {
  const records = auditChain();
  records[0] = { ...records[0]!, reasonCode: 'manual_audit_alert' };
  const result = inspectAuditSnapshot(records, null);
  assert.equal(result.status, 'invalid');
  assert.equal(result.firstFailureIndex, 0);
  assert.ok(result.errors.includes('audit_head_unavailable'));
  assert.ok(result.errors.includes('record_hash_mismatch:0'));
});
