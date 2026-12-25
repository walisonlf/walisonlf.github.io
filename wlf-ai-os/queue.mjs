import { planTask } from './orchestrator.mjs';

function blocked(reason) {
  return Object.freeze({ state: 'BLOCKED', reason, executionStarted: false });
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function hasStorageContract(storage) {
  return isRecord(storage) && typeof storage.transaction === 'function';
}

function hasTransactionContract(tx) {
  return isRecord(tx)
    && typeof tx.insertTaskIfAbsent === 'function'
    && typeof tx.appendAudit === 'function';
}

/**
 * Persists a WLF-NX task through a transactional storage adapter.
 *
 * Required storage contract:
 * - transaction(callback): atomic transaction with rollback;
 * - tx.insertTaskIfAbsent(task): UNIQUE(idempotencyKey), true when inserted,
 *   false when the idempotency key already exists;
 * - tx.appendAudit(input): serial append, computes previousHash and recordHash
 *   inside the same transaction and returns the created record.
 *
 * This module never runs the task and does not authenticate approvers.
 */
export async function enqueueTask(input, storage, { now = Date.now() } = {}) {
  if (!hasStorageContract(storage)) return blocked('invalid_queue_storage');
  if (!Number.isFinite(now instanceof Date ? now.getTime() : Number(now))) {
    return blocked('invalid_queue_clock');
  }

  const plan = planTask(input, { now, idempotencyKeys: new Set() });
  if (plan.state === 'BLOCKED') return plan;
  if (!['READY_AUTOMATIC', 'WAITING_APPROVAL'].includes(plan.state)) {
    return blocked('invalid_queue_plan');
  }

  const message = plan.message;
  const waitingApproval = plan.state === 'WAITING_APPROVAL';
  const task = Object.freeze({
    taskId: message.messageId,
    action: plan.action,
    agent: plan.agent,
    risk: plan.risk,
    state: waitingApproval ? 'WAITING_APPROVAL' : 'READY',
    requiresApproval: plan.requiresApproval,
    approvalStatus: message.approvalStatus,
    idempotencyKey: message.idempotencyKey,
    payloadRef: message.payloadRef,
    evidence: message.evidence,
    createdAt: message.createdAt,
    expiresAt: message.expiresAt,
  });
  const auditEvent = waitingApproval ? 'APPROVAL.REQUESTED' : 'TASK.PLANNED';
  const auditDecision = waitingApproval ? 'WAITING_APPROVAL' : 'READY';

  try {
    const result = await storage.transaction(async (tx) => {
      if (!hasTransactionContract(tx)) throw new TypeError('invalid_queue_transaction_contract');

      const inserted = await tx.insertTaskIfAbsent(task);
      if (inserted === false) {
        return Object.freeze({
          state: 'DUPLICATE',
          reason: 'idempotency_key_already_seen',
          executionStarted: false,
        });
      }
      if (inserted !== true) throw new TypeError('invalid_queue_insert_result');

      const audit = await tx.appendAudit({
        taskId: task.taskId,
        event: auditEvent,
        actor: 'central',
        decision: auditDecision,
        reasonCode: plan.reason,
        occurredAt: task.createdAt,
      });

      if (!isRecord(audit)
        || audit.taskId !== task.taskId
        || audit.event !== auditEvent
        || typeof audit.recordHash !== 'string') {
        throw new TypeError('invalid_queue_audit_result');
      }

      return Object.freeze({
        state: waitingApproval ? 'WAITING_APPROVAL' : 'QUEUED',
        taskId: task.taskId,
        agent: task.agent,
        risk: task.risk,
        requiresApproval: task.requiresApproval,
        auditHash: audit.recordHash,
        executionStarted: false,
      });
    });

    if (!isRecord(result) || typeof result.state !== 'string') {
      return blocked('invalid_queue_transaction_result');
    }
    return result;
  } catch {
    return blocked('queue_transaction_failed');
  }
}
