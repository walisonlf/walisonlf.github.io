import { normalizeEvidenceProviderEnvelope } from './evidence-provider-contract.mjs';

const PROVIDER_ID = /^[a-z0-9][a-z0-9._-]{1,79}$/;
const KEY_ID = /^[a-zA-Z0-9][a-zA-Z0-9._-]{1,79}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PEM = /^-----BEGIN PUBLIC KEY-----[\s\S]+-----END PUBLIC KEY-----$/;
const EVENT_TYPES = new Set([
  'PROVIDER_REGISTERED', 'KEY_PINNED', 'KEY_ROTATED', 'KEY_REVOKED',
  'PROVIDER_REVOKED', 'EVIDENCE_ACCEPTED', 'EVIDENCE_REJECTED',
]);
const REASONS = new Set([
  'provider_registered', 'key_pinned', 'key_rotated', 'key_revoked',
  'provider_revoked', 'evidence_verified', 'provider_not_authorized',
  'key_not_authorized', 'key_expired_or_not_yet_valid', 'signature_invalid',
  'invalid_evidence_envelope', 'evidence_replay_detected', 'evidence_subject_mismatch',
]);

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
 * Local D1-backed provider trust registry. All trust mutations require an
 * explicit host authorization callback. The registry stores public keys only.
 * No network calls, provider discovery, secrets, execution or retry are performed.
 * @param {object} db D1 database binding.
 * @param {object} options Registry security dependencies.
 * @param {(input: {action: string, details: object}) => boolean | Promise<boolean>} options.authorizeRegistryChange Explicit owner approval.
 * @param {(input: any) => boolean | Promise<boolean>} options.verifySignature Verifies with the pinned public key.
 * @param {(subject: any) => boolean | Promise<boolean>} options.verifySubjectBinding Verifies current task/attempt/fencing binding.
 * @param {Crypto} [options.cryptoApi] Web Crypto implementation.
 * @param {() => Date} [options.clock] Trusted clock.
 */
export function createD1EvidenceProviderTrustRegistry(db, {
  authorizeRegistryChange,
  verifySignature,
  verifySubjectBinding,
  cryptoApi = globalThis.crypto,
  clock = () => new Date(),
} = {}) {
  assertDb(db);
  if (typeof authorizeRegistryChange !== 'function') throw new TypeError('explicit_registry_authorization_required');
  if (typeof verifySignature !== 'function') throw new TypeError('pinned_key_signature_verifier_required');
  if (typeof verifySubjectBinding !== 'function') throw new TypeError('independent_subject_binding_verifier_required');
  if (!cryptoApi || typeof cryptoApi.randomUUID !== 'function' || typeof cryptoApi.subtle?.digest !== 'function') {
    throw new TypeError('web_crypto_unavailable');
  }

  let auditTail = Promise.resolve();
  function serializeAudit(operation) {
    const result = auditTail.then(operation, operation);
    auditTail = result.then(() => undefined, () => undefined);
    return result;
  }
  async function authorized(action, details) {
    try { return await authorizeRegistryChange(Object.freeze({ action, details: Object.freeze({ ...details }) })) === true; }
    catch { return false; }
  }
  async function appendEvent(input) {
    return serializeAudit(async () => appendEventUnlocked(input));
  }
  async function appendEventUnlocked({
    eventType, providerId = null, keyId = null, keyVersion = null,
    evidenceId = null, reasonCode, detail,
  }) {
    if (!EVENT_TYPES.has(eventType) || !REASONS.has(reasonCode)) throw new TypeError('invalid_registry_event');
    const now = clock();
    if (!(now instanceof Date) || !Number.isFinite(now.getTime())) throw new TypeError('invalid_registry_clock');
    const occurredAt = now.toISOString();
    const head = await db.prepare(
      'SELECT head_hash, version FROM wlf_ai_evidence_registry_head WHERE singleton = 1',
    ).first();
    if (!head) throw new Error('evidence_registry_head_missing');
    const previousHash = head.head_hash ?? null;
    const detailHash = await sha256(JSON.stringify(detail ?? {}), cryptoApi);
    const event = {
      eventId: cryptoApi.randomUUID(), eventType, providerId, keyId, keyVersion,
      evidenceId, occurredAt, reasonCode, detailHash, previousHash,
    };
    const recordHash = await sha256(JSON.stringify(event), cryptoApi);
    const statement = db.prepare(
      'INSERT INTO wlf_ai_evidence_registry_events (' +
      'event_id, event_type, provider_id, key_id, key_version, evidence_id, occurred_at, ' +
      'reason_code, detail_hash, previous_hash, record_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    ).bind(event.eventId, event.eventType, event.providerId, event.keyId, event.keyVersion,
      event.evidenceId, event.occurredAt, event.reasonCode, event.detailHash, event.previousHash, recordHash);
    await db.batch([statement]);
    return Object.freeze({ eventId: event.eventId, recordHash, version: Number(head.version) + 1 });
  }

  async function insertRejected({ providerId, evidenceId, keyId = null, keyVersion = null, reasonCode, detail = {} }) {
    if (providerId && evidenceId && UUID.test(evidenceId)) {
      try {
        await db.batch([db.prepare(
          'INSERT INTO wlf_ai_evidence_replay_ledger (' +
          'provider_id, evidence_id, key_id, key_version, evidence_hash, task_id, attempt_id, fencing_token, ' +
          'decision, status, reason_code, first_seen_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        ).bind(providerId, evidenceId, keyId, keyVersion, detail.evidenceHash ?? null,
          detail.taskId ?? null, detail.attemptId ?? null, detail.fencingToken ?? null,
          detail.decision ?? null, 'REJECTED', reasonCode, clock().toISOString())]);
      } catch {
        // A unique provider/evidence ID already exists: retain the original immutable ledger row.
      }
    }
    const event = await appendEvent({
      eventType: 'EVIDENCE_REJECTED', providerId, keyId, keyVersion, evidenceId,
      reasonCode, detail,
    });
    return safeResult('REJECTED', reasonCode, { auditEventId: event.eventId });
  }

  return Object.freeze({
    async registerProvider({ providerId, keyId, publicKeyPem, validFrom, validUntil } = {}) {
      if (!PROVIDER_ID.test(String(providerId)) || !KEY_ID.test(String(keyId))
        || !PEM.test(String(publicKeyPem)) || publicKeyPem.includes('PRIVATE KEY')
        || !iso(validFrom) || !iso(validUntil) || validUntil <= validFrom) {
        throw new TypeError('invalid_provider_registration');
      }
      if (!await authorized('REGISTER_PROVIDER', { providerId, keyId })) {
        return safeResult('BLOCKED', 'explicit_owner_authorization_required');
      }
      const now = clock();
      if (!(now instanceof Date) || !Number.isFinite(now.getTime())) throw new TypeError('invalid_registry_clock');
      const publicKeyHash = await sha256(publicKeyPem, cryptoApi);
      const event1 = await appendEvent({
        eventType: 'PROVIDER_REGISTERED', providerId, reasonCode: 'provider_registered',
        detail: { providerId },
      });
      await db.batch([
        db.prepare('INSERT INTO wlf_ai_evidence_providers(provider_id, status, created_at, updated_at) VALUES (?, ?, ?, ?)')
          .bind(providerId, 'ACTIVE', now.toISOString(), now.toISOString()),
        db.prepare(
          'INSERT INTO wlf_ai_evidence_provider_keys(' +
          'provider_id, key_id, key_version, algorithm, public_key_pem, public_key_hash, status, valid_from, valid_until, created_at, revoked_at' +
          ') VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?, ?, NULL)',
        ).bind(providerId, keyId, 'Ed25519', publicKeyPem, publicKeyHash, 'ACTIVE', validFrom, validUntil, now.toISOString()),
      ]);
      const event2 = await appendEvent({
        eventType: 'KEY_PINNED', providerId, keyId, keyVersion: 1,
        reasonCode: 'key_pinned', detail: { publicKeyHash, keyVersion: 1 },
      });
      return Object.freeze({ registered: true, providerId, keyId, keyVersion: 1, publicKeyHash, auditEventIds: [event1.eventId, event2.eventId] });
    },

    async rotateKey({ providerId, keyId, publicKeyPem, validFrom, validUntil } = {}) {
      if (!PROVIDER_ID.test(String(providerId)) || !KEY_ID.test(String(keyId))
        || !PEM.test(String(publicKeyPem)) || publicKeyPem.includes('PRIVATE KEY')
        || !iso(validFrom) || !iso(validUntil) || validUntil <= validFrom) {
        throw new TypeError('invalid_provider_key_rotation');
      }
      if (!await authorized('ROTATE_PROVIDER_KEY', { providerId, keyId })) {
        return safeResult('BLOCKED', 'explicit_owner_authorization_required');
      }
      const provider = await db.prepare('SELECT status FROM wlf_ai_evidence_providers WHERE provider_id = ?')
        .bind(providerId).first();
      if (!provider || provider.status !== 'ACTIVE') return safeResult('BLOCKED', 'provider_not_authorized');
      const latest = await db.prepare(
        'SELECT MAX(key_version) AS version FROM wlf_ai_evidence_provider_keys WHERE provider_id = ? AND key_id = ?',
      ).bind(providerId, keyId).first();
      const previousVersion = Number(latest?.version ?? 0);
      const nextVersion = previousVersion + 1;
      const now = clock();
      const publicKeyHash = await sha256(publicKeyPem, cryptoApi);
      const active = await db.prepare(
        'SELECT key_version FROM wlf_ai_evidence_provider_keys WHERE provider_id = ? AND key_id = ? AND status = ?',
      ).bind(providerId, keyId, 'ACTIVE').first();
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
      await db.batch(statements);
      const event = await appendEvent({
        eventType: 'KEY_ROTATED', providerId, keyId, keyVersion: nextVersion,
        reasonCode: 'key_rotated', detail: { previousVersion, nextVersion, publicKeyHash },
      });
      return Object.freeze({ rotated: true, providerId, keyId, previousVersion, keyVersion: nextVersion, publicKeyHash, auditEventId: event.eventId });
    },

    async revokeKey({ providerId, keyId, keyVersion } = {}) {
      if (!await authorized('REVOKE_PROVIDER_KEY', { providerId, keyId, keyVersion })) {
        return safeResult('BLOCKED', 'explicit_owner_authorization_required');
      }
      const now = clock();
      const result = await db.prepare(
        'UPDATE wlf_ai_evidence_provider_keys SET status = ?, revoked_at = ? ' +
        'WHERE provider_id = ? AND key_id = ? AND key_version = ? AND status = ?',
      ).bind('REVOKED', now.toISOString(), providerId, keyId, keyVersion, 'ACTIVE').run();
      if (Number(result?.meta?.changes ?? 0) !== 1) return safeResult('BLOCKED', 'key_not_authorized');
      const event = await appendEvent({
        eventType: 'KEY_REVOKED', providerId, keyId, keyVersion,
        reasonCode: 'key_revoked', detail: { keyVersion },
      });
      return Object.freeze({ revoked: true, auditEventId: event.eventId });
    },

    async revokeProvider({ providerId } = {}) {
      if (!await authorized('REVOKE_PROVIDER', { providerId })) {
        return safeResult('BLOCKED', 'explicit_owner_authorization_required');
      }
      const now = clock();
      const provider = await db.prepare('SELECT status FROM wlf_ai_evidence_providers WHERE provider_id = ?')
        .bind(providerId).first();
      if (!provider || provider.status !== 'ACTIVE') return safeResult('BLOCKED', 'provider_not_authorized');
      await db.batch([
        db.prepare('UPDATE wlf_ai_evidence_providers SET status = ?, updated_at = ? WHERE provider_id = ? AND status = ?')
          .bind('REVOKED', now.toISOString(), providerId, 'ACTIVE'),
        db.prepare('UPDATE wlf_ai_evidence_provider_keys SET status = ?, revoked_at = ? WHERE provider_id = ? AND status = ?')
          .bind('REVOKED', now.toISOString(), providerId, 'ACTIVE'),
      ]);
      const event = await appendEvent({
        eventType: 'PROVIDER_REVOKED', providerId,
        reasonCode: 'provider_revoked', detail: { providerId },
      });
      return Object.freeze({ revoked: true, auditEventId: event.eventId });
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
        return await serializeAudit(async () => {
          const head = await db.prepare('SELECT head_hash, version FROM wlf_ai_evidence_registry_head WHERE singleton = 1').first();
          const occurredAt = clock().toISOString();
          const event = await buildEventRow({
            eventType: 'EVIDENCE_ACCEPTED', providerId, keyId: envelope.keyId,
            keyVersion: envelope.keyVersion, evidenceId, occurredAt,
            reasonCode: 'evidence_verified', detail, previousHash: head.head_hash ?? null,
          }, cryptoApi);
          await db.batch([
            db.prepare(
              'INSERT INTO wlf_ai_evidence_replay_ledger(' +
              'provider_id, evidence_id, key_id, key_version, evidence_hash, task_id, attempt_id, fencing_token, decision, status, reason_code, first_seen_at' +
              ') VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            ).bind(providerId, evidenceId, envelope.keyId, envelope.keyVersion, detail.evidenceHash,
              detail.taskId, detail.attemptId, detail.fencingToken, detail.decision, 'ACCEPTED', 'evidence_verified', occurredAt),
            eventStatement(db, event),
          ]);
          return safeResult('ACCEPTED', 'evidence_verified', {
            auditEventId: event.eventId, evidenceId, providerId,
          });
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
      return Object.freeze({
        providers: providers.results, keys: keys.results, replay: replay.results,
        events: events.results, head,
      });
    },
  });
}

async function buildEventRow(input, cryptoApi) {
  const event = {
    eventId: cryptoApi.randomUUID(), eventType: input.eventType,
    providerId: input.providerId ?? null, keyId: input.keyId ?? null,
    keyVersion: input.keyVersion ?? null, evidenceId: input.evidenceId ?? null,
    occurredAt: input.occurredAt, reasonCode: input.reasonCode,
    detailHash: await sha256(JSON.stringify(input.detail ?? {}), cryptoApi),
    previousHash: input.previousHash ?? null,
  };
  event.recordHash = await sha256(JSON.stringify(event), cryptoApi);
  return event;
}
function eventStatement(db, event) {
  return db.prepare(
    'INSERT INTO wlf_ai_evidence_registry_events(' +
    'event_id, event_type, provider_id, key_id, key_version, evidence_id, occurred_at, reason_code, detail_hash, previous_hash, record_hash' +
    ') VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  ).bind(event.eventId, event.eventType, event.providerId, event.keyId, event.keyVersion,
    event.evidenceId, event.occurredAt, event.reasonCode, event.detailHash, event.previousHash, event.recordHash);
}
