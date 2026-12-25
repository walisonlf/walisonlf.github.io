import { inspectAuditSnapshot } from './audit-integrity.mjs';

export const DEFAULT_AUDIT_SNAPSHOT_LIMIT = 5000;
export const MAX_AUDIT_SNAPSHOT_LIMIT = 10000;

const HEAD_SQL = `
  SELECT head_hash, version
  FROM wlf_ai_audit_chain_head
  WHERE singleton = 1
  LIMIT 2
`;

const EVENTS_SQL = `
  SELECT
    protocol,
    event_id,
    task_id,
    event,
    actor,
    decision,
    reason_code,
    occurred_at,
    previous_hash,
    record_hash
  FROM wlf_ai_audit_events
  ORDER BY rowid ASC
  LIMIT ?
`;

const COUNT_SQL = `
  SELECT COUNT(*) AS total_records
  FROM wlf_ai_audit_events
`;

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function readRows(result) {
  if (!isRecord(result) || result.success !== true || !Array.isArray(result.results)) {
    throw new Error('audit_snapshot_read_failed');
  }
  return result.results;
}

function mapAuditRow(row) {
  if (!isRecord(row)) return row;
  return Object.freeze({
    protocol: row.protocol,
    eventId: row.event_id,
    taskId: row.task_id,
    event: row.event,
    actor: row.actor,
    decision: row.decision,
    reasonCode: row.reason_code,
    occurredAt: row.occurred_at,
    previousHash: row.previous_hash,
    recordHash: row.record_hash,
  });
}

/**
 * Loads a bounded, consistent WLF-AUDIT snapshot using SELECT statements only.
 * All three reads run in one D1 batch transaction: head, ordered events, count.
 *
 * A truncated snapshot intentionally contains no records, so callers cannot
 * accidentally pass a partial chain to verifyAuditChain().
 *
 * @param {object} db Cloudflare D1Database binding.
 * @param {{maxRecords?: number}} options
 */
export async function readD1AuditSnapshot(db, { maxRecords = DEFAULT_AUDIT_SNAPSHOT_LIMIT } = {}) {
  if (!isRecord(db) || typeof db.prepare !== 'function' || typeof db.batch !== 'function') {
    throw new TypeError('invalid_d1_binding');
  }
  if (!Number.isSafeInteger(maxRecords) || maxRecords < 1 || maxRecords > MAX_AUDIT_SNAPSHOT_LIMIT) {
    throw new TypeError('invalid_audit_snapshot_limit');
  }

  let batch;
  try {
    batch = await db.batch([
      db.prepare(HEAD_SQL),
      db.prepare(EVENTS_SQL).bind(maxRecords + 1),
      db.prepare(COUNT_SQL),
    ]);
  } catch {
    throw new Error('audit_snapshot_read_failed');
  }

  if (!Array.isArray(batch) || batch.length !== 3) {
    throw new Error('audit_snapshot_read_failed');
  }

  let headRows;
  let eventRows;
  let countRows;
  try {
    headRows = readRows(batch[0]);
    eventRows = readRows(batch[1]);
    countRows = readRows(batch[2]);
  } catch {
    throw new Error('audit_snapshot_read_failed');
  }

  if (headRows.length > 1 || countRows.length !== 1
    || !isRecord(countRows[0])
    || !Number.isSafeInteger(countRows[0].total_records)
    || countRows[0].total_records < 0) {
    throw new Error('audit_snapshot_read_failed');
  }

  const headRow = headRows[0] ?? null;
  const head = headRow === null
    ? null
    : Object.freeze({ head_hash: headRow.head_hash, version: headRow.version });
  const totalRecords = countRows[0].total_records;

  if (totalRecords > maxRecords || eventRows.length > maxRecords) {
    return Object.freeze({
      status: 'truncated',
      records: Object.freeze([]),
      head,
      totalRecords,
      maxRecords,
      errors: Object.freeze(['audit_snapshot_limit_exceeded']),
    });
  }

  if (eventRows.length !== totalRecords) {
    return Object.freeze({
      status: 'unavailable',
      records: Object.freeze([]),
      head,
      totalRecords,
      maxRecords,
      errors: Object.freeze(['audit_snapshot_incomplete']),
    });
  }

  const records = Object.freeze(eventRows.map(mapAuditRow));
  return Object.freeze({
    status: 'complete',
    records,
    head,
    totalRecords,
    maxRecords,
    errors: Object.freeze([]),
  });
}

/**
 * Reads and inspects a local or otherwise explicitly supplied D1 snapshot.
 * This adapter does not expose an endpoint, write data, or start execution.
 */
export async function inspectD1AuditSnapshot(db, options = {}) {
  let snapshot;
  try {
    snapshot = await readD1AuditSnapshot(db, options);
  } catch {
    return Object.freeze({
      status: 'unavailable',
      valid: false,
      recordCount: null,
      headVersion: null,
      headHashMatches: null,
      lastRecordHash: null,
      firstFailureIndex: null,
      failureLocation: 'snapshot',
      source: 'd1_read_only_snapshot',
      readOnly: true,
      totalRecords: null,
      maxRecords: options?.maxRecords ?? DEFAULT_AUDIT_SNAPSHOT_LIMIT,
      errors: Object.freeze(['audit_snapshot_read_failed']),
    });
  }

  if (snapshot.status !== 'complete') {
    return Object.freeze({
      status: 'unavailable',
      valid: false,
      recordCount: snapshot.totalRecords,
      headVersion: Number.isSafeInteger(snapshot.head?.version) ? snapshot.head.version : null,
      headHashMatches: null,
      lastRecordHash: null,
      firstFailureIndex: null,
      failureLocation: 'snapshot',
      source: 'd1_read_only_snapshot',
      readOnly: true,
      totalRecords: snapshot.totalRecords,
      maxRecords: snapshot.maxRecords,
      errors: snapshot.errors,
    });
  }

  return Object.freeze({
    ...inspectAuditSnapshot(snapshot.records, snapshot.head),
    source: 'd1_read_only_snapshot',
    readOnly: true,
    totalRecords: snapshot.totalRecords,
    maxRecords: snapshot.maxRecords,
  });
}
