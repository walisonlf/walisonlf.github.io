import { createD1AuditTransactionCoordinator } from './d1-audit-transaction-coordinator.mjs';

const HEX_256 = /^[0-9a-f]{64}$/;
const ACTION = /^[A-Z][A-Z0-9_]{2,79}$/;
function isRecord(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }
function toHex(buffer) { return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join(''); }
async function sha256(value, cryptoApi) {
  return toHex(await cryptoApi.subtle.digest('SHA-256', new TextEncoder().encode(value)));
}
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (!isRecord(value)) return value;
  return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])]));
}
function scopeFor({ action, providerId, keyFingerprint, fencingToken = null, scope = {} }) {
  if (!ACTION.test(String(action)) || typeof providerId !== 'string'
    || !/^[a-z0-9][a-z0-9._-]{1,79}$/.test(providerId) || !HEX_256.test(String(keyFingerprint))
    || !isRecord(scope) || (fencingToken !== null && (!Number.isSafeInteger(fencingToken) || fencingToken < 1))) {
    throw new TypeError('invalid_owner_authorization_scope');
  }
  return Object.freeze({ action, providerId, keyFingerprint, fencingToken, scope: canonical(scope) });
}
function blocked(reason) {
  return Object.freeze({ status: 'BLOCKED', reason, blocked: true,
    requeueEligible: false, executionStarted: false, automaticRetry: false });
}

/**
 * Principal identifiers must be injected by a trusted host authentication layer.
 * Caller-supplied display names or request-body identity claims are not authentication.
 */
export function createD1OwnerAuthorizationReceipts(db, {
  cryptoApi = globalThis.crypto, clock = () => new Date(),
} = {}) {
  if (!isRecord(db) || typeof db.prepare !== 'function' || typeof db.batch !== 'function') throw new TypeError('invalid_d1_binding');
  if (!cryptoApi || typeof cryptoApi.randomUUID !== 'function' || typeof cryptoApi.subtle?.digest !== 'function') {
    throw new TypeError('web_crypto_unavailable');
  }
  const coordinator = createD1AuditTransactionCoordinator(db, { cryptoApi, clock });

  async function issue({
    action, providerId, keyFingerprint, fencingToken = null, scope = {},
    registeredByPrincipal, approvedByPrincipal, ttlMs = 5 * 60 * 1000,
  } = {}) {
    const target = scopeFor({ action, providerId, keyFingerprint, fencingToken, scope });
    if (typeof registeredByPrincipal !== 'string' || !registeredByPrincipal
      || typeof approvedByPrincipal !== 'string' || !approvedByPrincipal
      || !Number.isSafeInteger(ttlMs) || ttlMs < 1000 || ttlMs > 15 * 60 * 1000) {
      throw new TypeError('invalid_owner_authorization_approval');
    }
    const registeredByHash = await sha256(registeredByPrincipal, cryptoApi);
    const approvedByHash = await sha256(approvedByPrincipal, cryptoApi);
    if (registeredByHash === approvedByHash) return blocked('separation_of_duties_violation');
    const now = clock();
    if (!(now instanceof Date) || !Number.isFinite(now.getTime())) throw new TypeError('invalid_owner_authorization_clock');
    const issuedAt = now.toISOString(), expiresAt = new Date(now.getTime() + ttlMs).toISOString();
    const receiptId = cryptoApi.randomUUID(), nonce = cryptoApi.randomUUID();
    const nonceHash = await sha256(nonce, cryptoApi);
    const scopeHash = await sha256(JSON.stringify(target), cryptoApi);
    const committed = await coordinator.commit({
      statements: [db.prepare(
        'INSERT INTO wlf_ai_owner_authorization_receipts(receipt_id,action,provider_id,key_fingerprint,scope_hash,nonce_hash,registered_by_hash,approved_by_hash,issued_at,expires_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
      ).bind(receiptId,target.action,target.providerId,target.keyFingerprint,scopeHash,nonceHash,registeredByHash,approvedByHash,issuedAt,expiresAt)],
      events: [{
        eventType: 'OWNER_AUTHORIZATION_RECEIPT_ISSUED', providerId: target.providerId,
        reasonCode: 'owner_authorization_receipt_issued',
        detail: { receiptId, action: target.action, keyFingerprint: target.keyFingerprint, scopeHash,
          registeredByHash, approvedByHash, issuedAt, expiresAt },
      }],
    });
    return Object.freeze({ status: 'ISSUED', receiptId, token: receiptId + '.' + nonce,
      action: target.action, providerId: target.providerId, keyFingerprint: target.keyFingerprint,
      scopeHash, issuedAt, expiresAt, auditEventId: committed.events[0].eventId,
      requeueEligible: false, executionStarted: false, automaticRetry: false });
  }

  async function consume({ token, action, providerId, keyFingerprint, fencingToken = null, scope = {} } = {}) {
    let target;
    try { target = scopeFor({ action, providerId, keyFingerprint, fencingToken, scope }); }
    catch { return blocked('authorization_scope_invalid'); }
    if (typeof token !== 'string') return blocked('authorization_receipt_required');
    const separator = token.indexOf('.');
    if (separator < 1 || separator === token.length - 1) return blocked('authorization_receipt_invalid');
    const receiptId = token.slice(0, separator), nonce = token.slice(separator + 1);
    if (!/^[0-9a-f-]{36}$/i.test(receiptId) || !/^[0-9a-f-]{36}$/i.test(nonce)) return blocked('authorization_receipt_invalid');
    const nonceHash = await sha256(nonce, cryptoApi);
    const receipt = await db.prepare(
      'SELECT receipt_id,action,provider_id,key_fingerprint,scope_hash,nonce_hash,expires_at FROM wlf_ai_owner_authorization_receipts WHERE receipt_id=?',
    ).bind(receiptId).first();
    if (!receipt || receipt.nonce_hash !== nonceHash) return blocked('authorization_receipt_invalid');
    const scopeHash = await sha256(JSON.stringify(target), cryptoApi);
    if (receipt.action !== target.action || receipt.provider_id !== target.providerId
      || receipt.key_fingerprint !== target.keyFingerprint || receipt.scope_hash !== scopeHash) {
      return blocked('authorization_receipt_scope_mismatch');
    }
    const now = clock();
    if (!(now instanceof Date) || !Number.isFinite(now.getTime())) throw new TypeError('invalid_owner_authorization_clock');
    const consumedAt = now.toISOString();
    if (consumedAt >= receipt.expires_at) return blocked('authorization_receipt_expired');
    try {
      const committed = await coordinator.commit({
        statements: [db.prepare(
          'INSERT INTO wlf_ai_owner_authorization_consumptions(receipt_id,consumed_at,action,provider_id,key_fingerprint,scope_hash,fencing_token) VALUES (?,?,?,?,?,?,?)',
        ).bind(receiptId,consumedAt,target.action,target.providerId,target.keyFingerprint,scopeHash,target.fencingToken)],
        events: [{
          eventType: 'OWNER_AUTHORIZATION_RECEIPT_CONSUMED', providerId: target.providerId,
          reasonCode: 'owner_authorization_receipt_consumed',
          detail: { receiptId, action: target.action, keyFingerprint: target.keyFingerprint,
            scopeHash, fencingToken: target.fencingToken, consumedAt },
        }],
      });
      return Object.freeze({ status: 'AUTHORIZED', receiptId, action: target.action,
        providerId: target.providerId, keyFingerprint: target.keyFingerprint,
        fencingToken: target.fencingToken, auditEventId: committed.events[0].eventId,
        requeueEligible: false, executionStarted: false, automaticRetry: false });
    } catch (error) {
      const message = String(error?.message ?? error).toLowerCase();
      if (message.includes('unique') || message.includes('constraint')) return blocked('authorization_receipt_already_consumed');
      if (message.includes('scope_or_expiry_mismatch')) return blocked('authorization_receipt_expired_or_scope_mismatch');
      throw error;
    }
  }

  return Object.freeze({
    issue, consume,
    async inspect() {
      const [receipts, consumptions, auditVerification] = await Promise.all([
        db.prepare('SELECT receipt_id,action,provider_id,key_fingerprint,scope_hash,registered_by_hash,approved_by_hash,issued_at,expires_at FROM wlf_ai_owner_authorization_receipts ORDER BY issued_at,receipt_id').all(),
        db.prepare('SELECT receipt_id,consumed_at,action,provider_id,key_fingerprint,scope_hash,fencing_token FROM wlf_ai_owner_authorization_consumptions ORDER BY consumed_at,receipt_id').all(),
        coordinator.verify(),
      ]);
      return Object.freeze({ receipts: receipts.results, consumptions: consumptions.results, auditVerification,
        requeueEligible: false, executionStarted: false, automaticRetry: false });
    },
  });
}
