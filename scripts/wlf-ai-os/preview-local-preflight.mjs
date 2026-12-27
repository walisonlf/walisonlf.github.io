import { readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const CONFIG = 'wrangler.wlf-ai-os.preview.local.toml';
const EXPECTED_MIGRATIONS = Object.freeze([
  '0001_wlf_ai_os_queue.sql','0002_wlf_ai_os_approvals.sql','0003_wlf_ai_task_metadata_immutable.sql',
  '0004_wlf_ai_os_task_lifecycle_guard.sql','0005_wlf_ai_os_execution_leases.sql','0006_wlf_ai_lease_queue_audit_integration.sql',
  '0007_wlf_ai_os_owner_recovery_controlled_requeue.sql','0008_wlf_ai_os_owner_effect_reconciliation.sql',
  '0009_wlf_ai_os_independent_effect_review.sql','0010_wlf_ai_os_provider_trust_registry.sql',
  '0011_wlf_ai_os_cross_isolate_trust_guards.sql','0012_wlf_ai_os_human_authorization_ledger.sql',
  '0013_wlf_ai_os_owner_authorization_receipts.sql','0014_wlf_ai_os_owner_authorization_revocations.sql',
  '0015_wlf_ai_os_registry_mutation_idempotency.sql','0016_wlf_ai_os_owner_principal_attestations.sql',
  '0017_wlf_ai_os_durable_executor_reservations.sql','0018_wlf_ai_os_executor_approval_events.sql',
  '0019_wlf_ai_os_internal_routine_ledger.sql','0020_wlf_ai_os_owner_goals_learning.sql','0021_wlf_ai_os_goal_evidence_source_enum.sql','0022_wlf_ai_os_agent_cycle_ledger.sql','0023_wlf_ai_os_model_usage_budget.sql',
]);
const OFF_FLAGS = Object.freeze([
  'WLF_AI_OS_MCP_ENABLED','WLF_AI_OS_MCP_SUBMIT_ENABLED',
  'WLF_AI_OS_APPROVAL_NONCE_ISSUE_ENABLED','WLF_AI_OS_APPROVAL_NONCE_CONSUME_ENABLED',
  'WLF_AI_OS_SENSITIVE_HANDLERS_ENABLED','WLF_AI_OS_R0_SYNTHETIC_EXECUTOR_ENABLED','WLF_AI_OS_ROUTINES_ENABLED',
]);

function tomlValue(source, key) {
  const line = source.split(/\r?\n/).find((item) => new RegExp('^\\s*' + key + '\\s*=').test(item));
  if (!line) return null;
  const match = line.match(/^\s*[^=]+\s*=\s*("([^"]*)"|([^\s#]+))\s*$/);
  return match ? (match[2] ?? match[3]) : null;
}

export function validatePreviewConfig(source, migrationFiles = EXPECTED_MIGRATIONS, context = {}) {
  const checks = [];
  const add = (id, passed, detail) => checks.push(Object.freeze({ id, passed: Boolean(passed), detail }));
  const d1Headers = source.match(/^\s*\[[^\]]*d1_databases\]\]\s*$/gm) ?? [];
  const d1Blocks = source.split(/^\s*\[\[d1_databases\]\]\s*$/m).slice(1)
    .map((block) => block.split(/^\s*\[/m)[0]);
  const bindings = d1Blocks.flatMap((block) => [...block.matchAll(/^\s*binding\s*=\s*"([^"]+)"/gm)].map((match) => match[1]));
  const migrationSet = new Set(migrationFiles);

  add('worker_name', tomlValue(source, 'name') === 'wlf-ai-os-admin-preview', 'Worker administrativo isolado.');
  add('entrypoint', tomlValue(source, 'main') === 'wlf-ai-os/worker.mjs', 'Entrypoint exclusivo do Worker administrativo.');
  add('workers_dev', tomlValue(source, 'workers_dev') === 'true', 'workers.dev somente no preview protegido por Access.');
  add('no_production_routes', !/^\s*(?:routes?|custom_domain)\s*=|^\s*\[\[routes\]\]/m.test(source), 'Nenhuma rota ou domínio personalizado.');
  add('no_account_or_secret', !/^\s*account_id\s*=|^\s*[A-Z0-9_]*(?:TOKEN|SECRET|PRIVATE_KEY|API_KEY|PASSWORD)[A-Z0-9_]*\s*=/im.test(source), 'Sem account ID ou credenciais versionadas.');
  add('single_preview_db', d1Headers.length === 1 && d1Headers[0].trim() === '[[d1_databases]]'
    && d1Blocks.length === 1 && bindings.length === 1 && bindings[0] === 'DB'
    && tomlValue(d1Blocks[0], 'database_name') === 'wlf-ai-os-preview'
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tomlValue(d1Blocks[0], 'database_id') ?? '')
    && tomlValue(d1Blocks[0], 'migrations_dir') === 'migrations',
  'Um único binding DB aponta para wlf-ai-os-preview; Database ID validado e nunca impresso.');
  add('preview_binding_not_production', typeof context.productionConfig === 'string'
    && !/^\s*\[[^\]]*d1_databases\]\]/m.test(context.productionConfig)
    && !context.productionConfig.includes('wlf-ai-os-preview'),
  'O Worker/configuração de produção não recebe D1 nem referência ao banco de preview.');
  add('local_config_gitignored', typeof context.gitignore === 'string'
    && /^wrangler\.wlf-ai-os\.\*\.local\.toml$/m.test(context.gitignore)
    && context.gitIgnored === true,
  'Arquivo local com Database ID está coberto pelo .gitignore e git check-ignore.');
  add('template_has_placeholder', typeof context.template === 'string'
    && context.template.includes('SUBSTITUIR_PELO_DATABASE_ID')
    && !/database_id\s*=\s*"[0-9a-f-]{36}"/i.test(context.template),
  'Template versionado contém somente placeholder, sem Database ID.');
  add('no_synthetic_demo_flag', !/^WLF_SYNTHETIC_DEMO_ENABLED\\s*=/m.test(source),
    'Nenhuma flag de demonstração sintética está configurada.');
  add('all_kill_switches_off', OFF_FLAGS.every((flag) => tomlValue(source, flag) === 'false'),
    'MCP, nonce, handlers sensíveis, executor e rotinas desligados.');
  add('no_queue_binding', !/^\s*\[\[queues\.(?:producers|consumers)\]\]/m.test(source), 'Nenhuma Cloudflare Queue criada ou vinculada.');
  add('no_other_remote_bindings', !['[[r2_buckets]]','[[kv_namespaces]]','[[services]]','[[durable_objects.bindings]]'].some((binding) => source.includes(binding)),
    'Nenhum binding remoto adicional além do D1 preview.');
  add('workers_ai_disabled_by_default', source.includes('[ai]') && source.includes('binding = "AI"') && tomlValue(source, 'WLF_AI_OS_MODEL_PROVIDER_ENABLED') === 'false' && tomlValue(source, 'WLF_AI_OS_MODEL_ROUTER_ENABLED') === 'false' && tomlValue(source, 'WLF_AI_OS_WORKERS_AI_PROVIDER_AUTHORIZED') === 'false' && tomlValue(source, 'WLF_AI_OS_MODEL_KILL_SWITCH') === 'ON' && tomlValue(source, 'WLF_AI_OS_WORKERS_AI_FREE_PLAN_CONFIRMED') === 'false', 'Binding nativo presente no Preview, inferência bloqueada e plano Free não presumido.');
  add('migrations_0001_0023', migrationFiles.length === EXPECTED_MIGRATIONS.length
    && EXPECTED_MIGRATIONS.every((name, index) => migrationFiles[index] === name)
    && migrationSet.size === EXPECTED_MIGRATIONS.length,
  'Conjunto local de migrations corresponde exatamente a 0001–0023, em ordem.');

  return Object.freeze({
    protocol: 'WLF-PREVIEW-LOCAL-PREFLIGHT/3',
    status: checks.every((item) => item.passed) ? 'local_preview_config_validated_remote_state_unverified' : 'blocked',
    checks: Object.freeze(checks),
    databaseIdDisplayed: false, remoteAccessAttempted: false, migrationApplied: false, deploymentStarted: false,
  });
}

async function main() {
  let config;
  try { config = await readFile(resolve(ROOT, CONFIG), 'utf8'); }
  catch {
    process.stdout.write(JSON.stringify({
      protocol: 'WLF-PREVIEW-LOCAL-PREFLIGHT/3', status: 'blocked', reason: 'local_config_missing',
      next: 'Copie wrangler.wlf-ai-os.preview.local.toml.example para wrangler.wlf-ai-os.preview.local.toml e substitua o placeholder pelo Database ID do D1 preview.',
      databaseIdDisplayed: false, remoteAccessAttempted: false, migrationApplied: false, deploymentStarted: false,
    }, null, 2) + '\n');
    process.exitCode = 1; return;
  }
  const [migrationEntries, productionAdminConfig, productionFiscalConfig, gitignore, template] = await Promise.all([
    readdir(resolve(ROOT, 'migrations')), readFile(resolve(ROOT, 'wrangler.wlf-ai-os.toml'), 'utf8'),
    readFile(resolve(ROOT, 'wrangler.toml'), 'utf8'), readFile(resolve(ROOT, '.gitignore'), 'utf8'),
    readFile(resolve(ROOT, 'wrangler.wlf-ai-os.preview.local.toml.example'), 'utf8'),
  ]);
  const migrationFiles = migrationEntries.filter((name) => /^\d{4}_.+\.sql$/.test(name)).sort();
  const ignored = spawnSync('git', ['check-ignore', '--quiet', CONFIG], { cwd: ROOT, stdio: 'ignore' });
  const report = validatePreviewConfig(config, migrationFiles, {
    productionConfig: productionAdminConfig + '\n' + productionFiscalConfig,
    gitignore, template, gitIgnored: ignored.status === 0,
  });
  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  if (report.status !== 'local_preview_config_validated_remote_state_unverified') process.exitCode = 1;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(() => { process.stderr.write('WLF preview local preflight failed; details withheld.\n'); process.exitCode = 1; });
}
