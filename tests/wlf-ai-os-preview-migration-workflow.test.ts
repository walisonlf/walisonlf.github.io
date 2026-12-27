import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('preview migration workflow never versions a D1 database identifier', async () => {
  const workflow = await readFile(new URL('../.github/workflows/wlf-ai-os-preview-migration-0019.yml', import.meta.url), 'utf8');
  assert.match(workflow, /d1\/database\?per_page=100/);
  assert.match(workflow, /select\(\.name == "wlf-ai-os-preview"\)/);
  assert.match(workflow, /WLF_PREVIEW_DATABASE_ID/);
  assert.doesNotMatch(workflow, /database_id = "[0-9a-f-]{36}"/i);
});
