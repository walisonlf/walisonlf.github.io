import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { SEGMENTOS_AFETADOS, classificarItem, ehNoticiaFiscalTributaria, itemForaDoRadar } from '../radar/lib/classify.mjs';
import { CATEGORIAS, fontes } from '../radar/sources.config.mjs';

const ler = (rel: string) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');

const DIR_NOTICIAS = fileURLToPath(new URL('../src/content/news/', import.meta.url));

function lerFrontmatter(texto: string): Record<string, string> {
  const bloco = texto.split('---')[1] ?? '';
  const campos: Record<string, string> = {};
  for (const linha of bloco.split(/\r?\n/)) {
    const match = linha.match(/^([a-zA-Z0-9_]+):\s*(.*)$/);
    if (!match) continue;
    let valor = match[2]!.trim();
    if (valor.startsWith('"') && valor.endsWith('"')) {
      try {
        valor = JSON.parse(valor);
      } catch {
        valor = valor.slice(1, -1);
      }
    }
    campos[match[1]!] = valor;
  }
  return campos;
}

test('categorias de coleta e categorias públicas do Radar permanecem sincronizadas', () => {
  const publico = ler('src/data/radar.ts');
  const bloco = publico.split('export const categoriasRadar = [')[1]?.split('] as const')[0] ?? '';
  const categoriasPublicas = bloco
    .split('\n')
    .map((linha) => linha.trim())
    .filter((linha) => linha.startsWith("'") && linha.endsWith("',"))
    .map((linha) => linha.slice(1, -2));
  assert.deepEqual(categoriasPublicas, CATEGORIAS);
  assert.ok(categoriasPublicas.includes('ISSQN'));
});

test('conteúdo: notícias do acervo respeitam as regras de verificação e vocabulário', () => {
  const arquivos = readdirSync(DIR_NOTICIAS).filter((nome) => nome.endsWith('.md'));
  assert.ok(arquivos.length > 0, 'deve existir notícias no acervo');

  for (const arquivo of arquivos) {
    const fm = lerFrontmatter(readFileSync(join(DIR_NOTICIAS, arquivo), 'utf8'));
    const verificado = fm.verificado === 'true';
    const iaVerificacao = fm.iaVerificacao;

    if (verificado) {
      assert.equal(iaVerificacao, 'confirmada', `${arquivo}: verificado exige iaVerificacao confirmada`);
      assert.ok((fm.trechoApoio ?? '').length >= 24, `${arquivo}: verificado exige trecho de apoio`);
      assert.ok(['alta', 'media', 'baixa'].includes(fm.confianca ?? ''), `${arquivo}: confiança inválida`);
    }
    if (iaVerificacao === 'confirmada') {
      assert.equal(verificado, true, `${arquivo}: verificação confirmada exige verificado: true`);
    }
    if (fm.quemAfetado) {
      const afetados = JSON.parse(fm.quemAfetado) as string[];
      assert.ok(Array.isArray(afetados), `${arquivo}: quemAfetado deve ser lista`);
      for (const afetado of afetados) {
        assert.ok(
          (SEGMENTOS_AFETADOS as string[]).includes(afetado),
          `${arquivo}: rótulo fora do vocabulário controlado: ${afetado}`,
        );
      }
    }
  }
});


test('Radar público: todas as superfícies usam a mesma trava editorial fiscal', () => {
  const superfícies = [
    'src/pages/radar-tributario/index.astro',
    'src/pages/radar-tributario/fragmentos/[pagina].astro',
    'src/pages/radar-tributario/[slug].astro',
    'src/pages/radar-tributario/categoria/[categoria].astro',
    'src/pages/radar-tributario/rss.xml.ts',
    'src/pages/radar-tributario/rss/[tema].xml.ts',
    'src/pages/radar-tributario/reuniao.astro',
    'src/components/RadarDestaqueHome.astro',
    'radar/collect.mjs',
    'radar/lib/trava-publicacao.mjs',
  ];
  for (const arquivo of superfícies) {
    assert.match(
      ler(arquivo),
      /ehNoticiaFiscalTributaria/,
      `${arquivo} precisa aplicar o filtro fiscal antes de exibir ou exportar notícias`,
    );
  }

  assert.equal(
    ehNoticiaFiscalTributaria({
      titulo: 'Receita Federal comenta a arrecadação do mês',
      categoria: 'Legislação federal',
    }),
    false,
  );
  assert.equal(
    ehNoticiaFiscalTributaria({
      titulo: 'Nova resolução altera obrigações do ICMS e da NF-e',
      categoria: 'Legislação estadual',
    }),
    true,
  );
});

test('Radar: categorias territoriais genéricas não liberam notícia administrativa por resumo incidental', () => {
  for (const categoria of ['Legislação federal', 'Legislação estadual', 'Legislação municipal']) {
    assert.equal(
      ehNoticiaFiscalTributaria({
        titulo: 'Prefeitura abre processo seletivo para cargo de finanças',
        categoria,
        resumo: 'A notícia cita arrecadação de tributos e gestão pública, sem criar obrigação fiscal para empresas.',
      }),
      false,
      categoria,
    );
  }
});

test('Radar: pauta municipal tributária específica é classificada como ISSQN e respeita janela própria', () => {
  const fonte = fontes.find((item) => item.id === 'contagem-fazenda-noticias');
  assert.ok(fonte, 'fonte de Fazenda de Contagem ausente');
  const item = {
    titulo: '“Concilia Contagem”: contribuinte tem até o dia 30/12 para regularizar dívidas',
    resumoOriginal: 'Contribuintes com débitos de ISSQN e taxas municipais inscritos em dívida ativa têm até 30 de dezembro para regularizar a situação.',
    categoriaOficial: 'Fazenda',
    publicadoEm: '2026-12-17T16:59:00.000Z',
    url: 'https://portal.contagem.mg.gov.br/portal/noticias/0/3/85276/concilia-contagem-contribuinte-tem-ate-o-dia-3012-para-regularizar-dividas',
  };
  const categoria = classificarItem(item, fonte).categoria;
  assert.equal(categoria, 'ISSQN');
  assert.equal(ehNoticiaFiscalTributaria({ ...item, categoria, resumo: item.resumoOriginal }), true);

  const referencia = Date.parse('2026-12-24T21:00:00.000Z');
  assert.equal(itemForaDoRadar(item, referencia, 45), null);
  assert.equal(
    itemForaDoRadar({ ...item, publicadoEm: '2026-10-30T13:43:00.000Z' }, referencia, 45),
    'publicação antiga',
  );
});

test('status e transparência: deduplicação tem nome próprio e revisão humana não é ambígua', () => {
  const status = JSON.parse(ler('src/data/radar-status.json')) as Record<string, unknown>;
  assert.equal(typeof status.itensDeduplicados, 'number');
  assert.equal('totalItens' in status, false);
  assert.equal(Object.keys(status).includes('totalItens'), false);

  for (const rel of ['radar/lib/store.mjs', 'radar/collect.mjs', 'src/data/radar.ts']) {
    const texto = ler(rel);
    assert.ok(texto.includes('itensDeduplicados'), `${rel}: usa itensDeduplicados`);
    assert.equal(texto.includes('totalItens'), false, `${rel}: não deve manter totalItens`);
  }
  const collect = ler('radar/collect.mjs');
  assert.ok(!collect.includes('Total no acervo:'), 'log do coletor não confunde deduplicação com acervo');

  const normalizar = (texto: string) => texto.replace(/\s+/g, ' ');
  const transparencia = normalizar(ler('src/components/RadarTransparencia.astro'));
  assert.ok(transparencia.includes('Conferência da WLF'));
  assert.ok(transparencia.includes('resume em linguagem simples'));
  assert.ok(transparencia.includes('classificação de categoria e relevância é automática'));
  assert.ok(transparencia.includes('classificação automática não é revisão humana nem validação jurídica.'));
  assert.ok(transparencia.includes('A conferência humana é registrada item a item'));

  const indice = normalizar(ler('src/pages/radar-tributario/index.astro'));
  assert.equal(indice.includes('Radar com revisão humana'), false);
  assert.ok(indice.includes('A classificação automática não substitui revisão humana nem validação jurídica'));

  const detalhe = normalizar(ler('src/pages/radar-tributario/[slug].astro'));
  assert.ok(detalhe.includes('Revisado por humano (WLF)'));
  assert.ok(detalhe.includes('não realizada até o momento.'));
  assert.ok(detalhe.includes('classificação automática não substitui revisão humana nem validação jurídica.'));

  assert.ok(!ler('README.md').includes('base revisada'));
  assert.ok(!ler('src/config/ferramentas.ts').includes('base revisada'));
  assert.ok(!ler('src/config/ferramentas.ts').includes('trechos revisados'));
});


test('Radar público: quadro de situação atual incorpora a atualização oficial da Receita de 24/12/2026', () => {
  const indice = ler('src/pages/radar-tributario/index.astro');
  assert.ok(indice.includes('Atualização oficial de 24/12/2026'));
  assert.ok(indice.includes('01/01/2027, 15/02/2027 e 01/03/2027'));
  assert.ok(indice.includes('CBS (10,4%) e IBS (0,1%)'));
  assert.ok(indice.includes('ambiente PILOTO continua disponível'));
  assert.ok(indice.includes('BETA reabre para testes em 04/01/2027'));
  assert.ok(indice.includes('créditos de PIS/Cofins apurados em janeiro e fevereiro'));
  assert.ok(indice.includes('https://www.gov.br/receitafederal/pt-br/assuntos/noticias/2026/dezembro/comunicado-conjunto-receita-federal-do-brasil-2013-rfb-e-comite-gestor-do-ibs-2013-cgibs'));
});
