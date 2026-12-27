import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { validatePreviewConfig } from '../scripts/wlf-ai-os/preview-local-preflight.mjs';

const template = await readFile(new URL('../wrangler.wlf-ai-os.preview.local.toml.example', import.meta.url), 'utf8');
const files = [
'0001_wlf_ai_os_queue.sql','0002_wlf_ai_os_approvals.sql','0003_wlf_ai_task_metadata_immutable.sql',
'0004_wlf_ai_os_task_lifecycle_guard.sql','0005_wlf_ai_os_execution_leases.sql','0006_wlf_ai_lease_queue_audit_integration.sql',
'0007_wlf_ai_os_owner_recovery_controlled_requeue.sql','0008_wlf_ai_os_owner_effect_reconciliation.sql',
'0009_wlf_ai_os_independent_effect_review.sql','0010_wlf_ai_os_provider_trust_registry.sql',
'0011_wlf_ai_os_cross_isolate_trust_guards.sql','0012_wlf_ai_os_human_authorization_ledger.sql',
'0013_wlf_ai_os_owner_authorization_receipts.sql','0014_wlf_ai_os_owner_authorization_revocations.sql',
'0015_wlf_ai_os_registry_mutation_idempotency.sql','0016_wlf_ai_os_owner_principal_attestations.sql',
'0017_wlf_ai_os_durable_executor_reservations.sql','0018_wlf_ai_os_executor_approval_events.sql',
'0019_wlf_ai_os_internal_routine_ledger.sql','0020_wlf_ai_os_owner_goals_learning.sql','0021_wlf_ai_os_goal_evidence_source_enum.sql','0022_wlf_ai_os_agent_cycle_ledger.sql','0023_wlf_ai_os_model_usage_budget.sql',
];
const configured = template.replace('SUBSTITUIR_PELO_DATABASE_ID','123e4567-e89b-42d3-a456-426614174000');
const context = { productionConfig: 'name = "wlf-ai-os-prod"', gitignore: 'wrangler.wlf-ai-os.*.local.toml', template, gitIgnored: true };
const validate = (source: string, migrationFiles: string[] = files, overrides: { productionConfig?: string; gitignore?: string; template?: string; gitIgnored?: boolean } = {}) => validatePreviewConfig(source, migrationFiles, { ...context, ...overrides });

test('template uses a placeholder and cannot be treated as deployable config', () => {
  assert.match(template,/SUBSTITUIR_PELO_DATABASE_ID/);
  assert.equal(validate(template,files).status,'blocked');
});
test('valid owner-local config passes without printing the Database ID or demo flags', () => {
  const report = validate(configured,files);
  assert.equal(report.status,'local_preview_config_validated_remote_state_unverified');
  assert.equal(report.databaseIdDisplayed,false);
  assert.equal(JSON.stringify(report).includes('123e4567'),false);
  assert.equal(report.checks.find((item: any) => item.id === 'no_synthetic_demo_flag')?.passed, true);
});
test('wrong worker, production route and extra database binding fail closed', () => {
  for (const invalid of [
    configured.replace('wlf-ai-os-admin-preview','wlf-fiscal-production'),
    configured+'\nroute = "example.com/*"\n',
    configured+'\n[[d1_databases]]\nbinding = "OTHER"\n',
  ]) assert.equal(validate(invalid,files).status,'blocked');
});
test('secrets and external bindings block preflight', () => {
  assert.equal(validate(configured+'\nAPI_KEY = "not-a-secret"\n',files).status,'blocked');
  assert.equal(validate(configured+'\n[[services]]\n',files).status,'blocked');
});
test('any enabled kill switch blocks preflight', () => {
  assert.equal(validate(configured.replace('WLF_AI_OS_MCP_ENABLED = "false"','WLF_AI_OS_MCP_ENABLED = "true"'),files).status,'blocked');
  assert.equal(validate(configured.replace('WLF_AI_OS_APPROVAL_NONCE_CONSUME_ENABLED = "false"','WLF_AI_OS_APPROVAL_NONCE_CONSUME_ENABLED = "true"'),files).status,'blocked');
});
test('missing, reordered or unexpected migrations block preflight; all 23 current migrations are required', () => {
  assert.equal(validate(configured,files.slice(0,20)).status,'blocked');
  assert.equal(validate(configured,[...files].reverse()).status,'blocked');
  assert.equal(validate(configured,[...files,'0022_unreviewed.sql']).status,'blocked');
});

test('preview D1 cannot leak into production and local IDs must be ignored', () => {
  assert.equal(validate(configured, files, { productionConfig: '[[d1_databases]]\nbinding = "DB"\ndatabase_name = "wlf-ai-os-preview"' }).status, 'blocked');
  assert.equal(validate(configured, files, { productionConfig: '[[env.preview.d1_databases]]\nbinding = "DB"' }).status, 'blocked');
  assert.equal(validate(configured, files, { gitIgnored: false }).status, 'blocked');
  assert.equal(validate(configured, files, { gitignore: '' }).status, 'blocked');
});
test('additional D1 binding names are rejected even when database count is one', () => {
  const invalid = configured.replace('binding = "DB"', 'binding = "DB"\nbinding = "SHADOW"');
  assert.equal(validate(invalid).status, 'blocked');
});

test('wrong preview database name, binding alias and malformed UUID are rejected', () => {
  assert.equal(validate(configured.replace('wlf-ai-os-preview','wlf-ai-os-production')).status, 'blocked');
  assert.equal(validate(configured.replace('binding = "DB"','binding = "PROD_DB"')).status, 'blocked');
  assert.equal(validate(configured.replace('123e4567-e89b-42d3-a456-426614174000','not-a-database-id')).status, 'blocked');
});
