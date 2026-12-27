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
const RADAR_STATUS = JSON.parse(read('../src/data/radar-status.json')) as { motor?: string; geracaoExterna?: boolean; ia?: Record<string, unknown> };
const CLIENT = read('../src/lib/assistente-fiscal.ts');
const PUBLIC_PAGE = read('../src/pages/ferramentas/assistente-fiscal.astro');
const PUBLIC_SCRIPT = read('../src/scripts/assistente-fiscal.ts');
const ROUTER_SCRIPT = read('../src/scripts/model-router-status.ts');
const SITE_WORKFLOW = read('../.github/workflows/deploy.yml');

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
  assert.equal(RADAR_STATUS.motor, 'classificacao_deterministica');
  assert.equal(RADAR_STATUS.geracaoExterna, false);
  assert.deepEqual(Object.keys(RADAR_STATUS.ia ?? {}).sort(), ['habilitada', 'motivo', 'verificacaoAtiva'].sort());
});

test('Worker mantém pesquisa pública separada e Model Router fail-closed sem inferência', () => {
  assert.match(WRANGLER, /WEB_SEARCH_ENABLED = "true"/);
  assert.match(WRANGLER, /AI_ENABLED = "false"/);
  assert.match(WRANGLER, /GROQ_ENABLED = "false"/);
  assert.match(WRANGLER, /MODEL_ROUTER_ENABLED = "false"/);
  assert.match(WRANGLER, /binding = "AI"/);
  assert.match(WRANGLER, /WLF_RATE_LIMITER/);
  assert.match(HANDLER, /pathname !== '\/pesquisar'/);
  assert.match(HANDLER, /responder-ia/);
  assert.match(HANDLER, /REQUIRE_DURABLE_RATE_LIMITER/);
  assert.match(HANDLER, /consulta_com_dado_pessoal/);
  assert.match(HANDLER, /lerCorpoLimitado/);
  assert.match(HANDLER, /tipo_de_conteudo_nao_suportado/);
  assert.match(HANDLER, /createModelRouter/);
  assert.match(HANDLER, /model-router\\/status/);
  assert.doesNotMatch(HANDLER, /gerarRespostaAssistida/);
  assert.match(RATE_LIMITER, /assistente-ia/);
  assert.match(RATE_LIMITER, /assistente-ia-dia/);
  assert.doesNotMatch(WORKER_WORKFLOW, /live-ai|live-assistant/);
  assert.match(WORKER_WORKFLOW, /worker-privacy-smoke/);
  assert.doesNotMatch(CLIENT, /fetch\(|chat\/completions|PUBLIC_IA_ENDPOINT|Workers AI/);
  assert.match(PUBLIC_PAGE, /data-model-router-panel/);
  assert.doesNotMatch(PUBLIC_PAGE, /data-assistente-ia-consentimento|data-assistente-ia-gerar/);
  assert.match(PUBLIC_PAGE, /data-assistente-ia-endpoint/);
  assert.match(ROUTER_SCRIPT, /credentials: 'omit'/);
  assert.match(PUBLIC_PAGE, /model-router-status/);
  assert.match(ROUTER_SCRIPT, /costCeilingMicros !== 0/);
  
  assert.match(SITE_WORKFLOW, /PUBLIC_IA_ENDPOINT/);
});

test('Radar automático só mescla com trava de qualidade aprovada', () => {
  assert.match(RADAR_WORKFLOW, /branch: automation\/radar-update/);
  assert.match(RADAR_WORKFLOW, /base: main/);
  assert.match(RADAR_WORKFLOW, /npm run radar:trava/);
  assert.match(RADAR_WORKFLOW, /steps\.trava\.outputs\.aprovado == 'true'/);
  assert.match(RADAR_WORKFLOW, /gh pr merge/);
  assert.match(RADAR_WORKFLOW, /aguardando revisão humana/);
  assert.doesNotMatch(RADAR_WORKFLOW, /git push.*main/);
  assert.match(RADAR_WORKFLOW, /wrangler@4 deploy --dry-run/);
});
