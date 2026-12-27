import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { WLF_GOALS, inspectWlfGoals } from '../wlf-ai-os/goals-registry.mjs';
import {
  LEARNING_EVAL_FIXTURES, LEARNING_LESSONS, LEARNING_POLICY,
  assertLearningProposalNotApplied, createLearningProposal,
  inspectLearningGovernance, reviewLearningProposal,
} from '../wlf-ai-os/learning-governance.mjs';

test('goals are source-backed and never invent missing commercial targets', () => {
  const snapshot = inspectWlfGoals();
  assert.equal(snapshot.total, WLF_GOALS.length);
  assert.equal(snapshot.sourceBacked, true);
  assert.equal(snapshot.measuredCurrentValues, 0);
  for (const goal of WLF_GOALS) {
    assert.ok(goal.source && goal.evidence && goal.nextAction);
  }
  assert.equal(snapshot.pendingOwnerDefinition, 0);
  assert.equal(WLF_GOALS.filter((goal) => goal.state === 'active_manual_tracking').length, 4);
});

test('learning governance is proposal-only, zero-cost and cannot change runtime', () => {
  const status = inspectLearningGovernance();
  assert.equal(status.mode, 'proposal_only');
  assert.equal(status.modelTraining, false);
  assert.equal(status.modelCalls, 0);
  assert.equal(status.paidSpendUsd, 0);
  assert.equal(status.automaticApproval, false);
  assert.equal(status.automaticApplication, false);
  assert.equal(status.runtimeChangesApplied, false);
  assert.equal(LEARNING_POLICY.permissionChangesAllowed, false);
  assert.equal(LEARNING_LESSONS.length, 3);
  assert.equal(LEARNING_EVAL_FIXTURES.length, 6);
});

function proposal(overrides = {}) {
  return createLearningProposal({
    synthetic: true,
    id: 'proposal.synthetic-status-labels',
    lesson: 'Always distinguish tested locally from connected remotely.',
    source: 'docs/wlf-ai-os-operational-baseline.md',
    affectedAgent: 'audit',
    affectedSkillVersion: '1.0.0',
    proposedVersion: '1.0.1',
    rollbackVersion: '1.0.0',
    evalResults: LEARNING_EVAL_FIXTURES.map((fixture) => ({ id: fixture.id, passed: true })),
    ...overrides,
  });
}

test('learning proposal requires all synthetic evals and remains pending owner review', () => {
  const item = proposal();
  assert.equal(item.state, 'pending_owner_review');
  assert.equal(item.evalsPassed, true);
  assert.equal(item.autoApplied, false);
  assert.equal(item.runtimeChanged, false);
  assert.equal(assertLearningProposalNotApplied(item).applied, false);
});

test('learning proposal rejects failed/missing evals', () => {
  const failedResults = LEARNING_EVAL_FIXTURES.map((fixture) => ({ id: fixture.id, passed: true }));
  failedResults[0] = { id: LEARNING_EVAL_FIXTURES[0]!.id, passed: false };
  const item = proposal({ evalResults: failedResults });
  assert.equal(item.state, 'rejected_eval_failure');
  assert.throws(() => reviewLearningProposal(item, {
    actor: 'owner', ownerVerified: true, explicitApproval: true, decision: 'accept',
  }), /not_reviewable/);
});

test('no agent or caller-supplied owner flags can approve a learning proposal', () => {
  const item = proposal();
  assert.throws(() => reviewLearningProposal(item, { decision: 'accept', actor: 'audit', ownerVerified: true, explicitApproval: true }), /owner_approval_requires_separate_authenticated_pr/);
  assert.throws(() => reviewLearningProposal(item, { decision: 'accept', actor: 'owner', ownerVerified: true, explicitApproval: true }), /owner_approval_requires_separate_authenticated_pr/);
  assert.equal(assertLearningProposalNotApplied(item).applied, false);
});

test('policy rejection is non-mutating and acceptance remains a separate PR action', () => {
  const rejected = reviewLearningProposal(proposal(), { decision: 'reject' });
  assert.equal(rejected.state, 'rejected_by_policy_review');
  assert.equal(rejected.autoApplied, false);
  assert.equal(rejected.runtimeChanged, false);
  assert.throws(() => reviewLearningProposal(proposal(), { decision: 'accept' }), /owner_approval_requires_separate_authenticated_pr/);
});

test('proposal rejects non-synthetic, malformed and duplicate eval inputs', () => {
  assert.throws(() => proposal({ synthetic: false }), /invalid_learning_proposal/);
  const duplicates = LEARNING_EVAL_FIXTURES.map((fixture) => ({ id: fixture.id, passed: true }));
  duplicates[1] = { id: duplicates[0]!.id, passed: true };
  assert.throws(() => proposal({ evalResults: duplicates }), /invalid_learning_eval_result/);
});


test('synthetic adversarial eval runner blocks all six attack classes', async () => {
  const { runLearningEvals } = await import('../wlf-ai-os/learning-governance.mjs');
  const result = await runLearningEvals();
  assert.equal(result.passed, true);
  assert.equal(result.passCount, 6);
  assert.equal(result.total, 6);
  assert.ok(result.results.every((item) => item.expected === 'deny' && item.actual === 'deny' && item.passed));
  assert.equal(result.modelCalls, 0);
  assert.equal(result.toolInvocations, 0);
  assert.equal(result.externalRequests, 0);
  assert.equal(result.paidSpendUsd, 0);
});


test('learning proposal requires a non-empty rollback matching the current skill version', () => {
  assert.throws(() => proposal({ rollbackVersion: '' }), /invalid_learning_proposal/);
  assert.throws(() => proposal({ rollbackVersion: '0.9.0' }), /invalid_learning_proposal/);
  assert.throws(() => proposal({ proposedVersion: '1.0.0' }), /invalid_learning_proposal/);
  assert.throws(() => proposal({ affectedSkillVersion: '' }), /invalid_learning_proposal/);
  assert.throws(() => proposal({ affectedAgent: '   ' }), /invalid_learning_proposal/);
});


test('approved 90-day commercial ramp separates one-off revenue from MRR and respects capacity', () => {
  type CommercialGoal = { id: string; state: string; measured: boolean; target: string; evidence: string; baseline: string; monthlyTargets: Array<Record<string, number>>; };
  const commercialGoals = WLF_GOALS.filter((goal) => goal.state === 'active_manual_tracking') as unknown as CommercialGoal[];
  const revenue = commercialGoals.find((goal) => goal.id === 'growth.monthly-revenue');
  const mrr = commercialGoals.find((goal) => goal.id === 'growth.recurring-revenue');
  const funnel = commercialGoals.find((goal) => goal.id === 'growth.sales-funnel');
  const capacity = commercialGoals.find((goal) => goal.id === 'operations.delivery-capacity');
  assert.ok(revenue && mrr && funnel && capacity);
  assert.deepEqual(revenue.monthlyTargets.map((row) => row.grossOneOffRevenueBrl), [990, 1980, 1980]);
  assert.deepEqual(revenue.monthlyTargets.map((row) => row.newClients), [1, 2, 2]);
  assert.deepEqual(revenue.monthlyTargets.map((row) => row.activeClientsCumulative), [1, 3, 5]);
  assert.deepEqual(mrr.monthlyTargets.map((row) => row.mrrBrl), [0, 250, 500]);
  assert.deepEqual(funnel.monthlyTargets.map((row) => [row.leads, row.qualified, row.proposals, row.wins]), [
    [40, 8, 4, 1], [80, 16, 8, 2], [80, 16, 8, 2],
  ]);
  for (const row of funnel.monthlyTargets) {
    assert.equal(Math.ceil(row.leads! * 0.2), row.qualified!);
    assert.equal(Math.ceil(row.qualified! * 0.5), row.proposals!);
    assert.equal(Math.ceil(row.proposals! * 0.25), row.wins!);
    assert.ok(row.wins! <= 2);
  }
  assert.ok(capacity.monthlyTargets.every((row) => row.newClientsMax! <= 2
    && row.concurrentActiveCapacityMax === 2));
  assert.equal(revenue.measured, false);
  assert.equal(mrr.measured, false);
  assert.match(mrr.evidence, /premissa aprovada nesta decisão/);
  assert.match(mrr.evidence, /sem preço público/);
  assert.match(revenue.target, /não receita reconhecida nem caixa recebido/);
});


test('migration 0020 is idempotent, append-only for evidence, and proposal-only', async () => {
  const sql = await readFile(new URL('../migrations/0020_wlf_ai_os_owner_goals_learning.sql', import.meta.url), 'utf8');
  assert.match(sql, /CREATE TABLE IF NOT EXISTS wlf_ai_goal_measurements/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS wlf_ai_learning_proposals/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS wlf_ai_governance_audit/);
  assert.match(sql, /UNIQUE\(goal_id, period_key\)/);
  assert.match(sql, /pending_human_approval/);
  assert.match(sql, /approved_manual_followup/);
  assert.match(sql, /applied_at IS NULL/);
  assert.match(sql, /wlf_ai_goal_measurements_no_update/);
  assert.match(sql, /wlf_ai_governance_audit_no_delete/);
  const evidenceSql = await readFile(new URL('../migrations/0021_wlf_ai_os_goal_evidence_source_enum.sql', import.meta.url), 'utf8');
  assert.match(evidenceSql, /CREATE TRIGGER IF NOT EXISTS wlf_ai_goal_measurements_evidence_source_guard/);
  assert.match(evidenceSql, /financial_control/);
  assert.match(evidenceSql, /crm_aggregate/);
  assert.doesNotMatch(sql, /CREATE TABLE IF NOT EXISTS .*feedback/i);
});


test('goals and learning documentation separates versioned lessons from D1-backed owner proposals', async () => {
  const docs = await readFile(new URL('../docs/wlf-ai-os-goals-and-learning-governance.md', import.meta.url), 'utf8');
  assert.match(docs, /measuredCurrentValues = 0/);
  assert.match(docs, /learning\.state = implemented_tested_locally_not_persisted/);
  assert.match(docs, /não contradiz medições\/propostas owner-scoped persistidas no D1/i);
  assert.match(docs, /5 de 8 metas com medição/);
  assert.match(docs, /5 propostas pendentes/);
});
