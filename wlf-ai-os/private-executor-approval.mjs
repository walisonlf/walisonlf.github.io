import { resolveExecutorActionBinding } from './executor-action-bindings.mjs';
import { hashExecutorPayload, createD1ExecutorReservationStore } from './d1-executor-reservation-storage.mjs';
import { verifyCloudflareAccessIdentity } from './cloudflare-access-identity.mjs';

function isRecord(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }

/**
 * Server-only preparation of a one-time R2/R3 approval capability.
 * The caller must supply a verified Cloudflare Access JWT from the request
 * assertion and a server-owned payload loader. No browser-supplied payload,
 * owner identity, hash, nonce or approval decision is trusted.
 *
 * This module does not expose an HTTP route or invoke an executor. The caller
 * must keep the returned nonce in server memory and pass it only to the
 * atomic D1 lease/reservation/audit claim path.
 */
/** @param {any} options @returns {Promise<any>} */
export async function issuePrivateExecutorApproval({
  db,
  taskId,
  accessToken,
  ownerAccess,
  environment = 'preview',
  ttlMs = 300_000,
  loadCanonicalPayload,
  clock = () => new Date(),
  cryptoApi = globalThis.crypto,
} = {}) {
  if (!isRecord(db) || typeof db.prepare !== 'function'
    || typeof loadCanonicalPayload !== 'function') {
    throw new TypeError('private_approval_dependencies_invalid');
  }
  if (environment !== 'preview') throw new Error('executor_approval_environment_not_enabled');
  if (!ownerAccess || typeof accessToken !== 'string' || accessToken.length < 20) {
    throw new Error('owner_access_assertion_required');
  }
  const date = clock();
  if (!(date instanceof Date) || !Number.isFinite(date.getTime())) throw new TypeError('invalid_server_clock');
  try {
    await verifyCloudflareAccessIdentity(accessToken, { ...ownerAccess, now: date, cryptoApi });
  } catch {
    throw new Error('owner_access_assertion_invalid');
  }
  if (!Number.isSafeInteger(ttlMs) || ttlMs < 5_000 || ttlMs > 900_000) {
    throw new TypeError('invalid_approval_expiry');
  }
  if (typeof taskId !== 'string' || !/^[0-9a-f-]{36}$/i.test(taskId)) {
    throw new TypeError('invalid_task_id');
  }

  const row = await db.prepare(
    'SELECT task_id, action, agent, risk, state, approval_status, payload_ref, evidence_json, expires_at ' +
    'FROM wlf_ai_tasks WHERE task_id = ? LIMIT 1'
  ).bind(taskId).first();
  if (!isRecord(row)) throw new Error('approval_task_not_found');
  if (!['R2','R3'].includes(row.risk)) throw new Error('human_approval_not_required_for_task_risk');
  if (row.state !== 'READY' || row.approval_status !== 'approved') {
    throw new Error('owner_task_approval_required_before_executor_nonce');
  }
  if (typeof row.expires_at !== 'string' || !Number.isFinite(Date.parse(row.expires_at))
    || Date.parse(row.expires_at) <= date.getTime()) throw new Error('approval_task_expired');
  const binding = resolveExecutorActionBinding(row.action, row.agent);
  if (!binding || binding.agentId !== row.agent) throw new Error('executor_action_not_allowlisted');
  // Payload bytes are loaded only by a trusted server-side resolver. The
  // immutable task reference and evidence are included in the hash envelope.
  const payload = await loadCanonicalPayload({
    taskId: row.task_id,
    payloadRef: row.payload_ref,
    agentId: row.agent,
    action: row.action,
  });
  if (!isRecord(payload)) throw new Error('canonical_task_payload_unavailable');
  const payloadHash = await hashExecutorPayload({
    taskId: row.task_id,
    agentId: row.agent,
    action: row.action,
    risk: row.risk,
    expiresAt: row.expires_at,
    payloadRef: row.payload_ref,
    evidenceJson: String(row.evidence_json ?? '[]'),
    payload,
  }, cryptoApi);

  const store = createD1ExecutorReservationStore(db, {
    cryptoApi,
    ownerAccess,
    clock: () => date,
  });
  const issued = await store.issueApprovalNonce({
    accessToken,
    taskId: row.task_id,
    payloadHash,
    agentId: binding.agentId,
    action: row.action,
    resource: binding.resource,
    environment,
    ttlMs,
  });
  return Object.freeze({
    state: 'OWNER_APPROVED_NONCE_ISSUED',
    taskId,
    agentId: binding.agentId,
    action: row.action,
    resource: binding.resource,
    environment,
    payloadHash,
    nonce: issued.nonce,
    ownerPrincipalHash: issued.ownerPrincipalHash,
    issuedAt: issued.issuedAt,
    expiresAt: issued.expiresAt,
    reusable: false,
    agentCanApprove: false,
    executionStarted: false,
    handlerInvoked: false,
  });
}
