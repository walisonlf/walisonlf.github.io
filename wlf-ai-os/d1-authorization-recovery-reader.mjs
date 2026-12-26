import { inspectD1RecoveryReviewDossier } from './d1-recovery-review-reader.mjs';
import { inspectD1HumanAuthorizationLedger } from './d1-human-authorization-ledger.mjs';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const AUTHORIZATION_EVENTS = Object.freeze({
  ISSUED: 'AUTHORIZATION.GRANT_ISSUED',
  CONSUMED: 'AUTHORIZATION.GRANT_CONSUMED',
  REVOKED: 'AUTHORIZATION.GRANT_REVOKED',
});

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function blocked(status, reasonCode, extra = {}) {
  return Object.freeze({
    status,
    reasonCode,
    valid: false,
    readOnly: true,
    blocked: true,
    manualReviewRequired: true,
    executionPermitted: false,
    requeueEligible: false,
    executionStarted: false,
    sideEffects: false,
    automaticRetry: false,
    ...extra,
  });
}

function classifyAuthorization(issue, terminal, effect, nowMs) {
  const owner = effect?.ownerReconciliation?.latest ?? null;
  const review = effect?.independentReview?.latest ?? null;
  const subjectIsCurrent = Boolean(
    effect
    && effect.attemptId === issue.attemptId
    && effect.fencingToken === issue.fencingToken
    && effect.effectKeyHash === issue.effectKeyHash
    && owner
    && owner.eventId === issue.ownerEventId
    && owner.recordHash === issue.ownerRecordHash
    && owner.decision === 'NOT_APPLIED'
    && review
    && review.eventId === issue.reviewEventId
    && review.recordHash === issue.reviewRecordHash
    && review.decision === 'CONFIRMED'
    && review.evidenceHash === issue.authorizationEvidenceHash
    && effect.state !== 'COMMITTED',
  );

  let status;
  if (terminal?.event === AUTHORIZATION_EVENTS.REVOKED) status = 'REVOKED';
  else if (terminal?.event === AUTHORIZATION_EVENTS.CONSUMED) status = 'CONSUMED';
  else if (!subjectIsCurrent) status = 'SUPERSEDED';
  else if (nowMs >= issue.expiresAtMs) status = 'EXPIRED';
  else status = 'ACTIVE_NON_EXECUTABLE';

  return Object.freeze({
    grantId: issue.grantId,
    status,
    issuedAtMs: issue.issuedAtMs,
    expiresAtMs: issue.expiresAtMs,
    issueEventId: issue.eventId,
    issueRecordHash: issue.recordHash,
    terminalEvent: terminal?.event ?? null,
    terminalEventId: terminal?.eventId ?? null,
    terminalAtMs: terminal?.occurredAtMs ?? null,
    subjectIsCurrent,
    technicalEffectState: effect?.state ?? null,
    executionPermitted: false,
    requeueEligible: false,
    sideEffects: false,
    automaticRetry: false,
  });
}

/**
 * Builds a read-only authorization projection on top of two independently
 * verified snapshots: WLF-AUDIT recovery evidence and WLF-AUTH grants.
 *
 * A consumed grant is only a consumed authorization record. This projection
 * never turns it into execution or requeue permission.
 *
 * @param {object} db Cloudflare D1 binding.
 * @param {{taskId: string, now?: Date, maxAuditRecords?: number, maxAuthorizationEvents?: number, cryptoApi?: Crypto}} options
 * @returns {Promise<Record<string, any>>} Sanitized read-only authorization dossier.
 */
export async function inspectD1AuthorizationRecoveryDossier(db, {
  taskId,
  now = new Date(),
  maxAuditRecords = 5000,
  maxAuthorizationEvents = 10_000,
  cryptoApi = globalThis.crypto,
} = {}) {
  if (!isRecord(db) || typeof db.prepare !== 'function' || typeof db.batch !== 'function') {
    throw new TypeError('invalid_d1_binding');
  }
  if (!UUID_PATTERN.test(String(taskId))) throw new TypeError('invalid_task_id');
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
    throw new TypeError('invalid_server_clock');
  }

  // D1 batches are individually transactional. Serialize the two independent
  // snapshots so adapters backed by one SQLite connection cannot overlap
  // transactions; each reader still verifies its complete chain and head.
  const recovery = await inspectD1RecoveryReviewDossier(db, {
    taskId,
    maxAuditRecords,
    cryptoApi,
  });
  const ledger = await inspectD1HumanAuthorizationLedger(db, {
    maxEvents: maxAuthorizationEvents,
    cryptoApi,
  });

  if (!recovery?.valid) {
    return blocked('RECOVERY_EVIDENCE_UNAVAILABLE',
      'recovery_dossier_not_verified', {
        recoveryStatus: recovery?.status ?? 'unavailable',
        authorizationLedgerStatus: ledger?.status ?? 'unavailable',
        errors: Object.freeze([
          ...(Array.isArray(recovery?.errors) ? recovery.errors : ['recovery_dossier_invalid']),
        ]),
      });
  }
  if (!ledger?.valid) {
    return blocked('AUTHORIZATION_LEDGER_UNVERIFIED',
      'authorization_event_chain_not_verified', {
        recoveryStatus: recovery.status,
        authorizationLedgerStatus: ledger?.status ?? 'unavailable',
        errors: Object.freeze([
          ...(Array.isArray(ledger?.errors) ? ledger.errors : ['authorization_ledger_invalid']),
        ]),
      });
  }

  const taskEvents = ledger.events.filter((event) => event.taskId === taskId);
  const issuedEvents = taskEvents.filter((event) => event.event === AUTHORIZATION_EVENTS.ISSUED);
  const terminalByGrant = new Map();
  for (const event of taskEvents) {
    if (event.event === AUTHORIZATION_EVENTS.CONSUMED
      || event.event === AUTHORIZATION_EVENTS.REVOKED) {
      terminalByGrant.set(event.grantId, event);
    }
  }

  const seenGrantIds = new Set();
  let orphanAuthorizationCount = 0;
  const authorizations = recovery.effects.map((effect) => {
    const effectIssues = issuedEvents
      .filter((issue) => issue.attemptId === effect.attemptId
        && issue.fencingToken === effect.fencingToken
        && issue.effectKeyHash === effect.effectKeyHash)
      .sort((left, right) => left.sequenceNo - right.sequenceNo);

    const history = effectIssues.map((issue) => {
      seenGrantIds.add(issue.grantId);
      return classifyAuthorization(
        issue,
        terminalByGrant.get(issue.grantId),
        effect,
        now.getTime(),
      );
    });
    const latest = history.at(-1) ?? Object.freeze({
      grantId: null,
      status: 'MISSING',
      issuedAtMs: null,
      expiresAtMs: null,
      issueEventId: null,
      issueRecordHash: null,
      terminalEvent: null,
      terminalEventId: null,
      terminalAtMs: null,
      subjectIsCurrent: false,
      technicalEffectState: effect.state,
      executionPermitted: false,
      requeueEligible: false,
      sideEffects: false,
      automaticRetry: false,
    });

    return Object.freeze({
      effectKeyHash: effect.effectKeyHash,
      attemptId: effect.attemptId,
      fencingToken: effect.fencingToken,
      technicalEffectState: effect.state,
      ownerDecision: effect.ownerReconciliation.latest?.decision ?? null,
      independentReviewDecision: effect.independentReview.latest?.decision ?? null,
      authorization: latest,
      history: Object.freeze(history),
    });
  });

  orphanAuthorizationCount = issuedEvents.filter((issue) => !seenGrantIds.has(issue.grantId)).length;
  const counts = {
    missing: authorizations.filter((item) => item.authorization.status === 'MISSING').length,
    activeNonExecutable: authorizations.filter((item) =>
      item.authorization.status === 'ACTIVE_NON_EXECUTABLE').length,
    expired: authorizations.filter((item) => item.authorization.status === 'EXPIRED').length,
    consumed: authorizations.filter((item) => item.authorization.status === 'CONSUMED').length,
    revoked: authorizations.filter((item) => item.authorization.status === 'REVOKED').length,
    superseded: authorizations.filter((item) => item.authorization.status === 'SUPERSEDED').length,
    orphaned: orphanAuthorizationCount,
  };

  let status = 'AUTHORIZATION_STATUS_VERIFIED';
  let reasonCode = 'authorization_projection_read_only';
  if (orphanAuthorizationCount > 0) {
    status = 'AUTHORIZATION_SUBJECT_ORPHANED';
    reasonCode = 'authorization_event_has_no_matching_recovery_effect';
  } else if (counts.activeNonExecutable > 0) {
    status = 'HUMAN_AUTHORIZATION_ACTIVE_NON_EXECUTABLE';
    reasonCode = 'persisted_authorization_does_not_permit_execution';
  } else if (counts.superseded > 0) {
    status = 'HUMAN_AUTHORIZATION_SUPERSEDED';
    reasonCode = 'grant_subject_no_longer_matches_latest_recovery_evidence';
  } else if (counts.expired > 0) {
    status = 'HUMAN_AUTHORIZATION_EXPIRED';
    reasonCode = 'authorization_expired_without_execution';
  } else if (counts.consumed > 0) {
    status = 'HUMAN_AUTHORIZATION_CONSUMED';
    reasonCode = 'authorization_consumption_is_not_execution';
  } else if (counts.revoked > 0) {
    status = 'HUMAN_AUTHORIZATION_REVOKED';
    reasonCode = 'authorization_revoked';
  } else if (counts.missing === authorizations.length) {
    status = 'NO_HUMAN_AUTHORIZATION';
    reasonCode = 'human_authorization_not_recorded';
  }

  return Object.freeze({
    status,
    reasonCode,
    valid: orphanAuthorizationCount === 0,
    readOnly: true,
    blocked: true,
    manualReviewRequired: true,
    snapshotConsistency: 'sequential_independent_snapshots',
    crossLedgerAtomic: false,
    freshReviewRequiredBeforeHumanDecision: true,
    task: recovery.task,
    recoveryStatus: recovery.status,
    recoveryEvidence: Object.freeze({
      historyConsistent: recovery.historyConsistent,
      effectReconciliationStatus: recovery.effectReconciliation.status,
      independentReviewStatus: recovery.effectIndependentReview.status,
      technicalEffectCount: recovery.effects.length,
    }),
    authorizationLedger: Object.freeze({
      status: ledger.status,
      valid: true,
      eventCount: ledger.eventCount,
      headVersion: ledger.head.version,
      headHashMatches: true,
      taskEventCount: taskEvents.length,
    }),
    counts: Object.freeze(counts),
    authorizations: Object.freeze(authorizations),
    errors: Object.freeze(orphanAuthorizationCount > 0
      ? ['authorization_event_has_no_matching_recovery_effect'] : []),
    executionPermitted: false,
    requeueEligible: false,
    executionStarted: false,
    sideEffects: false,
    automaticRetry: false,
  });
}
