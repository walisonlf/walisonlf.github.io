import { inspectAuditSnapshot } from './audit-integrity.mjs';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_AUDIT_RECORDS = 10_000;
const HASH_PATTERN = /^[a-f0-9]{64}$/i;
const EFFECT_EVENTS = new Set(['EFFECT.RESERVED', 'EFFECT.COMMITTED', 'EFFECT.UNKNOWN']);

const HEAD_SQL =
  'SELECT head_hash, version FROM wlf_ai_audit_chain_head WHERE singleton = 1 LIMIT 2';
const TASK_SQL =
  'SELECT task_id, state, recovery_status FROM wlf_ai_tasks WHERE task_id = ? LIMIT 2';
const ATTEMPTS_SQL =
  'SELECT attempt_id, task_id, fencing_token, state, claimed_at, heartbeat_at, ' +
  'lease_expires_at, finished_at, recovery_classification ' +
  'FROM wlf_ai_task_attempts WHERE task_id = ? ORDER BY fencing_token DESC';
const EFFECTS_SQL =
  'SELECT effect_key, task_id, attempt_id, fencing_token, state, reserved_at, resolved_at ' +
  'FROM wlf_ai_effect_ledger WHERE task_id = ? ORDER BY reserved_at, effect_key';
const AUDIT_SQL =
  "SELECT protocol, event_id, task_id, event, actor, decision, reason_code, occurred_at, " +
  "previous_hash, record_hash, NULL AS attempt_id, NULL AS fencing_token, NULL AS effect_key, " +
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
const COUNT_SQL =
  'SELECT (SELECT COUNT(*) FROM wlf_ai_audit_events) + ' +
  '(SELECT COUNT(*) FROM wlf_ai_audit_events_v11) + ' +
  '(SELECT COUNT(*) FROM wlf_ai_audit_events_v12) + (SELECT COUNT(*) FROM wlf_ai_audit_events_v13) + ' +
  '(SELECT COUNT(*) FROM wlf_ai_audit_events_v14) AS total_records';
const AUDIT_SQL_WITHOUT_V14 =
  AUDIT_SQL.slice(0, AUDIT_SQL.lastIndexOf(' UNION ALL ')) + ' LIMIT ?';
const COUNT_SQL_WITHOUT_V14 = COUNT_SQL.replace(
  ' + (SELECT COUNT(*) FROM wlf_ai_audit_events_v14)', '',
);

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function rowsFrom(result) {
  if (!isRecord(result) || result.success !== true || !Array.isArray(result.results)) {
    throw new Error('recovery_review_read_failed');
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
    recordHash: row.record_hash,
  };
  if (row.protocol === 'WLF-AUDIT/1.1') {
    record.attemptId = row.attempt_id;
    record.fencingToken = row.fencing_token;
    record.effectKey = row.effect_key ?? null;
  } else if (row.protocol === 'WLF-AUDIT/1.2') {
    record.attemptId = row.attempt_id;
    record.fencingToken = row.fencing_token;
    record.nextFencingToken = row.next_fencing_token;
    record.ownerPrincipalHash = row.owner_principal_hash;
    record.effectCount = row.effect_count;
  } else if (row.protocol === 'WLF-AUDIT/1.3') {
    record.attemptId = row.attempt_id;
    record.fencingToken = row.fencing_token;
    record.effectKey = row.effect_key;
    record.ownerPrincipalHash = row.owner_principal_hash;
    record.evidenceHash = row.evidence_hash;
    record.evidenceKind = row.evidence_kind;
    record.reconciliationNo = row.reconciliation_no;
  } else if (row.protocol === 'WLF-AUDIT/1.4') {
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
  return Object.freeze(record);
}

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

async function hashEffectKey(effectKey, cryptoApi) {
  if (!cryptoApi?.subtle?.digest || typeof effectKey !== 'string') {
    throw new Error('recovery_review_crypto_unavailable');
  }
  const digest = await cryptoApi.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(effectKey),
  );
  return Array.from(new Uint8Array(digest),
    (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function publicAuditEvent(record) {
  return Object.freeze({
    eventId: record.eventId,
    protocol: record.protocol,
    event: record.event,
    decision: record.decision,
    occurredAt: record.occurredAt,
    recordHash: record.recordHash,
    ...(record.attemptId ? { attemptId: record.attemptId } : {}),
    ...(Number.isSafeInteger(record.fencingToken)
      ? { fencingToken: record.fencingToken } : {}),
    ...(Number.isSafeInteger(record.reconciliationNo)
      ? { reconciliationNo: record.reconciliationNo } : {}),
    ...(typeof record.evidenceKind === 'string' ? { evidenceKind: record.evidenceKind } : {}),
    ...(typeof record.evidenceHash === 'string' ? { evidenceHash: record.evidenceHash } : {}),
    ...(typeof record.targetEventId === 'string' ? { targetEventId: record.targetEventId } : {}),
    ...(typeof record.targetRecordHash === 'string' ? { targetRecordHash: record.targetRecordHash } : {}),
  });
}

/**
 * Produces a read-only, sanitized evidence dossier for one REVIEW_REQUIRED task.
 * All database reads (task, attempts, effects, audit chain and head) are issued
 * in one D1 batch so that the dossier is based on one consistent snapshot.
 *
 * @param {object} db Cloudflare D1 binding.
 * @param {{taskId: string, maxAuditRecords?: number, cryptoApi?: Crypto}} options
 * @returns {Promise<Record<string, any>>} Sanitized read-only dossier.
 */
export async function inspectD1RecoveryReviewDossier(db, {
  taskId,
  maxAuditRecords = 5000,
  cryptoApi = globalThis.crypto,
} = {}) {
  if (!isRecord(db) || typeof db.prepare !== 'function' || typeof db.batch !== 'function') {
    throw new TypeError('invalid_d1_binding');
  }
  if (!UUID_PATTERN.test(String(taskId))) throw new TypeError('invalid_task_id');
  if (!Number.isSafeInteger(maxAuditRecords)
    || maxAuditRecords < 1 || maxAuditRecords > MAX_AUDIT_RECORDS) {
    throw new TypeError('invalid_recovery_review_audit_limit');
  }

  let batch;
  try {
    batch = await db.batch([
      db.prepare(HEAD_SQL),
      db.prepare(TASK_SQL).bind(taskId),
      db.prepare(ATTEMPTS_SQL).bind(taskId),
      db.prepare(EFFECTS_SQL).bind(taskId),
      db.prepare(AUDIT_SQL).bind(maxAuditRecords + 1),
      db.prepare(COUNT_SQL),
    ]);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/no such table:\s*(?:main\.)?wlf_ai_audit_events_v14/i.test(message)) {
      return Object.freeze({
        status: 'unavailable', valid: false, readOnly: true, blocked: true,
        manualReviewRequired: true, historyConsistent: false,
        executionStarted: false, sideEffects: false,
        errors: Object.freeze(['recovery_review_read_failed']),
      });
    }
    try {
      batch = await db.batch([
        db.prepare(HEAD_SQL),
        db.prepare(TASK_SQL).bind(taskId),
        db.prepare(ATTEMPTS_SQL).bind(taskId),
        db.prepare(EFFECTS_SQL).bind(taskId),
        db.prepare(AUDIT_SQL_WITHOUT_V14).bind(maxAuditRecords + 1),
        db.prepare(COUNT_SQL_WITHOUT_V14),
      ]);
    } catch {
      return Object.freeze({
        status: 'unavailable', valid: false, readOnly: true, blocked: true,
        manualReviewRequired: true, historyConsistent: false,
        executionStarted: false, sideEffects: false,
        errors: Object.freeze(['recovery_review_read_failed']),
      });
    }
  }

  let headRows;
  let taskRows;
  let attemptRows;
  let effectRows;
  let auditRows;
  let countRows;
  try {
    if (!Array.isArray(batch) || batch.length !== 6) throw new Error('invalid_batch');
    [headRows, taskRows, attemptRows, effectRows, auditRows, countRows] =
      batch.map(rowsFrom);
  } catch {
    return Object.freeze({
      status: 'unavailable', valid: false, readOnly: true, blocked: true,
      manualReviewRequired: true, historyConsistent: false,
      executionStarted: false, sideEffects: false,
      errors: Object.freeze(['recovery_review_snapshot_invalid']),
    });
  }

  if (headRows.length !== 1 || taskRows.length > 1 || countRows.length !== 1
    || !isRecord(countRows[0])
    || !Number.isSafeInteger(countRows[0].total_records)
    || countRows[0].total_records < 0) {
    return Object.freeze({
      status: 'unavailable', valid: false, readOnly: true, blocked: true,
      manualReviewRequired: true, historyConsistent: false,
      executionStarted: false, sideEffects: false,
      errors: Object.freeze(['recovery_review_snapshot_cardinality_invalid']),
    });
  }
  if (taskRows.length === 0) {
    return Object.freeze({
      status: 'not_found', valid: false, readOnly: true, blocked: true,
      manualReviewRequired: true, historyConsistent: false,
      executionStarted: false, sideEffects: false,
      errors: Object.freeze(['recovery_review_task_not_found']),
    });
  }

  const task = taskRows[0];
  if (!isRecord(task) || task.task_id !== taskId) {
    return Object.freeze({
      status: 'unavailable', valid: false, readOnly: true, blocked: true,
      manualReviewRequired: true, historyConsistent: false,
      executionStarted: false, sideEffects: false,
      errors: Object.freeze(['recovery_review_task_row_invalid']),
    });
  }

  const totalRecords = countRows[0].total_records;
  if (totalRecords > maxAuditRecords || auditRows.length > maxAuditRecords) {
    return Object.freeze({
      status: 'unavailable', valid: false, readOnly: true, blocked: true,
      manualReviewRequired: true, historyConsistent: false,
      executionStarted: false, sideEffects: false,
      task: Object.freeze({
        taskId, state: task.state, recoveryStatus: task.recovery_status,
      }),
      errors: Object.freeze(['audit_snapshot_limit_exceeded']),
    });
  }
  if (auditRows.length !== totalRecords) {
    return Object.freeze({
      status: 'unavailable', valid: false, readOnly: true, blocked: true,
      manualReviewRequired: true, historyConsistent: false,
      executionStarted: false, sideEffects: false,
      task: Object.freeze({
        taskId, state: task.state, recoveryStatus: task.recovery_status,
      }),
      errors: Object.freeze(['audit_snapshot_incomplete']),
    });
  }

  const headRow = headRows[0];
  const head = Object.freeze({
    head_hash: headRow.head_hash ?? null,
    version: headRow.version,
  });
  const auditRecords = orderAuditRecords(auditRows.map(mapAuditRow));
  const auditIntegrity = inspectAuditSnapshot(auditRecords, head);
  const errors = [...auditIntegrity.errors];

  if (task.state !== 'BLOCKED' || task.recovery_status !== 'REVIEW_REQUIRED') {
    errors.push('recovery_review_task_not_blocked_for_review');
  }
  if (!Array.isArray(attemptRows) || attemptRows.length === 0) {
    errors.push('recovery_review_attempt_missing');
  }
  if (!Array.isArray(effectRows)) errors.push('recovery_review_effect_rows_invalid');

  const attempts = Array.isArray(attemptRows) ? attemptRows : [];
  const effects = Array.isArray(effectRows) ? effectRows : [];
  const latestAttempt = attempts[0] ?? null;
  if (!isRecord(latestAttempt)
    || latestAttempt.task_id !== taskId
    || latestAttempt.state !== 'REVIEW_REQUIRED'
    || !['review_effects_present', 'review_ambiguous'].includes(latestAttempt.recovery_classification)) {
    errors.push('recovery_review_latest_attempt_inconsistent');
  }
  if (isRecord(latestAttempt)) {
    const maxFence = attempts.reduce((max, item) =>
      isRecord(item) && Number.isSafeInteger(item.fencing_token)
        ? Math.max(max, item.fencing_token) : max, 0);
    if (latestAttempt.fencing_token !== maxFence) {
      errors.push('recovery_review_latest_fencing_token_inconsistent');
    }
  }

  const taskAudit = auditRecords.filter((record) => record.taskId === taskId);
  const effectAudit = taskAudit.filter((record) => EFFECT_EVENTS.has(record.event));
  const reconciliationAudit = taskAudit.filter((record) => record.event === 'EFFECT.OWNER_RECONCILED');
  const independentReviewAudit = taskAudit.filter((record) => record.event === 'EFFECT.INDEPENDENTLY_REVIEWED');
  const reconciliationSequence = new Map();
  const publicEffects = [];
  const seenAuditEffectEvents = new Set();

  for (const effect of effects) {
    if (!isRecord(effect)
      || typeof effect.effect_key !== 'string'
      || effect.task_id !== taskId
      || typeof effect.attempt_id !== 'string'
      || !Number.isSafeInteger(effect.fencing_token)
      || !['RESERVED', 'COMMITTED', 'UNKNOWN'].includes(effect.state)
      || typeof effect.reserved_at !== 'string'
      || (effect.state === 'RESERVED' ? effect.resolved_at !== null
        : typeof effect.resolved_at !== 'string' || effect.resolved_at < effect.reserved_at)) {
      errors.push('recovery_review_effect_row_invalid');
      continue;
    }

    const matches = (eventName) => effectAudit.filter((record) =>
      record.event === eventName
      && record.attemptId === effect.attempt_id
      && record.fencingToken === effect.fencing_token
      && record.effectKey === effect.effect_key);
    const reserved = matches('EFFECT.RESERVED');
    const committed = matches('EFFECT.COMMITTED');
    const unknown = matches('EFFECT.UNKNOWN');

    if (reserved.length !== 1
      || reserved[0]?.occurredAt !== effect.reserved_at
      || reserved[0]?.decision !== 'RESERVED'
      || reserved[0]?.reasonCode !== 'effect_reserved') {
      errors.push('recovery_review_effect_reservation_audit_mismatch');
    }
    const expectedTerminal = effect.state === 'COMMITTED' ? committed
      : effect.state === 'UNKNOWN' ? unknown : [];
    if (expectedTerminal.length !== (effect.state === 'RESERVED' ? 0 : 1)
      || (effect.state === 'COMMITTED' && unknown.length !== 0)
      || (effect.state === 'UNKNOWN' && committed.length !== 0)
      || (effect.state === 'RESERVED' && (committed.length !== 0 || unknown.length !== 0))
      || (expectedTerminal[0]?.occurredAt !== undefined
        && expectedTerminal[0].occurredAt !== effect.resolved_at)
      || (effect.state === 'COMMITTED'
        && (expectedTerminal[0]?.decision !== 'COMMITTED'
          || expectedTerminal[0]?.reasonCode !== 'effect_committed'))
      || (effect.state === 'UNKNOWN'
        && (expectedTerminal[0]?.decision !== 'UNKNOWN'
          || expectedTerminal[0]?.reasonCode !== 'effect_unknown'))) {
      errors.push('recovery_review_effect_resolution_audit_mismatch');
    }

    for (const record of [...reserved, ...committed, ...unknown]) {
      seenAuditEffectEvents.add(record.eventId);
    }
    const effectReconciliations = reconciliationAudit.filter((record) =>
      record.taskId === taskId
      && record.attemptId === effect.attempt_id
      && record.fencingToken === effect.fencing_token
      && record.effectKey === effect.effect_key);
    const latestOwnerReconciliation = effectReconciliations.at(-1) ?? null;
    const effectIndependentReviews = independentReviewAudit.filter((record) =>
      record.taskId === taskId
      && record.attemptId === effect.attempt_id
      && record.fencingToken === effect.fencing_token
      && record.effectKey === effect.effect_key);
    const latestIndependentReview = latestOwnerReconciliation
      ? effectIndependentReviews.find((record) => record.targetEventId === latestOwnerReconciliation.eventId) ?? null
      : null;
    publicEffects.push(Object.freeze({
      effectKeyHash: await hashEffectKey(effect.effect_key, cryptoApi),
      state: effect.state,
      attemptId: effect.attempt_id,
      fencingToken: effect.fencing_token,
      reservedAt: effect.reserved_at,
      resolvedAt: effect.resolved_at,
      ownerReconciliation: Object.freeze({
        count: effectReconciliations.length,
        latest: latestOwnerReconciliation ? Object.freeze({
          eventId: latestOwnerReconciliation.eventId,
          decision: latestOwnerReconciliation.decision,
          occurredAt: latestOwnerReconciliation.occurredAt,
          evidenceKind: latestOwnerReconciliation.evidenceKind,
          evidenceHash: latestOwnerReconciliation.evidenceHash,
          reconciliationNo: latestOwnerReconciliation.reconciliationNo,
          recordHash: latestOwnerReconciliation.recordHash,
        }) : null,
      }),
      independentReview: Object.freeze({
        count: effectIndependentReviews.length,
        latest: latestIndependentReview ? Object.freeze({
          eventId: latestIndependentReview.eventId,
          targetEventId: latestIndependentReview.targetEventId,
          decision: latestIndependentReview.decision,
          occurredAt: latestIndependentReview.occurredAt,
          evidenceKind: latestIndependentReview.evidenceKind,
          evidenceHash: latestIndependentReview.evidenceHash,
          targetRecordHash: latestIndependentReview.targetRecordHash,
          recordHash: latestIndependentReview.recordHash,
        }) : null,
      }),
      audit: Object.freeze({
        reserved: reserved[0] ? publicAuditEvent(reserved[0]) : null,
        resolved: expectedTerminal[0] ? publicAuditEvent(expectedTerminal[0]) : null,
      }),
    }));
  }

  for (const record of effectAudit) {
    if (!seenAuditEffectEvents.has(record.eventId)) {
      errors.push('recovery_review_orphan_effect_audit_event');
    }
  }

  for (const record of reconciliationAudit) {
    const effect = effects.find((item) => isRecord(item)
      && item.effect_key === record.effectKey
      && item.task_id === record.taskId
      && item.attempt_id === record.attemptId
      && item.fencing_token === record.fencingToken);
    if (!effect || !['APPLIED', 'NOT_APPLIED', 'UNRESOLVED'].includes(record.decision)
      || !Number.isSafeInteger(record.reconciliationNo) || record.reconciliationNo < 1
      || (effect.state === 'COMMITTED' && record.decision !== 'APPLIED')) {
      errors.push('recovery_review_owner_reconciliation_mismatch');
      continue;
    }
    const key = [record.taskId, record.attemptId, record.effectKey].join('|');
    const expectedNo = reconciliationSequence.get(key) ?? 1;
    if (record.reconciliationNo !== expectedNo) {
      errors.push('recovery_review_owner_reconciliation_sequence_mismatch');
    }
    reconciliationSequence.set(key, Math.max(expectedNo, record.reconciliationNo + 1));
  }

  const reviewedOwnerEventIds = new Set();
  for (const record of independentReviewAudit) {
    const ownerEvent = reconciliationAudit.find((item) => item.eventId === record.targetEventId);
    const effect = effects.find((item) => isRecord(item)
      && item.effect_key === record.effectKey
      && item.task_id === record.taskId
      && item.attempt_id === record.attemptId
      && item.fencing_token === record.fencingToken);
    if (!ownerEvent || !effect
      || record.protocol !== 'WLF-AUDIT/1.4'
      || record.actor !== 'reviewer'
      || !['CONFIRMED', 'CHALLENGED'].includes(record.decision)
      || ownerEvent.recordHash !== record.targetRecordHash
      || ownerEvent.ownerPrincipalHash !== record.ownerPrincipalHash
      || record.reviewerPrincipalHash === record.ownerPrincipalHash
      || ownerEvent.taskId !== record.taskId
      || ownerEvent.attemptId !== record.attemptId
      || ownerEvent.fencingToken !== record.fencingToken
      || ownerEvent.effectKey !== record.effectKey
      || Date.parse(record.occurredAt) < Date.parse(ownerEvent.occurredAt)
      || !HASH_PATTERN.test(String(record.reviewerPrincipalHash))
      || !HASH_PATTERN.test(String(record.targetRecordHash))
      || !HASH_PATTERN.test(String(record.evidenceHash))
      || !['PROVIDER_CONFIRMATION', 'INTERNAL_TRACE', 'MANUAL_REVIEW'].includes(record.evidenceKind)
      || reviewedOwnerEventIds.has(record.targetEventId)) {
      errors.push('recovery_review_independent_reviewer_attestation_mismatch');
      continue;
    }
    reviewedOwnerEventIds.add(record.targetEventId);
  }

  const effectCounts = Object.freeze({
    total: effects.length,
    reserved: effects.filter((effect) => effect?.state === 'RESERVED').length,
    committed: effects.filter((effect) => effect?.state === 'COMMITTED').length,
    unknown: effects.filter((effect) => effect?.state === 'UNKNOWN').length,
  });
  const historyConsistent = errors.length === 0;
  const latestDecisions = publicEffects.map((effect) => effect.ownerReconciliation.latest?.decision ?? null);
  const awaitingOwnerDecisionCount = latestDecisions.filter((decision) => decision === null).length;
  const appliedCount = latestDecisions.filter((decision) => decision === 'APPLIED').length;
  const notAppliedCount = latestDecisions.filter((decision) => decision === 'NOT_APPLIED').length;
  const unresolvedCount = latestDecisions.filter((decision) => decision === 'UNRESOLVED').length;
  const reconciledCount = latestDecisions.length - awaitingOwnerDecisionCount;
  const allEffectsHaveOwnerDecision = publicEffects.length > 0 && awaitingOwnerDecisionCount === 0;
  const allLatestNotApplied = allEffectsHaveOwnerDecision
    && notAppliedCount === publicEffects.length;
  let readinessStatus = 'OWNER_RECONCILIATION_INCOMPLETE';
  if (!historyConsistent) readinessStatus = 'AUDIT_INCONSISTENT';
  else if (publicEffects.length === 0) readinessStatus = 'NO_EFFECT_RECORDS';
  else if (appliedCount > 0 || effectCounts.committed > 0) readinessStatus = 'EFFECT_APPLIED';
  else if (awaitingOwnerDecisionCount > 0) readinessStatus = 'OWNER_RECONCILIATION_INCOMPLETE';
  else if (unresolvedCount > 0) readinessStatus = 'OWNER_REVIEW_UNRESOLVED';
  else if (allLatestNotApplied) readinessStatus = 'OWNER_ATTESTED_NOT_APPLIED_TECHNICAL_LEDGER_UNRESOLVED';
  const effectReconciliation = Object.freeze({
    status: readinessStatus,
    effectCount: publicEffects.length,
    reconciledCount,
    awaitingOwnerDecisionCount,
    appliedCount,
    notAppliedCount,
    unresolvedCount,
    allEffectsHaveOwnerDecision,
    allLatestNotApplied,
    blocked: true,
    manualReviewRequired: true,
    requeueEligible: false,
    executionStarted: false,
    sideEffects: false,
    reasonCode: 'owner_attestation_does_not_resolve_technical_effect_ledger',
  });
  const latestIndependentDecisions = publicEffects.map((effect) =>
    effect.ownerReconciliation.latest
      ? effect.independentReview.latest?.decision ?? null
      : null);
  const awaitingIndependentReviewCount = latestIndependentDecisions.filter((decision) => decision === null).length;
  const independentConfirmedCount = latestIndependentDecisions.filter((decision) => decision === 'CONFIRMED').length;
  const independentChallengedCount = latestIndependentDecisions.filter((decision) => decision === 'CHALLENGED').length;
  const allLatestOwnerAttestationsReviewed = publicEffects.length > 0
    && awaitingIndependentReviewCount === 0
    && publicEffects.every((effect) => effect.ownerReconciliation.latest !== null);
  let independentReviewStatus = 'INDEPENDENT_REVIEW_INCOMPLETE';
  if (!historyConsistent) independentReviewStatus = 'AUDIT_INCONSISTENT';
  else if (publicEffects.length === 0) independentReviewStatus = 'NO_EFFECT_RECORDS';
  else if (independentChallengedCount > 0) independentReviewStatus = 'INDEPENDENT_REVIEW_CHALLENGED';
  else if (allLatestOwnerAttestationsReviewed
    && independentConfirmedCount === publicEffects.length) {
    independentReviewStatus = 'INDEPENDENT_REVIEW_CONFIRMED_OWNER_ATTESTATIONS_ONLY';
  }
  const effectIndependentReview = Object.freeze({
    status: independentReviewStatus,
    effectCount: publicEffects.length,
    reviewedCount: independentConfirmedCount + independentChallengedCount,
    awaitingIndependentReviewCount,
    confirmedCount: independentConfirmedCount,
    challengedCount: independentChallengedCount,
    allLatestOwnerAttestationsReviewed,
    blocked: true,
    manualReviewRequired: true,
    requeueEligible: false,
    executionStarted: false,
    sideEffects: false,
    reasonCode: 'independent_review_does_not_resolve_technical_effect_ledger',
  });
  const taskEvents = Object.freeze(taskAudit.map(publicAuditEvent));
  const attemptSummary = Object.freeze(attempts.filter(isRecord).map((attempt) =>
    Object.freeze({
      attemptId: attempt.attempt_id,
      state: attempt.state,
      fencingToken: attempt.fencing_token,
      recoveryClassification: attempt.recovery_classification,
      claimedAt: attempt.claimed_at,
      finishedAt: attempt.finished_at,
    })));

  return Object.freeze({
    status: historyConsistent ? 'valid' : 'inconsistent',
    valid: historyConsistent,
    readOnly: true,
    blocked: true,
    manualReviewRequired: true,
    historyConsistent,
    executionStarted: false,
    sideEffects: false,
    task: Object.freeze({
      taskId,
      state: task.state,
      recoveryStatus: task.recovery_status,
    }),
    latestAttempt: latestAttempt && isRecord(latestAttempt)
      ? Object.freeze({
        attemptId: latestAttempt.attempt_id,
        state: latestAttempt.state,
        fencingToken: latestAttempt.fencing_token,
        recoveryClassification: latestAttempt.recovery_classification,
        claimedAt: latestAttempt.claimed_at,
        finishedAt: latestAttempt.finished_at,
      })
      : null,
    attempts: Object.freeze(attemptSummary),
    effects: Object.freeze(publicEffects),
    effectCounts,
    effectReconciliation,
    effectIndependentReview,
    audit: Object.freeze({
      chainValid: auditIntegrity.valid,
      headHashMatches: auditIntegrity.headHashMatches,
      recordCount: auditIntegrity.recordCount,
      headVersion: auditIntegrity.headVersion,
      taskEventCount: taskEvents.length,
      taskEvents,
      reconciliationCount: reconciliationAudit.length,
      reconciliations: Object.freeze(reconciliationAudit.map(publicAuditEvent)),
      independentReviewCount: independentReviewAudit.length,
      independentReviews: Object.freeze(independentReviewAudit.map(publicAuditEvent)),
    }),
    errors: Object.freeze([...new Set(errors)]),
  });
}
