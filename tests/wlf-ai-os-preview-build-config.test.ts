import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { buildPreviewConfig } from '../scripts/wlf-ai-os/deploy-preview-from-build-env.mjs';

const base = await readFile(new URL('../wrangler.wlf-ai-os.preview.toml', import.meta.url), 'utf8');
const gitignore = await readFile(new URL('../.gitignore', import.meta.url), 'utf8');
const id = '123e4567-e89b-42d3-a456-426614174000';

test('build-time config adds exactly the existing preview D1 binding without changing the tracked TOML', () => {
  const generated = buildPreviewConfig(base, id);
  assert.match(generated, /binding = "DB"/);
  assert.match(generated, /\[ai\][\s\S]*binding = "AI"/);
  assert.match(generated, /WLF_AI_OS_MODEL_PROVIDER_ENABLED = "false"/);
  assert.match(generated, /WLF_AI_OS_MODEL_ROUTER_ENABLED = "false"/);
  assert.match(generated, /WLF_AI_OS_WORKERS_AI_PROVIDER_AUTHORIZED = "false"/);
  assert.match(generated, /WLF_AI_OS_MODEL_KILL_SWITCH = "ON"/);
  assert.match(generated, /database_name = "wlf-ai-os-preview"/);
  assert.match(generated, new RegExp('database_id = "' + id + '"'));
  assert.match(generated, /migrations_dir = "migrations"/);
  assert.equal((generated.match(/\[\[d1_databases\]\]/g) ?? []).length, 1);
  assert.equal(base.includes(id), false);
  const ignoreRule = gitignore.split(/\r?\n/).find((line) => line.trim() === 'wrangler.wlf-ai-os.*.local.toml');
  assert.ok(ignoreRule, 'generated preview config must match the Wrangler local-file ignore rule');
});

test('synthetic Radar demo stays retired and its flag cannot be reintroduced in preview builds', () => {
  const generated = buildPreviewConfig(base, id);
  assert.doesNotMatch(generated, /WLF_SYNTHETIC_DEMO_ENABLED\s*=/);
  assert.match(generated, /WLF_AI_OS_R0_SYNTHETIC_EXECUTOR_ENABLED = "false"/);
  assert.doesNotMatch(generated, /WLF_AI_OS_ROUTINES_KILL_SWITCH\s*=/);
  for (const enabled of ['true', 'false']) {
    assert.throws(() => buildPreviewConfig(
      base + '\nWLF_SYNTHETIC_DEMO_ENABLED = "' + enabled + '"\n',
      id,
    ), /demonstração sintética foi retirada/);
  }
  assert.throws(() => buildPreviewConfig(
    base.replace('WLF_AI_OS_R0_SYNTHETIC_EXECUTOR_ENABLED = "false"', 'WLF_AI_OS_R0_SYNTHETIC_EXECUTOR_ENABLED = "true"'),
    id,
  ), /Kill switch/);
});

test('missing or malformed Database ID blocks config generation', () => {
  for (const invalid of [undefined, '', 'not-a-uuid', '123e4567-e89b-42d3-a456-42661417400']) {
    assert.throws(() => buildPreviewConfig(base, invalid), /WLF_PREVIEW_D1_DATABASE_ID/);
  }
});

test('production routes, wrong worker identity, enabled flags and preexisting D1 are rejected', () => {
  const invalidConfigs = [
    base.replace('wlf-ai-os-admin-preview', 'wlf-ai-os-admin'),
    base + '\nroute = "example.com/*"\n',
    base.replace('WLF_AI_OS_MCP_ENABLED = "false"', 'WLF_AI_OS_MCP_ENABLED = "true"'),
    base + '\n[[d1_databases]]\nbinding = "OTHER"\n',
  ];
  for (const invalid of invalidConfigs) {
    assert.throws(() => buildPreviewConfig(invalid, id), /TOML base|Kill switch|demonstração sintética/);
  }
});


test('Workers Builds injects the exact Git commit SHA into the isolated runtime vars', () => {
  const commit = 'a'.repeat(40);
  const generated = buildPreviewConfig(base, id, commit);
  assert.match(generated, new RegExp('^WLF_ADMIN_WORKER_COMMIT = "' + commit + '"$', 'm'));
  assert.equal(base.includes(commit), false);
  assert.throws(() => buildPreviewConfig(base, id, 'not-a-commit-sha'), /WORKERS_CI_COMMIT_SHA/);
});


test('preview deploy generator blocks any Workers AI activation or unconfirmed free-plan flag', () => {
  assert.throws(() => buildPreviewConfig(base.replace('WLF_AI_OS_MODEL_PROVIDER_ENABLED = "false"', 'WLF_AI_OS_MODEL_PROVIDER_ENABLED = "true"'), id), /Kill switch/);
  assert.throws(() => buildPreviewConfig(base.replace('WLF_AI_OS_WORKERS_AI_FREE_PLAN_CONFIRMED = "false"', 'WLF_AI_OS_WORKERS_AI_FREE_PLAN_CONFIRMED = "true"'), id), /Kill switch/);
  assert.throws(() => buildPreviewConfig(base.replace('WLF_AI_OS_MODEL_KILL_SWITCH = "ON"', 'WLF_AI_OS_MODEL_KILL_SWITCH = "OFF"'), id), /Binding Workers AI/);
});
