import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { gerarPlanoVerificacaoRadar } from '../src/lib/radar-plano-verificacao.ts';

test('plano Radar: fonte oficial confirmada cria etapas de alcance, prazo e revisão operacional', () => {
  const plano = gerarPlanoVerificacaoRadar({
    naturezaFonte: 'oficial',
    naturezaConteudo: 'norma',
    statusVerificacao: 'confirmada_fonte_oficial',
    quemAfetado: ['Indústria', 'Lucro Real', 'Indústria'],
    prazo: 'Até 28/02/2027; cobrança a partir de 01/03/2027.',
    acaoSugerida: 'Conferir cronograma de documentos fiscais e testes do ERP.',
  });

  assert.equal(plano.rotulo, 'Fonte oficial conferida');
  assert.equal(plano.etapas.length, 4);
  assert.deepEqual(plano.etapas.map((etapa) => etapa.id), ['fonte', 'alcance', 'prazo', 'acao']);
  assert.match(plano.etapas[1]!.detalhe, /Indústria · Lucro Real/);
  assert.match(plano.etapas[1]!.detalhe, /não prova de enquadramento/i);
  assert.match(plano.etapas[2]!.detalhe, /28\/02\/2027/);
  assert.match(plano.etapas[3]!.detalhe, /Conferir cronograma/);
  assert.match(plano.aviso, /não certifica conformidade/i);
});

test('plano Radar: proposta em tramitação nunca recomenda executar ação operacional', () => {
  const plano = gerarPlanoVerificacaoRadar({
    naturezaFonte: 'oficial',
    naturezaConteudo: 'proposta',
    statusVerificacao: 'aguardando_confirmacao',
    prazo: 'Previsão indicada na proposta.',
    acaoSugerida: 'Alterar a parametrização fiscal.',
  });

  assert.equal(plano.rotulo, 'Acompanhar, sem executar');
  assert.match(plano.aviso, /não equivale a uma regra vigente/i);
  assert.ok(plano.etapas.some((etapa) => etapa.id === 'confirmacao'));
  assert.ok(!plano.etapas.some((etapa) => etapa.id === 'acao'));
  assert.ok(plano.etapas.some((etapa) => /aguardar confirmação/i.test(etapa.titulo)));
  assert.ok(!plano.etapas.some((etapa) => /Alterar a parametrização fiscal/i.test(etapa.detalhe)));
  const etapaPrazo = plano.etapas.find((etapa) => etapa.id === 'prazo')!;
  assert.match(etapaPrazo.titulo, /data indicada/i);
  assert.match(etapaPrazo.detalhe, /não como prazo de cumprimento confirmado/i);
});

test('plano Radar: fonte externa exige localizar confirmação oficial antes de agir', () => {
  const plano = gerarPlanoVerificacaoRadar({
    naturezaFonte: 'analise_juridica',
    naturezaConteudo: 'analise',
    statusVerificacao: 'analise_jornalistica_juridica',
    acaoSugerida: 'Rever o fluxo de caixa.',
  });

  assert.equal(plano.rotulo, 'Contexto complementar');
  assert.match(plano.aviso, /não um ato oficial/i);
  assert.match(plano.etapas[0]!.titulo, /fonte oficial competente/i);
  assert.ok(!plano.etapas.some((etapa) => etapa.id === 'acao'));
});

test('plano Radar: publicação oficial sem confirmação prioriza conferência, não mudança', () => {
  const plano = gerarPlanoVerificacaoRadar({
    naturezaFonte: 'oficial',
    naturezaConteudo: 'noticia',
    statusVerificacao: 'fonte_original_localizada',
  });

  assert.equal(plano.rotulo, 'Confirmar antes de agir');
  assert.match(plano.aviso, /ainda não foi registrada/i);
  assert.match(plano.etapas[0]!.titulo, /ler a publicação original/i);
  assert.ok(plano.etapas.some((etapa) => /não altere/i.test(etapa.detalhe)));
});

test('plano Radar: limita e normaliza rótulos e textos recebidos do frontmatter', () => {
  const plano = gerarPlanoVerificacaoRadar({
    naturezaFonte: 'oficial',
    naturezaConteudo: 'norma',
    statusVerificacao: 'confirmada_fonte_oficial',
    quemAfetado: [' Serviços ', '', 'Serviços', 'MEI', 'Importação', 'Exportação', 'Comércio', 'Transporte', 'Indústria', 'Lucro Real', 'Lucro Presumido', 'Contabilidade', 'Tecnologia/ERP', 'Consumidor final'],
    prazo: '  Prazo registrado  ',
    acaoSugerida: '  Revisar procedimento  ',
  });

  const detalhe = plano.etapas.find((etapa) => etapa.id === 'alcance')!.detalhe;
  assert.match(detalhe, /Serviços · MEI · Importação/);
  assert.ok(detalhe.length < 700);
  assert.match(plano.etapas.find((etapa) => etapa.id === 'prazo')!.detalhe, /Prazo registrado/);
  assert.match(plano.etapas.find((etapa) => etapa.id === 'acao')!.detalhe, /Revisar procedimento/);
});

test('artigo do Radar oferece plano de verificação local sem envio de dados', async () => {
  const [pagina, componente] = await Promise.all([
    readFile(new URL('../src/pages/radar-tributario/[slug].astro', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/RadarPlanoVerificacao.astro', import.meta.url), 'utf8'),
  ]);

  assert.match(pagina, /<RadarPlanoVerificacao/);
  assert.match(componente, /localStorage/);
  assert.match(componente, /somente neste navegador/i);
  assert.match(componente, /slice\(0, caixas.length\)/);
  assert.match(componente, /data-plano-etapa/);
  assert.match(componente, /aria-live/);
});
