import { inspectAuditSnapshot } from './audit-integrity.mjs';

export const DEFAULT_AUDIT_SNAPSHOT_LIMIT = 5000;
export const MAX_AUDIT_SNAPSHOT_LIMIT = 10000;

const HEAD_SQL = "SELECT head_hash, version FROM wlf_ai_audit_chain_head WHERE singleton = 1 LIMIT 2";

const EVENTS_SQL = "SELECT protocol, event_id, task_id, event, actor, decision, reason_code, " +
  "occurred_at, previous_hash, record_hash, NULL AS attempt_id, NULL AS fencing_token, NULL AS effect_key, " +
  "NULL AS next_fencing_token, NULL AS owner_principal_hash, NULL AS effect_count, NULL AS evidence_hash, NULL AS evidence_kind, NULL AS reconciliation_no, " +
  "NULL AS target_event_id, NULL AS target_record_hash, NULL AS reviewer_principal_hash " +
  "FROM wlf_ai_audit_events UNION ALL " +
  "SELECT protocol, event_id, task_id, event, actor, decision, reason_code, occurred_at, " +
  "previous_hash, record_hash, attempt_id, fencing_token, effect_key, " +
  "NULL AS next_fencing_token, NULL AS owner_principal_hash, NULL AS effect_count, NULL AS evidence_hash, NULL AS evidence_kind, NULL AS reconciliation_no, " +
  "NULL AS target_event_id, NULL AS target_record_hash, NULL AS reviewer_principal_hash " +
  "FROM wlf_ai_audit_events_v11 UNION ALL " +
  "SELECT protocol, event_id, task_id, event, actor, decision, reason_code, occurred_at, " +
  "previous_hash, record_hash, attempt_id, fencing_token, NULL AS effect_key, " +
  "next_fencing_token, owner_principal_hash, effect_count, " +
  "NULL AS evidence_hash, NULL AS evidence_kind, NULL AS reconciliation_no, " +
  "NULL AS target_event_id, NULL AS target_record_hash, NULL AS reviewer_principal_hash " +
  "FROM wlf_ai_audit_events_v12 UNION ALL " +
  "SELECT protocol, event_id, task_id, event, actor, decision, reason_code, occurred_at, " +
  "previous_hash, record_hash, attempt_id, fencing_token, effect_key, " +
  "NULL AS next_fencing_token, owner_principal_hash, NULL AS effect_count, " +
  "evidence_hash, evidence_kind, reconciliation_no, " +
  "NULL AS target_event_id, NULL AS target_record_hash, NULL AS reviewer_principal_hash " +
  "FROM wlf_ai_audit_events_v13 UNION ALL " +
  "SELECT protocol, event_id, task_id, event, actor, decision, reason_code, occurred_at, " +
  "previous_hash, record_hash, attempt_id, fencing_token, effect_key, " +
  "NULL AS next_fencing_token, owner_principal_hash, NULL AS effect_count, " +
  "evidence_hash, evidence_kind, NULL AS reconciliation_no, " +
  "target_event_id, target_record_hash, reviewer_principal_hash " +
  "FROM wlf_ai_audit_events_v14 LIMIT ?";

const COUNT_SQL = "SELECT (SELECT COUNT(*) FROM wlf_ai_audit_events) + " +
  "(SELECT COUNT(*) FROM wlf_ai_audit_events_v11) + " +
  "(SELECT COUNT(*) FROM wlf_ai_audit_events_v12) + (SELECT COUNT(*) FROM wlf_ai_audit_events_v13) + " +
  "(SELECT COUNT(*) FROM wlf_ai_audit_events_v14) AS total_records";
const EVENTS_SQL_WITHOUT_V14 = EVENTS_SQL.slice(0, EVENTS_SQL.lastIndexOf(' UNION ALL ')) + ' LIMIT ?';
const COUNT_SQL_WITHOUT_V14 = COUNT_SQL.replace(
  ' + (SELECT COUNT(*) FROM wlf_ai_audit_events_v14)', '',
);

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
  const record = {
    protocol: row.protocol,
    eventId: row.event_id,
    taskId: row.task_id,
    event: row.event,
    actor: row.actor,
    decision: row.decision,
    reasonCode: row.reason_code,
    occurredAt: row.occurred_at,
    previousHash: row.previous_hash,
  };
  if (row.protocol === 'WLF-AUDIT/1.1') {
    record.attemptId = row.attempt_id;
    record.fencingToken = row.fencing_token;
    record.effectKey = row.effect_key ?? null;
  }
  if (row.protocol === 'WLF-AUDIT/1.2') {
    record.attemptId = row.attempt_id;
    record.fencingToken = row.fencing_token;
    record.nextFencingToken = row.next_fencing_token;
    record.ownerPrincipalHash = row.owner_principal_hash;
    record.effectCount = row.effect_count;
  }
  if (row.protocol === 'WLF-AUDIT/1.3') {
    record.attemptId = row.attempt_id;
    record.fencingToken = row.fencing_token;
    record.effectKey = row.effect_key;
    record.ownerPrincipalHash = row.owner_principal_hash;
    record.evidenceHash = row.evidence_hash;
    record.evidenceKind = row.evidence_kind;
    record.reconciliationNo = row.reconciliation_no;
  }
  if (row.protocol === 'WLF-AUDIT/1.4') {
    record.attemptId = row.attempt_id;
    record.fencingToken = row.fencing_token;
    record.effectKey = row.effect_key;
    record.targetEventId = row.target_event_id;
    record.targetRecordHash = row.target_record_hash;
    record.ownerPrincipalHash = row.owner_principal_hash;
    record.reviewerPrincipalHash = row.reviewer_principal_hash;
    record.evidenceHash = row.evidence_hash;
    record.evidenceKind = row.evidence_kind;
  }
  record.recordHash = row.record_hash;
  return Object.freeze(record);
}

/** Reconstructs global append order across tables using the previousHash links. */
function orderAuditRecords(records) {
  if (records.length < 2) return records;
  const byPrevious = new Map();
  for (const record of records) {
    const key = record.previousHash === null ? '__ROOT__' : record.previousHash;
    const list = byPrevious.get(key) ?? [];
    list.push(record);
    byPrevious.set(key, list);
  }
  if ([...byPrevious.values()].some((items) => items.length !== 1)) return records;

  const ordered = [];
  const used = new Set();
  let previousHash = null;
  while (ordered.length < records.length) {
    const key = previousHash === null ? '__ROOT__' : previousHash;
    const next = byPrevious.get(key)?.[0];
    if (!next || used.has(next.eventId)) break;
    ordered.push(next);
    used.add(next.eventId);
    previousHash = next.recordHash;
  }
  if (ordered.length !== records.length) {
    for (const record of records) if (!used.has(record.eventId)) ordered.push(record);
  }
  return ordered;
}

/**
 * Loads a bounded, consistent snapshot of both WLF-AUDIT protocol versions.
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
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/no such table:\s*(?:main\.)?wlf_ai_audit_events_v14/i.test(message)) {
      throw new Error('audit_snapshot_read_failed');
    }
    try {
      batch = await db.batch([
        db.prepare(HEAD_SQL),
        db.prepare(EVENTS_SQL_WITHOUT_V14).bind(maxRecords + 1),
        db.prepare(COUNT_SQL_WITHOUT_V14),
      ]);
    } catch {
      throw new Error('audit_snapshot_read_failed');
    }
  }
  if (!Array.isArray(batch) || batch.length !== 3) throw new Error('audit_snapshot_read_failed');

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
      status: 'truncated', records: Object.freeze([]), head, totalRecords, maxRecords,
      errors: Object.freeze(['audit_snapshot_limit_exceeded']),
    });
  }
  if (eventRows.length !== totalRecords) {
    return Object.freeze({
      status: 'unavailable', records: Object.freeze([]), head, totalRecords, maxRecords,
      errors: Object.freeze(['audit_snapshot_incomplete']),
    });
  }

  const records = Object.freeze(orderAuditRecords(eventRows.map(mapAuditRow)));
  return Object.freeze({
    status: 'complete', records, head, totalRecords, maxRecords, errors: Object.freeze([]),
  });
}

/** Read-only integrity inspection of a complete mixed-version snapshot. */
export async function inspectD1AuditSnapshot(db, options = {}) {
  let snapshot;
  try {
    snapshot = await readD1AuditSnapshot(db, options);
  } catch {
    return Object.freeze({
      status: 'unavailable', valid: false, recordCount: null, headVersion: null,
      headHashMatches: null, lastRecordHash: null, firstFailureIndex: null,
      failureLocation: 'snapshot', source: 'd1_read_only_snapshot', readOnly: true,
      totalRecords: null,
      maxRecords: options?.maxRecords ?? DEFAULT_AUDIT_SNAPSHOT_LIMIT,
      errors: Object.freeze(['audit_snapshot_read_failed']),
    });
  }

  if (snapshot.status !== 'complete') {
    return Object.freeze({
      status: 'unavailable', valid: false, recordCount: snapshot.totalRecords,
      headVersion: Number.isSafeInteger(snapshot.head?.version) ? snapshot.head.version : null,
      headHashMatches: null, lastRecordHash: null, firstFailureIndex: null,
      failureLocation: 'snapshot', source: 'd1_read_only_snapshot', readOnly: true,
      totalRecords: snapshot.totalRecords, maxRecords: snapshot.maxRecords,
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
