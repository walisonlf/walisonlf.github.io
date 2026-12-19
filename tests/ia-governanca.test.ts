import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const WORKFLOW_RADAR = readFileSync(
  new URL('../.github/workflows/radar.yml', import.meta.url),
  'utf8',
);
const WORKFLOW_NCM = readFileSync(new URL('../.github/workflows/dados-ncm.yml', import.meta.url), 'utf8');
const WORKFLOW_CLASSIFICACAO = readFileSync(new URL('../.github/workflows/dados-classificacao.yml', import.meta.url), 'utf8');
const README = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const DOC_OPERACAO = readFileSync(new URL('../docs/operacao.md', import.meta.url), 'utf8');
const DOC_ASSISTENTE = readFileSync(new URL('../docs/assistente-fiscal.md', import.meta.url), 'utf8');
const DOC_SEGURANCA = readFileSync(new URL('../docs/seguranca-assistente-fiscal.md', import.meta.url), 'utf8');
const DOC_PUBLICACAO = readFileSync(new URL('../docs/roteiro-publicacao.md', import.meta.url), 'utf8');
const DOC_EVOLUCAO = readFileSync(new URL('../docs/relatorio-evolucao-wlf-intelligence-2.md', import.meta.url), 'utf8');
const ASSISTENTE_CLIENTE = readFileSync(new URL('../src/lib/assistente-fiscal.ts', import.meta.url), 'utf8');
const FERRAMENTAS_CONFIG = readFileSync(new URL('../src/config/ferramentas.ts', import.meta.url), 'utf8');
const FERRAMENTAS_INDEX = readFileSync(new URL('../src/pages/ferramentas/index.astro', import.meta.url), 'utf8');

test('governança de IA: coleta agendada do Radar não recebe IA generativa por padrão', () => {
  const inputUsarIA = WORKFLOW_RADAR.split('usar_ia:')[1]?.split('verificar_ia:')[0] ?? '';
  const inputVerificarIA = WORKFLOW_RADAR.split('verificar_ia:')[1]?.split('dry_run:')[0] ?? '';

  assert.ok(WORKFLOW_RADAR.includes('schedule:'));
  assert.ok(inputUsarIA.includes('default: false'));
  assert.ok(inputVerificarIA.includes('default: false'));
  assert.ok(WORKFLOW_RADAR.includes("AI_API_KEY: ${{ inputs.usar_ia == true && secrets.AI_API_KEY || '' }}"));
  assert.ok(WORKFLOW_RADAR.includes("AI_VERIFICAR: ${{ inputs.verificar_ia == true && '1' || '0' }}"));
  assert.equal(WORKFLOW_RADAR.includes("AI_API_KEY: ${{ secrets.AI_API_KEY }}"), false);
  assert.ok(WORKFLOW_RADAR.includes('inputs.diagnostico_ia == true && inputs.usar_ia == true'));
  assert.ok(WORKFLOW_RADAR.includes('inputs.verificar_ia == true && inputs.usar_ia != true'));
  assert.equal(WORKFLOW_RADAR.includes('RADAR_PR_TOKEN não configurado'), false);
});

test('governança do Radar: atualizações passam por verify e PR com token seguro de fallback', () => {
  assert.ok(WORKFLOW_RADAR.includes('npm run verify'));
  assert.ok(WORKFLOW_RADAR.includes('npm audit --omit=dev'));
  assert.ok(WORKFLOW_RADAR.includes('SITE_URL: https://wlfsolucoesfiscais.online'));
  assert.ok(WORKFLOW_RADAR.includes('PUBLIC_PESQUISA_ENDPOINT: https://wlf-assistente-fiscal.walisonl-ferreira.workers.dev/pesquisar'));
  assert.ok(WORKFLOW_RADAR.includes("PUBLIC_IA_ENABLED: 'false'"));
  assert.ok(WORKFLOW_RADAR.includes('wrangler@4 deploy --dry-run --config wrangler.toml'));
  assert.ok(WORKFLOW_RADAR.includes('token: ${{ secrets.RADAR_PR_TOKEN || github.token }}'));
  assert.ok(WORKFLOW_RADAR.includes("if: steps.commit.outputs.changed == 'true'"));
  assert.ok(WORKFLOW_RADAR.indexOf('id: abrir_pr') < WORKFLOW_RADAR.indexOf('continue-on-error: true'));
  assert.match(WORKFLOW_RADAR, /Allow GitHub Actions to create and approve pull requests/);
  assert.match(WORKFLOW_RADAR, /Pull requests: Read and write/);
  assert.ok(WORKFLOW_RADAR.includes("steps.abrir_pr.outcome == 'failure'"));
  assert.equal(WORKFLOW_RADAR.includes('RADAR_PR_TOKEN não configurado'), false);
  assert.match(WORKFLOW_RADAR, /timeout-minutes: 20/);
});

test('documentação pública e operacional reflete o opt-in real do Radar', () => {
  assert.match(README, /verificar_ia=true/);
  assert.match(README, /integridade das tabelas oficiais/);
  assert.doesNotMatch(DOC_PUBLICACAO, /230 testes|149 URLs indexáveis|50 itens|8 eventos/);
  assert.doesNotMatch(README, /conferência de fidelidade \(ativado por padrão\)/i);
  assert.match(DOC_OPERACAO, /\| `usar_ia` \| input manual do workflow \| `false` por padrão/);
  assert.match(DOC_OPERACAO, /\| `verificar_ia` \| input manual do workflow \| `false` por padrão/);
  assert.doesNotMatch(DOC_OPERACAO, /\\\\n\| `verificar_ia`/);
  assert.match(DOC_ASSISTENTE, /GITHUB_TOKEN.*fallback|GITHUB_TOKEN.*opcional/i);
  assert.doesNotMatch(DOC_ASSISTENTE, /sem `RADAR_PR_TOKEN` apenas registram aviso/i);
  assert.match(DOC_SEGURANCA, /`GITHUB_TOKEN`.*fallback/);
  assert.doesNotMatch(DOC_SEGURANCA, /rate limit durável está em preparação/i);
  assert.match(DOC_PUBLICACAO, /`GITHUB_TOKEN` é o fallback padrão do Radar/);
  assert.doesNotMatch(DOC_PUBLICACAO, /`RADAR_PR_TOKEN` \(se quiser publicação automática/i);
  assert.match(DOC_EVOLUCAO, /POST \/pesquisar.*consentimento explícito/i);
  assert.match(DOC_EVOLUCAO, /geração de respostas por IA permanece desligada/i);
  assert.doesNotMatch(DOC_EVOLUCAO, /Pesquisa externa normativa ao vivo \| \*\*NÃO IMPLEMENTADO\*\*/i);
});

test('workflows de tabelas oficiais abrem PR sem depender de secret adicional', () => {
  for (const workflow of [WORKFLOW_NCM, WORKFLOW_CLASSIFICACAO]) {
    assert.match(workflow, /permissions:[\s\S]*?contents: write[\s\S]*?pull-requests: write/);
    assert.match(workflow, /npm run verify/);
    assert.match(workflow, /npm audit --omit=dev/);
    assert.match(workflow, /token: ${{ secrets.RADAR_PR_TOKEN || github.token }}/);
    assert.match(workflow, /if: steps.diff.outputs.changed == 'true'/);
    assert.doesNotMatch(workflow, /RADAR_PR_TOKEN não configurado/);
    assert.doesNotMatch(workflow, /steps\.token\.outputs\.available/);
  }
});

test('Pesquisa Tributária: cliente e documentação não mantêm contratos generativos', () => {
  for (const simbolo of ['montarPayloadIA', 'validarRespostaIA', 'PayloadIA', 'RespostaIA', 'TrechoIA']) {
    assert.equal(ASSISTENTE_CLIENTE.includes(simbolo), false, 'contrato generativo voltou ao cliente: ' + simbolo);
    assert.equal(DOC_ASSISTENTE.includes(simbolo), false, 'documentação apresenta contrato generativo como parte do cliente: ' + simbolo);
    assert.equal(DOC_SEGURANCA.includes(simbolo), false, 'documentação de segurança apresenta helper cliente removido: ' + simbolo);
  }
  assert.match(DOC_ASSISTENTE, /Arquitetura pública: pesquisa-only/);
  assert.match(DOC_SEGURANCA, /não há cliente generativo/);
  assert.match(DOC_ASSISTENTE, /POST \/pesquisar/);
  assert.match(DOC_SEGURANCA, /AI_PUBLIC_ENABLED=false/);
});

test('README: explica contagem e privacidade reais das ferramentas e da pesquisa externa', () => {
  const totalFerramentas = (FERRAMENTAS_CONFIG.match(/^\\s+slug: '/gm) ?? []).length;
  assert.match(FERRAMENTAS_INDEX, new RegExp('Ver as ' + totalFerramentas + ' ferramentas'));
  assert.match(README, /As ferramentas em `\/ferramentas` rodam no navegador/);
  assert.match(README, /pesquisa pública externa é opcional e depende de autorização explícita a cada consulta/);
  assert.match(README, /envia somente o texto da pergunta \(até 400 caracteres\)/);
  assert.match(README, /sem histórico, trechos internos, XML, CSV ou arquivos/);
  assert.match(README, /geração pública de respostas por IA permanece suspensa/);
  assert.doesNotMatch(README, /sem enviar pergunta/i);
  assert.doesNotMatch(README, /As quatorze ferramentas/i);
});
