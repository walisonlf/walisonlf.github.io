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

test('administrative UI distinguishes verified partial or failed Radar collections from success', async () => {
  const js = await readFile(new URL('../wlf-ai-os/admin/app.js', import.meta.url), 'utf8');
  assert.match(js, /\['complete', 'partial', 'failed'\]\.includes\(radarSnapshot\.status\)/);
  assert.match(js, /radarSnapshot\.collectionStatus === radarSnapshot\.status/);
  assert.match(js, /const radarCollectionDegraded = radarSourcesValid && radarSnapshot\.status !== 'complete'/);
  assert.match(js, /Coleta real ' \+ \(radarSnapshot\.status === 'failed' \? 'falhou' : 'parcial'\)/);
  assert.match(js, /radarCollectionDegraded \|\| radarSnapshot\?\.collectionFreshness === 'stale' \? 'warning'/);
  assert.match(js, /radarSourcesValid && radarSnapshot\.status === 'complete' \? 'safe'/);
});

test('administrative UI registers each initializer exactly once', async () => {
  const js = await readFile(new URL('../wlf-ai-os/admin/app.js', import.meta.url), 'utf8');
  const initializers = [
    'setupSalesQualification',
    'setupGrowthCalculator',
    'setupRecurringForecast',
    'setupOperatingSimulator',
    'setupExecutiveSnapshot',
    'setupHealthRefresh',
    'setupGoalMeasurement',
    'setupLearningProposalGeneration',
    'loadSession',
    'loadAgents',
    'loadGoals',
    'loadLearningGovernance',
  ];

  for (const name of initializers) {
    const calls = js.split('\n').filter((line) => line.trim() === name + '();');
    assert.equal(calls.length, 1, name + ' must be initialized exactly once');
  }
});


test('administrative console has keyboard skip navigation and visible focus affordances', async () => {
  const [html, css] = await Promise.all([
    readFile(new URL('../wlf-ai-os/admin/index.html', import.meta.url), 'utf8'),
    readFile(new URL('../wlf-ai-os/admin/app.css', import.meta.url), 'utf8'),
  ]);
  assert.match(html, /<a class="skip-link" href="#main-content">Pular para o conteúdo principal<\/a>/);
  assert.match(html, /<main id="main-content" class="shell">/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /\.skip-link:focus-visible/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});

test('administrative UI contains no synthetic demo controls, fixtures or styling', async () => {
  const [html, css, js] = await Promise.all([
    readFile(new URL('../wlf-ai-os/admin/index.html', import.meta.url), 'utf8'),
    readFile(new URL('../wlf-ai-os/admin/app.css', import.meta.url), 'utf8'),
    readFile(new URL('../wlf-ai-os/admin/app.js', import.meta.url), 'utf8'),
  ]);
  for (const source of [html, css, js]) {
    assert.doesNotMatch(source, /demo-run|demo-panel|demo-controls|demo-status|demo-badge|WLF-DEMO-RADAR|\/api\/demo\/radar|setupSyntheticDemo/);
  }
});

test('administrative console distinguishes goals and learning proposals from active automation', async () => {
  const [html, js] = await Promise.all([
    readFile(new URL('../wlf-ai-os/admin/index.html', import.meta.url), 'utf8'),
    readFile(new URL('../wlf-ai-os/admin/app.js', import.meta.url), 'utf8'),
  ]);
  assert.match(html, /Metas com evidências/);
  assert.match(html, /Aprendizado dos agentes/);
  assert.match(html, /executor de tarefas de negócio, R2\/R3, MCP e efeitos externos permanecem bloqueados/);
  assert.match(html, /Aprovação humana preparada · Worker Preview remoto verificado pelo proprietário; R2\/R3 OFF/);
  assert.match(js, /learning-proposals|pending_human_approval/);
  assert.match(js, /pendingProposalCount/);
  assert.match(js, /runtimeChangesApplied !== false/);
  assert.doesNotMatch(html, /Backend ainda não conectado/);
  assert.doesNotMatch(html, /Sem dados de clientes nesta versão/);
});


test('admin panel labels owner-confirmed Worker preview separately from Pages publication', async () => {
  const [html, js] = await Promise.all([
    readFile(new URL('../wlf-ai-os/admin/index.html', import.meta.url), 'utf8'),
    readFile(new URL('../wlf-ai-os/admin/app.js', import.meta.url), 'utf8'),
  ]);
  assert.match(html, /Worker Preview remoto verificado pelo proprietário/);
  assert.match(html, /Cloudflare Queue \/ consumidor/);
  assert.doesNotMatch(html, /publicação remota não verificada/);
  assert.match(html, /nenhuma produção é consultada/);
  assert.doesNotMatch(html, /Painel publicado · execução de agentes desativada/);
  assert.doesNotMatch(html, /auditoria persistida em produção não são observadas/);
  assert.match(js, /Registro D1 conectado/);
  assert.match(js, /Cloudflare Queue\/consumidor não conectado/);
  assert.match(js, /EXPECTED_ADMIN_WORKER_RELEASE/);
  assert.match(js, /60_000/);
  assert.match(js, /visibilitychange/);
  assert.match(js, /Site consultado/);
  assert.match(js, /live_public_site_status_fetch/);
  assert.match(js, /collectionFreshness === 'fresh'/);
  assert.match(js, /coleta desatualizada/);
  assert.match(js, /healthRefreshing/);
  assert.match(js, /visibilityState === 'visible'/);
  assert.match(html, /TASK \[acao-permitida-no-catalogo\]/);
  assert.match(html, /Validar e registrar no D1/);
  assert.doesNotMatch(html, /TASK publish_content/);
  assert.match(js, /Visão executiva consultada/);
  assert.match(js, /Cloudflare Queue não conectada/);
  assert.match(html, /Snapshot autenticado do Worker/);
  assert.match(html, /Atualizar diagnóstico/);
  assert.equal((html.match(/id="health-refresh"/g) || []).length, 1);
  assert.match(html, /id="executive-worklist"/);
  assert.match(js, /const refreshHealth=loadHealth/);
  assert.match(html, /Metas e acompanhamento/);
  assert.match(html, /Plano de trabalho/);
  assert.match(html, /Registro de tarefas NEURALESE · D1/);
});


test('administrative console has keyboard skip navigation and visible focus affordances', async () => {
  const [html, css] = await Promise.all([
    readFile(new URL('../wlf-ai-os/admin/index.html', import.meta.url), 'utf8'),
    readFile(new URL('../wlf-ai-os/admin/app.css', import.meta.url), 'utf8'),
  ]);
  assert.match(html, /<a class="skip-link" href="#main-content">Pular para o conteúdo principal<\/a>/);
  assert.match(html, /<main id="main-content" class="shell">/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /\.skip-link:focus-visible/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});

test('administrative console distinguishes goals and learning proposals from active automation', async () => {
  const [html, js] = await Promise.all([
    readFile(new URL('../wlf-ai-os/admin/index.html', import.meta.url), 'utf8'),
    readFile(new URL('../wlf-ai-os/admin/app.js', import.meta.url), 'utf8'),
  ]);
  assert.match(html, /Metas com evidências/);
  assert.match(html, /Aprendizado dos agentes/);
  assert.match(html, /executor de tarefas de negócio, R2\/R3, MCP e efeitos externos permanecem bloqueados/);
  assert.match(html, /Aprovação humana preparada · Worker Preview remoto verificado pelo proprietário; R2\/R3 OFF/);
  assert.match(js, /learning-proposals|pending_human_approval/);
  assert.match(js, /pendingProposalCount/);
  assert.match(js, /runtimeChangesApplied !== false/);
  assert.doesNotMatch(html, /Backend ainda não conectado/);
  assert.doesNotMatch(html, /Sem dados de clientes nesta versão/);
});


test('admin panel labels owner-confirmed Worker preview separately from Pages publication', async () => {
  const [html, js] = await Promise.all([
    readFile(new URL('../wlf-ai-os/admin/index.html', import.meta.url), 'utf8'),
    readFile(new URL('../wlf-ai-os/admin/app.js', import.meta.url), 'utf8'),
  ]);
  assert.match(html, /Worker Preview remoto verificado pelo proprietário/);
  assert.match(html, /Cloudflare Queue \/ consumidor/);
  assert.doesNotMatch(html, /publicação remota não verificada/);
  assert.match(html, /nenhuma produção é consultada/);
  assert.doesNotMatch(html, /Painel publicado · execução de agentes desativada/);
  assert.doesNotMatch(html, /auditoria persistida em produção não são observadas/);
  assert.match(js, /Registro D1 conectado/);
  assert.match(js, /Cloudflare Queue\/consumidor não conectado/);
  assert.match(js, /EXPECTED_ADMIN_WORKER_RELEASE/);
  assert.match(js, /Site consultado/);
  assert.match(js, /live_public_site_status_fetch/);
  assert.match(html, /TASK \[acao-permitida-no-catalogo\]/);
  assert.match(html, /Validar e registrar no D1/);
  assert.doesNotMatch(html, /TASK publish_content/);
  assert.match(js, /Visão executiva consultada/);
  assert.match(js, /Cloudflare Queue não conectada/);
  assert.match(html, /Snapshot autenticado do Worker/);
  assert.match(html, /Atualizar diagnóstico/);
  assert.equal((html.match(/id="health-refresh"/g) || []).length, 1);
  assert.match(html, /id="executive-worklist"/);
  assert.match(js, /const refreshHealth=loadHealth/);
  assert.match(html, /Metas e acompanhamento/);
  assert.match(html, /Plano de trabalho/);
  assert.match(html, /Registro de tarefas NEURALESE · D1/);
});
