import { readFile, writeFile, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const VERSIONED_CONFIG = 'wrangler.wlf-ai-os.preview.toml';
const GENERATED_CONFIG = 'wrangler.wlf-ai-os.preview.generated.local.toml';
const DATABASE_ID_ENV = 'WLF_PREVIEW_D1_DATABASE_ID';

/**
 * @param {string} base
 * @param {string | null | undefined} databaseId
 * @param {string | null} [commitSha=null]
 * @returns {string}
 */
export function buildPreviewConfig(base, databaseId, commitSha = null) {
  const validCommitSha = typeof commitSha === 'string' && /^[0-9a-f]{40}$/i.test(commitSha)
    ? commitSha.toLowerCase() : null;
  if (commitSha && !validCommitSha) {
    throw new Error('WORKERS_CI_COMMIT_SHA ausente ou inválido; deploy bloqueado.');
  }
  if (validCommitSha && (!/^\[vars\]\s*$/m.test(base) || /^WLF_ADMIN_WORKER_COMMIT\s*=/m.test(base))) {
    throw new Error('Bloco [vars] ausente ou WLF_ADMIN_WORKER_COMMIT duplicado; deploy bloqueado.');
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(databaseId ?? '')) {
    throw new Error('WLF_PREVIEW_D1_DATABASE_ID ausente ou inválido; deploy bloqueado.');
  }
  if (!/^name\s*=\s*"wlf-ai-os-admin-preview"\s*$/m.test(base)
    || !/^main\s*=\s*"wlf-ai-os\/worker\.mjs"\s*$/m.test(base)
    || !/^workers_dev\s*=\s*true\s*$/m.test(base)
    || /^\s*\[\[d1_databases\]\]/m.test(base)
    || /^\s*(?:account_id|routes?|custom_domain)\s*=|^\s*\[\[routes\]\]/m.test(base)
    || /^\s*\[\[queues\.(?:producers|consumers)\]\]/m.test(base)) {
    throw new Error('TOML base de preview não corresponde ao perfil isolado esperado; deploy bloqueado.');
  }
  // Synthetic Radar UI/API demo has been retired and must never be re-enabled through Preview config.
  if (/^WLF_SYNTHETIC_DEMO_ENABLED\s*=/m.test(base)) {
    throw new Error('A demonstração sintética foi retirada e sua flag não pode voltar ao Preview.');
  }
  const requiredOff = [
    'WLF_AI_OS_MCP_ENABLED','WLF_AI_OS_MCP_SUBMIT_ENABLED',
    'WLF_AI_OS_APPROVAL_NONCE_ISSUE_ENABLED','WLF_AI_OS_APPROVAL_NONCE_CONSUME_ENABLED',
    'WLF_AI_OS_SENSITIVE_HANDLERS_ENABLED','WLF_AI_OS_R0_SYNTHETIC_EXECUTOR_ENABLED',
    'WLF_AI_OS_MODEL_PROVIDER_ENABLED','WLF_AI_OS_MODEL_ROUTER_ENABLED','WLF_AI_OS_WORKERS_AI_PROVIDER_AUTHORIZED','WLF_AI_OS_WORKERS_AI_FREE_PLAN_CONFIRMED',
  ];
  for (const flag of requiredOff) {
    if (!new RegExp('^' + flag + '\\s*=\\s*"false"\\s*$', 'm').test(base)) {
      throw new Error('Kill switch ausente ou ligado (' + flag + '); deploy bloqueado.');
    }
  }
  for (const flag of ['WLF_AI_OS_ROUTINES_ENABLED','WLF_AI_OS_ROUTINES_EXECUTOR_ENABLED','WLF_AI_OS_AGENT_CYCLES_ENABLED']) {
    if (!new RegExp('^' + flag + '\\s*=\\s*"true"\\s*$', 'm').test(base)) {
      throw new Error('Capacidade de rotina preview ausente (' + flag + '); deploy bloqueado.');
    }
  }
  if (!base.includes('[ai]') || !base.includes('binding = "AI"') || !base.includes('WLF_AI_OS_MODEL_KILL_SWITCH = "ON"')) {
    throw new Error('Binding Workers AI ausente ou kill switch diferente de ON; deploy bloqueado.');
  }
  if (/^WLF_AI_OS_ROUTINES_KILL_SWITCH\s*=/m.test(base)) {
    throw new Error('O kill switch deve permanecer fora do TOML e ser configurado como Secret no Cloudflare.');
  }
  if (!/^\[triggers\]\s*$/m.test(base) || !/^crons\s*=\s*\["0 \* \* \* \*"]\s*$/m.test(base)) {
    throw new Error('Agendamento preview fora do cron horário aprovado; deploy bloqueado.');
  }
  const configuredBase = validCommitSha
    ? base.replace(/^\[vars\]\s*$/m, '[vars]\nWLF_ADMIN_WORKER_COMMIT = "' + validCommitSha + '"')
    : base;
  return configuredBase.trimEnd()
    + '\n\n# Gerado em tempo de build; não versionar este arquivo.\n'
    + '[[d1_databases]]\n'
    + 'binding = "DB"\n'
    + 'database_name = "wlf-ai-os-preview"\n'
    + 'database_id = "' + databaseId + '"\n'
    + 'migrations_dir = "migrations"\n';
}

async function main() {
  const databaseId = process.env[DATABASE_ID_ENV];
  if (!databaseId) {
    process.stderr.write(DATABASE_ID_ENV + ' não configurada no ambiente de Workers Builds; deploy bloqueado sem alterar o Worker.\n');
    process.exitCode = 2;
    return;
  }
  const commitSha = process.env.WORKERS_CI_COMMIT_SHA ?? process.env.GITHUB_SHA ?? null;
  if (process.env.WORKERS_CI === '1' && !/^[0-9a-f]{40}$/i.test(commitSha ?? '')) {
    process.stderr.write('WORKERS_CI_COMMIT_SHA ausente ou inválido no Workers Builds; deploy bloqueado.\n');
    process.exitCode = 2;
    return;
  }
  const base = await readFile(resolve(ROOT, VERSIONED_CONFIG), 'utf8');
  const generated = buildPreviewConfig(base, databaseId, commitSha);
  const configPath = resolve(ROOT, GENERATED_CONFIG);
  await writeFile(configPath, generated, { encoding: 'utf8', mode: 0o600, flag: 'wx' }).catch((error) => {
    if (error.code === 'EEXIST') throw new Error('Config temporária já existe; interrompa e investigue antes de novo deploy.');
    throw error;
  });
  try {
    const migration = spawnSync('npx', ['--yes', 'wrangler@4', 'd1', 'migrations', 'apply',
      'wlf-ai-os-preview', '--remote', '--config', configPath], {
      cwd: ROOT, env: process.env, stdio: 'inherit',
    });
    if (migration.error) throw migration.error;
    if (migration.status !== 0) {
      process.exitCode = migration.status ?? 1;
      return;
    }
    const result = spawnSync('npx', ['--yes', 'wrangler@4', 'deploy', '--config', configPath], {
      cwd: ROOT, env: process.env, stdio: 'inherit',
    });
    if (result.error) throw result.error;
    if (result.status !== 0) process.exitCode = result.status ?? 1;
  } finally {
    await rm(configPath, { force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    process.stderr.write('Deploy preview interrompido: ' + error.message + '\n');
    process.exitCode = 1;
  });
}
