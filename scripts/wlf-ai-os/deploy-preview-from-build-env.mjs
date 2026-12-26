import { readFile, writeFile, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const VERSIONED_CONFIG = 'wrangler.wlf-ai-os.preview.toml';
const GENERATED_CONFIG = 'wrangler.wlf-ai-os.preview.generated.local.toml';
const DATABASE_ID_ENV = 'WLF_PREVIEW_D1_DATABASE_ID';

export function buildPreviewConfig(base, databaseId) {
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
  const requiredOff = [
    'WLF_SYNTHETIC_DEMO_ENABLED','WLF_AI_OS_MCP_ENABLED','WLF_AI_OS_MCP_SUBMIT_ENABLED',
    'WLF_AI_OS_APPROVAL_NONCE_ISSUE_ENABLED','WLF_AI_OS_APPROVAL_NONCE_CONSUME_ENABLED',
    'WLF_AI_OS_SENSITIVE_HANDLERS_ENABLED','WLF_AI_OS_R0_SYNTHETIC_EXECUTOR_ENABLED',
  ];
  for (const flag of requiredOff) {
    if (!new RegExp('^' + flag + '\\s*=\\s*"false"\\s*  return base.trimEnd()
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
  const base = await readFile(resolve(ROOT, VERSIONED_CONFIG), 'utf8');
  const generated = buildPreviewConfig(base, databaseId);
  const configPath = resolve(ROOT, GENERATED_CONFIG);
  await writeFile(configPath, generated, { encoding: 'utf8', mode: 0o600, flag: 'wx' }).catch((error) => {
    if (error.code === 'EEXIST') throw new Error('Config temporária já existe; interrompa e investigue antes de novo deploy.');
    throw error;
  });
  try {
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
, 'm').test(base)) {
      throw new Error('Kill switch ausente ou ligado (' + flag + '); deploy bloqueado.');
    }
  }
  for (const flag of ['WLF_AI_OS_ROUTINES_ENABLED','WLF_AI_OS_ROUTINES_EXECUTOR_ENABLED']) {
    if (!new RegExp('^' + flag + '\\s*=\\s*"true"\\s*  return base.trimEnd()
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
  const base = await readFile(resolve(ROOT, VERSIONED_CONFIG), 'utf8');
  const generated = buildPreviewConfig(base, databaseId);
  const configPath = resolve(ROOT, GENERATED_CONFIG);
  await writeFile(configPath, generated, { encoding: 'utf8', mode: 0o600, flag: 'wx' }).catch((error) => {
    if (error.code === 'EEXIST') throw new Error('Config temporária já existe; interrompa e investigue antes de novo deploy.');
    throw error;
  });
  try {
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
, 'm').test(base)) {
      throw new Error('Capacidade de rotina preview ausente (' + flag + '); deploy bloqueado.');
    }
  }
  if (!/^WLF_AI_OS_ROUTINES_KILL_SWITCH\\s*=\\s*"true"\\s*$/m.test(base)) {
    throw new Error('Kill switch das rotinas precisa permanecer ON durante o deploy.');
  }
  if (!/^\\[triggers\\]\\s*\\ncrons\\s*=\\s*\\["0 \\* \\* \\* \\*"]\\s*$/m.test(base)) {
    throw new Error('Agendamento preview fora do cron horário aprovado; deploy bloqueado.');
  }
  return base.trimEnd()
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
  const base = await readFile(resolve(ROOT, VERSIONED_CONFIG), 'utf8');
  const generated = buildPreviewConfig(base, databaseId);
  const configPath = resolve(ROOT, GENERATED_CONFIG);
  await writeFile(configPath, generated, { encoding: 'utf8', mode: 0o600, flag: 'wx' }).catch((error) => {
    if (error.code === 'EEXIST') throw new Error('Config temporária já existe; interrompa e investigue antes de novo deploy.');
    throw error;
  });
  try {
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
