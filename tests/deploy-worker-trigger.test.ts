import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('fiscal Worker deployment is manual-only and never runs on a push to main', async () => {
  const workflow = await readFile(new URL('../.github/workflows/deploy-worker.yml', import.meta.url), 'utf8');

  assert.match(workflow, /^on:\n  # Publicação do Worker fiscal é deliberadamente manual\.\n  # Mudanças em main nunca executam inferência nem alteram o Worker automaticamente\.\n  workflow_dispatch:\n/m);
  assert.doesNotMatch(workflow, /^  push:/m);
  assert.match(workflow, /if: github\.ref == 'refs\/heads\/main' && github\.event_name == 'workflow_dispatch'/);
  assert.match(workflow, /run: npx --yes wrangler@4 deploy --config wrangler\.toml/);

  const monitor = await readFile(new URL('../.github/workflows/monitor-public.yml', import.meta.url), 'utf8');
  assert.ok(monitor.includes('run: node tests/worker-privacy-smoke.mjs'));
});
