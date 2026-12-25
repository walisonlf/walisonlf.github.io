import { verifyAuditChain } from './audit.mjs';

const HASH_PATTERN = /^[a-f0-9]{64}$/i;

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function firstRecordFailure(errors) {
  for (const error of errors) {
    const match = /:(\d+)$/.exec(error);
    if (match) return Number(match[1]);
  }
  return null;
}

/**
 * Inspects an already-loaded WLF-AUDIT snapshot without reading or writing storage.
 *
 * The head shape mirrors the read-only D1 projection:
 * { head_hash: string | null, version: number }.
 *
 * @param {Array<object>} records Ordered audit records loaded by a trusted caller.
 * @param {{head_hash: string | null, version: number} | null} head Persisted chain head.
 */
export function inspectAuditSnapshot(records, head) {
  const chain = verifyAuditChain(records);
  const errors = [...chain.errors];
  const recordCount = Array.isArray(records) ? records.length : null;
  const last = Array.isArray(records) && records.length > 0
    ? records[records.length - 1]
    : null;
  const lastRecordHash = isRecord(last) && typeof last.recordHash === 'string'
    && HASH_PATTERN.test(last.recordHash)
    ? last.recordHash
    : null;

  if (head === null || head === undefined) {
    errors.push('audit_head_unavailable');
    return Object.freeze({
      status: chain.valid ? 'unavailable' : 'invalid',
      valid: false,
      recordCount,
      headVersion: null,
      headHashMatches: null,
      lastRecordHash,
      firstFailureIndex: firstRecordFailure(errors),
      failureLocation: firstRecordFailure(errors) === null
        ? 'chain_head'
        : 'record:' + firstRecordFailure(errors),
      errors: Object.freeze(errors),
    });
  }

  if (!isRecord(head)) {
    errors.push('audit_head_invalid');
  } else {
    if (!Number.isSafeInteger(head.version) || head.version < 0) {
      errors.push('audit_head_version_invalid');
    }
    if (head.head_hash !== null
      && (typeof head.head_hash !== 'string' || !HASH_PATTERN.test(head.head_hash))) {
      errors.push('audit_head_hash_invalid');
    }
  }

  let headHashMatches = null;
  if (isRecord(head)
    && (head.head_hash === null || (typeof head.head_hash === 'string' && HASH_PATTERN.test(head.head_hash)))) {
    headHashMatches = head.head_hash === lastRecordHash;
    if (!headHashMatches) errors.push('audit_head_hash_mismatch');
  }

  if (isRecord(head) && Number.isSafeInteger(head.version) && head.version >= 0
    && recordCount !== null && head.version !== recordCount) {
    errors.push('audit_head_version_mismatch');
  }

  const firstFailureIndex = firstRecordFailure(errors);
  return Object.freeze({
    status: errors.length === 0 ? 'valid' : 'invalid',
    valid: errors.length === 0,
    recordCount,
    headVersion: isRecord(head) && Number.isSafeInteger(head.version) ? head.version : null,
    headHashMatches,
    lastRecordHash,
    firstFailureIndex,
    failureLocation: firstFailureIndex !== null
      ? 'record:' + firstFailureIndex
      : errors.length === 0
        ? null
        : errors.some((error) => error.startsWith('audit_head_')) ? 'chain_head' : 'snapshot',
    errors: Object.freeze(errors),
  });
}
