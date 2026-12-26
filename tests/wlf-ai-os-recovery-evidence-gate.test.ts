import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateRecoveryEvidenceGate } from '../wlf-ai-os/recovery-evidence-gate.mjs';

const HASH_A = 'a'.repeat(64);
const HASH_B = 'b'.repeat(64);
const HASH_C = 'c'.repeat(64);
const HASH_D = 'd'.repeat(64);

function fixture({ states = ['UNKNOWN'], decisions = ['NOT_APPLIED'] } = {}) {
  const effects = states.map((state, index) => ({
    effectKeyHash: index === 0 ? HASH_A : HASH_B,
    state,
    attemptId: '00000000-0000-4000-8000-00000000000' + (index + 1),
    fencingToken: index + 1,
    ownerReconciliation: {
      latest: { decision: decisions[index] ?? 'NOT_APPLIED', evidenceHash: HASH_C, eventId: 'owner-event-' + (index + 1), recordHash: HASH_C },
    },
    independentReview: {
      latest: { decision: 'CONFIRMED', eventId: 'review-event-' + (index + 1), recordHash: HASH_D, targetEventId: 'owner-event-' + (index + 1), targetRecordHash: HASH_C },
    },
  }));
  const dossier = {
    valid: true,
    blocked: true,
    manualReviewRequired: true,
    task: { taskId: '00000000-0000-4000-8000-000000000099' },
    audit: { chainValid: true, headHashMatches: true },
    effectReconciliation: { requeueEligible: false },
    effects,
  };
  const evidence = effects.map((effect, index) => ({
    effectKeyHash: effect.effectKeyHash,
    attemptId: effect.attemptId,
    fencingToken: effect.fencingToken,
    decision: 'NOT_APPLIED',
    evidenceHash: index === 0 ? HASH_B : HASH_A,
    ownerAttestationHash: HASH_C,
    independentReviewEventId: 'review-event-' + (index + 1),
    independentReviewRecordHash: HASH_D,
  }));
  return { dossier, evidence };
}

async function verifier(_item: object, subject: object): Promise<object> {
  return { verified: true, subject };
}

test('evidência independente completa não libera ledger UNKNOWN nem autoriza requeue', async () => {
  const input = fixture();
  const result = await evaluateRecoveryEvidenceGate({ ...input, verifyEvidence: verifier });
  assert.equal(result.status, 'TECHNICAL_LEDGER_UNRESOLVED');
  assert.equal(result.verifiedEvidenceCount, 1);
  assert.equal(result.blocked, true);
  assert.equal(result.requeueEligible, false);
  assert.equal(result.ownerAuthorizationRequired, true);
  assert.equal(result.executionStarted, false);
  assert.equal(result.sideEffects, false);
  assert.equal(result.automaticRetry, false);
});

test('evidência órfã ou sem efeito correspondente falha fechada', async () => {
  const input = fixture();
  input.evidence.push({
    effectKeyHash: 'e'.repeat(64), attemptId: 'orphan-attempt', fencingToken: 99,
    decision: 'NOT_APPLIED', evidenceHash: HASH_B, ownerAttestationHash: HASH_C,
    independentReviewEventId: 'orphan-review', independentReviewRecordHash: HASH_D,
  });
  const result = await evaluateRecoveryEvidenceGate({ ...input, verifyEvidence: verifier });
  assert.equal(result.status, 'EVIDENCE_NOT_VERIFIED');
  assert.equal(result.requeueEligible, false);
});

test('verificador com campos extras no subject não satisfaz binding exato', async () => {
  const input = fixture();
  const result = await evaluateRecoveryEvidenceGate({
    ...input,
    verifyEvidence: async (_item: object, subject: object) => ({
      verified: true, subject: { ...subject, unexpected: 'extra' },
    }),
  });
  assert.equal(result.status, 'EVIDENCE_NOT_VERIFIED');
  assert.equal(result.requeueEligible, false);
});

test('evidência faltante mantém bloqueio', async () => {
  const input = fixture({ states: ['UNKNOWN', 'RESERVED'] });
  input.evidence.pop();
  const result = await evaluateRecoveryEvidenceGate({ ...input, verifyEvidence: verifier });
  assert.equal(result.status, 'EVIDENCE_INCOMPLETE');
  assert.equal(result.missingEvidenceCount, 1);
  assert.equal(result.requeueEligible, false);
});

test('verificador que não confirma a evidência mantém bloqueio', async () => {
  const input = fixture();
  const result = await evaluateRecoveryEvidenceGate({
    ...input,
    verifyEvidence: async () => ({ verified: false }),
  });
  assert.equal(result.status, 'EVIDENCE_NOT_VERIFIED');
  assert.equal(result.rejectedEvidenceCount, 1);
  assert.equal(result.requeueEligible, false);
});

test('binding de identidade divergente não é aceito', async () => {
  const input = fixture();
  const result = await evaluateRecoveryEvidenceGate({
    ...input,
    verifyEvidence: async () => ({ verified: true, subject: { attemptId: 'different' } }),
  });
  assert.equal(result.status, 'EVIDENCE_NOT_VERIFIED');
  assert.equal(result.requeueEligible, false);
});

test('evidência NOT_APPLIED não contradiz reconciliação humana APPLIED', async () => {
  const input = fixture({ decisions: ['APPLIED'] });
  const result = await evaluateRecoveryEvidenceGate({ ...input, verifyEvidence: verifier });
  assert.equal(result.status, 'EVIDENCE_NOT_VERIFIED');
  assert.equal(result.requeueEligible, false);
});

test('revisão independente CHALLENGED não satisfaz o gate', async () => {
  const input = fixture();
  input.dossier.effects[0]!.independentReview.latest!.decision = 'CHALLENGED';
  const result = await evaluateRecoveryEvidenceGate({ ...input, verifyEvidence: verifier });
  assert.equal(result.status, 'EVIDENCE_NOT_VERIFIED');
  assert.equal(result.rejectedEvidenceCount, 1);
  assert.equal(result.requeueEligible, false);
});

test('revisão independente obsoleta ou com hash divergente falha fechada', async () => {
  const input = fixture();
  input.evidence[0]!.independentReviewRecordHash = HASH_A;
  const result = await evaluateRecoveryEvidenceGate({ ...input, verifyEvidence: verifier });
  assert.equal(result.status, 'EVIDENCE_NOT_VERIFIED');
  assert.equal(result.requeueEligible, false);
});

test('ausência de revisão independente falha fechada', async () => {
  const input = fixture();
  Object.assign(input.dossier.effects[0]!.independentReview, { latest: null });
  const result = await evaluateRecoveryEvidenceGate({ ...input, verifyEvidence: verifier });
  assert.equal(result.status, 'EVIDENCE_NOT_VERIFIED');
  assert.equal(result.requeueEligible, false);
});

test('ledger COMMITTED permanece classificado como efeito aplicado', async () => {
  const input = fixture({ states: ['COMMITTED'] });
  const result = await evaluateRecoveryEvidenceGate({ ...input, verifyEvidence: verifier });
  assert.equal(result.status, 'EFFECT_APPLIED');
  assert.equal(result.requeueEligible, false);
});

test('cadeia de auditoria inválida falha antes de consultar verificador', async () => {
  const input = fixture();
  input.dossier.audit.chainValid = false;
  let calls = 0;
  const result = await evaluateRecoveryEvidenceGate({
    ...input,
    verifyEvidence: async () => { calls += 1; return { verified: true }; },
  });
  assert.equal(result.status, 'AUDIT_INCONSISTENT');
  assert.equal(calls, 0);
  assert.equal(result.requeueEligible, false);
});

test('ausência de efeitos não é autorização implícita', async () => {
  const input = fixture();
  input.dossier.effects = [];
  input.evidence = [];
  const result = await evaluateRecoveryEvidenceGate({ ...input, verifyEvidence: verifier });
  assert.equal(result.status, 'NO_EFFECT_RECORDS');
  assert.equal(result.requeueEligible, false);
});

test('erro no verificador fecha a decisão sem propagar exceção', async () => {
  const input = fixture();
  const result = await evaluateRecoveryEvidenceGate({
    ...input,
    verifyEvidence: async () => { throw new Error('provider unavailable'); },
  });
  assert.equal(result.status, 'EVIDENCE_NOT_VERIFIED');
  assert.equal(result.requeueEligible, false);
});
