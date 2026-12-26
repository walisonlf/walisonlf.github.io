import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8');

test('deploy do Pages: somente main pode publicar e tabelas são verificadas antes do build', () => {
  const workflow = ler('.github/workflows/deploy.yml');
  assert.match(workflow, /build:[\s\S]*?if: github\.ref == 'refs\/heads\/main'/);
  assert.match(workflow, /deploy:[\s\S]*?if: github\.ref == 'refs\/heads\/main'/);
  assert.match(workflow, /name: Verificar integridade das tabelas oficiais[\s\S]*?run: npm run tabelas:verificar/);
  assert.match(workflow, /branches: \[main\]/);
});

test('deploy do Worker: somente main e dispatch manual podem publicar', () => {
  const workflow = ler('.github/workflows/deploy-worker.yml');
  assert.match(workflow, /deploy:[\s\S]*?if: github\.ref == 'refs\/heads\/main' && github\.event_name == 'workflow_dispatch'/);
  assert.match(workflow, /workflow_dispatch:/);
  assert.doesNotMatch(workflow, /^  push:/m, 'Worker deploy must never run automatically on push.');
  assert.match(workflow, /run: npm run check[\s\S]*?run: npm run test[\s\S]*?run: npm run tabelas:verificar[\s\S]*?wrangler@4 deploy/);
  assert.ok(workflow.includes('run: node --check tests/worker-privacy-smoke.mjs'));
  assert.ok(workflow.includes('run: node tests/worker-privacy-smoke.mjs'));
  assert.doesNotMatch(workflow, /^\s+- "tests\/fixtures\/nfe-tecnica-55\.xml"$/m);
  assert.doesNotMatch(workflow, /^\s+- "tests\/worker-privacy-smoke\.mjs"$/m);
  assert.match(workflow, /run: node --check tests\/worker-privacy-smoke\.mjs/);
  assert.match(workflow, /run: node tests\/worker-privacy-smoke\.mjs/);
  assert.doesNotMatch(workflow, /nfe-ficticia-55\.xml/);
});

test('verificação completa inclui integridade das tabelas oficiais', () => {
  const pkg = JSON.parse(ler('package.json')) as { scripts: Record<string, string> };
  assert.match(pkg.scripts.verify ?? '', /npm run tabelas:verificar/);
});

test('CI de PR audita dependências de produção antes de validar e publicar', () => {
  const workflow = ler('.github/workflows/verify-pr.yml');
  assert.match(workflow, /name: Auditar dependências de produção\s+run: npm audit --omit=dev/);
});

test('Radar: só abre PR quando há conteúdo editorial novo ou revisado', () => {
  const workflow = ler('.github/workflows/radar.yml');
  assert.match(workflow, /git status --short -- src\/content\/news\//);
  assert.match(workflow, /news_changed=true/);
  assert.match(workflow, /steps\.commit\.outputs\.news_changed == 'true'/);
  assert.match(workflow, /Registrar coleta sem conteúdo editorial novo/);
  assert.match(workflow, /atualização de timestamp ou metadados/);
  assert.doesNotMatch(workflow, /steps\.commit\.outputs\.changed/);
});

test('Radar: registra telemetria de coleta mesmo quando não há notícia nova', () => {
  const workflow = ler('.github/workflows/radar.yml');
  assert.ok(workflow.includes('telemetry_changed=true'));
  assert.ok(workflow.includes('git status --short -- radar/state.json src/data/radar-status.json'));
  const inicio = workflow.indexOf('name: Registrar telemetria da coleta sem novas notícias');
  const fim = workflow.indexOf('      - name:', inicio + 10);
  assert.ok(inicio >= 0 && fim > inicio, 'o passo de telemetria precisa existir');
  const passo = workflow.slice(inicio, fim);
  assert.ok(passo.includes("steps.commit.outputs.news_changed != 'true'"));
  assert.ok(passo.includes("steps.commit.outputs.telemetry_changed == 'true'"));
  assert.ok(passo.includes('git add -- radar/state.json src/data/radar-status.json'));
  assert.ok(passo.includes('staged_files'));
  assert.ok(passo.includes("grep -Ev '^(radar/state.json|src/data/radar-status.json)"));
  const expectedTokenLine = '          GH_TOKEN: ' + '$' + '{{ github.token }}';
  assert.ok(passo.includes(expectedTokenLine));
  assert.ok(passo.includes('git rebase FETCH_HEAD'));
  assert.ok(passo.includes('git -c http.extraheader='));
  assert.ok(passo.includes('push origin HEAD:main'));
  assert.ok(!passo.includes('src/content/news'));
  const deploy = ler('.github/workflows/deploy.yml');
  assert.ok(deploy.includes('workflow_run:'));
  assert.ok(deploy.includes('workflows: ["Radar Tributário"]'));
});

test('cCredPres: atualização monitorada é somente leitura e não publica snapshot automaticamente', () => {
  const workflow = ler('.github/workflows/dados-credito-presumido.yml');
  assert.ok(workflow.includes('schedule:'));
  assert.ok(workflow.includes('workflow_dispatch:'));
  assert.ok(workflow.includes('contents: read'));
  assert.ok(workflow.includes('run: npm run tabelas:atualizar-credito-presumido'));
  assert.ok(workflow.includes('dry-run'));
  assert.ok(workflow.includes('revisão humana'));
  assert.doesNotMatch(workflow, /contents: write|pull-requests: write|create-pull-request|git push|--apply/);
});

test('saúde do Radar: telemetria isolada, token restrito e atualização do Pages após o push', () => {
  const workflow = ler('.github/workflows/radar-health.yml');
  assert.ok(workflow.includes('schedule:'));
  assert.ok(workflow.includes('workflow_dispatch:'));
  assert.ok(workflow.includes('contents: write'));
  assert.ok(workflow.includes('actions: write'));
  assert.ok(workflow.includes('persist-credentials: false'));
  assert.ok(workflow.includes('radar:doctor -- --strict --json=src/data/radar-health.json'));
  assert.ok(workflow.includes('git add -- src/data/radar-health.json'));
  assert.ok(workflow.includes('git diff --cached --name-only'));
  assert.ok(workflow.includes('staged_files') && workflow.includes('src/data/radar-health.json'));
  assert.ok(workflow.includes("if: steps.commit.outputs.changed == 'true'"));
  assert.ok(workflow.includes('GH_TOKEN: ${{ github.token }}'));
  assert.ok(workflow.includes('git -c http.extraheader='));
  assert.ok(workflow.includes('push origin HEAD:main'));
  assert.ok(workflow.includes('gh workflow run deploy.yml --ref main'));
  assert.ok(workflow.indexOf('GH_TOKEN:') > workflow.indexOf('npm ci'));
  const doctor = ler('radar/doctor.mjs');
  assert.ok(!doctor.includes('exemplo.url'));
  assert.ok(!doctor.includes('erro.message'));
  assert.ok(doctor.includes('detalhes técnicos omitidos dos logs.'));
  assert.ok(!workflow.includes('src/content/news'));
  assert.ok(!workflow.includes('radar/state.json'));
  assert.ok(!workflow.includes('radar-status.json'));
  assert.ok(workflow.includes('timeout-minutes: 15'));
});
"));
  assert.match(passo, /GH_TOKEN: \$\{\{ github\.token \}\}/);
  assert.match(passo, /git rebase FETCH_HEAD/);
  assert.match(passo, /git -c http\.extraheader=/);
  assert.match(passo, /push origin HEAD:main/);
  assert.doesNotMatch(passo, /src\/content\/news/);
  const deploy = ler('.github/workflows/deploy.yml');
  assert.match(deploy, /workflow_run:[\s\S]*?workflows: \["Radar Tributário"\]/);
});

test('cCredPres: atualização monitorada é somente leitura e não publica snapshot automaticamente', () => {
  const workflow = ler('.github/workflows/dados-credito-presumido.yml');
  assert.ok(workflow.includes('schedule:'));
  assert.ok(workflow.includes('workflow_dispatch:'));
  assert.ok(workflow.includes('contents: read'));
  assert.ok(workflow.includes('run: npm run tabelas:atualizar-credito-presumido'));
  assert.ok(workflow.includes('dry-run'));
  assert.ok(workflow.includes('revisão humana'));
  assert.doesNotMatch(workflow, /contents: write|pull-requests: write|create-pull-request|git push|--apply/);
});

test('saúde do Radar: telemetria isolada, token restrito e atualização do Pages após o push', () => {
  const workflow = ler('.github/workflows/radar-health.yml');
  assert.ok(workflow.includes('schedule:'));
  assert.ok(workflow.includes('workflow_dispatch:'));
  assert.ok(workflow.includes('contents: write'));
  assert.ok(workflow.includes('actions: write'));
  assert.ok(workflow.includes('persist-credentials: false'));
  assert.ok(workflow.includes('radar:doctor -- --strict --json=src/data/radar-health.json'));
  assert.ok(workflow.includes('git add -- src/data/radar-health.json'));
  assert.ok(workflow.includes('git diff --cached --name-only'));
  assert.ok(workflow.includes('staged_files') && workflow.includes('src/data/radar-health.json'));
  assert.ok(workflow.includes("if: steps.commit.outputs.changed == 'true'"));
  assert.ok(workflow.includes('GH_TOKEN: ${{ github.token }}'));
  assert.ok(workflow.includes('git -c http.extraheader='));
  assert.ok(workflow.includes('push origin HEAD:main'));
  assert.ok(workflow.includes('gh workflow run deploy.yml --ref main'));
  assert.ok(workflow.indexOf('GH_TOKEN:') > workflow.indexOf('npm ci'));
  const doctor = ler('radar/doctor.mjs');
  assert.ok(!doctor.includes('exemplo.url'));
  assert.ok(!doctor.includes('erro.message'));
  assert.ok(doctor.includes('detalhes técnicos omitidos dos logs.'));
  assert.ok(!workflow.includes('src/content/news'));
  assert.ok(!workflow.includes('radar/state.json'));
  assert.ok(!workflow.includes('radar-status.json'));
  assert.ok(workflow.includes('timeout-minutes: 15'));
});
