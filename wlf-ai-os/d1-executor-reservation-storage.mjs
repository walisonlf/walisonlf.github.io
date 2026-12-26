const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HASH = /^[a-f0-9]{64}$/;
const RISKS = new Set(['R0','R1','R2','R3']);
import { verifyCloudflareAccessIdentity } from './cloudflare-access-identity.mjs';

const encoder = new TextEncoder();

function isRecord(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }
function assertDb(db) {
  if (!isRecord(db) || typeof db.prepare !== 'function' || typeof db.batch !== 'function') {
    throw new TypeError('invalid_d1_binding');
  }
}
function assertHash(value, name) {
  if (typeof value !== 'string' || !HASH.test(value)) throw new TypeError('invalid_' + name);
}
function assertText(value, name, max = 128) {
  if (typeof value !== 'string' || value.length < 1 || value.length > max) throw new TypeError('invalid_' + name);
}
function canonical(value) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value);
  if (typeof value === 'number' && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (!isRecord(value)) throw new TypeError('payload_not_canonicalizable');
  return '{' + Object.keys(value).sort().map((key) => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}';
}
async function sha256(value, cryptoApi) {
  const digest = await cryptoApi.subtle.digest('SHA-256', encoder.encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
function assertOwnerAccessConfig(config) {
  if (!isRecord(config) || typeof config.issuer !== 'string' || typeof config.audience !== 'string'
    || typeof config.ownerEmail !== 'string' || !isRecord(config.jwks) || !Array.isArray(config.jwks.keys)) {
    throw new TypeError('owner_access_configuration_required');
  }
}
function exactKeys(value, expected) {
  if (!isRecord(value)) return false;
  const actual = Object.keys(value).sort();
  const allowed = [...expected].sort();
  return actual.length === allowed.length && actual.every((key, index) => key === allowed[index]);
}
function assertTime(now) {
  if (!Number.isSafeInteger(now) || now < 0) throw new TypeError('invalid_server_time');
}

export async function hashExecutorPayload(payload, cryptoApi = globalThis.crypto) {
  if (!cryptoApi?.subtle?.digest) throw new TypeError('web_crypto_unavailable');
  return sha256(canonical(payload), cryptoApi);
}

/**
 * D1-backed, cross-isolate quota/lease reservation primitive.
 * The caller MUST derive ownerPrincipalHash from the already-verified Access
 * principal and MUST commit the returned reservation in the same logical lease
 * workflow. This module never selects or invokes a handler.
 */
/**
 * @param {object} db Cloudflare D1 binding.
 * @param {{cryptoApi?: Crypto, maxLeaseMs?: number, ownerAccess?: {issuer: string, audience: string, ownerEmail: string, jwks: {keys: readonly object[]}}, clock?: () => Date}} [options]
 */
export function createD1ExecutorReservationStore(db, {
  cryptoApi = globalThis.crypto,
  maxLeaseMs = 15 * 60_000,
  ownerAccess,
  clock = () => new Date(),
} = {}) {
  assertDb(db);
  if (!cryptoApi?.subtle?.digest || typeof cryptoApi.randomUUID !== 'function') {
    throw new TypeError('web_crypto_unavailable');
  }
  if (!Number.isSafeInteger(maxLeaseMs) || maxLeaseMs < 5_000 || maxLeaseMs > 15 * 60_000) {
    throw new TypeError('invalid_max_lease');
  }
  if (typeof clock !== 'function') throw new TypeError('invalid_server_clock');

  async function prepareReservationStatement(input) {
    if (!isRecord(input)) throw new TypeError('invalid_reservation');
    if (!UUID.test(String(input.reservationId)) || !UUID.test(String(input.taskId))
      || !UUID.test(String(input.attemptId)) || !Number.isSafeInteger(input.fencingToken)
      || input.fencingToken < 1) throw new TypeError('invalid_reservation_identity');
    for (const key of ['agentId','action','tool','resource','environment']) assertText(input[key], key);
    if (!['read','write'].includes(input.operation) || !RISKS.has(input.risk)) throw new TypeError('invalid_execution_scope');
    assertHash(input.payloadHash, 'payload_hash');
    assertHash(input.ownerPrincipalHash, 'owner_principal_hash');
    assertTime(input.now);
    if (!Number.isSafeInteger(input.leaseMs) || input.leaseMs < 5_000 || input.leaseMs > maxLeaseMs) {
      throw new TypeError('invalid_lease_duration');
    }
    for (const [key, min, max] of [['maxCallsPerMinute',1,1000],['maxCallsPerTask',1,100],['maxConcurrency',1,32]]) {
      if (!Number.isSafeInteger(input[key]) || input[key] < min || input[key] > max) throw new TypeError('invalid_' + key);
    }
    let nonceHash = null;
    if (input.risk === 'R2' || input.risk === 'R3') {
      assertText(input.approvalNonce, 'approval_nonce', 256);
      nonceHash = await sha256(input.approvalNonce, cryptoApi);
    } else if (input.approvalNonce !== undefined && input.approvalNonce !== null) {
      throw new TypeError('approval_not_expected_for_low_risk');
    }
    const statement = db.prepare(
      'INSERT INTO wlf_ai_executor_reservations (' +
      'reservation_id,task_id,attempt_id,fencing_token,agent_id,action,tool,resource,operation,risk,' +
      'environment,payload_hash,owner_principal_hash,nonce_hash,max_calls_per_minute,max_calls_per_task,' +
      'max_concurrency,created_at_ms,expires_at_ms,state) ' +
      "VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'ACTIVE')"
    ).bind(input.reservationId,input.taskId,input.attemptId,input.fencingToken,input.agentId,input.action,
      input.tool,input.resource,input.operation,input.risk,input.environment,input.payloadHash,
      input.ownerPrincipalHash,nonceHash,input.maxCallsPerMinute,input.maxCallsPerTask,input.maxConcurrency,
      input.now,input.now + input.leaseMs);
    return Object.freeze({
      statement,
      metadata: Object.freeze({
        reservationId: input.reservationId, taskId: input.taskId, attemptId: input.attemptId,
        fencingToken: input.fencingToken, payloadHash: input.payloadHash, nonceConsumed: nonceHash !== null,
        expiresAt: input.now + input.leaseMs,
      }),
    });
  }

  return Object.freeze({
    /** Issue a single-use nonce from a verified Cloudflare Access owner session; raw token/identity are never persisted. */
    async issueApprovalNonce(input) {
      const fields = ['accessToken','taskId','payloadHash','agentId','action','resource','environment','ttlMs'];
      if (!exactKeys(input, fields)) throw new TypeError('invalid_approval_nonce_input');
      assertOwnerAccessConfig(ownerAccess);
      if (!UUID.test(String(input.taskId))) throw new TypeError('invalid_task_id');
      assertHash(input.payloadHash, 'payload_hash');
      assertText(input.agentId, 'agent_id', 64);
      assertText(input.action, 'action', 96);
      assertText(input.resource, 'resource', 128);
      assertText(input.environment, 'environment', 32);
      if (!Number.isSafeInteger(input.ttlMs) || input.ttlMs < 5_000 || input.ttlMs > 900_000) {
        throw new TypeError('invalid_approval_expiry');
      }
      const nowDate = clock();
      if (!(nowDate instanceof Date) || !Number.isFinite(nowDate.getTime())) throw new TypeError('invalid_server_clock');
      const now = nowDate.getTime();
      assertTime(now);
      let identity;
      try {
        identity = await verifyCloudflareAccessIdentity(input.accessToken, {
          ...ownerAccess, now: nowDate, cryptoApi,
        });
      } catch {
        throw new Error('owner_access_identity_invalid');
      }
      const nonce = cryptoApi.randomUUID() + cryptoApi.randomUUID();
      const expiresAt = now + input.ttlMs;
      const nonceHash = await sha256(nonce, cryptoApi);
      const nonceStatement = db.prepare(
        'INSERT INTO wlf_ai_executor_approval_nonces ' +
        '(nonce_hash,owner_principal_hash,agent_id,action,resource,environment,payload_hash,issued_at_ms,expires_at_ms) ' +
        'VALUES (?,?,?,?,?,?,?,?,?)'
      ).bind(nonceHash,identity.ownerPrincipalHash,input.agentId,input.action,input.resource,
        input.environment,input.payloadHash,now,expiresAt);
      const auditStatement = db.prepare(
        'INSERT INTO wlf_ai_executor_approval_events ' +
        '(event_id,nonce_hash,task_id,owner_principal_hash,agent_id,action,resource,environment,payload_hash,event,actor,occurred_at_ms,expires_at_ms) ' +
        "VALUES (?,?,?,?,?,?,?,?,?,'OWNER.APPROVAL_NONCE_ISSUED','owner',?,?)"
      ).bind(cryptoApi.randomUUID(),nonceHash,input.taskId,identity.ownerPrincipalHash,input.agentId,
        input.action,input.resource,input.environment,input.payloadHash,now,expiresAt);
      let results;
      try { results = await db.batch([nonceStatement, auditStatement]); }
      catch { throw new Error('approval_nonce_issue_failed'); }
      if (!Array.isArray(results) || results.length !== 2
        || results.some((result) => !result?.success || Number(result?.meta?.changes ?? 0) !== 1)) {
        throw new Error('approval_nonce_issue_failed');
      }
      return Object.freeze({
        nonce, nonceHash, ownerPrincipalHash: identity.ownerPrincipalHash,
        issuedAt: now, expiresAt, reusable: false,
      });
    },

    /** Prepare a reservation statement to include in the caller's atomic lease/audit batch. */
    async prepareReservation(input) {
      return prepareReservationStatement(input);
    },

    /** Standalone atomic reservation, for isolated local tests and administration only. */
    async reserve(input) {
      const prepared = await prepareReservationStatement(input);
      const results = await db.batch([prepared.statement]);
      if (!Array.isArray(results) || results.length !== 1 || results[0]?.success !== true
        || Number(results[0]?.meta?.changes ?? 0) !== 1) throw new Error('executor_reservation_denied');
      return Object.freeze({
        reserved: true, ...prepared.metadata, executionStarted: false,
      });
    },

    async release({ reservationId, now }) {
      if (!UUID.test(String(reservationId))) throw new TypeError('invalid_reservation_id');
      assertTime(now);
      const result = await db.prepare(
        "UPDATE wlf_ai_executor_reservations SET state='RELEASED', released_at_ms=? " +
        "WHERE reservation_id=? AND state='ACTIVE'"
      ).bind(now,reservationId).run();
      if (!result?.success || Number(result?.meta?.changes ?? 0) !== 1) {
        return Object.freeze({ released: false, reason: 'reservation_not_active', executionStarted: false });
      }
      return Object.freeze({ released: true, reservationId, executionStarted: false });
    },
  });
}
