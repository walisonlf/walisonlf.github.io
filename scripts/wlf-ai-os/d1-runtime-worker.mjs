import { createD1ApprovalStorage } from '../../wlf-ai-os/d1-approval-storage.mjs';
import { createD1LeaseStorage } from '../../wlf-ai-os/d1-lease-storage.mjs';
import { createD1OwnerRecoveryStorage } from '../../wlf-ai-os/d1-owner-recovery-storage.mjs';
import { createD1OwnerEffectReconciliationStorage } from '../../wlf-ai-os/d1-owner-effect-reconciliation-storage.mjs';
import { createD1IndependentEffectReviewStorage } from '../../wlf-ai-os/d1-independent-effect-review-storage.mjs';
import { inspectD1RecoveryReviewDossier } from '../../wlf-ai-os/d1-recovery-review-reader.mjs';
import {
  TEST_OWNER_ACCESS_CONFIG,
  TEST_REVIEWER_ACCESS_CONFIG,
  createTestOwnerAccessJwt,
  createTestReviewerAccessJwt,
} from './access-jwt-fixture.mjs';
import { createD1QueueStorage } from '../../wlf-ai-os/d1-queue-storage.mjs';
import { enqueueTask } from '../../wlf-ai-os/queue.mjs';
import { inspectD1AuditSnapshot } from '../../wlf-ai-os/d1-audit-reader.mjs';
import { inspectD1NeuraleseRuntime } from '../../wlf-ai-os/d1-neuralese-runtime.mjs';
import { enqueueNeuraleseTask } from '../../wlf-ai-os/neuralese-queue.mjs';
import { handleWlfMcpRequest } from '../../wlf-ai-os/mcp-server.mjs';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}


async function runLeaseIntegrationSmoke(env) {
  const now = Date.now();
  const storage = createD1QueueStorage(env.DB);
  async function seed(suffix) {
    const queued = await enqueueTask({
      action: 'collect_public_sources',
      idempotencyKey: 'runtime:lease:' + suffix,
      payloadRef: 'wlf://test/lease/' + suffix,
    }, storage, { now });
    if (queued.state !== 'QUEUED' || typeof queued.taskId !== 'string') {
      throw new Error('lease_smoke_task_seed_failed');
    }
    return queued.taskId;
  }

  const successTaskId = await seed('success');
  const abandonedTaskId = await seed('abandoned');
  const reviewTaskId = await seed('review');
  const leases = createD1LeaseStorage(env.DB, {
    // Local synthetic runtime smoke only; never configured by the deployed Worker.
    authorizeExecution: () => ({ allowed: true, reason: 'authorized_no_execution_started', executionStarted: false }),
  });

  const successClaim = await leases.claimTask({
    taskId: successTaskId, leaseMs: 60_000, now: new Date(now + 1_000),
  });
  if (!successClaim.claimed) throw new Error('lease_smoke_success_claim_failed');

  const abandonedClaim = await leases.claimTask({
    taskId: abandonedTaskId, leaseMs: 5_000, now: new Date(now + 2_000),
  });
  if (!abandonedClaim.claimed) throw new Error('lease_smoke_abandoned_claim_failed');

  const reviewClaim = await leases.claimTask({
    taskId: reviewTaskId, leaseMs: 5_000, now: new Date(now + 3_000),
  });
  if (!reviewClaim.claimed) throw new Error('lease_smoke_review_claim_failed');

  const reviewEffectKey = 'runtime-effect-ambiguous-0001';
  const reviewEffect = await leases.reserveEffect({
    attemptId: reviewClaim.attemptId,
    fencingToken: reviewClaim.fencingToken,
    effectKey: reviewEffectKey,
    now: new Date(now + 4_000),
  });
  if (!reviewEffect.reserved) throw new Error('lease_smoke_review_effect_reservation_failed');

  const recovered = await leases.recoverExpiredAttempts({
    now: new Date(now + 8_000),
    limit: 10,
  });
  if (recovered.length !== 2) throw new Error('lease_smoke_recovery_count_mismatch');

  const abandonedAttempt = recovered.find((item) => item.taskId === abandonedTaskId);
  const reviewAttempt = recovered.find((item) => item.taskId === reviewTaskId);
  if (abandonedAttempt?.state !== 'ABANDONED'
    || abandonedAttempt.classification !== 'recoverable_no_effects') {
    throw new Error('lease_smoke_abandoned_classification_mismatch');
  }
  if (reviewAttempt?.state !== 'REVIEW_REQUIRED'
    || reviewAttempt.classification !== 'review_effects_present') {
    throw new Error('lease_smoke_review_classification_mismatch');
  }

  const abandonedReclaim = await leases.claimTask({
    taskId: abandonedTaskId, leaseMs: 5_000, now: new Date(now + 9_000),
  });
  const reviewReclaim = await leases.claimTask({
    taskId: reviewTaskId, leaseMs: 5_000, now: new Date(now + 9_001),
  });
  if (abandonedReclaim.claimed || reviewReclaim.claimed) {
    throw new Error('lease_smoke_recovery_must_not_requeue');
  }

  const ownerRecovery = createD1OwnerRecoveryStorage(env.DB, {
    ownerAccess: TEST_OWNER_ACCESS_CONFIG,
    clock: () => new Date(now + 9_002),
  });
  const ownerToken = await createTestOwnerAccessJwt({ now: new Date(now + 9_002) });
  const ownerRequeue = await ownerRecovery.requeueTask({
    taskId: abandonedTaskId,
    decision: 'APPROVE_REQUEUE',
    accessToken: ownerToken,
  });
  if (!ownerRequeue.requeued
    || ownerRequeue.priorFencingToken !== 1
    || ownerRequeue.nextFencingToken !== 2) {
    throw new Error('lease_smoke_owner_requeue_failed');
  }

  const requeuedClaim = await leases.claimTask({
    taskId: abandonedTaskId, leaseMs: 5_000, now: new Date(now + 10_000),
  });
  if (!requeuedClaim.claimed || requeuedClaim.fencingToken !== 2) {
    throw new Error('lease_smoke_fencing_token_was_not_advanced');
  }

  const nonOwnerToken = await createTestOwnerAccessJwt({
    now: new Date(now + 10_001), email: 'not-owner@example.test',
  });
  const nonOwnerDecision = await createD1OwnerRecoveryStorage(env.DB, {
    ownerAccess: TEST_OWNER_ACCESS_CONFIG,
    clock: () => new Date(now + 10_001),
  }).requeueTask({
    taskId: reviewTaskId,
    decision: 'APPROVE_REQUEUE',
    accessToken: nonOwnerToken,
  });
  if (nonOwnerDecision.requeued
    || nonOwnerDecision.reason !== 'owner_access_identity_invalid') {
    throw new Error('lease_smoke_non_owner_identity_was_accepted');
  }

  const ambiguousRequeue = await createD1OwnerRecoveryStorage(env.DB, {
    ownerAccess: TEST_OWNER_ACCESS_CONFIG,
    clock: () => new Date(now + 10_002),
  }).requeueTask({
    taskId: reviewTaskId,
    decision: 'APPROVE_REQUEUE',
    accessToken: ownerToken,
  });
  if (ambiguousRequeue.requeued
    || ambiguousRequeue.reason !== 'recovery_review_required') {
    throw new Error('lease_smoke_ambiguous_effect_was_requeued');
  }

  const reviewHeadBefore = await env.DB.prepare(
    'SELECT head_hash, version FROM wlf_ai_audit_chain_head WHERE singleton = 1'
  ).first();
  const reviewDossier = await inspectD1RecoveryReviewDossier(env.DB, {
    taskId: reviewTaskId,
  });
  const reviewHeadAfter = await env.DB.prepare(
    'SELECT head_hash, version FROM wlf_ai_audit_chain_head WHERE singleton = 1'
  ).first();
  if (!reviewDossier.valid
    || reviewDossier.status !== 'valid'
    || !reviewDossier.blocked
    || !reviewDossier.manualReviewRequired
    || !reviewDossier.historyConsistent
    || reviewDossier.effectCounts?.total !== 1
    || reviewDossier.effectCounts?.reserved !== 1
    || reviewDossier.latestAttempt?.recoveryClassification !== 'review_effects_present'
    || JSON.stringify(reviewDossier).includes('runtime-effect-ambiguous-0001')
    || reviewHeadBefore?.head_hash !== reviewHeadAfter?.head_hash
    || reviewHeadBefore?.version !== reviewHeadAfter?.version) {
    throw new Error('lease_smoke_review_dossier_invalid_or_mutating');
  }

  const reconciliation = await createD1OwnerEffectReconciliationStorage(env.DB, {
    ownerAccess: TEST_OWNER_ACCESS_CONFIG,
    clock: () => new Date(now + 10_003),
  }).recordReconciliation({
    taskId: reviewTaskId,
    attemptId: reviewClaim.attemptId,
    effectKey: reviewEffectKey,
    decision: 'UNRESOLVED',
    evidenceHash: 'a'.repeat(64),
    evidenceKind: 'MANUAL_REVIEW',
    accessToken: ownerToken,
  });
  if (!reconciliation.recorded
    || reconciliation.reconciliationNo !== 1
    || reconciliation.state !== 'BLOCKED'
    || reconciliation.recoveryStatus !== 'REVIEW_REQUIRED'
    || reconciliation.requeueAuthorized
    || reconciliation.executionStarted
    || reconciliation.sideEffects) {
    throw new Error('lease_smoke_owner_effect_reconciliation_failed');
  }
  const taskAfterReconciliation = await env.DB.prepare(
    'SELECT state, recovery_status FROM wlf_ai_tasks WHERE task_id = ?'
  ).bind(reviewTaskId).first();
  const effectAfterReconciliation = await env.DB.prepare(
    'SELECT state, resolved_at FROM wlf_ai_effect_ledger WHERE effect_key = ?'
  ).bind(reviewEffectKey).first();
  if (taskAfterReconciliation?.state !== 'BLOCKED'
    || taskAfterReconciliation?.recovery_status !== 'REVIEW_REQUIRED'
    || effectAfterReconciliation?.state !== 'RESERVED'
    || effectAfterReconciliation?.resolved_at !== null) {
    throw new Error('lease_smoke_owner_reconciliation_mutated_operational_state');
  }
  const ownerEvent = await env.DB.prepare(
    'SELECT event_id, record_hash FROM wlf_ai_audit_events_v13 ' +
    'WHERE task_id = ? AND attempt_id = ? AND effect_key = ? ORDER BY reconciliation_no DESC LIMIT 1'
  ).bind(reviewTaskId, reviewClaim.attemptId, reviewEffectKey).first();
  if (!ownerEvent?.event_id || !ownerEvent?.record_hash) {
    throw new Error('lease_smoke_owner_attestation_target_missing');
  }
  const reviewerToken = await createTestReviewerAccessJwt({
    now: new Date(now + 10_004),
  });
  const independentReview = await createD1IndependentEffectReviewStorage(env.DB, {
    reviewerAccess: TEST_REVIEWER_ACCESS_CONFIG,
    clock: () => new Date(now + 10_004),
  }).reviewEffect({
    taskId: reviewTaskId,
    attemptId: reviewClaim.attemptId,
    effectKey: reviewEffectKey,
    targetEventId: ownerEvent.event_id,
    targetRecordHash: ownerEvent.record_hash,
    decision: 'CONFIRMED',
    evidenceHash: 'b'.repeat(64),
    evidenceKind: 'INTERNAL_TRACE',
    accessToken: reviewerToken,
  });
  if (!independentReview.recorded
    || independentReview.decision !== 'CONFIRMED'
    || !independentReview.reviewerIsIndependent
    || independentReview.requeueAuthorized
    || independentReview.executionStarted
    || independentReview.sideEffects) {
    throw new Error('lease_smoke_independent_reviewer_attestation_failed');
  }
  const taskAfterIndependentReview = await env.DB.prepare(
    'SELECT state, recovery_status FROM wlf_ai_tasks WHERE task_id = ?'
  ).bind(reviewTaskId).first();
  const effectAfterIndependentReview = await env.DB.prepare(
    'SELECT state, resolved_at FROM wlf_ai_effect_ledger WHERE effect_key = ?'
  ).bind(reviewEffectKey).first();
  if (taskAfterIndependentReview?.state !== 'BLOCKED'
    || taskAfterIndependentReview?.recovery_status !== 'REVIEW_REQUIRED'
    || effectAfterIndependentReview?.state !== 'RESERVED'
    || effectAfterIndependentReview?.resolved_at !== null) {
    throw new Error('lease_smoke_independent_review_mutated_operational_state');
  }
  const requeueAfterReconciliation = await createD1OwnerRecoveryStorage(env.DB, {
    ownerAccess: TEST_OWNER_ACCESS_CONFIG,
    clock: () => new Date(now + 10_005),
  }).requeueTask({
    taskId: reviewTaskId,
    decision: 'APPROVE_REQUEUE',
    accessToken: ownerToken,
  });
  if (requeueAfterReconciliation.requeued
    || requeueAfterReconciliation.reason !== 'recovery_review_required') {
    throw new Error('lease_smoke_reconciliation_unblocked_ambiguous_effect');
  }
  const reconciledDossier = await inspectD1RecoveryReviewDossier(env.DB, {
    taskId: reviewTaskId,
  });
  if (!reconciledDossier.valid
    || reconciledDossier.audit?.reconciliationCount !== 1
    || reconciledDossier.audit?.independentReviewCount !== 1
    || reconciledDossier.audit?.independentReviews?.[0]?.decision !== 'CONFIRMED'
    || reconciledDossier.audit?.reconciliations?.[0]?.decision !== 'UNRESOLVED'
    || reconciledDossier.audit?.reconciliations?.[0]?.reconciliationNo !== 1
    || reconciledDossier.effectReconciliation?.status !== 'OWNER_REVIEW_UNRESOLVED'
    || reconciledDossier.effectReconciliation?.unresolvedCount !== 1
    || reconciledDossier.effectReconciliation?.requeueEligible !== false
    || reconciledDossier.effectReconciliation?.blocked !== true
    || reconciledDossier.effectIndependentReview?.status !== 'INDEPENDENT_REVIEW_CONFIRMED_OWNER_ATTESTATIONS_ONLY'
    || reconciledDossier.effectIndependentReview?.requeueEligible !== false
    || reconciledDossier.effectIndependentReview?.blocked !== true) {
    throw new Error('lease_smoke_reconciliation_or_independent_review_gate_invalid');
  }

  const heartbeat = await leases.heartbeat({
    attemptId: successClaim.attemptId,
    fencingToken: successClaim.fencingToken,
    leaseMs: 60_000,
    now: new Date(now + 10_000),
  });
  if (!heartbeat.renewed) throw new Error('lease_smoke_heartbeat_failed');

  const successEffectKey = 'runtime-effect-success-0001';
  const reservedSuccess = await leases.reserveEffect({
    attemptId: successClaim.attemptId,
    fencingToken: successClaim.fencingToken,
    effectKey: successEffectKey,
    now: new Date(now + 20_000),
  });
  if (!reservedSuccess.reserved) throw new Error('lease_smoke_success_effect_reservation_failed');

  const resolvedSuccess = await leases.resolveEffect({
    attemptId: successClaim.attemptId,
    fencingToken: successClaim.fencingToken,
    effectKey: successEffectKey,
    outcome: 'COMMITTED',
    now: new Date(now + 30_000),
  });
  if (!resolvedSuccess.resolved) throw new Error('lease_smoke_success_effect_resolution_failed');

  const finished = await leases.finishAttempt({
    attemptId: successClaim.attemptId,
    fencingToken: successClaim.fencingToken,
    outcome: 'COMPLETED',
    now: new Date(now + 40_000),
  });
  if (!finished.finished) throw new Error('lease_smoke_success_finish_failed');

  const taskRows = await env.DB.prepare(
    "SELECT task_id, state, recovery_status FROM wlf_ai_tasks WHERE task_id IN (?, ?, ?) ORDER BY task_id"
  ).bind(successTaskId, abandonedTaskId, reviewTaskId).all();
  const tasks = taskRows.results ?? [];
  const taskById = new Map(tasks.map((task) => [task.task_id, task]));
  const expected = [
    [successTaskId, 'SUCCEEDED', 'NONE'],
    [abandonedTaskId, 'RUNNING', 'NONE'],
    [reviewTaskId, 'BLOCKED', 'REVIEW_REQUIRED'],
  ];
  for (const [taskId, state, recoveryStatus] of expected) {
    const row = taskById.get(taskId);
    if (!row || row.state !== state || row.recovery_status !== recoveryStatus) {
      throw new Error('lease_smoke_task_projection_mismatch');
    }
  }

  const mirrorResult = await env.DB.prepare(
    "SELECT lease.event, lease.audit_event_id, lease.audit_record_hash, audit.protocol, audit.record_hash " +
    "FROM wlf_ai_lease_events AS lease " +
    "LEFT JOIN wlf_ai_audit_events_v11 AS audit ON audit.event_id = lease.audit_event_id " +
    "WHERE lease.task_id IN (?, ?, ?) ORDER BY lease.rowid"
  ).bind(successTaskId, abandonedTaskId, reviewTaskId).all();
  const mirrors = mirrorResult.results ?? [];
  if (mirrors.length !== 11 || mirrors.some((row) =>
    row.protocol !== 'WLF-AUDIT/1.1'
    || row.audit_record_hash !== row.record_hash
    || typeof row.audit_event_id !== 'string')) {
    throw new Error('lease_smoke_audit_mirror_mismatch');
  }

  const ownerAudit = await env.DB.prepare(
    "SELECT protocol, event, actor, decision, attempt_id, fencing_token, next_fencing_token, " +
    "owner_principal_hash, effect_count FROM wlf_ai_audit_events_v12 WHERE task_id = ?"
  ).bind(abandonedTaskId).first();
  if (!ownerAudit
    || ownerAudit.protocol !== 'WLF-AUDIT/1.2'
    || ownerAudit.event !== 'EXECUTION.OWNER_REQUEUE_APPROVED'
    || ownerAudit.actor !== 'owner'
    || ownerAudit.decision !== 'REQUEUE_APPROVED'
    || ownerAudit.fencing_token !== 1
    || ownerAudit.next_fencing_token !== 2
    || ownerAudit.effect_count !== 0
    || !/^[a-f0-9]{64}$/i.test(ownerAudit.owner_principal_hash)) {
    throw new Error('lease_smoke_owner_audit_record_invalid');
  }

  const audit = await inspectD1AuditSnapshot(env.DB);
  if (!audit.valid) throw new Error('lease_smoke_audit_chain_invalid');
  const runtime = await inspectD1NeuraleseRuntime(env.DB);
  if (!runtime.valid) throw new Error('lease_smoke_neuralese_projection_invalid');

  const runtimeById = new Map(runtime.tasks.map((task) => [task.taskId, task]));
  for (const [taskId, state, recoveryStatus] of expected) {
    const task = runtimeById.get(taskId);
    if (!task || task.state !== state || task.recoveryStatus !== recoveryStatus) {
      throw new Error('lease_smoke_runtime_projection_mismatch');
    }
  }

  return {
    status: 'valid',
    taskCount: 3,
    audit: {
      valid: audit.valid,
      headHashMatches: audit.headHashMatches,
      totalRecords: audit.totalRecords,
      leaseMirrorRecords: mirrors.length,
      allLeaseMirrorsLinked: true,
    },
    completed: { state: taskById.get(successTaskId).state, heartbeat: heartbeat.renewed, effectCommitted: resolvedSuccess.resolved },
    recovery: {
      abandoned: abandonedAttempt.state,
      abandonedTaskStateAfterOwnerRequeue: taskById.get(abandonedTaskId).state,
      abandonedReclaimBlockedBeforeOwnerDecision: abandonedReclaim.claimed === false,
      ownerRequeueApproved: ownerRequeue.requeued,
      priorFencingToken: ownerRequeue.priorFencingToken,
      nextFencingToken: ownerRequeue.nextFencingToken,
      newClaimFencingToken: requeuedClaim.fencingToken,
      ownerAuditProtocol: ownerAudit.protocol,
      reviewRequired: reviewAttempt.state,
      reviewTaskState: taskById.get(reviewTaskId).state,
      reviewReclaimBlocked: reviewReclaim.claimed === false,
      reviewRequeueBlocked: ambiguousRequeue.requeued === false,
      nonOwnerDenied: nonOwnerDecision.requeued === false,
      reviewDossierValid: reviewDossier.valid,
      reviewDossierBlocked: reviewDossier.blocked,
      reviewDossierManualReviewRequired: reviewDossier.manualReviewRequired,
      reviewDossierEffectCount: reviewDossier.effectCounts.total,
      reviewDossierReadOnly: reviewHeadBefore?.head_hash === reviewHeadAfter?.head_hash
        && reviewHeadBefore?.version === reviewHeadAfter?.version,
      ownerEffectReconciliationRecorded: reconciliation.recorded,
      reconciliationDecision: reconciliation.decision,
      reconciliationNo: reconciliation.reconciliationNo,
      reviewStillBlockedAfterReconciliation: taskAfterReconciliation?.state === 'BLOCKED'
        && taskAfterReconciliation?.recovery_status === 'REVIEW_REQUIRED',
      requeueStillBlockedAfterReconciliation: requeueAfterReconciliation.requeued === false,
      reviewDossierReconciliationCount: reconciledDossier.audit.reconciliationCount,
      recoveryReadinessStatus: reconciledDossier.effectReconciliation.status,
      recoveryReadinessRequeueEligible: reconciledDossier.effectReconciliation.requeueEligible,
      recoveryReadinessBlocked: reconciledDossier.effectReconciliation.blocked,
      independentEffectReviewRecorded: independentReview.recorded,
      independentEffectReviewDecision: independentReview.decision,
      independentEffectReviewStillBlocked: taskAfterIndependentReview?.state === 'BLOCKED'
        && taskAfterIndependentReview?.recovery_status === 'REVIEW_REQUIRED',
      reviewDossierIndependentReviewCount: reconciledDossier.audit.independentReviewCount,
      independentReviewReadinessStatus: reconciledDossier.effectIndependentReview.status,
      independentReviewRequeueEligible: reconciledDossier.effectIndependentReview.requeueEligible,
      independentReviewBlocked: reconciledDossier.effectIndependentReview.blocked,
    },
    runtime: { valid: runtime.valid, taskCount: runtime.taskCount },
    executionStarted: false,
  };
}

function parseTaskId(url) {
  return url.searchParams.get('taskId') ?? '';
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'POST' && url.pathname === '/__test/mcp') {
      return handleWlfMcpRequest(request, env, { actor: 'owner' });
    }

    if (request.method === 'GET' && url.pathname === '/__test/health') {
      return json({ status: 'ready', database: Boolean(env.DB) });
    }

    if (request.method === 'POST' && url.pathname === '/__test/neuralese-queue') {
      const contentType = request.headers.get('content-type')?.split(';')[0]?.trim();
      if (contentType !== 'text/plain') return json({ error: 'text_plain_required' }, 415);
      let source;
      try { source = await request.text(); } catch { return json({ error: 'invalid_neuralese_source' }, 400); }
      const result = await enqueueNeuraleseTask(source, createD1QueueStorage(env.DB));
      return json(result, result.state === 'BLOCKED' ? 400 : 201);
    }

    if (request.method === 'POST' && url.pathname === '/__test/queue') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'invalid_json' }, 400); }
      const result = await enqueueTask({
        action: 'publish_content',
        idempotencyKey: body.idempotencyKey,
        payloadRef: 'wlf://test/payload',
        evidence: [{
          type: 'url',
          ref: 'https://example.test/source',
          observedAt: new Date().toISOString(),
        }],
      }, createD1QueueStorage(env.DB));
      return json(result, result.state === 'BLOCKED' ? 400 : 201);
    }

    if (request.method === 'POST' && url.pathname === '/__test/approve-owner') {
      const result = await createD1ApprovalStorage(env.DB).decideTask(
        { taskId: parseTaskId(url), decision: 'approve' },
        { getIdentity: async () => ({ email: env.WLF_TEST_OWNER_EMAIL }) },
        { ownerEmail: env.WLF_TEST_OWNER_EMAIL },
      );
      return json(result);
    }

    if (request.method === 'POST' && url.pathname === '/__test/reject-owner') {
      const result = await createD1ApprovalStorage(env.DB).decideTask(
        { taskId: parseTaskId(url), decision: 'reject' },
        { getIdentity: async () => ({ email: env.WLF_TEST_OWNER_EMAIL }) },
        { ownerEmail: env.WLF_TEST_OWNER_EMAIL },
      );
      return json(result);
    }

    if (request.method === 'POST' && url.pathname === '/__test/approve-non-owner') {
      const result = await createD1ApprovalStorage(env.DB).decideTask(
        { taskId: parseTaskId(url), decision: 'approve' },
        { getIdentity: async () => ({ email: 'agent@example.test' }) },
        { ownerEmail: env.WLF_TEST_OWNER_EMAIL },
      );
      return json(result);
    }

    if (request.method === 'GET' && url.pathname === '/__test/audit-snapshot') {
      const rawLimit = url.searchParams.get('maxRecords');
      const options = rawLimit === null ? {} : { maxRecords: Number(rawLimit) };
      return json(await inspectD1AuditSnapshot(env.DB, options));
    }

    if (request.method === 'GET' && url.pathname === '/__test/neuralese-runtime') {
      const rawLimit = url.searchParams.get('maxRecords');
      const options = rawLimit === null ? {} : { maxRecords: Number(rawLimit) };
      return json(await inspectD1NeuraleseRuntime(env.DB, options));
    }

    if (request.method === 'POST' && url.pathname === '/__test/lease-integration-smoke') {
      try {
        return json(await runLeaseIntegrationSmoke(env));
      } catch (error) {
        return json({
          status: 'invalid',
          error: 'lease_integration_smoke_failed',
          reason: String(error?.message ?? 'unknown').replace(/[\r\n]+/g, ' ').slice(0, 180),
        }, 500);
      }
    }

    if (request.method === 'GET' && url.pathname === '/__test/task-metadata-immutability') {
      const taskId = parseTaskId(url);
      const current = await env.DB.prepare(
        'SELECT action FROM wlf_ai_tasks WHERE task_id = ?',
      ).bind(taskId).first();
      if (!current) return json({ error: 'task_not_found' }, 404);

      let updateBlocked = false;
      try {
        const result = await env.DB.prepare(
          'UPDATE wlf_ai_tasks SET action = ? WHERE task_id = ?',
        ).bind('send_customer_message', taskId).run();
        updateBlocked = result?.success === false || result?.meta?.changes === 0;
      } catch (error) {
        updateBlocked = String(error?.message ?? '').includes('wlf_ai_task_metadata_is_immutable');
      }
      if (!updateBlocked) {
        await env.DB.prepare(
          'UPDATE wlf_ai_tasks SET action = ? WHERE task_id = ?',
        ).bind(current.action, taskId).run();
      }

      let deleteBlocked = false;
      try {
        const result = await env.DB.prepare(
          'DELETE FROM wlf_ai_tasks WHERE task_id = ?',
        ).bind(taskId).run();
        deleteBlocked = result?.success === false || result?.meta?.changes === 0;
      } catch (error) {
        deleteBlocked = String(error?.message ?? '').includes('wlf_ai_task_is_immutable');
      }
      return json({ updateBlocked, deleteBlocked });
    }

    if (request.method === 'GET' && url.pathname === '/__test/state') {
      const [tasks, approvals, audit, head] = await Promise.all([
        env.DB.prepare('SELECT task_id, state, approval_status FROM wlf_ai_tasks ORDER BY created_at').all(),
        env.DB.prepare('SELECT task_id, decision, actor FROM wlf_ai_approvals ORDER BY occurred_at').all(),
        env.DB.prepare(`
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
          ORDER BY rowid
        `).all(),
        env.DB.prepare('SELECT head_hash, version FROM wlf_ai_audit_chain_head WHERE singleton = 1').first(),
      ]);
      return json({
        tasks: tasks.results ?? [],
        approvals: approvals.results ?? [],
        audit: audit.results ?? [],
        head,
      });
    }

    return json({ error: 'not_found' }, 404);
  },
};
