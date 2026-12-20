import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const RADAR_WORKFLOW = read('../.github/workflows/radar.yml');
const WORKER_WORKFLOW = read('../.github/workflows/deploy-worker.yml');
const WRANGLER = read('../wrangler.toml');
const COLLECTOR = read('../radar/collect.mjs');
const DOCTOR = read('../radar/doctor.mjs');
const HANDLER = read('../ia-proxy/handler.mjs');
const RATE_LIMITER = read('../ia-proxy/rate-limiter.mjs');
const CLIENT = read('../src/lib/assistente-fiscal.ts');

test('Radar agendado coleta fontes sem segredos, modelo ou inferência externa', () => {
  assert.match(RADAR_WORKFLOW, /schedule:/);
  assert.match(RADAR_WORKFLOW, /npm run radar:collect/);
  assert.match(RADAR_WORKFLOW, /npm run verify/);
  assert.match(RADAR_WORKFLOW, /npm audit --omit=dev/);
  assert.match(COLLECTOR, /classificarItem/);
  assert.match(COLLECTOR, /derivarStatusVerificacao/);
  assert.match(COLLECTOR, /geracaoExterna: false/);
  assert.doesNotMatch(COLLECTOR, /AI_API_KEY|AI_MODEL|melhorarComIA|verificarComIA|from ['"].*ai\.mjs/);
  assert.doesNotMatch(RADAR_WORKFLOW, /AI_API_KEY|AI_MODEL|usar_ia|verificar_ia/);
  assert.match(DOCTOR, /regras determinísticas/);
  assert.doesNotMatch(DOCTOR, /iaConfigurada|modelosIA|AI_API_KEY/);
});

test('Worker de produção oferece somente pesquisa autorizada e segura', () => {
  assert.match(WRANGLER, /WEB_SEARCH_ENABLED = "true"/);
  assert.match(WRANGLER, /WLF_RATE_LIMITER/);
  assert.doesNotMatch(WRANGLER, /binding.*AI|AI_API_KEY|AI_MODEL|AI_PROVIDER|AI_PUBLIC_ENABLED/i);
  assert.match(HANDLER, /pathname !== '\/pesquisar'/);
  assert.match(HANDLER, /REQUIRE_DURABLE_RATE_LIMITER/);
  assert.match(HANDLER, /consulta_com_dado_pessoal/);
  assert.doesNotMatch(HANDLER, /env\.AI\.run|AI_API_KEY|AI_PROVIDER|AI_MODEL|chat\/completions|__ai_smoke/);
  assert.match(RATE_LIMITER, /new Set\(\['pesquisa'\]\)/);
  assert.doesNotMatch(WORKER_WORKFLOW, /live-ai|live-assistant/);
  assert.match(WORKER_WORKFLOW, /worker-privacy-smoke/);
  assert.doesNotMatch(CLIENT, /montarPayloadIA|validarRespostaIA|PUBLIC_IA_ENDPOINT/);
});

test('Radar automático mantém PR humano e não publica alterações diretamente em main', () => {
  assert.match(RADAR_WORKFLOW, /branch: automation\/radar-update/);
  assert.match(RADAR_WORKFLOW, /base: main/);
  assert.match(RADAR_WORKFLOW, /Este PR nunca é mesclado automaticamente/);
  assert.match(RADAR_WORKFLOW, /wrangler@4 deploy --dry-run/);
});
