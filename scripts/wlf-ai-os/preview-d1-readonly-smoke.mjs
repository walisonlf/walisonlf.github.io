import { readdir, writeFile, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { webcrypto } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inspectAgentCycleLedger } from '../../wlf-ai-os/agent-cycle-runtime.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const DATABASE_NAME = 'wlf-ai-os-preview';
const REQUIRED_TABLES = Object.freeze([
  'wlf_ai_executor_approval_nonces',
  'wlf_ai_executor_reservations',
  'wlf_ai_executor_approval_events',
  'wlf_ai_routine_lock',
  'wlf_ai_routine_runs',
  'wlf_ai_goal_measurements',
  'wlf_ai_learning_proposals',
  'wlf_ai_governance_audit',
  'wlf_ai_model_usage_daily',
  'wlf_ai_agent_cycles',
]);

function normalizeMigrationName(value) {
  return String(value ?? '').replace(/\.sql$/i, '');
}

export function parseWranglerRows(stdout) {
  let payload;
  try {
    payload = JSON.parse(String(stdout).trim());
  } catch {
    throw new Error('remote_d1_json_invalid');
  }
  const batches = Array.isArray(payload) ? payload : [payload];
  const rows = [];
  let foundResults = false;
  for (const batch of batches) {
    if (!batch || typeof batch !== 'object') continue;
    if (batch.success === false) throw new Error('remote_d1_query_unsuccessful');
    if (Array.isArray(batch.results)) {
      foundResults = true;
      rows.push(...batch.results);
    } else if (Array.isArray(batch.result?.results)) {
      foundResults = true;
      rows.push(...batch.result.results);
    }
  }
  if (!foundResults) throw new Error('remote_d1_result_shape_invalid');
  return rows;
}

function runWranglerQuery(configPath, sql, env) {
  const result = spawnSync('npx', [
    '--yes', 'wrangler@4', 'd1', 'execute', DATABASE_NAME,
    '--remote', '--config', configPath, '--command', sql, '--json',
  ], { cwd: ROOT, env, encoding: 'utf8', timeout: 90_000, maxBuffer: 4 * 1024 * 1024 });
  if (result.error || result.status !== 0) throw new Error('remote_d1_select_failed');
  return parseWranglerRows(result.stdout);
}

export async function resolveDatabaseId(accountId, token, fetchImpl) {
  const response = await fetchImpl(
    'https://api.cloudflare.com/client/v4/accounts/' + encodeURIComponent(accountId) + '/d1/database?per_page=100',
    { method: 'GET', headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' } },
  );
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const codes = Array.isArray(payload?.errors)
      ? payload.errors.map((item) => String(item?.code ?? '')).filter((code) => /^\d+$/.test(code)).join(',')
      : 'unavailable';
    throw new Error('remote_d1_database_lookup_http_' + response.status + '_codes_' + (codes || 'none'));
  }
  if (payload?.success !== true || !Array.isArray(payload.result)) {
    throw new Error('remote_d1_database_lookup_invalid');
  }
  const matches = payload.result.filter((database) => database?.name === DATABASE_NAME);
  if (matches.length !== 1 || !/^[a-f0-9-]{36}$/i.test(matches[0]?.uuid ?? '')) {
    throw new Error('remote_d1_database_not_unique');
  }
  return matches[0].uuid;
}

function createLedgerReadAdapter(rows) {
  return Object.freeze({
    prepare(sql) {
      if (!String(sql).includes('FROM wlf_ai_agent_cycles')) {
        throw new Error('unexpected_read_query');
      }
      return Object.freeze({
        bind(limit) {
          return Object.freeze({
            async all() {
              return { success: true, results: rows.slice(0, limit) };
            },
          });
        },
      });
    },
  });
}

export async function runPreviewD1ReadonlySmoke({
  accountId = process.env.CLOUDFLARE_ACCOUNT_ID,
  token = process.env.CLOUDFLARE_API_TOKEN,
  fetchImpl = fetch,
} = {}) {
  if (!accountId || !token) throw new Error('existing_cloudflare_d1_credentials_unavailable');
  const databaseId = await resolveDatabaseId(accountId, token, fetchImpl);
  const configPath = resolve(ROOT, '.tmp-wlf-preview-d1-readonly-smoke-' + process.pid + '.toml');
  const config = [
    'name = "wlf-ai-os-admin-preview"',
    'compatibility_date = "2026-12-25"',
    '',
    '[[d1_databases]]',
    'binding = "DB"',
    'database_name = "' + DATABASE_NAME + '"',
    'database_id = "' + databaseId + '"',
    'migrations_dir = "migrations"',
    '',
  ].join('\n');
  await writeFile(configPath, config, { encoding: 'utf8', mode: 0o600, flag: 'wx' });

  try {
    const env = { ...process.env, CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: accountId };
    const migrationRows = runWranglerQuery(
      configPath, 'SELECT name FROM d1_migrations ORDER BY name;', env,
    );
    const migrationFiles = (await readdir(resolve(ROOT, 'migrations')))
      .filter((name) => /^\d{4}_.+\.sql$/.test(name)).sort();
    if (!migrationFiles.length) throw new Error('local_migration_catalog_empty');
    const applied = new Set(migrationRows.map((row) => normalizeMigrationName(row?.name)));
    const missingMigrations = migrationFiles
      .filter((name) => !applied.has(normalizeMigrationName(name)));
    if (missingMigrations.length) throw new Error('remote_d1_migrations_incomplete');

    const tableSql = "SELECT name FROM sqlite_master WHERE type='table' AND name IN ("
      + REQUIRED_TABLES.map((name) => "'" + name + "'").join(',') + ') ORDER BY name;';
    const tableRows = runWranglerQuery(configPath, tableSql, env);
    const presentTables = new Set(tableRows.map((row) => row?.name));
    const missingTables = REQUIRED_TABLES.filter((name) => !presentTables.has(name));
    if (missingTables.length) throw new Error('remote_d1_schema_incomplete');

    const countRows = runWranglerQuery(
      configPath, 'SELECT COUNT(*) AS count FROM wlf_ai_agent_cycles;', env,
    );
    const totalRecords = Number(countRows[0]?.count);
    if (!Number.isSafeInteger(totalRecords) || totalRecords < 1) {
      throw new Error('remote_agent_cycle_ledger_has_no_real_records');
    }
    const cycleRows = runWranglerQuery(
      configPath,
      'SELECT cycle_seq, agent_id, cycle_key, status, started_at_ms, completed_at_ms, summary_json, record_hash FROM wlf_ai_agent_cycles ORDER BY cycle_seq DESC LIMIT 100;',
      env,
    );
    const ledger = await inspectAgentCycleLedger(createLedgerReadAdapter(cycleRows), {
      limit: 100, cryptoApi: webcrypto,
    });
    if (ledger.valid !== true || ledger.state !== 'VALID' || ledger.records.length !== cycleRows.length
      || cycleRows.length < 1 || totalRecords < cycleRows.length) {
      throw new Error('remote_agent_cycle_ledger_integrity_failed');
    }

    return Object.freeze({
      protocol: 'WLF-PREVIEW-D1-READONLY-SMOKE/1',
      database: DATABASE_NAME,
      migrationCount: migrationRows.length,
      requiredMigrationCount: migrationFiles.length,
      schemaTableCount: presentTables.size,
      requiredTableCount: REQUIRED_TABLES.length,
      agentCycleLedger: {
        state: ledger.state,
        valid: ledger.valid,
        totalRecords,
        recentRecordsVerified: ledger.records.length,
        maxRecentRecords: 100,
        latestSequence: ledger.records[0]?.sequence ?? null,
        hashesValid: true,
      },
      readOnly: true,
      selectStatementsOnly: true,
      writesPerformed: false,
      artificialDataCreated: false,
      credentialsPrinted: false,
    });
  } finally {
    await rm(configPath, { force: true });
  }
}

async function main() {
  try {
    const report = await runPreviewD1ReadonlySmoke();
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  } catch (error) {
    process.stderr.write('Smoke D1 remoto interrompido: ' + error.message + '\n');
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main();
}
