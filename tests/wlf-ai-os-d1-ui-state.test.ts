import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { ADMIN_UI } from '../wlf-ai-os/ui.mjs';
import test from 'node:test';

const html = await readFile(new URL('../wlf-ai-os/admin/index.html', import.meta.url), 'utf8');
const js = await readFile(new URL('../wlf-ai-os/admin/app.js', import.meta.url), 'utf8');

function loadD1Predicate(name = 'isPreviewD1ConnectedAndAudited') {
  const start = js.indexOf('function ' + name + '(');
  assert.notEqual(start, -1, 'the UI must expose one auditable D1 readiness predicate');
  const end = js.indexOf('\n}', start) + 2;
  assert.ok(end > start + 2, 'D1 readiness predicate must be a complete function');
  return vm.runInNewContext(js.slice(start, end) + '\n({ ' + name + ': ' + name + ' })');
}

const connected = {
  state: 'connected_audited',
  source: 'current_worker_d1_binding',
  readOnly: true,
  executionStarted: false,
  remoteWrites: false,
  auditValid: true,
  migrationCount: 23,
  requiredMigrationCount: 23,
  missingMigrations: [],
};

test('connected D1 state is based on the current read-only audited runtime probe', () => {
  const { isPreviewD1ConnectedAndAudited } = loadD1Predicate();
  assert.equal(isPreviewD1ConnectedAndAudited(connected), true);
  assert.equal(isPreviewD1ConnectedAndAudited({ ...connected, migrationCount: 20 }), false);
  assert.equal(isPreviewD1ConnectedAndAudited({ ...connected, auditValid: false }), false);
  assert.equal(isPreviewD1ConnectedAndAudited({ ...connected, remoteWrites: true }), false);
  assert.equal(isPreviewD1ConnectedAndAudited({ ...connected, executionStarted: true }), false);
  assert.equal(isPreviewD1ConnectedAndAudited({ ...connected, source: 'declared_configuration' }), false);
  assert.equal(isPreviewD1ConnectedAndAudited({ ...connected, missingMigrations: ['0023.sql'] }), false);
  assert.equal(isPreviewD1ConnectedAndAudited({ ...connected, state: 'not_bound' }), false);
  assert.equal(isPreviewD1ConnectedAndAudited(null), false);
});

test('the UI never renders the obsolete waiting-for-D1 message as its initial state', () => {
  assert.doesNotMatch(html, /Aguardando conexão com D1/i);
  assert.doesNotMatch(js, /Aguardando conexão com D1/i);
  assert.doesNotMatch(ADMIN_UI['/'].body, /Aguardando conexão com D1/i);
  assert.doesNotMatch(ADMIN_UI['/app.js'].body, /Aguardando conexão com D1/i);
  assert.match(html, /Verificando conexão e integridade do D1 de preview/);
  assert.match(html, /Verificando D1 e histórico auditado/);
  assert.match(html, /Verificando a integridade do D1 e do histórico/);
  assert.match(html, /id="goal-measurement-submit" disabled/);
});

test('goal measurement stays blocked until the live D1 probe passes and fails closed on probe errors', () => {
  assert.match(js, /updateGoalMeasurementD1Status\(d1\)/);
  assert.match(js, /updateGoalMeasurementD1Status\(null, true\)/);
  assert.match(js, /submit\.disabled = !previewD1Ready/);
  assert.match(js, /Medições bloqueadas:/);
  assert.match(js, /Não foi possível verificar o D1 agora/);
});

test('task history requires a valid read-only D1 snapshot and valid audit before enabling submission', () => {
  assert.match(js, /data\.source!=='d1_read_only_snapshot'/);
  assert.match(js, /data\.audit\?\.valid!==true/);
  assert.match(js, /data\.audit\?\.headHashMatches!==true/);
  assert.match(js, /Registro D1 conectado e auditado/);
  assert.match(js, /D1 não provisionado/);
  assert.match(js, /Cloudflare Queue não conectada/);
  assert.match(html, /D1 do preview/);
  assert.doesNotMatch(html + js, /Não utilizado pela demonstração|demonstração sintética/i);
  assert.doesNotMatch(js, /D1 remoto \/ fila/);
});

test('executive D1 task snapshot never claims persistence without valid audit and no execution', () => {
  const { isD1TaskSnapshotValid } = loadD1Predicate('isD1TaskSnapshotValid');
  const valid = { state: 'valid', persistent: true, auditValid: true, executionStarted: false,
    taskCount: 0, auditRecordCount: 0 };
  assert.equal(isD1TaskSnapshotValid(valid), true);
  assert.equal(isD1TaskSnapshotValid({ ...valid, auditValid: false }), false);
  assert.equal(isD1TaskSnapshotValid({ ...valid, persistent: false }), false);
  assert.equal(isD1TaskSnapshotValid({ ...valid, executionStarted: true }), false);
  assert.equal(isD1TaskSnapshotValid({ ...valid, taskCount: null }), false);
  assert.equal(isD1TaskSnapshotValid({ ...valid, auditRecordCount: null }), false);
  assert.equal(isD1TaskSnapshotValid({ ...valid, state: 'unavailable' }), false);
});


test('dashboard distinguishes registration, real model reasoning, tools and executed business tasks', () => {
  for (const id of ['health-agents','health-model-reasoning','health-tools','health-business-tasks']) {
    assert.match(html, new RegExp('id="' + id + '"'));
  }
  assert.match(html, /id="model-diagnostic-run" disabled/);
  assert.match(html, /Não aceita texto livre nem documentos/);
  assert.match(js, /runtime\?\.agentEvidence/);
  assert.match(js, /real_inference_observed/);
  assert.match(js, /not_supported_by_model_protocol/);
  assert.match(js, /validated_d1_execution_audit/);
  assert.match(js, /fetch\('\/api\/model\/diagnostic'/);
  assert.match(js, /JSON\.stringify\(\{ agentId: agent\.value \}\)/);
  assert.doesNotMatch(js, /body: JSON\.stringify\(\{[^}]*prompt:/);
});
