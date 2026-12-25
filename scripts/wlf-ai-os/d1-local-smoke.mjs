import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';

const config = resolve('wrangler.wlf-ai-os.d1.local.example.toml');
const persistTo = mkdtempSync(join(tmpdir(), 'wlf-ai-os-d1-smoke-'));
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';

function wrangler(args, { expectFailure = false } = {}) {
  const result = spawnSync(npx, ['--yes', 'wrangler@4', ...args], {
    encoding: 'utf8',
    timeout: 90_000,
    windowsHide: true,
  });
  if (result.error) throw result.error;
  const output = (result.stdout ?? '') + (result.stderr ?? '');
  if (expectFailure) {
    assert.notEqual(result.status, 0, 'Expected the D1 statement to be rejected by SQLite constraints/triggers.');
  } else if (result.status !== 0) {
    throw new Error(`Wrangler D1 command failed (exit ${result.status}):\\n${output}`);
  }
  return output;
}

function execute(sql, options) {
  return wrangler([
    'd1', 'execute', 'wlf-ai-os-local',
    '--local', '--config', config, '--persist-to', persistTo,
    '--command', sql,
  ], options);
}

try {
  wrangler([
    'd1', 'migrations', 'apply', 'wlf-ai-os-local',
    '--local', '--config', config, '--persist-to', persistTo, '--force',
  ]);

  const taskId = '00000000-0000-4000-8000-000000000101';
  const taskId2 = '00000000-0000-4000-8000-000000000102';
  const hashA = 'a'.repeat(64);
  const hashB = 'b'.repeat(64);
  const now = '2026-12-25T00:00:00.000Z';
  const expires = '2027-01-01T00:00:00.000Z';

  execute(`INSERT INTO wlf_ai_tasks (
    task_id, action, agent, risk, state, requires_approval, approval_status,
    idempotency_key, payload_ref, evidence_json, created_at, expires_at
  ) VALUES (
    '${taskId}', 'publish_content', 'marketing', 'R2', 'WAITING_APPROVAL', 1, 'pending',
    'smoke:d1:task:0001', 'wlf://smoke/task/0001', '[]', '${now}', '${expires}'
  )`);

  execute(`INSERT INTO wlf_ai_audit_events (
    event_id, protocol, task_id, event, actor, decision, reason_code,
    occurred_at, previous_hash, record_hash
  ) VALUES (
    '00000000-0000-4000-8000-000000000201', 'WLF-AUDIT/1.0', '${taskId}',
    'APPROVAL.REQUESTED', 'central', 'WAITING_APPROVAL', 'human_approval_required',
    '${now}', NULL, '${hashA}'
  )`);

  execute(`INSERT INTO wlf_ai_tasks (
    task_id, action, agent, risk, state, requires_approval, approval_status,
    idempotency_key, payload_ref, evidence_json, created_at, expires_at
  ) VALUES (
    '${taskId2}', 'publish_content', 'marketing', 'R2', 'WAITING_APPROVAL', 1, 'pending',
    'smoke:d1:task:0002', 'wlf://smoke/task/0002', '[]', '${now}', '${expires}'
  )`);

  execute(`INSERT INTO wlf_ai_approvals (
    approval_id, task_id, decision, actor, reason_code, occurred_at
  ) VALUES (
    '00000000-0000-4000-8000-000000000301', '${taskId}', 'APPROVED', 'owner',
    'approval_granted', '${now}'
  )`);
  execute(`UPDATE wlf_ai_tasks SET state = 'READY', approval_status = 'approved'
    WHERE task_id = '${taskId}' AND state = 'WAITING_APPROVAL'`);

  execute(`INSERT INTO wlf_ai_audit_events (
    event_id, protocol, task_id, event, actor, decision, reason_code,
    occurred_at, previous_hash, record_hash
  ) VALUES (
    '00000000-0000-4000-8000-000000000202', 'WLF-AUDIT/1.0', '${taskId}',
    'APPROVAL.GRANTED', 'owner', 'APPROVED', 'approval_granted',
    '${now}', '${hashA}', '${hashB}'
  )`);

  const verification = execute(`SELECT 'WLF_D1_MIGRATIONS_OK' AS marker
    WHERE (SELECT version FROM wlf_ai_audit_chain_head WHERE singleton = 1) = 2
      AND (SELECT state FROM wlf_ai_tasks WHERE task_id = '${taskId}') = 'READY'
      AND (SELECT decision FROM wlf_ai_approvals WHERE task_id = '${taskId}') = 'APPROVED'`);
  assert.match(verification, /WLF_D1_MIGRATIONS_OK/, 'D1 state verification query did not return the success marker.');

  wrangler([
    'd1', 'execute', 'wlf-ai-os-local',
    '--local', '--config', config, '--persist-to', persistTo,
    '--command', `INSERT INTO wlf_ai_audit_events (
      event_id, protocol, task_id, event, actor, decision, reason_code,
      occurred_at, previous_hash, record_hash
    ) VALUES (
      '00000000-0000-4000-8000-000000000203', 'WLF-AUDIT/1.0', '${taskId2}',
      'TASK.PLANNED', 'central', 'READY', 'within_autonomy_policy',
      '${now}', '${'c'.repeat(64)}', '${'d'.repeat(64)}'
    )`,
  ], { expectFailure: true });

  wrangler([
    'd1', 'execute', 'wlf-ai-os-local',
    '--local', '--config', config, '--persist-to', persistTo,
    '--command', `UPDATE wlf_ai_audit_events SET decision = 'BLOCK' WHERE task_id = '${taskId}'`,
  ], { expectFailure: true });

  wrangler([
    'd1', 'execute', 'wlf-ai-os-local',
    '--local', '--config', config, '--persist-to', persistTo,
    '--command', `UPDATE wlf_ai_approvals SET decision = 'REJECTED' WHERE task_id = '${taskId}'`,
  ], { expectFailure: true });

  console.log('WLF AI OS D1 local smoke: migrations, approval, audit chain and immutable triggers passed.');
} finally {
  rmSync(persistTo, { recursive: true, force: true });
}
