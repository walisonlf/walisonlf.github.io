import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { faqHome } from '../src/data/faq.ts';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8');

test('home: faixa curta jan-fev/2027 com destaque em teste, Simples puro, simulador e fonte oficial datada', () => {
  const home = ler('src/pages/index.astro');
  const inicioFaixa = home.indexOf('home-destaque-2027');
  const fimFaixa = home.indexOf('Como a WLF pode ajudar');
  assert.ok(inicioFaixa >= 0 && fimFaixa > inicioFaixa, 'faixa de destaque deve ficar logo após a primeira tela');
  const faixa = home.slice(inicioFaixa, fimFaixa);

  assert.match(faixa, /CBS 10,4%/);
  assert.match(faixa, /IBS 0,1%/);
  assert.match(faixa, /sem recolhimento até 28\/02\/2027/);
  assert.match(faixa, /cobrança (?:começa|só começa) em 01\/03\/2027/);
  assert.match(faixa, /Simples Nacional puro, sem opção pelo regime regular/);
  assert.match(faixa, /só entra no destaque em março/);
  assert.match(faixa, /href="\/ferramentas\/simulador-cbs-ibs-margem\/"/);
  assert.match(
    faixa,
    /href="https:\/\/www\.gov\.br\/fazenda\/pt-br\/canais_atendimento\/imprensa\/notas-conjuntas\/comite-gestor-do-IBS-e-receita-federal-emitem-comunicado-conjunto-sobre-adiamento-da-reforma-tributaria"/,
  );
  assert.match(faixa, /comunicado conjunto RFB\/CGIBS de 23\/12\/2026/);
  assert.match(faixa, /rel="noopener noreferrer"/);
});

test('home: CRC fora da primeira tela, CNPJ e responsável mantidos, CRC em quem assina e no rodapé', () => {
  const home = ler('src/pages/index.astro');
  const inicioHero = home.indexOf('<section class="home-hero-clean">');
  const inicioFaixa = home.indexOf('home-destaque-2027');
  assert.ok(inicioHero >= 0 && inicioFaixa > inicioHero);
  const primeiraTela = home.slice(inicioHero, inicioFaixa);

  assert.doesNotMatch(primeiraTela, /CRC/);
  assert.match(primeiraTela, /Walison Leopoldino Ferreira/);
  assert.match(primeiraTela, /responsável técnico/);
  assert.match(primeiraTela, /CNPJ 70\.790\.875\/0001-10/);

  const quemAssina = home.slice(home.indexOf('A empresa e quem assina'));
  assert.match(quemAssina, /CRC MG-132497\/O/);
  assert.match(ler('src/components/Footer.astro'), /Responsável técnico: Walison Leopoldino Ferreira · CRC MG-132497\/O/);
});

test('FAQ da home: resposta de prazo traz alíquotas de teste, Simples puro e fonte oficial datada', () => {
  const item = faqHome.find((faq) => faq.pergunta === 'Preciso me preparar agora ou posso esperar 2027?');
  assert.ok(item, 'pergunta de prazo deve continuar no FAQ da home');
  assert.match(item.resposta, /CBS 10,4%/);
  assert.match(item.resposta, /IBS 0,1%/);
  assert.match(item.resposta, /sem recolhimento até 28\/02\/2027/);
  assert.match(item.resposta, /cobrança começa em 01\/03\/2027/);
  assert.match(item.resposta, /Simples Nacional puro, sem opção pelo regime regular/);
  assert.match(item.resposta, /só entra no destaque em março/);
  assert.match(item.resposta, /comunicado conjunto RFB\/CGIBS de 23\/12\/2026/);
});

test('docs: automação registra Radar horário e monitor a cada 6h conforme os workflows', () => {
  const doc = ler('docs/automacao-e-reversao.md');
  const radar = ler('.github/workflows/radar.yml');
  const monitor = ler('.github/workflows/monitor-public.yml');
  const saude = ler('.github/workflows/radar-health.yml');
  assert.match(radar, /cron: '17 \* \* \* \*'/);
  assert.match(monitor, /cron: '37 \*\/6 \* \* \*'/);
  assert.match(saude, /cron: '23 \*\/6 \* \* \*'/);

  assert.match(doc, /Radar Tributário \(`radar\.yml`\) \| A cada hora, no minuto 17/);
  assert.match(doc, /Saúde das fontes do Radar \(`radar-health\.yml`\) \| A cada 6h, no minuto 23/);
  assert.match(doc, /Monitor público \(`monitor-public\.yml`\) \| Após cada deploy \+ a cada 6h, no minuto 37/);
  assert.doesNotMatch(doc, /Radar Tributário \(`radar\.yml`\) \| 4x\/dia/);
  assert.doesNotMatch(doc, /seg 09h30/);
  assert.doesNotMatch(doc, /monitorar-site\.yml.*precisa ser adicionado/);
});
