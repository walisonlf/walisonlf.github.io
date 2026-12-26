import { readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const CONFIG = 'wrangler.wlf-ai-os.preview.local.toml';
const EXPECTED_MIGRATIONS = Object.freeze([
  '0001_wlf_ai_os_queue.sql',
  '0002_wlf_ai_os_approvals.sql',
  '0003_wlf_ai_task_metadata_immutable.sql',
  '0004_wlf_ai_os_task_lifecycle_guard.sql',
  '0005_wlf_ai_os_execution_leases.sql',
  '0006_wlf_ai_lease_queue_audit_integration.sql',
  '0007_wlf_ai_os_owner_recovery_controlled_requeue.sql',
  '0008_wlf_ai_os_owner_effect_reconciliation.sql',
  '0009_wlf_ai_os_independent_effect_review.sql',
  '0010_wlf_ai_os_provider_trust_registry.sql',
  '0011_wlf_ai_os_cross_isolate_trust_guards.sql',
  '0012_wlf_ai_os_human_authorization_ledger.sql',
  '0013_wlf_ai_os_owner_authorization_receipts.sql',
  '0014_wlf_ai_os_owner_authorization_revocations.sql',
  '0015_wlf_ai_os_registry_mutation_idempotency.sql',
  '0016_wlf_ai_os_owner_principal_attestations.sql',
  '0017_wlf_ai_os_durable_executor_reservations.sql',
  '0018_wlf_ai_os_executor_approval_events.sql',
]);
const OFF_FLAGS = Object.freeze([
  'WLF_SYNTHETIC_DEMO_ENABLED',
  'WLF_AI_OS_MCP_ENABLED',
  'WLF_AI_OS_MCP_SUBMIT_ENABLED',
  'WLF_AI_OS_APPROVAL_NONCE_ISSUE_ENABLED',
  'WLF_AI_OS_APPROVAL_NONCE_CONSUME_ENABLED',
  'WLF_AI_OS_SENSITIVE_HANDLERS_ENABLED',
  'WLF_AI_OS_R0_SYNTHETIC_EXECUTOR_ENABLED',
  'WLF_AI_OS_ROUTINES_ENABLED',
]);

function tomlValue(source, key) {
  const line = source.split(/\r?\n/).find((item) => new RegExp('^\\s*' + key + '\\s*=').test(item));
  if (!line) return null;
  const match = line.match(/^\s*[^=]+\s*=\s*("([^"]*)"|([^\s#]+))\s*$/);
  return match ? (match[2] ?? match[3]) : null;
}
export function validatePreviewConfig(source, migrationFiles = EXPECTED_MIGRATIONS) {
  const checks = [];
  const add = (id, passed, detail) => checks.push({ id, passed: Boolean(passed), detail });
  const migrationSet = new Set(migrationFiles);
  add('worker_name', tomlValue(source, 'name') === 'wlf-ai-os-admin-preview', 'Worker administrativo isolado.');
  add('entrypoint', tomlValue(source, 'main') === 'wlf-ai-os/worker.mjs', 'Entrypoint exclusivo do Worker administrativo.');
  add('workers_dev', tomlValue(source, 'workers_dev') === 'true', 'workers.dev somente no preview protegido por Access.');
  add('no_production_routes', !/^\\s*(?:routes?|custom_domain)\\s*=|^\\s*\\[\\[routes\\]\\]/m.test(source), 'Nenhuma rota ou domínio personalizado.');
  add('no_account_or_secret', !/^\\s*account_id\\s*=|(?:API_TOKEN|ACCESS_TOKEN|PRIVATE_KEY|SECRET)\\s*=/im.test(source), 'Sem account ID ou credenciais versionadas.');
  add('single_preview_db', (source.match(/^\\s*\\[\\[d1_databases\\]\\]\\s*$/gm) ?? []).length === 1
    && tomlValue(source, 'binding') === 'DB'
    && tomlValue(source, 'database_name') === 'wlf-ai-os-preview'
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(tomlValue(source, 'database_id') ?? '')
    && tomlValue(source, 'migrations_dir') === 'migrations',
  'Um único binding DB aponta para wlf-ai-os-preview; Database ID validado e nunca impresso.');
  add('all_kill_switches_off', OFF_FLAGS.every((flag) => tomlValue(source, flag) === 'false'),
    'Demo, MCP, nonce, handlers sensíveis, executor e rotinas desligados.');
  add('no_queue_binding', !/^\\s*\\[\\[queues\\.(?:producers|consumers)\\]\\]/m.test(source),
    'Nenhuma Cloudflare Queue criada ou vinculada.');
  add('migrations_0001_0018', migrationFiles.length === EXPECTED_MIGRATIONS.length
    && EXPECTED_MIGRATIONS.every((name, index) => migrationFiles[index] === name)
    && [...migrationSet].length === EXPECTED_MIGRATIONS.length,
  'Conjunto local de migrations corresponde exatamente a 0001–0018, em ordem.');
  return Object.freeze({
    protocol: 'WLF-PREVIEW-LOCAL-PREFLIGHT/1',
    status: checks.every((item) => item.passed) ? 'ready_for_owner_remote_migration' : 'blocked',
    checks: Object.freeze(checks.map((item) => Object.freeze(item))),
    databaseIdDisplayed: false,
    remoteAccessAttempted: false,
    migrationApplied: false,
    deploymentStarted: false,
  });
}

async function main() {
  let config;
  try {
    config = await readFile(resolve(ROOT, CONFIG), 'utf8');
  } catch {
    process.stdout.write(JSON.stringify({
      protocol: 'WLF-PREVIEW-LOCAL-PREFLIGHT/1',
      status: 'blocked',
      reason: 'local_config_missing',
      next: 'Copie wrangler.wlf-ai-os.preview.local.toml.example para wrangler.wlf-ai-os.preview.local.toml e substitua o placeholder pelo Database ID do preview.',
      databaseIdDisplayed: false,
      remoteAccessAttempted: false,
      migrationApplied: false,
      deploymentStarted: false,
    }, null, 2) + '\n');
    process.exitCode = 1;
    return;
  }
  const migrationFiles = (await readdir(resolve(ROOT, 'migrations')))
    .filter((name) => /^\\d{4}_.+\\.sql$/.test(name)).sort();
  const report = validatePreviewConfig(config, migrationFiles);
  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  if (report.status !== 'ready_for_owner_remote_migration') process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(() => {
    process.stderr.write('WLF preview local preflight failed; details withheld.\n');
    process.exitCode = 1;
  });
}
, 'm'));
  return match ? (match[2] ?? match[3]) : null;
}

export function validatePreviewConfig(source, migrationFiles = EXPECTED_MIGRATIONS) {
  const checks = [];
  const add = (id, passed, detail) => checks.push({ id, passed: Boolean(passed), detail });
  const migrationSet = new Set(migrationFiles);
  add('worker_name', tomlValue(source, 'name') === 'wlf-ai-os-admin-preview', 'Worker administrativo isolado.');
  add('entrypoint', tomlValue(source, 'main') === 'wlf-ai-os/worker.mjs', 'Entrypoint exclusivo do Worker administrativo.');
  add('workers_dev', tomlValue(source, 'workers_dev') === 'true', 'workers.dev somente no preview protegido por Access.');
  add('no_production_routes', !/^\\s*(?:routes?|custom_domain)\\s*=|^\\s*\\[\\[routes\\]\\]/m.test(source), 'Nenhuma rota ou domínio personalizado.');
  add('no_account_or_secret', !/^\\s*account_id\\s*=|(?:API_TOKEN|ACCESS_TOKEN|PRIVATE_KEY|SECRET)\\s*=/im.test(source), 'Sem account ID ou credenciais versionadas.');
  add('single_preview_db', (source.match(/^\\s*\\[\\[d1_databases\\]\\]\\s*$/gm) ?? []).length === 1
    && tomlValue(source, 'binding') === 'DB'
    && tomlValue(source, 'database_name') === 'wlf-ai-os-preview'
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(tomlValue(source, 'database_id') ?? '')
    && tomlValue(source, 'migrations_dir') === 'migrations',
  'Um único binding DB aponta para wlf-ai-os-preview; Database ID validado e nunca impresso.');
  add('all_kill_switches_off', OFF_FLAGS.every((flag) => tomlValue(source, flag) === 'false'),
    'Demo, MCP, nonce, handlers sensíveis, executor e rotinas desligados.');
  add('no_queue_binding', !/^\\s*\\[\\[queues\\.(?:producers|consumers)\\]\\]/m.test(source),
    'Nenhuma Cloudflare Queue criada ou vinculada.');
  add('migrations_0001_0018', migrationFiles.length === EXPECTED_MIGRATIONS.length
    && EXPECTED_MIGRATIONS.every((name, index) => migrationFiles[index] === name)
    && [...migrationSet].length === EXPECTED_MIGRATIONS.length,
  'Conjunto local de migrations corresponde exatamente a 0001–0018, em ordem.');
  return Object.freeze({
    protocol: 'WLF-PREVIEW-LOCAL-PREFLIGHT/1',
    status: checks.every((item) => item.passed) ? 'ready_for_owner_remote_migration' : 'blocked',
    checks: Object.freeze(checks.map((item) => Object.freeze(item))),
    databaseIdDisplayed: false,
    remoteAccessAttempted: false,
    migrationApplied: false,
    deploymentStarted: false,
  });
}

async function main() {
  let config;
  try {
    config = await readFile(resolve(ROOT, CONFIG), 'utf8');
  } catch {
    process.stdout.write(JSON.stringify({
      protocol: 'WLF-PREVIEW-LOCAL-PREFLIGHT/1',
      status: 'blocked',
      reason: 'local_config_missing',
      next: 'Copie wrangler.wlf-ai-os.preview.local.toml.example para wrangler.wlf-ai-os.preview.local.toml e substitua o placeholder pelo Database ID do preview.',
      databaseIdDisplayed: false,
      remoteAccessAttempted: false,
      migrationApplied: false,
      deploymentStarted: false,
    }, null, 2) + '\n');
    process.exitCode = 1;
    return;
  }
  const migrationFiles = (await readdir(resolve(ROOT, 'migrations')))
    .filter((name) => /^\\d{4}_.+\\.sql$/.test(name)).sort();
  const report = validatePreviewConfig(config, migrationFiles);
  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  if (report.status !== 'ready_for_owner_remote_migration') process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(() => {
    process.stderr.write('WLF preview local preflight failed; details withheld.\n');
    process.exitCode = 1;
  });
}
