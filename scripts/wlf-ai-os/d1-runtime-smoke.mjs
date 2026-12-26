import assert from 'node:assert/strict';
import { verifyAuditChain } from '../../wlf-ai-os/audit.mjs';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const config = resolve('wrangler.wlf-ai-os.d1.runtime.local.example.toml');
const persistTo = mkdtempSync(join(tmpdir(), 'wlf-ai-os-d1-runtime-'));
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const origin = 'http://127.0.0.1:18788';
let child;
let logs = '';

function runWrangler(args) {
  const result = spawnSync(npx, ['--yes', 'wrangler@4', ...args], {
    encoding: 'utf8', timeout: 90_000, windowsHide: true,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`Wrangler command failed (exit ${result.status}):\n${result.stdout ?? ''}\n${result.stderr ?? ''}`);
  }
}

async function request(path, options) {
  const response = await fetch(origin + path, options);
  const body = await response.json();
  return { status: response.status, body };
}

async function mcpCall(method, params, id) {
  const response = await fetch(origin + '/__test/mcp', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      ...(method === 'initialize' ? {} : { 'mcp-protocol-version': '2025-11-25' }),
    },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, ...(params ? { params } : {}) }),
  });
  const raw = await response.text();
  assert.equal(response.status, 200, raw);
  const dataLine = raw.split(/\r?\n/).find((line) => line.startsWith('data:'));
  const payload = JSON.parse(dataLine ? dataLine.slice(5).trim() : raw);
  assert.equal(payload.jsonrpc, '2.0');
  assert.ok(payload.result, JSON.stringify(payload.error ?? payload));
  return payload.result;
}

async function mcpToolCall(name, args, id) {
  const result = await mcpCall('tools/call', { name, arguments: args }, id);
  assert.ok(Array.isArray(result.content) && result.content[0]?.type === 'text');
  return JSON.parse(result.content[0].text);
}

async function mcpInitialize(id) {
  const result = await mcpCall('initialize', {
    protocolVersion: '2025-11-25',
    capabilities: {},
    clientInfo: { name: 'wlf-ai-os-smoke', version: '1.0.0' },
  }, id);
  assert.equal(typeof result.protocolVersion, 'string');
  assert.ok(result.capabilities);
  const notification = await fetch(origin + '/__test/mcp', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      'mcp-protocol-version': '2025-11-25',
    },
    body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
  });
  assert.equal(notification.status, 202);
}

function neuraleseTaskSource(idempotencyKey) {
  return [
    'NEURALESE/1',
    'TASK publish_content',
    'IDEMPOTENCY ' + idempotencyKey,
    'PAYLOAD wlf://test/payload',
    'RISK R2',
    'PRIORITY P2',
    'EVIDENCE url https://example.test/source AT ' + new Date().toISOString(),
    'END',
  ].join('\n');
}

try {
  runWrangler([
    'd1', 'migrations', 'apply', 'wlf-ai-os-runtime-test',
    '--local', '--config', config, '--persist-to', persistTo, '--force',
  ]);

  child = spawn(npx, [
    '--yes', 'wrangler@4', 'dev', '--local', '--config', config,
    '--ip', '127.0.0.1', '--port', '18788', '--persist-to', persistTo,
  ], {
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
    detached: process.platform !== 'win32',
  });
  child.stdout.on('data', (chunk) => { logs = (logs + chunk.toString()).slice(-12000); });
  child.stderr.on('data', (chunk) => { logs = (logs + chunk.toString()).slice(-12000); });

  let ready = false;
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (child.exitCode !== null) throw new Error('Wrangler dev exited before readiness.\n' + logs);
    try {
      const health = await request('/__test/health');
      if (health.status === 200 && health.body.database === true) { ready = true; break; }
    } catch {}
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 500));
  }
  assert.equal(ready, true, 'D1 runtime Worker did not become ready.\n' + logs);

  const neuraleseSource = neuraleseTaskSource('runtime:approval:0001');
  const queued = await request('/__test/neuralese-queue', {
    method: 'POST',
    headers: { 'content-type': 'text/plain; charset=utf-8' },
    body: neuraleseSource,
  });
  assert.equal(queued.status, 201);
  assert.equal(queued.body.state, 'WAITING_APPROVAL');
  assert.equal(queued.body.languageVersion, 'NEURALESE/1');
  assert.equal(queued.body.sourceValid, true);
  assert.equal(queued.body.executionStarted, false);
  const taskId = queued.body.taskId;
  assert.match(taskId, /^[0-9a-f-]{36}$/i);

  const immutableMetadata = await request('/__test/task-metadata-immutability?taskId=' + encodeURIComponent(taskId));
  assert.equal(immutableMetadata.status, 200);
  assert.equal(immutableMetadata.body.updateBlocked, true);
  assert.equal(immutableMetadata.body.deleteBlocked, true);

  const duplicate = await request('/__test/neuralese-queue', {
    method: 'POST',
    headers: { 'content-type': 'text/plain; charset=utf-8' },
    body: neuraleseSource,
  });
  assert.equal(duplicate.body.state, 'DUPLICATE');

  const invalidNeuralese = await request('/__test/neuralese-queue', {
    method: 'POST',
    headers: { 'content-type': 'text/plain; charset=utf-8' },
    body: neuraleseTaskSource('runtime:approval:invalid').replace('END', 'EXECUTE shell\nEND'),
  });
  assert.equal(invalidNeuralese.status, 400);
  assert.equal(invalidNeuralese.body.state, 'BLOCKED');
  assert.equal(invalidNeuralese.body.reason, 'invalid_neuralese_source');
  assert.equal(invalidNeuralese.body.executionStarted, false);

  const queuedForRejection = await request('/__test/queue', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ idempotencyKey: 'runtime:approval:0002' }),
  });
  assert.equal(queuedForRejection.status, 201);
  assert.equal(queuedForRejection.body.state, 'WAITING_APPROVAL');
  const rejectedTaskId = queuedForRejection.body.taskId;

  const concurrentDuplicate = await Promise.all([
    request('/__test/queue', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ idempotencyKey: 'runtime:approval:0003' }),
    }),
    request('/__test/queue', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ idempotencyKey: 'runtime:approval:0003' }),
    }),
  ]);
  assert.deepEqual(concurrentDuplicate.map((item) => item.body.state).sort(), ['DUPLICATE', 'WAITING_APPROVAL']);

  const concurrentUnique = await Promise.all(['0004', '0005'].map((suffix) =>
    request('/__test/queue', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ idempotencyKey: 'runtime:approval:' + suffix }),
    }),
  ));
  assert.ok(concurrentUnique.every((item) => item.status === 201 && item.body.state === 'WAITING_APPROVAL'));

  const denied = await request('/__test/approve-non-owner?taskId=' + encodeURIComponent(taskId), { method: 'POST' });
  assert.equal(denied.body.state, 'BLOCKED');
  assert.equal(denied.body.reason, 'approval_must_come_from_human_owner');

  const approved = await request('/__test/approve-owner?taskId=' + encodeURIComponent(taskId), { method: 'POST' });
  assert.equal(approved.body.state, 'READY');
  assert.equal(approved.body.approvalStatus, 'approved');
  assert.equal(approved.body.executionStarted, false);

  const rejected = await request('/__test/reject-owner?taskId=' + encodeURIComponent(rejectedTaskId), { method: 'POST' });
  assert.equal(rejected.body.state, 'BLOCKED');
  assert.equal(rejected.body.approvalStatus, 'rejected');
  assert.equal(rejected.body.executionStarted, false);

  const state = await request('/__test/state');
  assert.equal(state.status, 200);
  assert.equal(state.body.tasks.length, 5);
  const approvedTask = state.body.tasks.find((task) => task.task_id === taskId);
  const rejectedTask = state.body.tasks.find((task) => task.task_id === rejectedTaskId);
  assert.equal(approvedTask.state, 'READY');
  assert.equal(approvedTask.approval_status, 'approved');
  assert.equal(rejectedTask.state, 'BLOCKED');
  assert.equal(rejectedTask.approval_status, 'rejected');
  assert.equal(state.body.approvals.length, 2);
  assert.deepEqual(state.body.approvals.map((item) => item.decision).sort(), ['APPROVED', 'REJECTED']);
  assert.ok(state.body.approvals.every((item) => item.actor === 'owner'));
  assert.equal(state.body.audit.length, 7);
  assert.equal(state.body.audit.filter((item) => item.event === 'APPROVAL.REQUESTED').length, 5);
  assert.equal(state.body.audit.filter((item) => item.event === 'APPROVAL.GRANTED').length, 1);
  assert.equal(state.body.audit.filter((item) => item.event === 'APPROVAL.REJECTED').length, 1);
  for (let index = 1; index < state.body.audit.length; index += 1) {
    assert.equal(state.body.audit[index].previous_hash, state.body.audit[index - 1].record_hash);
  }
  assert.equal(state.body.head.version, 7);
  assert.equal(state.body.head.head_hash, state.body.audit.at(-1).record_hash);
  const verifiedChain = verifyAuditChain(state.body.audit.map((record) => ({
    protocol: record.protocol,
    eventId: record.event_id,
    taskId: record.task_id,
    event: record.event,
    actor: record.actor,
    decision: record.decision,
    reasonCode: record.reason_code,
    occurredAt: record.occurred_at,
    previousHash: record.previous_hash,
    recordHash: record.record_hash,
  })));
  assert.deepEqual(verifiedChain, { valid: true, errors: [] });

  const auditSnapshot = await request('/__test/audit-snapshot');
  assert.equal(auditSnapshot.status, 200);
  assert.equal(auditSnapshot.body.status, 'valid');
  assert.equal(auditSnapshot.body.valid, true);
  assert.equal(auditSnapshot.body.totalRecords, 7);
  assert.equal(auditSnapshot.body.recordCount, 7);
  assert.equal(auditSnapshot.body.headHashMatches, true);
  assert.equal(auditSnapshot.body.readOnly, true);

  const truncatedSnapshot = await request('/__test/audit-snapshot?maxRecords=3');
  assert.equal(truncatedSnapshot.status, 200);
  assert.equal(truncatedSnapshot.body.status, 'unavailable');
  assert.equal(truncatedSnapshot.body.valid, false);
  assert.ok(truncatedSnapshot.body.errors.includes('audit_snapshot_limit_exceeded'));

  const neuraleseRuntime = await request('/__test/neuralese-runtime');
  assert.equal(neuraleseRuntime.status, 200);
  assert.equal(neuraleseRuntime.body.status, 'valid');
  assert.equal(neuraleseRuntime.body.valid, true);
  assert.equal(neuraleseRuntime.body.readOnly, true);
  assert.equal(neuraleseRuntime.body.executionStarted, false);
  assert.equal(neuraleseRuntime.body.totalRecords, 7);
  assert.equal(neuraleseRuntime.body.taskCount, 5);
  assert.equal(neuraleseRuntime.body.runtime.executionObservedCount, 0);
  const projectedTasks = new Map(neuraleseRuntime.body.tasks.map((task) => [task.taskId, task]));
  assert.equal(projectedTasks.get(taskId).state, 'READY');
  assert.equal(projectedTasks.get(taskId).approvalStatus, 'approved');
  assert.equal(projectedTasks.get(rejectedTaskId).state, 'BLOCKED');
  assert.equal(projectedTasks.get(rejectedTaskId).approvalStatus, 'rejected');
  assert.equal(neuraleseRuntime.body.tasks.filter((task) => task.state === 'WAITING_APPROVAL').length, 3);

  const truncatedRuntime = await request('/__test/neuralese-runtime?maxRecords=3');
  assert.equal(truncatedRuntime.status, 200);
  assert.equal(truncatedRuntime.body.status, 'unavailable');
  assert.equal(truncatedRuntime.body.valid, false);
  assert.deepEqual(truncatedRuntime.body.tasks, []);
  assert.ok(truncatedRuntime.body.errors.includes('audit_snapshot_limit_exceeded'));

  const stateAfterSnapshotReads = await request('/__test/state');
  assert.deepEqual(stateAfterSnapshotReads.body, state.body, 'read-only snapshot inspection must not mutate D1 state');

  await mcpInitialize(100);
  const mcpTools = await mcpCall('tools/list', undefined, 101);
  const mcpToolNames = mcpTools.tools.map((tool) => tool.name);
  assert.deepEqual(mcpToolNames, [
    'wlf_neuralese_validate',
    'wlf_neuralese_submit',
    'wlf_neuralese_list_tasks',
  ]);

  const mcpValidation = await mcpToolCall(
    'wlf_neuralese_validate', { source: neuraleseSource }, 102,
  );
  assert.equal(mcpValidation.valid, true);
  assert.equal(mcpValidation.state, 'WAITING_APPROVAL');
  assert.equal(mcpValidation.executionStarted, false);

  const mcpDuplicate = await mcpToolCall(
    'wlf_neuralese_submit', { source: neuraleseSource }, 103,
  );
  assert.equal(mcpDuplicate.state, 'DUPLICATE');
  assert.equal(mcpDuplicate.executionStarted, false);

  const mcpTasks = await mcpToolCall(
    'wlf_neuralese_list_tasks', { limit: 5 }, 104,
  );
  assert.equal(mcpTasks.status, 'valid');
  assert.equal(mcpTasks.readOnly, true);
  assert.equal(mcpTasks.executionStarted, false);
  assert.equal(mcpTasks.taskCount, 5);
  assert.equal(mcpTasks.returnedCount, 5);
  assert.ok(mcpTasks.tasks.some((task) => task.taskId === taskId));
  assert.equal('payloadRef' in mcpTasks.tasks[0], false);
  assert.equal('evidence' in mcpTasks.tasks[0], false);

  const leaseFlow = await request('/__test/lease-integration-smoke', { method: 'POST' });
  assert.equal(leaseFlow.status, 200, JSON.stringify(leaseFlow.body));
  assert.equal(leaseFlow.body.status, 'valid');
  assert.equal(leaseFlow.body.taskCount, 3);
  assert.equal(leaseFlow.body.audit.valid, true);
  assert.equal(leaseFlow.body.audit.headHashMatches, true);
  assert.equal(leaseFlow.body.audit.leaseMirrorRecords, 11);
  assert.equal(leaseFlow.body.audit.allLeaseMirrorsLinked, true);
  assert.deepEqual(leaseFlow.body.completed, {
    state: 'SUCCEEDED',
    heartbeat: true,
    effectCommitted: true,
  });
  assert.deepEqual(leaseFlow.body.recovery, {
    abandoned: 'ABANDONED',
    abandonedTaskStateAfterOwnerRequeue: 'RUNNING',
    abandonedReclaimBlockedBeforeOwnerDecision: true,
    ownerRequeueApproved: true,
    priorFencingToken: 1,
    nextFencingToken: 2,
    newClaimFencingToken: 2,
    ownerAuditProtocol: 'WLF-AUDIT/1.2',
    reviewRequired: 'REVIEW_REQUIRED',
    reviewTaskState: 'BLOCKED',
    reviewReclaimBlocked: true,
    reviewRequeueBlocked: true,
    nonOwnerDenied: true,
    reviewDossierValid: true,
    reviewDossierBlocked: true,
    reviewDossierManualReviewRequired: true,
    reviewDossierEffectCount: 1,
    reviewDossierReadOnly: true,
    ownerEffectReconciliationRecorded: true,
    reconciliationDecision: 'UNRESOLVED',
    reconciliationNo: 1,
    reviewStillBlockedAfterReconciliation: true,
    requeueStillBlockedAfterReconciliation: true,
    reviewDossierReconciliationCount: 1,
    recoveryReadinessStatus: 'OWNER_REVIEW_UNRESOLVED',
    recoveryReadinessRequeueEligible: false,
    recoveryReadinessBlocked: true,
    independentEffectReviewRecorded: true,
    independentEffectReviewDecision: 'CONFIRMED',
    independentEffectReviewStillBlocked: true,
    reviewDossierIndependentReviewCount: 1,
    independentReviewReadinessStatus: 'INDEPENDENT_REVIEW_CONFIRMED_OWNER_ATTESTATIONS_ONLY',
    independentReviewRequeueEligible: false,
    independentReviewBlocked: true,
  });
  assert.equal(leaseFlow.body.runtime.valid, true);
  assert.equal(leaseFlow.body.runtime.taskCount, 8);
  assert.equal(leaseFlow.body.executionStarted, false);
  console.log('WLF AI OS D1 runtime lease smoke: owner Access identity, distinct reviewer Access identity, append-only WLF-AUDIT/1.4, D1-backed double-control review, persistent ambiguous-effect block, denied requeue and no execution side effect passed.');

    console.log('WLF AI OS D1 runtime smoke: NEURALESE/1 and MCP v2 intake, persistent idempotency, immutable task metadata, owner approval/rejection, cryptographic audit verification and read-only task reconstruction passed.');
} catch (error) {
  console.error(error);
  if (logs) console.error(logs);
  process.exitCode = 1;
}
finally {
  if (child && child.exitCode === null && child.signalCode === null) {
    const childExited = new Promise((resolvePromise) => {
      child.once('exit', resolvePromise);
    });
    const signalWorker = (signal) => {
      if (process.platform !== 'win32' && child.pid) {
        try {
          process.kill(-child.pid, signal);
          return;
        } catch {}
      }
      try { child.kill(signal); } catch {}
    };

    signalWorker('SIGTERM');
    await Promise.race([
      childExited,
      new Promise((resolvePromise) => setTimeout(resolvePromise, 5000)),
    ]);
    if (child.exitCode === null && child.signalCode === null) {
      signalWorker('SIGKILL');
      await Promise.race([
        childExited,
        new Promise((resolvePromise) => setTimeout(resolvePromise, 1000)),
      ]);
    }
  }
  rmSync(persistTo, { recursive: true, force: true });
}
