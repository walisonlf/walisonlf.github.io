const HASH_PATTERN = /^[a-f0-9]{64}$/i;
const DECISIONS = new Set(['APPLIED', 'NOT_APPLIED', 'UNRESOLVED']);
const LEDGER_STATES = new Set(['RESERVED', 'COMMITTED', 'UNKNOWN']);

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function blocked(status, details = {}) {
  return Object.freeze({
    status,
    verifiedEvidenceCount: details.verifiedEvidenceCount ?? 0,
    missingEvidenceCount: details.missingEvidenceCount ?? 0,
    rejectedEvidenceCount: details.rejectedEvidenceCount ?? 0,
    effectCount: details.effectCount ?? 0,
    blocked: true,
    manualReviewRequired: true,
    ownerAuthorizationRequired: true,
    requeueEligible: false,
    executionStarted: false,
    sideEffects: false,
    automaticRetry: false,
    reasonCode: details.reasonCode ?? 'recovery_evidence_gate_fail_closed',
  });
}

/**
 * Evaluates independently verifiable evidence for a recovery dossier.
 *
 * verifyEvidence is an injected trust boundary. It must independently verify the
 * source evidence and return the exact subject binding supplied to it. This
 * function never mutates D1, the queue, task, attempt, effect ledger or audit.
 *
 * @param {object} input
 * @param {object} input.dossier A result from inspectD1RecoveryReviewDossier.
 * @param {Array<object>} input.evidence Evidence entries keyed by effectKeyHash.
 * @param {(evidence: object, subject: object) => Promise<object>} input.verifyEvidence Independent evidence verifier.
 */
export async function evaluateRecoveryEvidenceGate({
  dossier,
  evidence = [],
  verifyEvidence,
} = {}) {
  if (!isRecord(dossier) || !Array.isArray(dossier.effects)
    || !Array.isArray(evidence) || typeof verifyEvidence !== 'function') {
    return blocked('INVALID_GATE_INPUT', { reasonCode: 'invalid_recovery_evidence_gate_input' });
  }
  if (dossier.valid !== true || dossier.audit?.chainValid !== true
    || dossier.audit?.headHashMatches !== true) {
    return blocked('AUDIT_INCONSISTENT', {
      effectCount: dossier.effects.length,
      reasonCode: 'recovery_dossier_or_audit_chain_invalid',
    });
  }
  if (dossier.blocked !== true || dossier.manualReviewRequired !== true
    || dossier.effectReconciliation?.requeueEligible !== false) {
    return blocked('DOSSIER_NOT_FAIL_CLOSED', {
      effectCount: dossier.effects.length,
      reasonCode: 'recovery_dossier_missing_fail_closed_invariants',
    });
  }
  if (dossier.effects.length === 0) {
    return blocked('NO_EFFECT_RECORDS', { reasonCode: 'no_effect_records_to_verify' });
  }

  // Reject evidence that does not map to exactly one dossier effect. Orphan
  // evidence must not be silently ignored while the remaining effects pass.
  for (const item of evidence) {
    if (!isRecord(item)) {
      return blocked('EVIDENCE_NOT_VERIFIED', {
        effectCount: dossier.effects.length, rejectedEvidenceCount: 1,
        reasonCode: 'malformed_or_unmatched_evidence_record',
      });
    }
    const matchingEffects = dossier.effects.filter((effect) => isRecord(effect)
      && item.effectKeyHash === effect.effectKeyHash
      && item.attemptId === effect.attemptId
      && item.fencingToken === effect.fencingToken);
    if (matchingEffects.length !== 1) {
      return blocked('EVIDENCE_NOT_VERIFIED', {
        effectCount: dossier.effects.length, rejectedEvidenceCount: 1,
        reasonCode: 'evidence_does_not_map_to_exactly_one_effect',
      });
    }
  }

  const seen = new Set();
  const outcomes = [];
  for (const effect of dossier.effects) {
    if (!isRecord(effect) || !HASH_PATTERN.test(String(effect.effectKeyHash))
      || !Number.isSafeInteger(effect.fencingToken) || effect.fencingToken < 1
      || typeof effect.attemptId !== 'string' || !LEDGER_STATES.has(effect.state)) {
      return blocked('INVALID_EFFECT_RECORD', {
        effectCount: dossier.effects.length,
        reasonCode: 'invalid_effect_identity_or_ledger_state',
      });
    }
    const key = [effect.effectKeyHash, effect.attemptId, effect.fencingToken].join(':');
    if (seen.has(key)) {
      return blocked('DUPLICATE_EFFECT_RECORD', {
        effectCount: dossier.effects.length,
        reasonCode: 'duplicate_effect_identity',
      });
    }
    seen.add(key);
    const matches = evidence.filter((item) => isRecord(item)
      && item.effectKeyHash === effect.effectKeyHash
      && item.attemptId === effect.attemptId
      && item.fencingToken === effect.fencingToken);
    if (matches.length !== 1) {
      outcomes.push({ status: 'MISSING_OR_DUPLICATE_EVIDENCE' });
      continue;
    }
    const item = matches[0];
    const ownerAttestation = effect.ownerReconciliation?.latest;
    const independentReview = effect.independentReview?.latest;
    if (!HASH_PATTERN.test(String(item.evidenceHash))
      || item.decision !== 'NOT_APPLIED'
      || !DECISIONS.has(item.decision)
      || ownerAttestation?.decision !== 'NOT_APPLIED'
      || ownerAttestation.evidenceHash !== item.ownerAttestationHash
      || !ownerAttestation.eventId
      || !HASH_PATTERN.test(String(ownerAttestation.recordHash))
      || independentReview?.decision !== 'CONFIRMED'
      || independentReview.targetEventId !== ownerAttestation.eventId
      || independentReview.targetRecordHash !== ownerAttestation.recordHash
      || !independentReview.eventId
      || !HASH_PATTERN.test(String(independentReview.recordHash))
      || item.independentReviewEventId !== independentReview.eventId
      || item.independentReviewRecordHash !== independentReview.recordHash) {
      outcomes.push({ status: 'EVIDENCE_OR_INDEPENDENT_REVIEW_MISMATCH' });
      continue;
    }
    const subject = Object.freeze({
      taskId: dossier.task?.taskId ?? dossier.taskId ?? null,
      attemptId: effect.attemptId,
      fencingToken: effect.fencingToken,
      effectKeyHash: effect.effectKeyHash,
      ownerAttestationEventId: ownerAttestation.eventId,
      ownerAttestationRecordHash: ownerAttestation.recordHash,
      independentReviewEventId: independentReview.eventId,
      independentReviewRecordHash: independentReview.recordHash,
      decision: 'NOT_APPLIED',
      evidenceHash: item.evidenceHash,
    });
    let verification;
    try {
      verification = await verifyEvidence(item, subject);
    } catch {
      outcomes.push({ status: 'VERIFIER_ERROR' });
      continue;
    }
    const subjectMatches = isRecord(verification?.subject)
      && Object.keys(verification.subject).length === Object.keys(subject).length
      && Object.keys(subject).every((field) => verification.subject[field] === subject[field]);
    if (verification?.verified !== true || !subjectMatches) {
      outcomes.push({ status: 'EVIDENCE_NOT_VERIFIED' });
      continue;
    }
    outcomes.push({ status: 'VERIFIED', ledgerState: effect.state });
  }

  const verifiedEvidenceCount = outcomes.filter((item) => item.status === 'VERIFIED').length;
  const missingEvidenceCount = outcomes.filter((item) => item.status === 'MISSING_OR_DUPLICATE_EVIDENCE').length;
  const rejectedEvidenceCount = outcomes.length - verifiedEvidenceCount - missingEvidenceCount;
  if (missingEvidenceCount > 0) {
    return blocked('EVIDENCE_INCOMPLETE', {
      verifiedEvidenceCount, missingEvidenceCount, rejectedEvidenceCount,
      effectCount: dossier.effects.length, reasonCode: 'independent_evidence_missing_or_duplicated',
    });
  }
  if (rejectedEvidenceCount > 0) {
    return blocked('EVIDENCE_NOT_VERIFIED', {
      verifiedEvidenceCount, missingEvidenceCount, rejectedEvidenceCount,
      effectCount: dossier.effects.length, reasonCode: 'independent_evidence_verification_failed',
    });
  }

  const applied = dossier.effects.some((effect) => effect.state === 'COMMITTED');
  if (applied) {
    return blocked('EFFECT_APPLIED', {
      verifiedEvidenceCount, effectCount: dossier.effects.length,
      reasonCode: 'technical_effect_ledger_records_committed_effect',
    });
  }
  const unresolved = dossier.effects.some((effect) => effect.state === 'RESERVED' || effect.state === 'UNKNOWN');
  if (unresolved) {
    return blocked('TECHNICAL_LEDGER_UNRESOLVED', {
      verifiedEvidenceCount, effectCount: dossier.effects.length,
      reasonCode: 'independent_evidence_does_not_mutate_technical_effect_ledger',
    });
  }
  return blocked('VERIFIED_AWAITING_OWNER_AUTHORIZATION', {
    verifiedEvidenceCount, effectCount: dossier.effects.length,
    reasonCode: 'evidence_verified_explicit_owner_authorization_still_required',
  });
}
