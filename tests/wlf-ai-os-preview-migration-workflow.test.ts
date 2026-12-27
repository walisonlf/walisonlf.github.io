import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('preview migration workflow never versions a D1 database identifier', async () => {
  const workflow = await readFile(new URL('../.github/workflows/wlf-ai-os-preview-migration-0019.yml', import.meta.url), 'utf8');
  assert.match(workflow, /d1\/database\?per_page=100/);
  assert.match(workflow, /select\(\.name == "wlf-ai-os-preview"\)/);
  assert.match(workflow, /DATABASE_ID/);
  assert.doesNotMatch(workflow, /database_id = "[0-9a-f-]{36}"/i);
});


test('preview Workers Builds apply only the fixed preview D1 migrations before deploy', async () => {
  const script = await readFile(new URL('../scripts/wlf-ai-os/deploy-preview-from-build-env.mjs', import.meta.url), 'utf8');
  assert.match(script, /d1', 'migrations', 'apply',\s*'wlf-ai-os-preview'/);
  assert.ok(script.indexOf("'d1', 'migrations', 'apply'") < script.indexOf("'deploy', '--config'"));
  assert.ok(script.includes('database_name = "wlf-ai-os-preview"'));
  const config = await readFile(new URL('../wrangler.wlf-ai-os.preview.toml', import.meta.url), 'utf8');
  assert.ok(config.includes('name = "wlf-ai-os-admin-preview"'));
  assert.ok(script.includes("VERSIONED_CONFIG = 'wrangler.wlf-ai-os.preview.toml'"));
  assert.doesNotMatch(script, /wrangler[^\n]*--env production/i);
});
