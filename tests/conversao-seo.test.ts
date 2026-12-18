import test from 'node:test';
import assert from 'node:assert/strict';

import { ferramentas } from '../src/config/ferramentas.ts';
import { relacionadosPorFerramenta } from '../src/config/relacionados-ferramentas.ts';
import { planos } from '../src/config/planos.ts';
import {
  mensagemCasoPratico,
  mensagemCentral,
  mensagemFerramenta,
  mensagemGuia,
  mensagensPorFerramenta,
  mensagensWhatsApp,
} from '../src/config/whatsapp.ts';
import { casosPraticos } from '../src/data/casos-praticos.ts';

test('conversão: cada ferramenta tem mensagem de WhatsApp própria e contextual', () => {
  assert.equal(ferramentas.length, 15);
  for (const ferramenta of ferramentas) {
    const mensagem = mensagensPorFerramenta[ferramenta.slug];
    assert.ok(mensagem, `mensagem ausente para ${ferramenta.slug}`);
    assert.match(mensagem, /^Olá!/);
    assert.ok(mensagem.length >= 70 && mensagem.length <= 240);
    assert.doesNotMatch(mensagem, /garant|economia|redução de carga|promessa/i);
    assert.equal(mensagemFerramenta(ferramenta.nome, ferramenta.slug), mensagem);
  }
  assert.equal(Object.keys(mensagensPorFerramenta).length, ferramentas.length);
  assert.notEqual(
    mensagemFerramenta('Checklist de Prontidão', 'checklist-reforma-2027'),
    mensagemFerramenta('Checklist de Prontidão', 'checklist-saude-fiscal'),
  );
  // Sem slug, cai no texto que cita o nome da ferramenta.
  assert.ok(mensagemFerramenta('Ferramenta Exemplo').includes('Ferramenta Exemplo'));
});

test('conversão: mensagens de Central, caso e guia citam o contexto correto', () => {
  const central = mensagemCentral('Financeiro e controladoria', 'Calculadora de Split Payment');
  assert.ok(central.includes('Financeiro e controladoria'));
  assert.ok(central.includes('Calculadora de Split Payment'));
  const semFerramenta = mensagemCentral('TI e ERP');
  assert.ok(semFerramenta.includes('TI e ERP'));
  assert.ok(!semFerramenta.includes('Usei também'));

  const caso = mensagemCasoPratico('ICMS-ST');
  assert.ok(caso.includes('ICMS-ST'));
  assert.match(caso, /fictício/i);

  const guia = mensagemGuia('Guia de decisões 2027');
  assert.ok(guia.includes('Guia de decisões 2027'));
});

test('conversão: contextos comerciais existentes seguem disponíveis', () => {
  for (const chave of ['geral', 'diagnostico', 'reforma', 'servicos', 'planoEssencial', 'planoCompleto', 'planoCorrecao', 'radar', 'ferramentas'] as const) {
    assert.ok(mensagensWhatsApp[chave].length > 20);
  }
  assert.ok(mensagensWhatsApp.planoEssencial.includes('R$ 990'));
  assert.ok(mensagensWhatsApp.planoCompleto.includes('R$ 2.200'));
  assert.ok(mensagensWhatsApp.planoCorrecao.includes('R$ 3.900'));
});

test('conversão: todas as ferramentas têm links internos relacionados', () => {
  for (const ferramenta of ferramentas) {
    const bloco = relacionadosPorFerramenta[ferramenta.slug];
    assert.ok(bloco, `relacionados ausentes para ${ferramenta.slug}`);
    assert.ok(bloco.titulo.length > 10);
    assert.ok(bloco.links.length >= 2 && bloco.links.length <= 3);
    const hrefs = new Set<string>();
    for (const link of bloco.links) {
      assert.ok(link.rotulo.length > 5);
      assert.ok(link.descricao.length > 15);
      assert.ok(link.href.startsWith('/'), `href externo em ${ferramenta.slug}`);
      assert.ok(!hrefs.has(link.href), `href duplicado em ${ferramenta.slug}`);
      hrefs.add(link.href);
    }
  }
});

test('SEO: casos têm título curto único para metadados', () => {
  const vistos = new Set<string>();
  for (const caso of casosPraticos) {
    assert.ok(caso.tituloSeo, `tituloSeo ausente em ${caso.slug}`);
    assert.ok(caso.tituloSeo.length >= 20 && caso.tituloSeo.length <= 65, `${caso.slug}: ${caso.tituloSeo.length}`);
    assert.ok(!vistos.has(caso.tituloSeo), `tituloSeo duplicado: ${caso.tituloSeo}`);
    vistos.add(caso.tituloSeo);
  }
});

test('preços e escopos dos planos permanecem preservados', () => {
  assert.deepEqual(
    planos.map((plano) => [plano.id, plano.preco]),
    [
      ['essencial', 'R$ 990'],
      ['completo', 'R$ 2.200'],
      ['correcao-assistida', 'A partir de R$ 3.900'],
    ],
  );
});