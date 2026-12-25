import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('fiscal Worker deployment watches runtime, dependency and required privacy-test inputs only', async () => {
  const workflow = await readFile(new URL('../.github/workflows/deploy-worker.yml', import.meta.url), 'utf8');
  const match = workflow.match(/^    paths:\n((?:^      - .+\n)+)/m);
  assert.ok(match, 'push path filter must remain explicit');

  const pathBlock = match?.[1] ?? '';
  assert.ok(pathBlock.length > 0, 'push path filter must list at least one path');

  const paths = [...pathBlock.matchAll(/^      - "([^"]+)"$/gm)].map((item) => item[1]);
  assert.deepEqual(paths, [
    'ia-proxy/**',
    'src/lib/nfe-xml.ts',
    'tests/fixtures/nfe-tecnica-55.xml',
    'tests/worker-privacy-smoke.mjs',
    'package-lock.json',
    'wrangler.toml',
  ]);
  assert.ok(!paths.includes('package.json'));
  assert.ok(!paths.includes('.github/workflows/deploy-worker.yml'));
});
