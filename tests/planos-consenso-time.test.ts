import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8');

test('planos: estrutura vencedora do consenso 4/4, sem texto longo nem dado inventado', () => {
  const card = ler('src/components/PlanCard.astro');
  const secao = ler('src/components/SecaoPlanos.astro');
  const planos = ler('src/config/planos.ts');

  assert.match(secao, /A Reforma chegou\. Sua empresa está pronta\?/);
  assert.match(secao, /Preço fechado, escopo claro\. Escolha por onde começar\./);
  assert.match(secao, /const ordemPlanos = \['completo', 'essencial', 'correcao-assistida'\]/);
  assert.match(planos, /situacaoEscolha: 'Quero saber o impacto da Reforma na minha empresa'/);
  assert.match(planos, /situacaoEscolha: 'Quero uma primeira checagem gastando menos'/);
  assert.match(planos, /situacaoEscolha: 'Já sei o problema e quero corrigir'/);

  assert.match(card, />\s*Recomendado\s*</);
  assert.doesNotMatch(card, /Plano recomendado/);
  assert.match(card, /border: 1px solid var\(--gold-500\)/);
  assert.doesNotMatch(card, /variante=\{plano\.recomendado \? 'gold'/);
  assert.match(card, /plano\.paraQuemCurto/);
  assert.match(card, /plano\.entregasDono\.map/);
  assert.match(card, /plano__prazo/);
  assert.match(card, /<details class="plano__detalhes">/);
  assert.match(card, /Sem compromisso · resposta em horário comercial/);
  assert.doesNotMatch(card, /Pix: metade/);

  // Três entregas em linguagem de dono por plano, vindas do escopo existente.
  assert.equal((planos.match(/^    entregasDono: \[/gm) ?? []).length, 3);
  assert.match(planos, /notaCard: 'Se subir de plano em até 30 dias, os R\$ 990 são abatidos\.'/);
  assert.match(planos, /notaCard: 'Valor final fechado por escrito após o diagnóstico/);
  assert.match(planos, /preco: 'R\$ 990'/);
  assert.match(planos, /preco: 'R\$ 2\.200'/);
  assert.match(planos, /preco: 'A partir de R\$ 3\.900'/);
  assert.match(planos, /prazo: '3 a 5 dias úteis após o recebimento dos arquivos completos\.'/);
  assert.match(planos, /prazo: '5 a 7 dias úteis após o recebimento dos arquivos completos\.'/);
  assert.match(planos, /Janela de acompanhamento de 30 dias/);

  // Pix uma única vez, abaixo dos cards.
  assert.equal((secao.match(/<PagamentoPix \/>/g) ?? []).length, 1);
  assert.ok(secao.indexOf('secao-planos__grade') < secao.indexOf('<PagamentoPix />'));
  assert.match(secao, /CRC ativo MG-132497\/O/);
  assert.match(secao, /15\+ anos de/);
  assert.match(secao, /informações da\s+empresa tratadas com confidencialidade/);

  // Home e página de planos usam a mesma seção.
  assert.match(ler('src/pages/index.astro'), /<SecaoPlanos compacto mostrarComparacao \/>/);
  assert.match(ler('src/pages/servicos-e-planos.astro'), /<SecaoPlanos>/);
  assert.doesNotMatch(ler('src/pages/index.astro'), /O plano da Reforma primeiro/);
  assert.doesNotMatch(ler('src/pages/servicos-e-planos.astro'), /Completo Reforma 2027 primeiro: é o plano do gargalo/);
});

test('planos: escolha tocável, selecionada e âncora sem ficar atrás do cabeçalho', () => {
  const secao = ler('src/components/SecaoPlanos.astro');
  const card = ler('src/components/PlanCard.astro');
  assert.match(secao, /data-plano-escolha=\{plano\.id\}/);
  assert.match(secao, /min-height: 64px/);
  assert.match(secao, /min-height: 72px/);
  assert.match(secao, /\.secao-planos__situacao\.is-selecionado/);
  assert.match(secao, /aria-current/);
  assert.match(secao, /scrollIntoView\(\{ behavior: 'smooth', block: 'start' \}\)/);
  assert.match(card, /tabindex="0"/);
  assert.match(card, /data-plano-card=\{plano\.id\}/);
  assert.match(card, /cursor: pointer/);
  assert.match(card, /Plano selecionado/);
  assert.match(secao, /\[data-plano-card\]/);
  assert.match(secao, /closest\('a, button, summary, details/);
  assert.match(card, /scroll-margin-top: calc\(var\(--header-h\) \+ 1rem\)/);
  assert.match(card, /\.plano:target/);
  assert.match(card, /\.plano--selecionado/);
  assert.match(card, /\.plano__acao :global\(\.btn\) \{[^}]*min-height: 52px/s);
  assert.match(card, /min-height: 48px;\s+cursor: pointer/);

  // Radar em destaque na home com a notícia real mais recente, data e fonte.
  const radar = ler('src/components/RadarDestaqueHome.astro');
  assert.match(radar, /getCollection\('noticias'\)/);
  assert.match(radar, /\.slice\(0, 3\)/);
  assert.match(radar, /noticia\.data\.titulo/);
  assert.match(radar, /noticia\.data\.fonte/);
  assert.match(radar, /Ver mais no Radar Fiscal/);
  assert.match(radar, /href="\/radar-tributario\/"/);
  const home = ler('src/pages/index.astro');
  assert.match(home, /<RadarDestaqueHome \/>/);
  assert.ok(home.indexOf('Reforma 2027: seu preço') < home.indexOf('<SecaoPlanos'));
  assert.ok(home.indexOf('<SecaoPlanos') < home.indexOf('<RadarDestaqueHome'));
});
