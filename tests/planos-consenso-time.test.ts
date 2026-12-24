import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8');

test('planos: padrão clássico de preços, sem seletor nem estado selecionado', () => {
  const card = ler('src/components/PlanCard.astro');
  const secao = ler('src/components/SecaoPlanos.astro');
  const planos = ler('src/config/planos.ts');

  assert.match(secao, /A Reforma chegou\. Sua empresa está pronta\?/);
  assert.match(secao, /Preço fechado, escopo claro\. Escolha por onde começar\./);

  const iEssencial = planos.indexOf("id: 'essencial'");
  const iCompleto = planos.indexOf("id: 'completo'");
  const iCorrecao = planos.indexOf("id: 'correcao-assistida'");
  assert.ok(iEssencial > -1 && iEssencial < iCompleto && iCompleto < iCorrecao);
  assert.match(secao, /\{planos\.map\(\(plano\) => <PlanCard/);
  assert.match(secao, /grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/);

  assert.doesNotMatch(secao, /data-plano-escolha|secao-planos__escolha|secao-planos__situacao/);
  assert.doesNotMatch(secao, /<script>/);
  assert.doesNotMatch(card, /Plano selecionado|plano--selecionado|data-plano-card/);
  assert.doesNotMatch(card, /tabindex="0"/);
  assert.doesNotMatch(planos, /situacaoEscolha/);

  assert.match(card, />\s*Recomendado\s*</);
  assert.match(card, /\.plano--destaque \{[^}]*background: var\(--navy-900\)/s);
  assert.match(card, /\.plano--destaque \{[^}]*margin-block: -0\.9rem/s);
  assert.doesNotMatch(card, /order: -1/);
  assert.match(card, /border: 2px solid var\(--gold-500\)/);
  assert.match(ler('src/components/SecaoPlanos.astro'), /grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(ler('src/components/SecaoPlanos.astro'), /@media \(max-width: 860px\)[\s\S]*grid-template-columns: minmax\(0, 1fr\)/);
  const radarPage = ler('src/pages/radar-tributario/index.astro');
  const radarStyles = ler('src/styles/paginas.css');
  assert.match(radarStyles, /@media \(max-width: 860px\)[\s\S]*\.radar-lista\s*\{\s*grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(radarStyles, /\.radar-painel\s*\{\s*grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(radarStyles, /grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(radarStyles, /@media \(min-width: 861px\) and \(max-width: 1023px\)[\s\S]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(radarPage, /grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/);
  assert.doesNotMatch(radarPage, /href="\/ferramentas\/assistente-fiscal\/\//);
  assert.doesNotMatch(radarPage, /href="\/diagnostico-reforma-2027\/\//);

  assert.match(card, /variante=\{plano\.recomendado \? 'gold' : 'outline'\}/);
  assert.match(planos, /cta: 'Quero o Diagnóstico Essencial'/);
  assert.match(planos, /cta: 'Quero o Diagnóstico Completo'/);
  assert.match(planos, /cta: 'Quero a Correção Assistida'/);

  assert.match(card, /plano\.paraQuemCurto/);
  assert.match(card, /plano\.entregasDono\.map/);
  assert.match(card, /plano__prazo/);
  assert.match(card, /<details class="plano__detalhes">/);
  assert.match(card, /Sem compromisso · resposta em horário comercial/);
  // A condição de pagamento fica em um único bloco abaixo dos cartões.
  assert.doesNotMatch(card, /Pix: metade/);
  // Motivo do Recomendado visível no card, vindo do cadastro de planos.
  assert.match(card, /plano\.recomendado && plano\.motivoRecomendado/);
  assert.match(card, /plano__nota--motivo/);
  assert.match(planos, /motivoRecomendado:\s*\n\s*'Plano central para Lucro Real ou Presumido/);
  // CTA recomendado: azul-marinho sobre dourado (7,98:1), nunca branco (2,34:1).
  assert.match(card, /\.plano--destaque \.plano__acao :global\(\.btn--gold\) \{[^}]*color: var\(--navy-950\)/s);
  assert.doesNotMatch(card, /\.plano--destaque \.plano__acao :global\(\.btn--gold\) \{[^}]*color: #fff/s);
  // Desktop: alturas reservadas iguais de preço, nota, prazo e entregas.
  assert.match(card, /@media \(min-width: 1024px\)[\s\S]*\.plano__preco \{[^}]*min-height: 5\.9rem/);
  assert.match(card, /@media \(min-width: 1024px\)[\s\S]*\.plano__nota \{[^}]*min-height: 6\.4rem/);
  assert.match(card, /@media \(min-width: 1024px\)[\s\S]*\.plano__entregas \{[^}]*min-height: 9\.95rem/);
  assert.equal((planos.match(/^    entregasDono: \[/gm) ?? []).length, 3);
  assert.match(planos, /notaCard: 'Se subir de plano em até 30 dias, os R\$ 990 são abatidos\.'/);
  assert.match(planos, /notaCard: 'Valor final fechado por escrito após o diagnóstico/);
  assert.match(planos, /preco: 'R\$ 990'/);
  assert.match(planos, /preco: 'R\$ 2\.200'/);
  assert.match(planos, /preco: 'A partir de R\$ 3\.900'/);
  assert.match(planos, /prazo: '3 a 5 dias úteis após o recebimento dos arquivos completos\.'/);
  assert.match(planos, /prazo: '5 a 7 dias úteis após o recebimento dos arquivos completos\.'/);
  assert.match(planos, /Janela de acompanhamento de 30 dias/);

  assert.equal((secao.match(/<PagamentoPix \/>/g) ?? []).length, 1);
  assert.ok(secao.indexOf('secao-planos__grade') < secao.indexOf('<PagamentoPix />'));
  assert.match(secao, /CRC ativo MG-132497\/O/);
  assert.match(secao, /15\+ anos de/);

  const home = ler('src/pages/index.astro');
  assert.match(home, /<SecaoPlanos compacto mostrarComparacao>[\\s\\S]*?<\\/SecaoPlanos>/);
  assert.match(home, /href="\\/servicos-e-planos\\/#quiz-plano"/);
  assert.match(ler('src/pages/servicos-e-planos.astro'), /<SecaoPlanos>/);
  assert.match(secao, /href="\/servicos-e-planos\/#comparativo"/);
  const servicos = ler('src/pages/servicos-e-planos.astro');
  assert.match(servicos, /<details class="comparativo-recolhido">/);
  assert.match(servicos, /Ver a comparação completa, critério a critério/);
  assert.ok(servicos.indexOf('Essencial<br />') < servicos.indexOf('Completo Reforma 2027 ★'));
});

test('planos: alvos de toque e Radar em destaque na home', () => {
  const card = ler('src/components/PlanCard.astro');
  assert.match(card, /scroll-margin-top: calc\(var\(--header-h\) \+ 1\.5rem\)/);
  assert.match(card, /\.plano__acao :global\(\.btn\) \{[^}]*min-height: 52px/s);
  assert.match(card, /min-height: 48px;\s+cursor: pointer/);

  const radar = ler('src/components/RadarDestaqueHome.astro');
  assert.match(radar, /getCollection\('noticias'\)/);
  assert.match(radar, /\.slice\(0, 6\)/);
  assert.match(radar, /scroll-snap-type: x mandatory/);
  assert.match(radar, /scroll-snap-align: start/);
  assert.match(radar, /overflow-x: auto/);
  assert.match(radar, /flex-basis: 86%/);
  assert.match(radar, /data-radar-indicador/);
  assert.doesNotMatch(radar, /setInterval/);
  assert.match(radar, /noticia\.data\.titulo/);
  assert.match(radar, /noticia\.data\.fonte/);
  assert.match(radar, /Ver mais no Radar Fiscal/);
  assert.match(radar, /href="\/radar-tributario\/"/);
  const home = ler('src/pages/index.astro');
  assert.match(home, /<RadarDestaqueHome \/>/);
  assert.ok(home.indexOf('Reforma 2027: seu preço') < home.indexOf('<SecaoPlanos'));
  assert.ok(home.indexOf('<SecaoPlanos') < home.indexOf('<RadarDestaqueHome'));
});
