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

  // Model inference budget is a separate append-only evidence boundary: the
  // daily reservation is atomic and cannot exceed the 8,000-Neuron app cap.
  execute(`INSERT INTO wlf_ai_model_usage_daily (utc_day, reserved_neurons, successful_calls, updated_at_ms)
    VALUES ('2026-12-27', 7999, 0, 1798390000000)`);
  execute(`INSERT INTO wlf_ai_model_usage_daily (utc_day, reserved_neurons, successful_calls, updated_at_ms)
    VALUES ('2026-12-27', 2, 0, 1798390000001)
    ON CONFLICT(utc_day) DO UPDATE SET reserved_neurons = reserved_neurons + excluded.reserved_neurons
    WHERE wlf_ai_model_usage_daily.reserved_neurons + excluded.reserved_neurons <= 8000`);
  const modelBudgetGuard = execute(`SELECT 'WLF_MODEL_BUDGET_FAIL_CLOSED' AS marker
    WHERE (SELECT reserved_neurons FROM wlf_ai_model_usage_daily WHERE utc_day = '2026-12-27') = 7999`);
  assert.match(modelBudgetGuard, /WLF_MODEL_BUDGET_FAIL_CLOSED/);


  const taskId = '00000000-0000-4000-8000-000000000101';
  const taskId2 = '00000000-0000-4000-8000-000000000102';
  const taskId3 = '00000000-0000-4000-8000-000000000103';
  const hashA = 'a'.repeat(64);
  const hashB = 'b'.repeat(64);
  const hashC = 'c'.repeat(64);
  const hashD = 'd'.repeat(64);
  const hashE = 'e'.repeat(64);
  const hashF = 'f'.repeat(64);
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

  // The approval event triggers the guarded READY/approved projection in the
  // same SQLite transaction. No second UPDATE is issued by application code.
  execute(`INSERT INTO wlf_ai_audit_events (
    event_id, protocol, task_id, event, actor, decision, reason_code,
    occurred_at, previous_hash, record_hash
  ) VALUES (
    '00000000-0000-4000-8000-000000000202', 'WLF-AUDIT/1.0', '${taskId}',
    'APPROVAL.GRANTED', 'owner', 'APPROVED', 'approval_granted',
    '${now}', '${hashA}', '${hashB}'
  )`);


  // A low-risk task is permitted to transition only with its TASK.PLANNED
  // record followed by EXECUTION.STARTED in the immutable audit chain. The
  // AFTER INSERT trigger applies RUNNING and terminal states atomically.
  execute(`INSERT INTO wlf_ai_tasks (
    task_id, action, agent, risk, state, requires_approval, approval_status,
    idempotency_key, payload_ref, evidence_json, created_at, expires_at
  ) VALUES (
    '${taskId3}', 'collect_public_sources', 'radar', 'R0', 'READY', 0, 'not_required',
    'smoke:d1:task:0003', 'wlf://smoke/task/0003', '[]', '${now}', '${expires}'
  )`);

  execute(`INSERT INTO wlf_ai_audit_events (
    event_id, protocol, task_id, event, actor, decision, reason_code,
    occurred_at, previous_hash, record_hash
  ) VALUES (
    '00000000-0000-4000-8000-000000000203', 'WLF-AUDIT/1.0', '${taskId3}',
    'TASK.PLANNED', 'central', 'READY', 'within_autonomy_policy',
    '${now}', '${hashB}', '${hashC}'
  )`);

  execute(`INSERT INTO wlf_ai_audit_events (
    event_id, protocol, task_id, event, actor, decision, reason_code,
    occurred_at, previous_hash, record_hash
  ) VALUES (
    '00000000-0000-4000-8000-000000000204', 'WLF-AUDIT/1.0', '${taskId3}',
    'EXECUTION.STARTED', 'system', 'STARTED', 'execution_started',
    '${now}', '${hashC}', '${hashD}'
  )`);


  execute(`INSERT INTO wlf_ai_audit_events (
    event_id, protocol, task_id, event, actor, decision, reason_code,
    occurred_at, previous_hash, record_hash
  ) VALUES (
    '00000000-0000-4000-8000-000000000205', 'WLF-AUDIT/1.0', '${taskId3}',
    'EXECUTION.SUCCEEDED', 'system', 'SUCCEEDED', 'execution_succeeded',
    '${now}', '${hashD}', '${hashE}'
  )`);


  const verification = execute(`SELECT 'WLF_D1_MIGRATIONS_OK' AS marker
    WHERE (SELECT version FROM wlf_ai_audit_chain_head WHERE singleton = 1) = 5
      AND (SELECT state FROM wlf_ai_tasks WHERE task_id = '${taskId}') = 'READY'
      AND (SELECT decision FROM wlf_ai_approvals WHERE task_id = '${taskId}') = 'APPROVED'
      AND (SELECT state FROM wlf_ai_tasks WHERE task_id = '${taskId3}') = 'SUCCEEDED'`);
  assert.match(verification, /WLF_D1_MIGRATIONS_OK/, 'D1 state verification query did not return the success marker.');

  wrangler([
    'd1', 'execute', 'wlf-ai-os-local',
    '--local', '--config', config, '--persist-to', persistTo,
    '--command', `INSERT INTO wlf_ai_audit_events (
      event_id, protocol, task_id, event, actor, decision, reason_code,
      occurred_at, previous_hash, record_hash
    ) VALUES (
      '00000000-0000-4000-8000-000000000206', 'WLF-AUDIT/1.0', '${taskId2}',
      'APPROVAL.REQUESTED', 'central', 'WAITING_APPROVAL', 'human_approval_required',
      '${now}', '${hashF}', '${'6'.repeat(64)}'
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

  // A pending approval cannot be forged by updating the task row directly.
  wrangler([
    'd1', 'execute', 'wlf-ai-os-local',
    '--local', '--config', config, '--persist-to', persistTo,
    '--command', `UPDATE wlf_ai_tasks SET state = 'READY', approval_status = 'approved' WHERE task_id = '${taskId2}'`,
  ], { expectFailure: true });

  // Owner approval alone does not start execution: the STARTED event is required.
  wrangler([
    'd1', 'execute', 'wlf-ai-os-local',
    '--local', '--config', config, '--persist-to', persistTo,
    '--command', `UPDATE wlf_ai_tasks SET state = 'RUNNING' WHERE task_id = '${taskId}'`,
  ], { expectFailure: true });

  // The current D1 schema cannot persist AUDIT.ALERT until REVIEW_REQUIRED is modeled.
  wrangler([
    'd1', 'execute', 'wlf-ai-os-local',
    '--local', '--config', config, '--persist-to', persistTo,
    '--command', `INSERT INTO wlf_ai_audit_events (
      event_id, protocol, task_id, event, actor, decision, reason_code,
      occurred_at, previous_hash, record_hash
    ) VALUES (
      '00000000-0000-4000-8000-000000000207', 'WLF-AUDIT/1.0', '${taskId2}',
      'AUDIT.ALERT', 'audit', 'ALERT', 'manual_audit_alert',
      '${now}', '${hashE}', '${hashF}'
    )`,
  ], { expectFailure: true });

  // Terminal state cannot be skipped or replayed after the audited completion.
  wrangler([
    'd1', 'execute', 'wlf-ai-os-local',
    '--local', '--config', config, '--persist-to', persistTo,
    '--command', `UPDATE wlf_ai_tasks SET state = 'RUNNING' WHERE task_id = '${taskId3}'`,
  ], { expectFailure: true });

  // The task's action, risk and payload remain immutable alongside the lifecycle.
  wrangler([
    'd1', 'execute', 'wlf-ai-os-local',
    '--local', '--config', config, '--persist-to', persistTo,
    '--command', `UPDATE wlf_ai_tasks SET risk = 'R3' WHERE task_id = '${taskId3}'`,
  ], { expectFailure: true });

  // Migration 0019: append-only ledger for real preview R0/R1 routine executions.
  const routineRunId = '00000000-0000-4000-8000-000000000901';
  const routineHash = '9'.repeat(64);
  const routineSummary = JSON.stringify({ check: 'preview_d1_integrity', migrationCount: 23, auditValid: true });
  execute(`INSERT INTO wlf_ai_routine_runs (
    run_seq, run_id, routine_id, risk, status, slot_key, started_at_ms, completed_at_ms,
    summary_json, previous_hash, record_hash
  ) VALUES (
    1, '${routineRunId}', 'routine.r0.preview-integrity', 'R0', 'COMPLETED',
    'smoke-slot-001', 1798243200000, 1798243200001, '${routineSummary}', NULL, '${routineHash}'
  )`);
  const routineLedgerCheck = execute(`SELECT 'WLF_D1_ROUTINE_LEDGER_OK' AS marker
    WHERE (SELECT COUNT(*) FROM wlf_ai_routine_runs) = 1
      AND (SELECT risk FROM wlf_ai_routine_runs WHERE run_id = '${routineRunId}') = 'R0'
      AND (SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='wlf_ai_routine_lock') = 1`);
  assert.match(routineLedgerCheck, /WLF_D1_ROUTINE_LEDGER_OK/);
  wrangler([
    'd1', 'execute', 'wlf-ai-os-local',
    '--local', '--config', config, '--persist-to', persistTo,
    '--command', `UPDATE wlf_ai_routine_runs SET status = 'FAILED' WHERE run_id = '${routineRunId}'`,
  ], { expectFailure: true });
  wrangler([
    'd1', 'execute', 'wlf-ai-os-local',
    '--local', '--config', config, '--persist-to', persistTo,
    '--command', `DELETE FROM wlf_ai_routine_runs WHERE run_id = '${routineRunId}'`,
  ], { expectFailure: true });

  // Migration 0020: owner measurements and proposal-only learning governance.
  const measurementId = '00000000-0000-4000-8000-000000000920';
  const proposalId = 'proposal.' + 'a'.repeat(40);
  const governanceAuditId = '00000000-0000-4000-8000-000000000921';
  execute(`INSERT INTO wlf_ai_goal_measurements (
    measurement_id, goal_id, period_key, target_period, metric_json, evidence_note, actor, created_at
  ) VALUES (
    '${measurementId}', 'growth.monthly-revenue', '2026-12', 1,
    '{"grossRevenueBrl":990}', 'financial_control', 'owner', '${now}'
  )`);
  const measurementCheck = execute(`SELECT 'WLF_D1_OWNER_MEASUREMENT_OK' AS marker
    WHERE (SELECT COUNT(*) FROM wlf_ai_goal_measurements WHERE measurement_id = '${measurementId}') = 1
      AND (SELECT target_period FROM wlf_ai_goal_measurements WHERE measurement_id = '${measurementId}') = 1`);
  assert.match(measurementCheck, /WLF_D1_OWNER_MEASUREMENT_OK/);
  wrangler([
    'd1', 'execute', 'wlf-ai-os-local',
    '--local', '--config', config, '--persist-to', persistTo,
    '--command', `INSERT INTO wlf_ai_goal_measurements (
      measurement_id, goal_id, period_key, target_period, metric_json, evidence_note, actor, created_at
    ) VALUES ('00000000-0000-4000-8000-000000000922', 'growth.monthly-revenue', '2026-11', 1,
      '{"grossRevenueBrl":100}', 'free-form personal note', 'owner', '${now}')`,
  ], { expectFailure: true });
  wrangler([
    'd1', 'execute', 'wlf-ai-os-local',
    '--local', '--config', config, '--persist-to', persistTo,
    '--command', `UPDATE wlf_ai_goal_measurements SET evidence_note = 'changed' WHERE measurement_id = '${measurementId}'`,
  ], { expectFailure: true });

  execute(`INSERT INTO wlf_ai_learning_proposals (
    proposal_id, dedupe_key, proposal_type, title, rationale, evidence_json, status, created_at
  ) VALUES (
    '${proposalId}', 'smoke:goal-measurement-gap:monthly-revenue', 'goal_measurement_gap',
    'Revisar medição comercial pendente', 'A proposta pede revisão humana da medição ausente sem presumir números ou feedback.',
    '{"goalId":"growth.monthly-revenue","observedState":"not_measured"}',
    'pending_human_approval', '${now}'
  )`);
  execute(`UPDATE wlf_ai_learning_proposals
    SET status = 'approved_manual_followup', decided_at = '${now}', decided_by = 'owner',
        decision_note = 'Aprovada para acompanhamento manual.'
    WHERE proposal_id = '${proposalId}' AND status = 'pending_human_approval'`);
  const proposalCheck = execute(`SELECT 'WLF_D1_LEARNING_PROPOSAL_OK' AS marker
    WHERE (SELECT status FROM wlf_ai_learning_proposals WHERE proposal_id = '${proposalId}') = 'approved_manual_followup'
      AND (SELECT applied_at FROM wlf_ai_learning_proposals WHERE proposal_id = '${proposalId}') IS NULL`);
  assert.match(proposalCheck, /WLF_D1_LEARNING_PROPOSAL_OK/);
  wrangler([
    'd1', 'execute', 'wlf-ai-os-local',
    '--local', '--config', config, '--persist-to', persistTo,
    '--command', `UPDATE wlf_ai_learning_proposals SET applied_at = '${now}' WHERE proposal_id = '${proposalId}'`,
  ], { expectFailure: true });
  wrangler([
    'd1', 'execute', 'wlf-ai-os-local',
    '--local', '--config', config, '--persist-to', persistTo,
    '--command', `DELETE FROM wlf_ai_learning_proposals WHERE proposal_id = '${proposalId}'`,
  ], { expectFailure: true });

  execute(`INSERT INTO wlf_ai_governance_audit (
    audit_id, event_type, entity_id, actor, details_json, created_at
  ) VALUES (
    '${governanceAuditId}', 'learning_proposal_approved', '${proposalId}', 'owner',
    '{"application":"manual_followup_only"}', '${now}'
  )`);
  wrangler([
    'd1', 'execute', 'wlf-ai-os-local',
    '--local', '--config', config, '--persist-to', persistTo,
    '--command', `UPDATE wlf_ai_governance_audit SET details_json = '{}' WHERE audit_id = '${governanceAuditId}'`,
  ], { expectFailure: true });
  wrangler([
    'd1', 'execute', 'wlf-ai-os-local',
    '--local', '--config', config, '--persist-to', persistTo,
    '--command', `DELETE FROM wlf_ai_governance_audit WHERE audit_id = '${governanceAuditId}'`,
  ], { expectFailure: true });

  console.log('WLF AI OS D1 local smoke: approvals, lifecycle guards, routine ledger, immutable owner measurements, proposal-only learning decisions and audit passed.');
} finally {
  rmSync(persistTo, { recursive: true, force: true });
}
