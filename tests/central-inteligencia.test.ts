import test from 'node:test';
import assert from 'node:assert/strict';

import {
  departamentosCentral,
  departamentosPorSlug,
} from '../src/data/central-inteligencia.ts';
import {
  avisoCasosPraticos,
  casosPraticos,
  casosPorSlug,
} from '../src/data/casos-praticos.ts';
import { segmentos } from '../src/data/segmentos.ts';
import { ferramentasPorSlug } from '../src/config/ferramentas.ts';

const SLUGS_DEPARTAMENTOS = [
  'empresarios-e-gestores',
  'financeiro-e-controladoria',
  'compras-e-fornecedores',
  'comercial-e-precificacao',
  'departamento-fiscal',
  'ti-e-erp',
];

const TEMAS_SEGMENTO = [
  'CBS e IBS',
  'ICMS e ICMS-ST',
  'DIFAL',
  'Créditos tributários',
  'NCM e classificação tributária',
  'Documentos fiscais',
  'Precificação',
  'Contratos',
  'Fluxo de caixa',
  'Parametrização de ERP',
];

test('central: seis departamentos com todos os blocos exigidos', () => {
  assert.equal(departamentosCentral.length, 6);
  assert.deepEqual(
    departamentosCentral.map((departamento) => departamento.slug),
    SLUGS_DEPARTAMENTOS,
  );
  assert.equal(departamentosPorSlug.size, 6);

  for (const departamento of departamentosCentral) {
    assert.equal(departamentosPorSlug.get(departamento.slug), departamento);
    assert.ok(departamento.nome.length > 5);
    assert.ok(departamento.publico.length > 5);
    assert.ok(departamento.titulo.length > 20);
    assert.ok(departamento.resumo.length > 40);
    assert.ok(departamento.explicacao.length >= 2);
    assert.ok(departamento.fundamentacao.length >= 2);
    assert.ok(departamento.impactos.length >= 3);
    assert.ok(departamento.pontosAtencao.length >= 3);
    assert.ok(departamento.exemplos.length >= 1);
    assert.ok(departamento.checklist.length >= 4);
    assert.ok(departamento.fontes.length >= 2);
    assert.match(departamento.revisao, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(departamento.ferramenta.href.startsWith('/ferramentas/'));
    assert.ok(casosPorSlug.has(departamento.caso), `caso ausente: ${departamento.caso}`);

    for (const fonte of [...departamento.fundamentacao, ...departamento.fontes]) {
      assert.match(fonte.url, /^https:\/\//);
      assert.ok(fonte.nome.length > 3);
    }

    for (const exemplo of departamento.exemplos) {
      assert.ok(exemplo.titulo.length > 5);
      assert.ok(exemplo.cenario.length > 30);
      assert.ok(exemplo.leitura.length > 30);
    }
  }
});

test('central: ferramentas recomendadas existem no catálogo', () => {
  for (const departamento of departamentosCentral) {
    const slug = departamento.ferramenta.href.replace('/ferramentas/', '');
    assert.ok(ferramentasPorSlug.has(slug), `ferramenta ausente: ${slug}`);
  }
});

test('casos: sete cenários fictícios completos e rotulados', () => {
  assert.equal(casosPraticos.length, 7);
  assert.equal(casosPorSlug.size, 7);
  assert.match(avisoCasosPraticos, /fictício/i);
  assert.match(avisoCasosPraticos, /Não constitui parecer/i);

  for (const caso of casosPraticos) {
    assert.equal(casosPorSlug.get(caso.slug), caso);
    assert.ok(caso.titulo.length > 10);
    assert.ok(caso.tema.length > 2);
    assert.ok(caso.segmento.length > 2);
    assert.ok(caso.resumo.length > 30);
    assert.ok(caso.cenario.length > 40);
    assert.ok(caso.problema.length > 40);
    assert.ok(caso.evidenciaNecessaria.length >= 3);
    assert.ok(caso.analise.length >= 2);
    assert.ok(caso.impactoPotencial.length > 30);
    assert.ok(['Alta', 'Média', 'Baixa'].includes(caso.prioridade));
    assert.ok(caso.prioridadeNota.length > 20);
    assert.ok(caso.recomendacao.length >= 2);
    assert.ok(caso.proximaAcao.length > 30);
    assert.ok(caso.fontes.length >= 2);
    assert.match(caso.revisao, /^\d{4}-\d{2}-\d{2}$/);

    for (const fonte of caso.fontes) {
      assert.match(fonte.url, /^https:\/\//);
    }

    const slugFerramenta = caso.ferramenta.href.replace('/ferramentas/', '');
    assert.ok(ferramentasPorSlug.has(slugFerramenta), `ferramenta ausente: ${slugFerramenta}`);
  }
});

test('segmentos: dez frentes de conferência por segmento', () => {
  assert.equal(segmentos.length, 3);
  for (const segmento of segmentos) {
    assert.equal(segmento.pontosAtencao.length, 10);
    assert.deepEqual(
      segmento.pontosAtencao.map((ponto) => ponto.tema),
      TEMAS_SEGMENTO,
    );
    for (const ponto of segmento.pontosAtencao) {
      assert.ok(ponto.texto.length > 30, `texto curto em ${segmento.id}/${ponto.tema}`);
    }
    assert.ok(segmento.dores.length >= 3);
    assert.ok(segmento.impactos.length >= 2);
    assert.ok(segmento.faq.length >= 1);
  }
});
