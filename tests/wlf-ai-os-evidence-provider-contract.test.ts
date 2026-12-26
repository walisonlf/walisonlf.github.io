import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEvidenceProviderSigningPayload,
  EVIDENCE_PROVIDER_PROTOCOL,
  normalizeEvidenceProviderEnvelope,
} from '../wlf-ai-os/evidence-provider-contract.mjs';

const NOW = new Date('2026-12-26T14:00:00.000Z');
const HASH = 'a'.repeat(64);
const UUID = '21111111-1111-4111-8111-000000000001';
const SUBJECT = Object.freeze({
  taskId: UUID,
  attemptId: '21111111-1111-4111-8111-000000000002',
  fencingToken: 7,
  effectKeyHash: HASH,
  ownerAttestationEventId: '21111111-1111-4111-8111-000000000003',
  ownerAttestationRecordHash: 'b'.repeat(64),
  independentReviewEventId: '21111111-1111-4111-8111-000000000004',
  independentReviewRecordHash: 'c'.repeat(64),
  decision: 'NOT_APPLIED',
  evidenceHash: 'd'.repeat(64),
});
function envelope(overrides: Record<string, unknown> = {}) {
  return {
    protocol: EVIDENCE_PROVIDER_PROTOCOL,
    providerId: 'test-provider',
    evidenceId: '21111111-1111-4111-8111-000000000005',
    issuedAt: '2026-12-26T13:59:00.000Z',
    expiresAt: '2026-12-26T14:05:00.000Z',
    subject: { ...SUBJECT },
    signatureAlgorithm: 'Ed25519',
    signature: 'A'.repeat(86),
    ...overrides,
  };
}
const validSignature = async ({ payload, signature }: { payload: string; signature: string }) =>
  payload.length > 0 && signature === 'A'.repeat(86);

test('contrato normaliza evidência assinada e vincula revisão independente', async () => {
  const result = await normalizeEvidenceProviderEnvelope(envelope(), {
    allowedProviderIds: ['test-provider'],
    verifySignature: validSignature,
    clock: () => NOW,
  });
  assert.equal(result.valid, true);
  if (!result.valid) return;
  assert.equal(result.evidence.subject.independentReviewRecordHash, SUBJECT.independentReviewRecordHash);
  assert.equal(result.evidence.subject.ownerAttestationEventId, SUBJECT.ownerAttestationEventId);
  assert.equal(result.evidence.idempotencyKey, 'test-provider:21111111-1111-4111-8111-000000000005');
});

test('provider não listado é rejeitado antes de verificar assinatura', async () => {
  let calls = 0;
  const result = await normalizeEvidenceProviderEnvelope(envelope(), {
    allowedProviderIds: [],
    verifySignature: async () => { calls += 1; return true; },
    clock: () => NOW,
  });
  assert.deepEqual(result, { valid: false, reason: 'invalid_or_untrusted_provider_envelope' });
  assert.equal(calls, 0);
});

test('assinatura inválida falha fechada e ignora flag de verificação fornecida pelo provider', async () => {
  const result = await normalizeEvidenceProviderEnvelope({
    ...envelope(),
    verified: true,
  }, {
    allowedProviderIds: ['test-provider'],
    verifySignature: async () => false,
    clock: () => NOW,
  });
  assert.equal(result.valid, false);
  if (!result.valid) assert.equal(result.reason, 'invalid_or_untrusted_provider_envelope');
});

test('subject divergente, fencing token inválido e campos extras são rejeitados', async () => {
  const altered = envelope({ subject: { ...SUBJECT, fencingToken: 0 } });
  const result = await normalizeEvidenceProviderEnvelope(altered, {
    allowedProviderIds: ['test-provider'],
    verifySignature: validSignature,
    clock: () => NOW,
  });
  assert.deepEqual(result, { valid: false, reason: 'invalid_provider_subject_binding' });
  const extra = await normalizeEvidenceProviderEnvelope({
    ...envelope(), rawDocument: 'must-not-be-accepted',
  }, {
    allowedProviderIds: ['test-provider'],
    verifySignature: validSignature,
    clock: () => NOW,
  });
  assert.equal(extra.valid, false);
});

test('evidência expirada ou com validade excessiva é rejeitada', async () => {
  const expired = await normalizeEvidenceProviderEnvelope(envelope({
    expiresAt: '2026-12-26T13:59:59.000Z',
  }), {
    allowedProviderIds: ['test-provider'],
    verifySignature: validSignature,
    clock: () => NOW,
  });
  assert.deepEqual(expired, { valid: false, reason: 'provider_evidence_expired_or_outside_time_window' });
  const tooLong = await normalizeEvidenceProviderEnvelope(envelope({
    expiresAt: '2026-12-26T14:30:00.000Z',
  }), {
    allowedProviderIds: ['test-provider'],
    verifySignature: validSignature,
    clock: () => NOW,
  });
  assert.deepEqual(tooLong, { valid: false, reason: 'provider_evidence_expired_or_outside_time_window' });
});

test('payload de assinatura é canônico e não inclui campos extras', () => {
  const input = envelope();
  const first = buildEvidenceProviderSigningPayload(input);
  Object.assign(input, { untrustedExtra: 'ignored by builder but rejected by validator' });
  assert.equal(buildEvidenceProviderSigningPayload(input), first);
});

test('verificações concorrentes são isoladas, determinísticas e não compartilham estado', async () => {
  let calls = 0;
  const input = envelope();
  const results = await Promise.all(Array.from({ length: 8 }, () =>
    normalizeEvidenceProviderEnvelope(input, {
      allowedProviderIds: ['test-provider'],
      verifySignature: async ({ payload }: { payload: string }) => {
        calls += 1;
        await Promise.resolve();
        return payload === buildEvidenceProviderSigningPayload(input);
      },
      clock: () => NOW,
    })));
  assert.equal(calls, 8);
  assert.ok(results.every((result) => result.valid));
  assert.ok(results.every((result) => result.valid
    && result.evidence.idempotencyKey === results[0]!.evidence.idempotencyKey));
  assert.ok(results.every((result) => result.valid
    && result.evidence.subject.fencingToken === 7));
});
