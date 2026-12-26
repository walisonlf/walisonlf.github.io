import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateHumanAuthorizationGrant } from '../wlf-ai-os/human-authorization-grant.mjs';

const NOW = 1_798_300_000_000;
const HASH_A = 'a'.repeat(64);
const HASH_B = 'b'.repeat(64);

function fixture() {
  const subject = {
    taskId: 'task-synthetic-001',
    attemptId: 'attempt-synthetic-001',
    fencingToken: 7,
    effectKeyHash: HASH_A,
    ownerAttestationEventId: 'owner-event-001',
    ownerAttestationRecordHash: HASH_B,
    independentReviewEventId: 'review-event-001',
    independentReviewRecordHash: HASH_A,
    decision: 'NOT_APPLIED',
    evidenceHash: HASH_B,
  };
  const evidenceGate = {
    status: 'VERIFIED_AWAITING_OWNER_AUTHORIZATION',
    blocked: true,
    ownerAuthorizationRequired: true,
    requeueEligible: false,
    executionStarted: false,
    sideEffects: false,
    automaticRetry: false,
  };
  const grant = {
    grantId: 'grant-synthetic-0001',
    operation: 'RECOVERY_REQUEUE',
    decision: 'APPROVE',
    revoked: false,
    nonce: 'c'.repeat(64),
    ownerIdentity: 'synthetic-owner-01',
    reviewerIdentity: 'synthetic-reviewer-02',
    independentReviewActorIdentity: 'synthetic-reviewer-02',
    authorizationEvidenceHash: HASH_B,
    issuedAtMs: NOW - 30_000,
    expiresAtMs: NOW + 60_000,
    subject: { ...subject },
  };
  return { grant, expectedSubject: subject, evidenceGate };
}

function evaluate(overrides = {}) {
  const input = fixture();
  return evaluateHumanAuthorizationGrant({
    ...input,
    nowMs: NOW,
    consumedGrantIds: [],
    consumedNonces: [],
    ...overrides,
  });
}

test('grant válido registra decisão sem permitir execução ou requeue', () => {
  const result = evaluate();
  assert.equal(result.status, 'HUMAN_AUTHORIZATION_VALIDATED');
  assert.equal(result.authorizationDecisionValidated, true);
  assert.equal(result.executionPermitted, false);
  assert.equal(result.requeueEligible, false);
  assert.equal(result.sideEffects, false);
  assert.equal(result.automaticRetry, false);
});

test('subject divergente ou com campo extra falha fechado', () => {
  const input = fixture();
  Object.assign(input.grant.subject, { unexpected: 'extra' });
  const result = evaluate(input);
  assert.equal(result.status, 'GRANT_INVALID_OR_MISMATCHED');
  assert.equal(result.executionPermitted, false);
});

test('campo extra no grant e no expected subject falha fechado', () => {
  const grantExtra = fixture();
  Object.assign(grantExtra.grant, { bypass: true });
  assert.equal(evaluate(grantExtra).status, 'GRANT_INVALID_OR_MISMATCHED');
  const subjectExtra = fixture();
  Object.assign(subjectExtra.expectedSubject, { bypass: true });
  assert.equal(evaluate(subjectExtra).status, 'GRANT_INVALID_OR_MISMATCHED');
});

test('owner e reviewer iguais são rejeitados', () => {
  const input = fixture();
  input.grant.reviewerIdentity = input.grant.ownerIdentity;
  input.grant.independentReviewActorIdentity = input.grant.ownerIdentity;
  const result = evaluate(input);
  assert.equal(result.status, 'IDENTITY_SEPARATION_FAILED');
});

test('reviewer diferente do autor da revisão independente é rejeitado', () => {
  const input = fixture();
  input.grant.independentReviewActorIdentity = 'someone-else';
  const result = evaluate(input);
  assert.equal(result.status, 'IDENTITY_SEPARATION_FAILED');
});

test('grant expirado, futuro ou com validade superior a 15 minutos falha fechado', () => {
  const expired = fixture();
  expired.grant.expiresAtMs = NOW;
  assert.equal(evaluate(expired).status, 'GRANT_EXPIRED_OR_INVALID_TIME');

  const future = fixture();
  future.grant.issuedAtMs = NOW + 1;
  assert.equal(evaluate(future).status, 'GRANT_EXPIRED_OR_INVALID_TIME');

  const long = fixture();
  long.grant.expiresAtMs = long.grant.issuedAtMs + 15 * 60 * 1000 + 1;
  assert.equal(evaluate(long).status, 'GRANT_EXPIRED_OR_INVALID_TIME');
});

test('grant revogado não é aceito', () => {
  const input = fixture();
  input.grant.revoked = true;
  assert.equal(evaluate(input).status, 'GRANT_INVALID_OR_MISMATCHED');
});

test('grant ID ou nonce já consumido é bloqueado contra replay', () => {
  const input = fixture();
  const result = evaluate({
    ...input,
    consumedGrantIds: [input.grant.grantId],
  });
  assert.equal(result.status, 'GRANT_REPLAY_DETECTED');

  const nonceResult = evaluate({
    ...input,
    consumedNonces: [input.grant.nonce],
  });
  assert.equal(nonceResult.status, 'GRANT_REPLAY_DETECTED');
});

test('evidence gate unresolved não pode ser promovido por grant humano', () => {
  const input = fixture();
  input.evidenceGate.status = 'TECHNICAL_LEDGER_UNRESOLVED';
  const result = evaluate(input);
  assert.equal(result.status, 'EVIDENCE_GATE_NOT_READY');
  assert.equal(result.executionPermitted, false);
  assert.equal(result.requeueEligible, false);
});

test('decisão diferente de APPROVE é rejeitada', () => {
  const input = fixture();
  input.grant.decision = 'CHALLENGE';
  assert.equal(evaluate(input).status, 'GRANT_INVALID_OR_MISMATCHED');
});

test('evidence hash divergente é rejeitado', () => {
  const input = fixture();
  input.grant.authorizationEvidenceHash = HASH_A;
  assert.equal(evaluate(input).status, 'AUTHORIZATION_EVIDENCE_MISMATCH');
});

test('ausência de replay observations falha fechado', () => {
  const input = fixture();
  const result = evaluateHumanAuthorizationGrant({
    ...input,
    nowMs: NOW,
    consumedGrantIds: undefined as unknown as string[],
    consumedNonces: undefined as unknown as string[],
  });
  assert.equal(result.status, 'INVALID_GRANT_INPUT');
});
