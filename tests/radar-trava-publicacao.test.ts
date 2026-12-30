import test from 'node:test';
import assert from 'node:assert/strict';

import { fontes } from '../radar/sources.config.mjs';
import { avaliarTravaPublicacao, chaveAto, encontrarAtoPosterior } from '../radar/lib/trava-publicacao.mjs';

const AGORA = Date.parse('2026-12-24T12:00:00.000Z');
const FONTES_CONHECIDAS = fontes;

function itemOficial(sobre: Record<string, unknown> = {}) {
  const campos = {
    id: '2026-12-23-ato-conjunto-rfb-cgibs-n-21-teste',
    titulo: 'Ato Conjunto RFB/CGIBS nº 21 regulamenta o IBS e a CBS',
    fonte: 'CGIBS — Atos Conjuntos',
    fonteId: 'cgibs-atos-conjuntos',
    orgao: 'Comitê Gestor do IBS',
    url: 'https://www.cgibs.gov.br/atos-conjuntos/ato-conjunto-21',
    publicadoEm: '2026-12-23T03:00:00.000Z',
    coletadoEm: '2026-12-24T03:17:00.000Z',
    categoria: 'IBS',
    relevancia: 'Relevante',
    resumo: 'Resumo do ato conjunto sobre IBS e CBS.',
    naturezaFonte: 'oficial',
    statusVerificacao: 'confirmada_fonte_oficial',
    verificado: true,
    revisado: false,
    ...sobre,
  };
  return {
    arquivo: 'src/content/news/2026-12-23-ato-conjunto-rfb-cgibs-n-21-teste.md',
    campos,
    corpo: `**Fonte oficial:** [CGIBS](${campos.url})`,
  };
}

function itemExterno(sobre: Record<string, unknown> = {}) {
  const campos = {
    id: '2026-12-23-analise-reforma-tributaria-teste',
    titulo: 'Análise sobre a reforma tributária e o IBS',
    fonte: 'ConJur — Tributário',
    fonteId: 'conjur-tributario',
    orgao: 'ConJur — Consultor Jurídico',
    url: 'https://conjur.com.br/2026-dez-23/analise-reforma-tributaria/',
    publicadoEm: '2026-12-23T12:00:00.000Z',
    coletadoEm: '2026-12-24T03:17:00.000Z',
    categoria: 'Reforma Tributária',
    relevancia: 'Informativo',
    resumo: 'Síntese da análise sobre a reforma tributária.',
    naturezaFonte: 'analise_juridica',
    statusVerificacao: 'analise_jornalistica_juridica',
    verificado: false,
    revisado: false,
    ...sobre,
  };
  return {
    arquivo: 'src/content/news/2026-12-23-analise-reforma-tributaria-teste.md',
    campos,
    corpo: `Análise jornalística/jurídica. Não confirma obrigação tributária. [ConJur](${campos.url})`,
  };
}

function avaliar(alterados: unknown[], acervo: unknown[] = alterados) {
  return avaliarTravaPublicacao({ alterados, acervo, fontes: FONTES_CONHECIDAS, agora: AGORA });
}

test('trava exige revisão humana e confirmação da fonte oficial', () => {
  const semRevisao = avaliar([itemOficial()]);
  assert.equal(semRevisao.aprovado, false);
  assert.match(semRevisao.motivos.join(' '), /sem revisão editorial registrada/);

  const apenasLocalizada = avaliar([
    itemOficial({ revisado: true, verificado: false, statusVerificacao: 'fonte_original_localizada' }),
  ]);
  assert.equal(apenasLocalizada.aprovado, false);
  assert.match(apenasLocalizada.motivos.join(' '), /status não confirmado/);

  const confirmadaERevisada = avaliar([itemOficial({ revisado: true })]);
  assert.equal(confirmadaERevisada.aprovado, true, confirmadaERevisada.motivos.join('; '));
});

test('trava barra análise externa sem revisão editorial e aprova com revisão', () => {
  const semRevisao = avaliar([itemExterno()]);
  assert.equal(semRevisao.aprovado, false);
  assert.match(semRevisao.motivos.join(' '), /sem revisão editorial/);

  const comRevisao = avaliar([itemExterno({ revisado: true })]);
  assert.equal(comRevisao.aprovado, true, comRevisao.motivos.join('; '));
});

test('trava barra fonte desconhecida, natureza divergente e URL fora do domínio', () => {
  assert.match(
    avaliar([itemOficial({ fonteId: 'fonte-inventada' })]).motivos.join(' '),
    /fonte desconhecida/,
  );
  assert.match(
    avaliar([itemOficial({ naturezaFonte: 'analise_juridica' })]).motivos.join(' '),
    /naturezaFonte/,
  );
  assert.match(
    avaliar([itemOficial({ url: 'https://exemplo.com/ato-21' })]).motivos.join(' '),
    /fora do domínio/,
  );
});

test('trava barra item fora do filtro fiscal e fora do escopo', () => {
  const sorteio = itemOficial({
    titulo: 'Nota Fiscal Mineira: veja os ganhadores do sorteio de dezembro',
    categoria: 'Legislação estadual',
  });
  const resultado = avaliar([sorteio]);
  assert.equal(resultado.aprovado, false);
  assert.match(resultado.motivos.join(' '), /fora do escopo/);

  const semTermo = itemOficial({
    titulo: 'Comitê Gestor divulga nova identidade visual institucional',
    categoria: 'Legislação federal',
  });
  assert.match(avaliar([semTermo]).motivos.join(' '), /filtro fiscal/);
});

test('trava barra datas inválidas, futuras e status não confirmado', () => {
  assert.match(
    avaliar([itemOficial({ publicadoEm: 'não é data' })]).motivos.join(' '),
    /publicadoEm inválido/,
  );
  assert.match(
    avaliar([itemOficial({ publicadoEm: '2027-01-10T03:00:00.000Z', coletadoEm: '2027-01-10T04:00:00.000Z' })]).motivos.join(' '),
    /no futuro/,
  );
  assert.match(
    avaliar([itemOficial({ statusVerificacao: 'aguardando_confirmacao', verificado: false })]).motivos.join(' '),
    /status de verificação bloqueado/,
  );
});

test('trava barra duplicado e item superado por ato posterior', () => {
  const novo = itemOficial();
  const copia = {
    ...itemOficial({ id: 'outro-id' }),
    arquivo: 'src/content/news/2026-12-23-copia.md',
  };
  assert.match(avaliar([novo], [novo, copia]).motivos.join(' '), /duplicado/);

  const antigo = itemOficial({
    id: 'ato-21-antigo',
    publicadoEm: '2026-12-20T03:00:00.000Z',
    url: 'https://www.cgibs.gov.br/atos-conjuntos/ato-conjunto-21-v1',
  });
  antigo.arquivo = 'src/content/news/2026-12-20-ato-21-antigo.md';
  antigo.corpo = `**Fonte oficial:** [CGIBS](${antigo.campos.url})`;
  const posterior = itemOficial({
    id: 'ato-21-posterior',
    titulo: 'Ato Conjunto RFB/CGIBS nº 21 é republicado com ajustes de cronograma do IBS',
    url: 'https://www.cgibs.gov.br/atos-conjuntos/ato-conjunto-21-republicado',
  });
  posterior.corpo = `**Fonte oficial:** [CGIBS](${posterior.campos.url})`;
  posterior.arquivo = 'src/content/news/2026-12-23-ato-21-posterior.md';
  assert.match(avaliar([antigo], [antigo, posterior]).motivos.join(' '), /superado/);
});

test('coletor e trava ignoram ato antigo quando o mesmo ato tem publicação posterior', () => {
  const antigo = {
    titulo: 'ATO CONJUNTO RFB/CGIBS Nº 7, DE 11 DE NOVEMBRO DE 2026',
    publicadoEm: '2026-11-11T03:00:00.000Z',
  };
  const posterior = {
    arquivo: 'src/content/news/2026-11-13-atualizacao-ato-7.md',
    titulo: 'CGNFS-e informa: Ato Conjunto RFB/CGIBS nº 7/2026 atualiza o cronograma de obrigatoriedade da NFS-e para IBS e CBS',
    publicadoEm: '2026-11-13T03:00:00.000Z',
  };
  assert.equal(encontrarAtoPosterior(antigo, [posterior]), posterior);
  assert.equal(encontrarAtoPosterior(posterior, [antigo]), null);
});

test('chaveAto distingue atos de números diferentes', () => {
  assert.equal(chaveAto('Ato Conjunto RFB/CGIBS nº 19, de 18 de dezembro'), 'ato conjunto 19');
  assert.notEqual(
    chaveAto('Ato Conjunto RFB/CGIBS nº 19, de 18 de dezembro'),
    chaveAto('Ato Conjunto RFB/CGIBS nº 20, de 18 de dezembro'),
  );
});

test('trava barra resumo automático genérico sem conteúdo da fonte', () => {
  const generico = itemOficial({
    resumo: 'Publicação oficial de Receita Federal do Brasil intitulada "COMUNICADO Conjunto". O conteúdo completo está disponível no link original. Este resumo foi montado automaticamente a partir do conteúdo coletado.',
    resumoOficial: '',
  });
  const resultado = avaliar([generico]);
  assert.equal(resultado.aprovado, false);
  assert.match(resultado.motivos.join(' '), /resumo genérico sem conteúdo informativo/);
});

test('trava barra aviso de ausência de resumo como síntese editorial', () => {
  const vazio = itemOficial({
    resumo: 'A fonte não forneceu resumo textual. Consulte o link oficial.',
    resumoOficial: '',
  });
  const resultado = avaliar([vazio]);
  assert.equal(resultado.aprovado, false);
  assert.match(resultado.motivos.join(' '), /resumo genérico sem conteúdo informativo/);
});
