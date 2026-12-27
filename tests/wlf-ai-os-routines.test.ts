import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildPreviewConfig } from '../scripts/wlf-ai-os/deploy-preview-from-build-env.mjs';
import { inspectRoutineExecutionConfig, runPreviewRoutines } from '../wlf-ai-os/d1-internal-routines.mjs';

test('preview routines fail closed unless all explicit flags permit execution', async () => {
  let touched = false;
  const db = { prepare() { touched = true; throw new Error('must_not_access_d1'); } };
  const result = await runPreviewRoutines({
    env: {
      WLF_AI_OS_ROUTINES_ENABLED: 'true',
      WLF_AI_OS_ROUTINES_EXECUTOR_ENABLED: 'true',
      WLF_AI_OS_ROUTINES_KILL_SWITCH: 'true',
    },
    db,
  });
  assert.equal(result.state, 'PAUSED');
  assert.equal(result.executionStarted, false);
  assert.equal(touched, false);
  assert.equal(inspectRoutineExecutionConfig({}).enabled, false);
});

test('preview routine feature flags do not override an active kill switch', async () => {
  const config = inspectRoutineExecutionConfig({
    WLF_AI_OS_ROUTINES_ENABLED: 'true',
    WLF_AI_OS_ROUTINES_EXECUTOR_ENABLED: 'true',
    WLF_AI_OS_ROUTINES_KILL_SWITCH: 'true',
  });
  assert.equal(config.enabled, false);
  assert.equal(config.killSwitch, 'ON');
  assert.equal(config.maxConcurrency, 1);
  assert.equal(config.maxRunsPerHour, 6);
  assert.equal(config.modelCalls, 0);
  assert.equal(config.externalRequests, 0);
  assert.equal(config.paidSpendUsd, 0);
});

test('enabled preview routines still fail closed without the bound D1 database', async () => {
  const result = await runPreviewRoutines({
    env: {
      WLF_AI_OS_ROUTINES_ENABLED: 'true',
      WLF_AI_OS_ROUTINES_EXECUTOR_ENABLED: 'true',
      WLF_AI_OS_ROUTINES_KILL_SWITCH: 'false',
    },
    db: null,
  });
  assert.equal(result.state, 'UNAVAILABLE');
  assert.equal(result.reason, 'preview_d1_binding_missing');
  assert.equal(result.executionStarted, false);
});

test('preview build config injects only the preview D1 binding and never versions the kill switch', async () => {
  const base = await readFile(new URL('../wrangler.wlf-ai-os.preview.toml', import.meta.url), 'utf8');
  const generated = buildPreviewConfig(base, '76d597b4-94e3-4456-8fda-c990fdb4a173');
  assert.match(generated, /database_name = "wlf-ai-os-preview"/);
  assert.match(generated, /binding = "DB"/);
  assert.match(generated, /WLF_AI_OS_AGENT_CYCLES_ENABLED = "true"/);
  assert.match(generated, /crons = \["0 \* \* \* \*"\]/);
  assert.doesNotMatch(generated, /WLF_AI_OS_ROUTINES_KILL_SWITCH\s*=/);
  assert.doesNotMatch(generated, /\[\[queues\./);
  assert.throws(() => buildPreviewConfig(base + '\nWLF_AI_OS_ROUTINES_KILL_SWITCH = "false"\n', '76d597b4-94e3-4456-8fda-c990fdb4a173'));
  assert.throws(() => buildPreviewConfig(base, 'not-a-database-id'));
});
