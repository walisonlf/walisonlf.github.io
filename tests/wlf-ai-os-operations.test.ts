import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../wlf-ai-os/worker.mjs';
import { inspectOperationalWorkplan } from '../wlf-ai-os/operational-workplan.mjs';
import { inspectRadarSnapshot } from '../wlf-ai-os/radar-snapshot.mjs';

const ownerEnv = () => ({ WLF_OWNER_EMAIL: 'owner@example.com' });
const ownerContext = () => ({ access: { getIdentity: async () => ({ email: 'owner@example.com' }) } });

test('operational workplan is non-empty, stable and idempotent without pretending to be D1 persistence', () => {
  const first = inspectOperationalWorkplan();
  const second = inspectOperationalWorkplan();
  assert.equal(first.protocol, 'WLF-OPS-WORKPLAN/1');
  assert.equal(first.taskCount, 7);
  assert.equal(first.idempotent, true);
  assert.equal(first.persistentInD1, false);
  assert.equal(first.executionStarted, false);
  assert.deepEqual(first.tasks.map((task) => task.id), second.tasks.map((task) => task.id));
  assert.equal(new Set(first.tasks.map((task) => task.id)).size, first.taskCount);
  for (const task of first.tasks) {
    assert.ok(task.title.length > 5);
    assert.ok(['central', 'fiscal', 'radar', 'sales', 'service', 'marketing', 'product', 'finance', 'audit'].includes(task.agent));
    assert.ok(['P1', 'P2'].includes(task.priority));
    assert.ok(task.cadence.length > 2);
    assert.ok(task.input.length > 10);
    assert.ok(task.expectedOutput.length > 10);
    assert.ok(task.completion.length > 10);
    assert.ok(task.approvalBoundary.length > 10);
    assert.equal(task.state, 'planned_manual');
  }
  assert.equal(first.tasks.find((task) => task.id === 'ops.learning.review.weekly')?.approvalRequired, true);
  assert.equal(first.tasks.find((task) => task.id === 'ops.agent-governance.monthly')?.approvalRequired, false);
});

test('Radar snapshot distinguishes latest attempt, complete collection, per-source failures and next schedule', () => {
  const snapshot = inspectRadarSnapshot({ now: new Date('2026-12-27T00:05:00.000Z') });
  assert.equal(snapshot.protocol, 'WLF-RADAR-SNAPSHOT/1');
  assert.equal(snapshot.source, 'src/data/radar-status.json');
  assert.equal(snapshot.freshness, 'last_committed_collection_not_live_probe');
  assert.ok(snapshot.lastAttemptAt);
  assert.ok(snapshot.lastCompleteCollectionAt);
  assert.ok(snapshot.sources.length > 0);
  assert.equal(snapshot.activeSources, snapshot.sources.length);
  assert.ok(snapshot.sources.every((source) => typeof source.ok === 'boolean' && typeof source.itemsRead === 'number'));
  assert.ok(snapshot.sources.filter((source) => !source.ok).every((source) => source.error));
  assert.equal(snapshot.nextScheduledCollectionAt, '2026-12-27T03:17:00.000Z');
  assert.equal(snapshot.modelCalls, 0);
  assert.equal(snapshot.paidSpendUsd, 0);
});

test('authenticated executive operations API returns goals, seeded workplan, Radar and honest D1/routine state', async () => {
  const response = await worker.fetch(
    new Request('https://admin.example.test/api/operations'),
    { ...ownerEnv(), WLF_SYNTHETIC_DEMO_ENABLED: 'true' },
    ownerContext(),
  );
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.protocol, 'WLF-EXECUTIVE-OPERATIONS/1');
  assert.equal(body.goals.total, 8);
  const capacityGoal = body.goals.goals.find((goal: { id: string; monthlyTargets?: Array<{ newClientsMax?: number }> }) => goal.id === 'operations.delivery-capacity');
  assert.ok(capacityGoal);
  assert.deepEqual(capacityGoal.monthlyTargets?.map((item: { newClientsMax?: number }) => item.newClientsMax), [1, 2, 2]);
  assert.equal(body.queue.workplan.taskCount, 7);
  assert.equal(body.queue.workplan.persistentInD1, false);
  assert.equal(body.queue.d1.state, 'not_connected');
  assert.equal(body.queue.d1.kind, 'd1_task_store');
  assert.equal(body.queue.cloudflarePhysical.state, 'not_connected');
  assert.equal(body.queue.cloudflarePhysical.producerConfigured, false);
  assert.equal(body.database.state, 'not_bound');
  assert.equal(body.routines.configuration.enabled, false);
  assert.equal(body.routines.ledger.valid, false);
  assert.equal(body.agents.count, 9);
  assert.equal(body.agents.executingObserved, false);
  assert.equal(body.agents.cyclesObserved, false);
  assert.equal(body.agents.taskExecutorEnabled, false);
  assert.equal(body.pilot.enabled, true);
  assert.equal(body.pilot.mode, 'stateless_fixed_fixture');
  assert.equal(body.pilot.risk, 'R0');
  assert.equal(body.pilot.realAgentExecution, false);
  assert.equal(body.pilot.executionHistoryPersisted, false);
  assert.equal(body.pilot.externalEffects, false);
  assert.equal(body.pilot.paidSpendUsd, 0);

  assert.equal(body.guardrails.automaticApproval, false);
  assert.equal(body.guardrails.automaticApplication, false);
  assert.equal(body.guardrails.externalActionsEnabled, false);
  assert.equal(body.learning.evaluation.total, 6);
  assert.equal(body.learning.evaluation.passed, true);
  assert.equal(body.learning.persistentStore, 'not_connected');
  assert.equal(body.learning.database.state, 'not_bound');
  assert.equal(body.radarSnapshot.protocol, 'WLF-RADAR-SNAPSHOT/1');
  assert.equal(body.radarSnapshot.source, 'src/data/radar-status.json');
  assert.equal(body.radarSnapshot.successfulSources, body.radarSnapshot.activeSources);
  assert.equal(body.radarAgent.activated, false);
  assert.equal(body.radarAgent.internalCycleAuthorized, true);
  assert.equal(body.radarAgent.cycleObserved, false);
  assert.equal(body.radarAgent.taskExecutorEnabled, false);
  assert.equal(body.radarAgent.executionHistoryPersisted, false);
  assert.equal('radar' in body, false);
});

test('executive operations API remains private and rejects an unauthenticated request', async () => {
  const response = await worker.fetch(
    new Request('https://admin.example.test/api/operations'),
    ownerEnv(),
    {},
  );
  assert.equal(response.status, 401);
});
