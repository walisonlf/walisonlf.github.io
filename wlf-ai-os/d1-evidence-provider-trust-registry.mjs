import { normalizeEvidenceProviderEnvelope } from './evidence-provider-contract.mjs';
import { createD1AuditTransactionCoordinator } from './d1-audit-transaction-coordinator.mjs';

const PROVIDER_ID = /^[a-z0-9][a-z0-9._-]{1,79}$/;
const KEY_ID = /^[a-zA-Z0-9][a-zA-Z0-9._-]{1,79}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PEM = /^-----BEGIN PUBLIC KEY-----[\s\S]+-----END PUBLIC KEY-----$/;
function record(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }
function toHex(buffer) {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
function assertDb(db) {
  if (!record(db) || typeof db.prepare !== 'function' || typeof db.batch !== 'function') {
    throw new TypeError('invalid_d1_binding');
  }
}
function iso(value) {
  return typeof value === 'string' && Number.isFinite(Date.parse(value))
    && new Date(value).toISOString() === value;
}
async function sha256(value, cryptoApi) {
  return toHex(await cryptoApi.subtle.digest('SHA-256', new TextEncoder().encode(value)));
}
function safeResult(status, reason, extra = {}) {
  return Object.freeze({
    status, reason, blocked: true, requeueEligible: false,
    executionStarted: false, automaticRetry: false, ownerAuthorizationRequired: true,
    ...extra,
  });
}

/**
 * Local D1-backed provider trust registry. Every critical trust mutation consumes
 * a durable, single-use owner receipt in the same transaction as its audit event.
 * The registry stores public keys only.
 * No network calls, provider discovery, secrets, execution or retry are performed.
 * @param {object} db D1 database binding.
 * @param {object} options Registry security dependencies.
 * @param {object} options.ownerAuthorizationReceipts Durable owner receipt service.
 * @param {(input: any) => boolean | Promise<boolean>} options.verifySignature Verifies with the pinned public key.
 * @param {(subject: any) => boolean | Promise<boolean>} options.verifySubjectBinding Verifies current task/attempt/fencing binding.
 * @param {Crypto} [options.cryptoApi] Web Crypto implementation.
 * @param {() => Date} [options.clock] Trusted clock.
 */
export function createD1EvidenceProviderTrustRegistry(db, {
  ownerAuthorizationReceipts,
  verifySignature,
  verifySubjectBinding,
  cryptoApi = globalThis.crypto,
  clock = () => new Date(),
} = {}) {
  assertDb(db);
  if (!record(ownerAuthorizationReceipts) || typeof ownerAuthorizationReceipts.prepareConsumption !== 'function') throw new TypeError('durable_owner_authorization_receipts_required');
  if (typeof verifySignature !== 'function') throw new TypeError('pinned_key_signature_verifier_required');
  if (typeof verifySubjectBinding !== 'function') throw new TypeError('independent_subject_binding_verifier_required');
  if (!cryptoApi || typeof cryptoApi.randomUUID !== 'function' || typeof cryptoApi.subtle?.digest !== 'function') {
    throw new TypeError('web_crypto_unavailable');
  }

  const auditCoordinator = createD1AuditTransactionCoordinator(db, { cryptoApi, clock });
  async function prepareAuthorization({ token, action, providerId, keyFingerprint, scope, fencingToken = null }) {
    return ownerAuthorizationReceipts.prepareConsumption({ token, action, providerId, keyFingerprint, scope, fencingToken });
  }
  async function prepareMutationIdempotency({ token, action, providerId, fingerprint }) {
    if (typeof token !== 'string') return null;
    const separator = token.indexOf('.');
    if (separator < 1) return null;
    const receiptId = token.slice(0, separator), nonce = token.slice(separator + 1);
    if (!UUID.test(receiptId) || !UUID.test(nonce)) return null;
    const receipt = await db.prepare('SELECT action, provider_id, key_fingerprint, scope_hash, nonce_hash FROM wlf_ai_owner_authorization_receipts WHERE receipt_id = ?').bind(receiptId).first();
    if (!receipt) return null;
    if (receipt.nonce_hash !== await sha256(nonce, cryptoApi)) return { blocked: true, reason: 'authorization_receipt_invalid' };
    const requestFingerprint = await sha256(JSON.stringify({
      action, providerId, fingerprint, receiptAction: receipt.action,
      receiptProviderId: receipt.provider_id, receiptKeyFingerprint: receipt.key_fingerprint,
      receiptScopeHash: receipt.scope_hash,
    }), cryptoApi);
    const idempotencyKey = await sha256(JSON.stringify({ receiptId, action, requestFingerprint }), cryptoApi);
    const existing = await db.prepare('SELECT idempotency_key, operation, request_fingerprint, result_json FROM wlf_ai_registry_mutation_idempotency WHERE receipt_id = ?').bind(receiptId).first();
    if (existing) {
      if (existing.idempotency_key !== idempotencyKey || existing.operation !== action || existing.request_fingerprint !== requestFingerprint) {
        return { blocked: true, reason: 'registry_mutation_idempotency_conflict' };
      }
      try { return { replay: JSON.parse(existing.result_json) }; }
      catch { return { blocked: true, reason: 'registry_mutation_idempotency_record_invalid' }; }
    }
    return { receiptId, action, requestFingerprint, idempotencyKey };
  }
  async function commitAuthorizedMutation(plan, statements, events, idempotency, replayResult) {
    if (!idempotency || !replayResult) throw new TypeError('registry_mutation_idempotency_required');
    const idemStatement = db.prepare('INSERT INTO wlf_ai_registry_mutation_idempotency(idempotency_key,receipt_id,operation,request_fingerprint,result_json,committed_at) VALUES (?,?,?,?,?,?)')
      .bind(idempotency.idempotencyKey,idempotency.receiptId,idempotency.action,idempotency.requestFingerprint,JSON.stringify(replayResult),clock().toISOString());
    try { return await auditCoordinator.commit({ statements: [plan.statement, idemStatement, ...statements], events: [plan.event, ...events] }); }
    catch (error) {
      const message = String(error?.message ?? error).toLowerCase();
      if (message.includes('unique constraint failed: wlf_ai_owner_authorization_consumptions.receipt_id')
        || message.includes('unique constraint failed: wlf_ai_registry_mutation_idempotency.receipt_id')
        || message.includes('wlf_owner_authorization_receipt_revoked')) {
        const existing = await db.prepare('SELECT idempotency_key,operation,request_fingerprint,result_json FROM wlf_ai_registry_mutation_idempotency WHERE receipt_id=?').bind(idempotency.receiptId).first();
        if (existing && existing.idempotency_key===idempotency.idempotencyKey && existing.operation===idempotency.action && existing.request_fingerprint===idempotency.requestFingerprint) {
          try { return { idempotentReplay:true, result:JSON.parse(existing.result_json) }; } catch { return null; }
        }
        return null;
      }
      throw error;
    }
  }
  async function insertRejected({ providerId, evidenceId, keyId = null, keyVersion = null, reasonCode, detail = {} }) {
    const statements = [];
    if (providerId && evidenceId && UUID.test(evidenceId)) {
      statements.push(db.prepare(
        'INSERT OR IGNORE INTO wlf_ai_evidence_replay_ledger (' +
        'provider_id, evidence_id, key_id, key_version, evidence_hash, task_id, attempt_id, fencing_token, ' +
        'decision, status, reason_code, first_seen_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      ).bind(providerId, evidenceId, keyId, keyVersion, detail.evidenceHash ?? null,
        detail.taskId ?? null, detail.attemptId ?? null, detail.fencingToken ?? null,
        detail.decision ?? null, 'REJECTED', reasonCode, clock().toISOString()));
    }
    const committed = await auditCoordinator.commit({
      statements,
      events: [{
        eventType: 'EVIDENCE_REJECTED', providerId, keyId, keyVersion, evidenceId,
        reasonCode, detail,
      }],
    });
    return safeResult('REJECTED', reasonCode, { auditEventId: committed.events[0].eventId });
  }

  return Object.freeze({
    async registerProvider({ providerId, keyId, publicKeyPem, validFrom, validUntil, authorizationToken, fencingToken = null } = {}) {
      if (!PROVIDER_ID.test(String(providerId)) || !KEY_ID.test(String(keyId))
        || !PEM.test(String(publicKeyPem)) || publicKeyPem.includes('PRIVATE KEY')
        || !iso(validFrom) || !iso(validUntil) || validUntil <= validFrom) {
        throw new TypeError('invalid_provider_registration');
      }
      const publicKeyHash = await sha256(publicKeyPem, cryptoApi);
      const idempotency = await prepareMutationIdempotency({ token: authorizationToken, action: 'REGISTER_PROVIDER', providerId, fingerprint: { keyId, publicKeyHash, validFrom, validUntil, fencingToken } });
      if (idempotency?.replay) return idempotency.replay;
      if (idempotency?.blocked) return safeResult('BLOCKED', idempotency.reason);
      const authorization = await prepareAuthorization({ token: authorizationToken, action: 'REGISTER_PROVIDER', providerId,
        keyFingerprint: publicKeyHash, scope: { keyId, validFrom, validUntil }, fencingToken });
      if (authorization.status !== 'AUTHORIZED') return safeResult('BLOCKED', authorization.reason ?? 'authorization_receipt_required_or_invalid');
      const now = clock();
      if (!(now instanceof Date) || !Number.isFinite(now.getTime())) throw new TypeError('invalid_registry_clock');
      const replayResult = { registered: true, providerId, keyId, keyVersion: 1, publicKeyHash, requeueEligible: false, executionStarted: false, automaticRetry: false };
      const committed = await commitAuthorizedMutation(authorization, [
          db.prepare('INSERT INTO wlf_ai_evidence_providers(provider_id, status, created_at, updated_at) VALUES (?, ?, ?, ?)')
            .bind(providerId, 'ACTIVE', now.toISOString(), now.toISOString()),
          db.prepare(
            'INSERT INTO wlf_ai_evidence_provider_keys(' +
            'provider_id, key_id, key_version, algorithm, public_key_pem, public_key_hash, status, valid_from, valid_until, created_at, revoked_at' +
            ') VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?, ?, NULL)',
          ).bind(providerId, keyId, 'Ed25519', publicKeyPem, publicKeyHash, 'ACTIVE', validFrom, validUntil, now.toISOString()),
        ],
        [
          { eventType: 'PROVIDER_REGISTERED', providerId, reasonCode: 'provider_registered', detail: { providerId } },
          { eventType: 'KEY_PINNED', providerId, keyId, keyVersion: 1, reasonCode: 'key_pinned', detail: { publicKeyHash, keyVersion: 1 } },
        ], idempotency, replayResult);
      if (committed?.idempotentReplay) return committed.result;
      if (!committed) return safeResult('BLOCKED', 'authorization_receipt_already_consumed');
      return Object.freeze({
        registered: true, providerId, keyId, keyVersion: 1, publicKeyHash,
        auditEventIds: committed.events.map((event) => event.eventId),
        requeueEligible: false, executionStarted: false, automaticRetry: false,
      });
    },

    async rotateKey({ providerId, keyId, publicKeyPem, validFrom, validUntil, authorizationToken, fencingToken = null } = {}) {
      if (!PROVIDER_ID.test(String(providerId)) || !KEY_ID.test(String(keyId))
        || !PEM.test(String(publicKeyPem)) || publicKeyPem.includes('PRIVATE KEY')
        || !iso(validFrom) || !iso(validUntil) || validUntil <= validFrom) {
        throw new TypeError('invalid_provider_key_rotation');
      }
      const publicKeyHash = await sha256(publicKeyPem, cryptoApi);
      const provider = await db.prepare('SELECT status FROM wlf_ai_evidence_providers WHERE provider_id = ?')
        .bind(providerId).first();
      if (!provider || provider.status !== 'ACTIVE') return safeResult('BLOCKED', 'provider_not_authorized');
      const latest = await db.prepare(
        'SELECT MAX(key_version) AS version FROM wlf_ai_evidence_provider_keys WHERE provider_id = ? AND key_id = ?',
      ).bind(providerId, keyId).first();
      const previousVersion = Number(latest?.version ?? 0);
      const nextVersion = previousVersion + 1;
      const now = clock();
      const active = await db.prepare(
        'SELECT key_version FROM wlf_ai_evidence_provider_keys WHERE provider_id = ? AND key_id = ? AND status = ?',
      ).bind(providerId, keyId, 'ACTIVE').first();
      if (!active) return safeResult('BLOCKED', 'key_not_authorized');
      const idempotency = await prepareMutationIdempotency({ token: authorizationToken, action: 'ROTATE_PROVIDER_KEY', providerId, fingerprint: { keyId, publicKeyHash, validFrom, validUntil, fencingToken } });
      if (idempotency?.replay) return idempotency.replay;
      if (idempotency?.blocked) return safeResult('BLOCKED', idempotency.reason);
      const authorization = await prepareAuthorization({ token: authorizationToken, action: 'ROTATE_PROVIDER_KEY', providerId,
        keyFingerprint: publicKeyHash, scope: { keyId, validFrom, validUntil }, fencingToken });
      if (authorization.status !== 'AUTHORIZED') return safeResult('BLOCKED', authorization.reason ?? 'authorization_receipt_required_or_invalid');
      const statements = [];
      if (active) statements.push(db.prepare(
        'UPDATE wlf_ai_evidence_provider_keys SET status = ?, revoked_at = ? WHERE provider_id = ? AND key_id = ? AND status = ?',
      ).bind('REVOKED', now.toISOString(), providerId, keyId, 'ACTIVE'));
      statements.push(db.prepare(
        'INSERT INTO wlf_ai_evidence_provider_keys(' +
        'provider_id, key_id, key_version, algorithm, public_key_pem, public_key_hash, status, valid_from, valid_until, created_at, revoked_at' +
        ') VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)',
      ).bind(providerId, keyId, nextVersion, 'Ed25519', publicKeyPem, publicKeyHash, 'ACTIVE',
        validFrom, validUntil, now.toISOString()));
      const replayResult = { rotated: true, providerId, keyId, previousVersion, keyVersion: nextVersion, publicKeyHash, requeueEligible: false, executionStarted: false, automaticRetry: false };
      const committed = await commitAuthorizedMutation(authorization, statements, [{
          eventType: 'KEY_ROTATED', providerId, keyId, keyVersion: nextVersion,
          reasonCode: 'key_rotated', detail: { previousVersion, nextVersion, publicKeyHash },
        }], idempotency, replayResult);
      if (committed?.idempotentReplay) return committed.result;
      if (!committed) return safeResult('BLOCKED', 'authorization_receipt_already_consumed');
      return Object.freeze({
        rotated: true, providerId, keyId, previousVersion, keyVersion: nextVersion,
        publicKeyHash, auditEventId: committed.events[1].eventId,
        requeueEligible: false, executionStarted: false, automaticRetry: false,
      });
    },

    async revokeKey({ providerId, keyId, keyVersion, authorizationToken, fencingToken = null } = {}) {
      const idempotency = await prepareMutationIdempotency({ token: authorizationToken, action: 'REVOKE_PROVIDER_KEY', providerId, fingerprint: { keyId, keyVersion, fencingToken } });
      if (idempotency?.replay) return idempotency.replay;
      if (idempotency?.blocked) return safeResult('BLOCKED', idempotency.reason);
      const currentKey = await db.prepare('SELECT public_key_hash, status FROM wlf_ai_evidence_provider_keys WHERE provider_id=? AND key_id=? AND key_version=?')
        .bind(providerId, keyId, keyVersion).first();
      if (!currentKey || currentKey.status !== 'ACTIVE') return safeResult('BLOCKED', 'key_not_authorized');
      const authorization = await prepareAuthorization({ token: authorizationToken, action: 'REVOKE_PROVIDER_KEY', providerId,
        keyFingerprint: currentKey.public_key_hash, scope: { keyId, keyVersion }, fencingToken });
      if (authorization.status !== 'AUTHORIZED') return safeResult('BLOCKED', authorization.reason ?? 'authorization_receipt_required_or_invalid');
      const now = clock();
      const replayResult = { revoked: true, providerId, keyId, keyVersion, requeueEligible: false, executionStarted: false, automaticRetry: false };
      const committed = await commitAuthorizedMutation(authorization, [db.prepare(
        'UPDATE wlf_ai_evidence_provider_keys SET status = ?, revoked_at = ? ' +
        'WHERE provider_id = ? AND key_id = ? AND key_version = ? AND status = ?',
      ).bind('REVOKED', now.toISOString(), providerId, keyId, keyVersion, 'ACTIVE')], [{
        eventType: 'KEY_REVOKED', providerId, keyId, keyVersion,
        reasonCode: 'key_revoked', detail: { keyVersion, keyFingerprint: currentKey.public_key_hash },
      }], idempotency, replayResult);
      if (committed?.idempotentReplay) return committed.result;
      if (!committed) return safeResult('BLOCKED', 'authorization_receipt_already_consumed');
      if (Number(committed.batchResult?.[1]?.meta?.changes ?? 0) !== 1) return safeResult('BLOCKED', 'key_not_authorized');
      return Object.freeze({ revoked: true, auditEventId: committed.events[1].eventId,
        requeueEligible: false, executionStarted: false, automaticRetry: false });
    },

    async revokeProvider({ providerId, authorizationToken, fencingToken = null } = {}) {
      const idempotency = await prepareMutationIdempotency({ token: authorizationToken, action: 'REVOKE_PROVIDER', providerId, fingerprint: { fencingToken } });
      if (idempotency?.replay) return idempotency.replay;
      if (idempotency?.blocked) return safeResult('BLOCKED', idempotency.reason);
      const provider = await db.prepare('SELECT status FROM wlf_ai_evidence_providers WHERE provider_id = ?')
        .bind(providerId).first();
      if (!provider || provider.status !== 'ACTIVE') return safeResult('BLOCKED', 'provider_not_authorized');
      const activeKeys = await db.prepare('SELECT public_key_hash FROM wlf_ai_evidence_provider_keys WHERE provider_id=? AND status=? ORDER BY public_key_hash')
        .bind(providerId, 'ACTIVE').all();
      if (!activeKeys.results.length) return safeResult('BLOCKED', 'provider_has_no_active_keys');
      const fingerprints = activeKeys.results.map((key) => key.public_key_hash);
      const providerFingerprint = await sha256(fingerprints.join(':'), cryptoApi);
      const authorization = await prepareAuthorization({ token: authorizationToken, action: 'REVOKE_PROVIDER', providerId,
        keyFingerprint: providerFingerprint, scope: { activeKeyFingerprints: fingerprints }, fencingToken });
      if (authorization.status !== 'AUTHORIZED') return safeResult('BLOCKED', authorization.reason ?? 'authorization_receipt_required_or_invalid');
      const now = clock();
      const replayResult = { revoked: true, providerId, requeueEligible: false, executionStarted: false, automaticRetry: false };
      const committed = await commitAuthorizedMutation(authorization, [
        db.prepare('UPDATE wlf_ai_evidence_providers SET status = ?, updated_at = ? WHERE provider_id = ? AND status = ?')
          .bind('REVOKED', now.toISOString(), providerId, 'ACTIVE'),
        db.prepare('UPDATE wlf_ai_evidence_provider_keys SET status = ?, revoked_at = ? WHERE provider_id = ? AND status = ?')
          .bind('REVOKED', now.toISOString(), providerId, 'ACTIVE'),
      ], [{
        eventType: 'PROVIDER_REVOKED', providerId,
        reasonCode: 'provider_revoked', detail: { providerId, activeKeyFingerprints: fingerprints },
      }], idempotency, replayResult);
      if (committed?.idempotentReplay) return committed.result;
      if (!committed) return safeResult('BLOCKED', 'authorization_receipt_already_consumed');
      return Object.freeze({ revoked: true, auditEventId: committed.events[1].eventId,
        requeueEligible: false, executionStarted: false, automaticRetry: false });
    },

    async verifyAndRecordEvidence(envelope) {
      const providerId = envelope?.providerId ?? null;
      const evidenceId = envelope?.evidenceId ?? null;
      const provider = typeof providerId === 'string'
        ? await db.prepare('SELECT status FROM wlf_ai_evidence_providers WHERE provider_id = ?').bind(providerId).first()
        : null;
      if (!provider || provider.status !== 'ACTIVE') {
        return insertRejected({ providerId, evidenceId, reasonCode: 'provider_not_authorized' });
      }
      const key = await db.prepare(
        'SELECT key_version, algorithm, public_key_pem, public_key_hash, status, valid_from, valid_until ' +
        'FROM wlf_ai_evidence_provider_keys WHERE provider_id = ? AND key_id = ? AND key_version = ? LIMIT 1',
      ).bind(providerId, envelope?.keyId, envelope?.keyVersion).first();
      if (!key || key.status !== 'ACTIVE') {
        return insertRejected({ providerId, evidenceId, keyId: envelope?.keyId, keyVersion: envelope?.keyVersion, reasonCode: 'key_not_authorized' });
      }
      const now = clock();
      if (!iso(key.valid_from) || !iso(key.valid_until) || now.toISOString() < key.valid_from || now.toISOString() >= key.valid_until) {
        return insertRejected({ providerId, evidenceId, keyId: envelope?.keyId, keyVersion: envelope?.keyVersion, reasonCode: 'key_expired_or_not_yet_valid' });
      }
      const normalized = await normalizeEvidenceProviderEnvelope(envelope?.evidence, {
        allowedProviderIds: [providerId],
        verifySignature: async (input) => verifySignature({
          ...input, keyId: envelope.keyId, keyVersion: envelope.keyVersion,
          publicKeyPem: key.public_key_pem, publicKeyHash: key.public_key_hash,
        }),
        clock,
      });
      if (!normalized.valid) {
        return insertRejected({ providerId, evidenceId, keyId: envelope?.keyId, keyVersion: envelope?.keyVersion,
          reasonCode: normalized.reason === 'provider_signature_invalid' ? 'signature_invalid' : 'invalid_evidence_envelope' });
      }
      if (normalized.evidence.evidenceId !== evidenceId
        || normalized.evidence.providerId !== providerId
        || normalized.evidence.subject.fencingToken < 1) {
        return insertRejected({ providerId, evidenceId, keyId: envelope.keyId, keyVersion: envelope.keyVersion, reasonCode: 'evidence_subject_mismatch' });
      }
      let subjectMatches = false;
      try { subjectMatches = await verifySubjectBinding(normalized.evidence.subject) === true; } catch { subjectMatches = false; }
      if (!subjectMatches) {
        return insertRejected({ providerId, evidenceId, keyId: envelope.keyId, keyVersion: envelope.keyVersion,
          reasonCode: 'evidence_subject_mismatch', detail: { evidenceHash: normalized.evidence.subject.evidenceHash } });
      }
      const detail = {
        evidenceHash: normalized.evidence.subject.evidenceHash,
        taskId: normalized.evidence.subject.taskId,
        attemptId: normalized.evidence.subject.attemptId,
        fencingToken: normalized.evidence.subject.fencingToken,
        decision: normalized.evidence.subject.decision,
      };
      try {
        const occurredAt = clock().toISOString();
        const committed = await auditCoordinator.commit({
          statements: [db.prepare(
            'INSERT INTO wlf_ai_evidence_replay_ledger(' +
            'provider_id, evidence_id, key_id, key_version, evidence_hash, task_id, attempt_id, fencing_token, decision, status, reason_code, first_seen_at' +
            ') VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          ).bind(providerId, evidenceId, envelope.keyId, envelope.keyVersion, detail.evidenceHash,
            detail.taskId, detail.attemptId, detail.fencingToken, detail.decision, 'ACCEPTED', 'evidence_verified', occurredAt)],
          events: [{
            eventType: 'EVIDENCE_ACCEPTED', providerId, keyId: envelope.keyId,
            keyVersion: envelope.keyVersion, evidenceId, reasonCode: 'evidence_verified', detail,
          }],
        });
        return safeResult('ACCEPTED', 'evidence_verified', {
          auditEventId: committed.events[0].eventId, evidenceId, providerId,
        });
      } catch {
        return insertRejected({
          providerId, evidenceId, keyId: envelope.keyId, keyVersion: envelope.keyVersion,
          reasonCode: 'evidence_replay_detected', detail,
        });
      }
    },

    async inspect() {
      const [providers, keys, replay, events, head] = await Promise.all([
        db.prepare('SELECT provider_id, status, created_at, updated_at FROM wlf_ai_evidence_providers ORDER BY provider_id').all(),
        db.prepare('SELECT provider_id, key_id, key_version, algorithm, public_key_hash, status, valid_from, valid_until, created_at, revoked_at FROM wlf_ai_evidence_provider_keys ORDER BY provider_id, key_id, key_version').all(),
        db.prepare('SELECT provider_id, evidence_id, key_id, key_version, evidence_hash, task_id, attempt_id, fencing_token, decision, status, reason_code, first_seen_at FROM wlf_ai_evidence_replay_ledger ORDER BY first_seen_at, evidence_id').all(),
        db.prepare('SELECT event_id, event_type, provider_id, key_id, key_version, evidence_id, occurred_at, reason_code, detail_hash, previous_hash, record_hash FROM wlf_ai_evidence_registry_events ORDER BY rowid').all(),
        db.prepare('SELECT head_hash, version FROM wlf_ai_evidence_registry_head WHERE singleton = 1').first(),
      ]);
      const auditVerification = await auditCoordinator.verify();
      return Object.freeze({
        providers: providers.results, keys: keys.results, replay: replay.results,
        events: events.results, head, auditVerification,
      });
    },
  });
}
