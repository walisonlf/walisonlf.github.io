import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { ADMIN_UI } from '../wlf-ai-os/ui.mjs';

test('Worker UI bundle matches the canonical administrative source assets', async () => {
  const [html, css, js] = await Promise.all([
    readFile(new URL('../wlf-ai-os/admin/index.html', import.meta.url), 'utf8'),
    readFile(new URL('../wlf-ai-os/admin/app.css', import.meta.url), 'utf8'),
    readFile(new URL('../wlf-ai-os/admin/app.js', import.meta.url), 'utf8'),
  ]);

  assert.equal(ADMIN_UI['/'].body, html);
  assert.equal(ADMIN_UI['/index.html'].body, html);
  assert.equal(ADMIN_UI['/app.css'].body, css);
  assert.equal(ADMIN_UI['/app.js'].body, js);
});

test('administrative UI registers each initializer exactly once', async () => {
  const js = await readFile(new URL('../wlf-ai-os/admin/app.js', import.meta.url), 'utf8');
  const initializers = [
    'setupSalesQualification',
    'setupGrowthCalculator',
    'setupRecurringForecast',
    'setupOperatingSimulator',
    'setupExecutiveSnapshot',
    'loadSession',
    'loadAgents',
  ];

  for (const name of initializers) {
    const calls = js.match(new RegExp('\\b' + name + '\\s*\\(\\);', 'g')) ?? [];
    assert.equal(calls.length, 1, name + ' must be initialized exactly once');
  }
});
