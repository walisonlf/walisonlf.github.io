import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../wlf-ai-os/worker.mjs';

const env = { WLF_OWNER_EMAIL: 'owner@example.com' };
const owner = { access: { getIdentity: async () => ({ email: 'owner@example.com' }) } };

test('goals endpoint is private, read-only and source-backed', async () => {
  const denied = await worker.fetch(new Request('https://admin.example.test/api/goals'), env, {});
  assert.equal(denied.status, 401);
  const response = await worker.fetch(new Request('https://admin.example.test/api/goals'), env, owner);
  const body = await response.json() as { protocol: string; total: number; sourceBacked: boolean; executionStarted: boolean; goals: Array<{ source: string; evidence: string; nextAction: string; state: string; monthlyTargets?: Array<Record<string, number>>; baseline?: string }> };
  assert.equal(response.status, 200);
  assert.equal(body.protocol, 'WLF-GOALS/1');
  assert.equal(body.total, 8);
  assert.equal(body.sourceBacked, true);
  assert.equal(body.executionStarted, false);
  assert.ok(body.goals.every((goal: { source?: string; evidence?: string; nextAction?: string }) => goal.source && goal.evidence && goal.nextAction));
  const commercial = body.goals.filter((goal) => goal.state === 'active_manual_tracking');
  assert.equal(commercial.length, 4);
  assert.ok(commercial.every((goal) => goal.baseline?.includes('Não medido')));
  assert.ok(commercial.every((goal) => Array.isArray(goal.monthlyTargets) && goal.monthlyTargets.length === 3));
});

test('learning endpoint exposes proposal-only policy without enabling training or mutation', async () => {
  const denied = await worker.fetch(new Request('https://admin.example.test/api/learning'), env, {});
  assert.equal(denied.status, 401);
  const response = await worker.fetch(new Request('https://admin.example.test/api/learning'), env, owner);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.protocol, 'WLF-LEARNING-GOVERNANCE/1');
  assert.equal(body.mode, 'proposal_only');
  assert.equal(body.modelTraining, false);
  assert.equal(body.modelCalls, 0);
  assert.equal(body.paidSpendUsd, 0);
  assert.equal(body.automaticApproval, false);
  assert.equal(body.automaticApplication, false);
  assert.equal(body.agentSelfApproval, false);
  assert.equal(body.runtimeChangesApplied, false);
  assert.equal(body.proposalQueue, 'd1_owner_review');
  assert.equal(body.persistentStore, 'not_connected');
  assert.equal(body.database.state, 'not_bound');
  assert.equal(body.evaluation.passed, true);
  assert.equal(body.evaluation.passCount, 6);
  assert.equal(body.evaluation.total, 6);
});

test('goals and learning APIs reject mutations', async () => {
  for (const path of ['/api/goals', '/api/learning']) {
    const response = await worker.fetch(new Request('https://admin.example.test' + path, {
      method: 'POST', headers: { origin: 'https://admin.example.test', 'content-type': 'application/json' }, body: '{}',
    }), env, owner);
    assert.equal(response.status, 405);
  }
});
