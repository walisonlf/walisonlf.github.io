import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { inspectRoutineExecutionConfig } from '../wlf-ai-os/d1-internal-routines.mjs';

test('preview cron is declared but internal routines remain fail-closed without owner secret', async () => {
  const [toml, runbook, adr] = await Promise.all([
    readFile(new URL('../wrangler.wlf-ai-os.preview.toml', import.meta.url), 'utf8'),
    readFile(new URL('../docs/runbooks/wlf-ai-os-cloudflare-preview-free.md', import.meta.url), 'utf8'),
    readFile(new URL('../docs/adr/0038-runtime-isolado-r0-routines-approval.md', import.meta.url), 'utf8'),
  ]);

  assert.match(toml, /crons = \["0 \* \* \* \*"\]/);
  assert.match(toml, /WLF_AI_OS_ROUTINES_ENABLED = "true"/);
  assert.match(toml, /WLF_AI_OS_ROUTINES_EXECUTOR_ENABLED = "true"/);
  assert.doesNotMatch(toml, /^WLF_AI_OS_ROUTINES_KILL_SWITCH\s*=/m);

  const declared = {
    WLF_AI_OS_ROUTINES_ENABLED: 'true',
    WLF_AI_OS_ROUTINES_EXECUTOR_ENABLED: 'true',
  };
  const unconfigured = inspectRoutineExecutionConfig(declared);
  assert.equal(unconfigured.enabled, false);
  assert.equal(unconfigured.killSwitch, 'UNCONFIGURED');

  const killOn = inspectRoutineExecutionConfig({ ...declared, WLF_AI_OS_ROUTINES_KILL_SWITCH: 'true' });
  assert.equal(killOn.enabled, false);
  assert.equal(killOn.killSwitch, 'ON');

  const explicitlyEnabled = inspectRoutineExecutionConfig({ ...declared, WLF_AI_OS_ROUTINES_KILL_SWITCH: 'false' });
  assert.equal(explicitlyEnabled.enabled, true);
  assert.equal(explicitlyEnabled.killSwitch, 'OFF');

  assert.match(runbook, /cron horário/);
  assert.match(runbook, /ausente ou `true`/);
  assert.match(adr, /Secret ausente\/UNCONFIGURED ou `true` mantém `PAUSED`/);
  assert.doesNotMatch(runbook, /sem cron remoto/i);
});
