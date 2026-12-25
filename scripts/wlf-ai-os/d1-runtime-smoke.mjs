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

try {
  runWrangler([
    'd1', 'migrations', 'apply', 'wlf-ai-os-runtime-test',
    '--local', '--config', config, '--persist-to', persistTo, '--force',
  ]);

  child = spawn(npx, [
    '--yes', 'wrangler@4', 'dev', '--local', '--config', config,
    '--ip', '127.0.0.1', '--port', '18788', '--persist-to', persistTo,
  ], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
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

  const queued = await request('/__test/queue', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ idempotencyKey: 'runtime:approval:0001' }),
  });
  assert.equal(queued.status, 201);
  assert.equal(queued.body.state, 'WAITING_APPROVAL');
  assert.equal(queued.body.executionStarted, false);
  const taskId = queued.body.taskId;
  assert.match(taskId, /^[0-9a-f-]{36}$/i);

  const duplicate = await request('/__test/queue', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ idempotencyKey: 'runtime:approval:0001' }),
  });
  assert.equal(duplicate.body.state, 'DUPLICATE');

  const queuedForRejection = await request('/__test/queue', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ idempotencyKey: 'runtime:approval:0002' }),
  });
  assert.equal(queuedForRejection.status, 201);
  assert.equal(queuedForRejection.body.state, 'WAITING_APPROVAL');
  const rejectedTaskId = queuedForRejection.body.taskId;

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
  assert.equal(state.body.tasks.length, 2);
  assert.equal(state.body.tasks[0].state, 'READY');
  assert.equal(state.body.tasks[0].approval_status, 'approved');
  assert.equal(state.body.tasks[1].state, 'BLOCKED');
  assert.equal(state.body.tasks[1].approval_status, 'rejected');
  assert.equal(state.body.approvals.length, 2);
  assert.deepEqual(state.body.approvals.map((item) => item.decision).sort(), ['APPROVED', 'REJECTED']);
  assert.ok(state.body.approvals.every((item) => item.actor === 'owner'));
  assert.equal(state.body.audit.length, 4);
  assert.deepEqual(state.body.audit.map((item) => item.event), [
    'APPROVAL.REQUESTED', 'APPROVAL.REQUESTED', 'APPROVAL.GRANTED', 'APPROVAL.REJECTED',
  ]);
  for (let index = 1; index < state.body.audit.length; index += 1) {
    assert.equal(state.body.audit[index].previous_hash, state.body.audit[index - 1].record_hash);
  }
  assert.equal(state.body.head.version, 4);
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

  console.log('WLF AI OS D1 runtime smoke: real D1 queue, idempotency, owner approval/rejection, non-owner denial and cryptographic audit verification passed.');
} catch (error) {
  console.error(error);
  if (logs) console.error(logs);
  process.exitCode = 1;
} finally {
  if (child && child.exitCode === null) {
    child.kill('SIGTERM');
    await new Promise((resolvePromise) => {
      const timer = setTimeout(resolvePromise, 5000);
      child.once('exit', () => { clearTimeout(timer); resolvePromise(); });
    });
    if (child.exitCode === null) child.kill('SIGKILL');
  }
  rmSync(persistTo, { recursive: true, force: true });
}
