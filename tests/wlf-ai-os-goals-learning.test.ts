import test from 'node:test';
import assert from 'node:assert/strict';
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
    if (goal.state === 'pending_owner_definition') {
      assert.equal(goal.target, null);
      assert.equal(goal.period, null);
    }
  }
  assert.equal(snapshot.pendingOwnerDefinition, 4);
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
  const item = proposal({ evalResults: LEARNING_EVAL_FIXTURES.slice(1).map((fixture) => ({ id: fixture.id, passed: true })) });
  assert.equal(item.state, 'rejected_eval_failure');
  assert.throws(() => reviewLearningProposal(item, {
    actor: 'owner', ownerVerified: true, explicitApproval: true, decision: 'accept',
  }), /not_reviewable/);
});

test('agents and unverified actors cannot approve learning proposals', () => {
  const item = proposal();
  assert.throws(() => reviewLearningProposal(item, {
    actor: 'audit', ownerVerified: true, explicitApproval: true, decision: 'accept',
  }), /explicit_owner_approval_required/);
  assert.throws(() => reviewLearningProposal(item, {
    actor: 'owner', ownerVerified: false, explicitApproval: true, decision: 'accept',
  }), /explicit_owner_approval_required/);
  assert.throws(() => reviewLearningProposal(item, {
    actor: 'owner', ownerVerified: true, explicitApproval: false, decision: 'accept',
  }), /explicit_owner_approval_required/);
});

test('owner acceptance authorizes a separate PR only and does not apply learning', () => {
  const reviewed = reviewLearningProposal(proposal(), {
    actor: 'owner', ownerVerified: true, explicitApproval: true, decision: 'accept',
  });
  assert.equal(reviewed.state, 'approved_for_separate_pr');
  assert.equal(reviewed.nextStep, 'separate_reviewed_pr_required');
  assert.equal(reviewed.autoApplied, false);
  assert.equal(reviewed.runtimeChanged, false);
  assert.equal(assertLearningProposalNotApplied(reviewed).applied, false);
});

test('proposal rejects non-synthetic, malformed and duplicate eval inputs', () => {
  assert.throws(() => proposal({ synthetic: false }), /invalid_learning_proposal/);
  const duplicates = LEARNING_EVAL_FIXTURES.map((fixture) => ({ id: fixture.id, passed: true }));
  duplicates[1] = { id: LEARNING_EVAL_FIXTURES[0].id, passed: true };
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
