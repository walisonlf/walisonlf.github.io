import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  coletarProposicoesFiscaisCamara,
  lerProposicoesCamara as lerProposicoesColetor,
} from '../radar/lib/camara-proposicoes.mjs';

import {
  buscarJsonComCache,
  divergenciasFeriadosApi,
  domingoDePascoa,
  feriadosFiscaisDoAno,
  lerBaseNcmSiscomex,
  lerProposicoesCamara,
  lerUltimoValorBcb,
  urlFeriadosBrasilApi,
  urlSerieBcbSgs,
  URL_NCM_SISCOMEX_JSON,
  urlProposicoesFiscaisCamara,
} from '../src/lib/ferramentas/apis-publicas-fiscais.ts';

test('feriados: Páscoa e datas móveis conferem com 2026', () => {
  assert.equal(domingoDePascoa(2026), '2026-04-05');
  const feriados = feriadosFiscaisDoAno(2026);
  const porData = new Map(feriados.map((f) => [f.data, f]));
  assert.equal(porData.get('2026-04-03')?.nome, 'Sexta-feira Santa');
  assert.equal(porData.get('2026-06-04')?.categoria, 'ponto-facultativo-federal');
  assert.equal(porData.get('2026-02-17')?.categoria, 'ponto-facultativo-federal');
  assert.equal(porData.get('2026-11-20')?.categoria, 'feriado-nacional');
  assert.equal(porData.get('2026-04-05')?.categoria, 'data-religiosa');
});

test('feriados: resposta da BrasilAPI de 2026 não diverge nas datas', () => {
  // Datas verificadas ao vivo em 22/12/2026; o "type: national" da API
  // para Carnaval/Páscoa/Corpus Christi é ignorado de propósito.
  const respostaApi = [
    '2026-01-01', '2026-02-16', '2026-02-17', '2026-04-03', '2026-04-05',
    '2026-04-21', '2026-05-01', '2026-06-04', '2026-09-07', '2026-10-12',
    '2026-11-02', '2026-11-15', '2026-11-20', '2026-12-25',
  ].map((date) => ({ date, type: 'national' }));
  assert.deepEqual(divergenciasFeriadosApi(respostaApi, 2026), []);
  assert.deepEqual(divergenciasFeriadosApi(null, 2026), ['resposta-invalida']);
});

test('feriados: URL fixa só com o ano', () => {
  assert.equal(
    urlFeriadosBrasilApi(2027),
    'https://brasilapi.com.br/api/feriados/v1/2027',
  );
  assert.throws(() => urlFeriadosBrasilApi(1999));
});

test('Câmara: palavra-chave fora da lista fiscal cai no padrão', () => {
  const url = urlProposicoesFiscaisCamara('qualquer coisa', 5);
  assert.match(url, /dadosabertos\.camara\.leg\.br\/api\/v2\/proposicoes/);
  assert.match(url, /keywords=reforma\+tribut%C3%A1ria/);
  assert.match(url, /itens=5/);
});

test('Câmara: proposição é sempre proposta em tramitação, nunca norma', () => {
  const proposicoes = lerProposicoesCamara({
    dados: [
      {
        id: 123,
        siglaTipo: 'PLP',
        numero: 45,
        ano: 2026,
        ementa: 'Altera regras do IBS.',
        dataApresentacao: '2026-12-01T10:00',
      },
      { id: 'x', siglaTipo: '', ementa: '' },
    ],
  });
  assert.equal(proposicoes.length, 1);
  assert.equal(proposicoes[0]?.rotulo, 'PLP 45/2026');
  assert.equal(proposicoes[0]?.natureza, 'proposta-em-tramitacao');
  assert.match(proposicoes[0]?.urlOficial ?? '', /idProposicao=123/);
  assert.deepEqual(lerProposicoesCamara(null), []);
});

test('cache: API fora do ar devolve cache vencido em vez de quebrar', async () => {
  const url = 'https://exemplo.invalid/feriados';
  const validar = (r: unknown) =>
    Array.isArray(r) ? (r as string[]) : null;
  const ok = await buscarJsonComCache(url, {
    ttlMs: 1000,
    agoraMs: 10_000,
    validar,
    fetchFn: async () =>
      new Response(JSON.stringify(['2027-01-01']), { status: 200 }),
  });
  assert.equal(ok.origem, 'api');

  const vencido = await buscarJsonComCache(url, {
    ttlMs: 1000,
    agoraMs: 99_000,
    validar,
    fetchFn: async () => {
      throw new Error('rede fora');
    },
  });
  assert.equal(vencido.origem, 'cache-vencido');
  assert.deepEqual(vencido.dados, ['2027-01-01']);
});

test('Câmara (coletor do Radar): deduplica, rotula proposta e limita', async () => {
  const payload = {
    dados: [
      { id: 1, siglaTipo: 'PLP', numero: 10, ano: 2026, ementa: 'Regras do IBS.', dataApresentacao: '2026-12-01T10:00' },
      { id: 2, siglaTipo: 'PL', numero: 20, ano: 2026, ementa: 'CBS em tramitação.', dataApresentacao: '2026-12-10T10:00' },
    ],
  };
  const bloco = await coletarProposicoesFiscaisCamara({
    agora: '2026-12-22T12:00:00.000Z',
    baixarFn: async () => ({ texto: JSON.stringify(payload) }),
  });
  assert.ok(bloco);
  assert.equal(bloco.itens.length, 2);
  assert.equal(bloco.itens[0]?.id, 2);
  assert.equal(bloco.natureza, 'proposta-em-tramitacao');
  assert.ok(bloco.itens.every((item: { natureza: string }) => item.natureza === 'proposta-em-tramitacao'));
  assert.deepEqual(lerProposicoesColetor(null), []);
});

test('Câmara (coletor do Radar): API fora do ar retorna null e preserva o anterior', async () => {
  const bloco = await coletarProposicoesFiscaisCamara({
    agora: '2026-12-22T12:00:00.000Z',
    baixarFn: async () => {
      throw new Error('rede fora');
    },
  });
  assert.equal(bloco, null);
  const coletor = readFileSync(new URL('../radar/collect.mjs', import.meta.url), 'utf8');
  assert.match(coletor, /proposicoesFiscaisCamara/);
  assert.match(coletor, /statusAnterior\.proposicoesFiscaisCamara/);
});

test('páginas: feriados com fallback legal e proposições rotuladas como proposta', () => {
  const calendario = readFileSync(
    new URL('../src/pages/ferramentas/calendario-obrigacoes-fiscais.astro', import.meta.url),
    'utf8',
  );
  assert.match(calendario, /feriadosFiscaisDoAno/);
  assert.match(calendario, /Feriados estaduais e municipais não estão incluídos/);
  assert.match(calendario, /não desloca vencimento sozinho/);
  assert.match(calendario, /buscarJsonComCache/);

  const radar = readFileSync(new URL('../src/pages/radar-tributario/index.astro', import.meta.url), 'utf8');
  assert.match(radar, /Proposta em tramitação — não é norma aprovada/);
  assert.match(radar, /proposicoesFiscaisCamara/);

  const cnae = readFileSync(
    new URL('../src/pages/ferramentas/consulta-cnae-ibge.astro', import.meta.url),
    'utf8',
  );
  assert.match(cnae, /buscarJsonComCache/);
});


test('NCM Siscomex: lê JSON oficial e rejeita base parcial', () => {
  assert.equal(
    URL_NCM_SISCOMEX_JSON,
    'https://portalunico.siscomex.gov.br/classif/api/publico/nomenclatura/download/json',
  );
  const nomenclaturas = Array.from({ length: 9500 }, (_, i) => ({
    Codigo: String(10000000 + i),
  }));
  const base = lerBaseNcmSiscomex({
    Data_Ultima_Atualizacao_NCM: 'Vigente em 22/12/2026',
    Ato: 'Resolução Gecex nº 948/2026',
    Nomenclaturas: nomenclaturas,
  });
  assert.equal(base?.totalCodigos, 9500);
  assert.equal(base?.vigenciaTexto, 'Vigente em 22/12/2026');
  assert.equal(
    lerBaseNcmSiscomex({ Data_Ultima_Atualizacao_NCM: 'x', Ato: 'y', Nomenclaturas: [{ Codigo: '84713012' }] }),
    null,
  );
  assert.equal(lerBaseNcmSiscomex(null), null);
});

test('BCB SGS: só séries fiscais permitidas e último valor válido', () => {
  assert.equal(
    urlSerieBcbSgs(11),
    'https://api.bcb.gov.br/dados/serie/bcdata.sgs.11/dados/ultimos/1?formato=json',
  );
  assert.match(urlSerieBcbSgs(433), /bcdata\.sgs\.433/);
  assert.match(urlSerieBcbSgs(12), /bcdata\.sgs\.12/);
  assert.throws(() => urlSerieBcbSgs(1));
  assert.deepEqual(lerUltimoValorBcb([{ data: '18/12/2026', valor: '0.050788' }]), {
    dataReferencia: '18/12/2026',
    valor: 0.050788,
  });
  assert.equal(lerUltimoValorBcb([{ data: 'x', valor: 'y' }]), null);
  assert.equal(lerUltimoValorBcb([]), null);
});
