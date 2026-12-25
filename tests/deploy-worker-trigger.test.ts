import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('fiscal Worker deployment watches runtime, dependency and configuration inputs, not smoke-only changes', async () => {
  const workflow = await readFile(new URL('../.github/workflows/deploy-worker.yml', import.meta.url), 'utf8');
  const match = workflow.match(/^    paths:\n((?:^      - .+\n)+)/m);
  assert.ok(match, 'push path filter must remain explicit');

  const pathBlock = match?.[1] ?? '';
  assert.ok(pathBlock.length > 0, 'push path filter must list at least one path');

  const paths = [...pathBlock.matchAll(/^      - "([^"]+)"$/gm)].map((item) => item[1]);
  assert.deepEqual(paths, [
    'ia-proxy/**',
    'src/lib/nfe-xml.ts',
    'package-lock.json',
    'wrangler.toml',
  ]);
  assert.ok(!paths.includes('tests/fixtures/nfe-tecnica-55.xml'));
  assert.ok(!paths.includes('tests/worker-privacy-smoke.mjs'));
  const monitor = await readFile(new URL('../.github/workflows/monitor-public.yml', import.meta.url), 'utf8');
  assert.ok(monitor.includes('run: node tests/worker-privacy-smoke.mjs'));
  assert.ok(!paths.includes('package.json'));
  assert.ok(!paths.includes('.github/workflows/deploy-worker.yml'));
});
