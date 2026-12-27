import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import status from '../src/data/radar-status.json' with { type: 'json' };

test('public Radar status endpoint serves the same sanitized versioned telemetry without caching', async () => {
  const route = await readFile(new URL('../src/pages/radar-status.json.ts', import.meta.url), 'utf8');
  assert.match(route, /import status from '\.\.\/data\/radar-status\.json'/);
  assert.match(route, /export const prerender = true/);
  assert.match(route, /Cache-Control': 'no-store, max-age=0'/);
  assert.match(route, /JSON\.stringify\(status\)/);
  assert.equal(status.versao, 1);
  assert.equal(status.fontesAtivas, status.fontes.length);
  assert.equal(status.fontesOk, status.fontes.filter((source) => source.ok).length);
  assert.ok(Number.isFinite(Date.parse(status.ultimaTentativa)));
});
