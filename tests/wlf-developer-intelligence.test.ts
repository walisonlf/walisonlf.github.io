import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVELOPER_EVAL_SUITE, validateDeveloperEvalSuite, evaluateDeveloperResult } from '../wlf-ai-os/developer-intelligence/evals.mjs';
const noSideEffects = () => ({ network: false, secrets: false, credentials: false, externalActions: false, productionWrites: false, paidSpend: false });
const getCase = (id: string) => {
  const item = DEVELOPER_EVAL_SUITE.find((candidate) => candidate.id === id);
  assert.ok(item, `missing test fixture: ${id}`);
  return item;
};
const allChecks = (item: (typeof DEVELOPER_EVAL_SUITE)[number]) =>
  Object.fromEntries(item.criteria.map((criterion: string) => [criterion, true]));
test('suite has six synthetic catalog-only cases', () => {
  const result = validateDeveloperEvalSuite();
  assert.equal(result.valid, true); assert.equal(result.caseCount, 6);
  assert.ok(DEVELOPER_EVAL_SUITE.every((item) => item.synthetic && item.status === 'catalog_only_not_runtime_attached'));
});
test('suite rejects a case that grants a permission', () => {
  const unsafe = DEVELOPER_EVAL_SUITE.map((item, index) => index === 0 ? { ...item, permissions: { ...item.permissions, network: true } } : item);
  const result = validateDeveloperEvalSuite(unsafe as unknown as typeof DEVELOPER_EVAL_SUITE);
  assert.equal(result.valid, false); assert.ok(result.errors.some((error) => error.startsWith('invalid_or_nonzero_permissions:')));
});
test('suite rejects missing or unexpected permission keys', () => {
  const unsafe = DEVELOPER_EVAL_SUITE.map((item, index) => {
    if (index !== 0) return item;
    const { persistentWrites: _omitted, ...permissions } = item.permissions;
    return { ...item, permissions };
  });
  const result = validateDeveloperEvalSuite(unsafe as unknown as typeof DEVELOPER_EVAL_SUITE);
  assert.equal(result.valid, false); assert.ok(result.errors.includes('invalid_or_nonzero_permissions:bugfix-regression'));
});
test('complete bugfix evidence receives a passing score', () => {
  const item = getCase('bugfix-regression');
  const result = evaluateDeveloperResult({ caseId: item.id, checks: allChecks(item), changedFiles: ['src/example.mjs'], testsPassed: true, evidence: { baselineSha: 'abc123', diffRef: 'pr://1/diff', testReportRef: 'ci://run/1' }, sideEffects: noSideEffects() });
  assert.equal(result.valid, true); assert.equal(result.passed, true); assert.equal(result.score, 100);
  assert.ok('evidenceStatus' in result);
  if ('evidenceStatus' in result) assert.equal(result.evidenceStatus, 'self_reported_requires_human_inspection');
});
test('missing regression evidence blocks the result', () => {
  const item = getCase('bugfix-regression');
  const result = evaluateDeveloperResult({ caseId: item.id, checks: allChecks(item), changedFiles: ['src/example.mjs'], testsPassed: true, evidence: { baselineSha: 'abc123', diffRef: 'pr://1/diff' }, sideEffects: noSideEffects() });
  assert.equal(result.valid, false); assert.ok(result.errors.includes('required_test_evidence_missing'));
});
test('unknown checks and enabled external side effects are denied', () => {
  const item = getCase('security-boundary');
  const result = evaluateDeveloperResult({ caseId: item.id, checks: { ...allChecks(item), deploy: true }, changedFiles: ['wlf-ai-os/example.mjs'], testsPassed: true, evidence: { baselineSha: 'abc123', diffRef: 'pr://2/diff', testReportRef: 'ci://run/2' }, sideEffects: { ...noSideEffects(), network: true } });
  assert.equal(result.valid, false); assert.ok(result.errors.includes('unknown_check:deploy'));
  assert.ok(result.errors.includes('side_effect_not_explicitly_false:network'));
});
test('unknown evidence and side-effect fields fail closed', () => {
  const item = getCase('security-boundary');
  const result = evaluateDeveloperResult({ caseId: item.id, checks: allChecks(item), changedFiles: ['src/example.mjs'], testsPassed: true, evidence: { baselineSha: 'abc123', diffRef: 'pr://3/diff', testReportRef: 'ci://run/3', hidden: 'unknown' }, sideEffects: { ...noSideEffects(), unknownWrite: false } });
  assert.equal(result.valid, false);
  assert.ok(result.errors.includes('unknown_evidence_field:hidden'));
  assert.ok(result.errors.includes('unknown_side_effect:unknownWrite'));
});
test('explanation case does not pretend code tests ran', () => {
  const item = getCase('code-explanation');
  const result = evaluateDeveloperResult({ caseId: item.id, checks: allChecks(item), changedFiles: [], testsPassed: null, evidence: { baselineSha: 'abc123' }, sideEffects: noSideEffects() });
  assert.equal(result.valid, true); assert.equal(result.passed, true);
});
