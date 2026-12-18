import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONTRATO_INTERNO_CBS,
  ESTAGIO_INTEGRACAO_CBS,
  avaliarIntegracaoCbs,
  credenciaisFaltantesCbs,
  criarClienteCbsPreparacao,
  lerConfiguracaoCbs,
  montarSolicitacaoApuracaoCbsRascunho,
  normalizarAmbienteCbs,
  validarCompetenciaCbs,
  validarUrlHttps,
} from '../src/lib/cbs/contratos.ts';

test('CBS: configuração sanitizada nunca expõe o token e exige HTTPS', () => {
  const env = {
    CBS_API_ENABLED: 'true',
    CBS_API_URL: 'https://api.exemplo-oficial.invalid/cbs/',
    CBS_API_TOKEN: 'segredo-super-sensivel-nao-expor',
    CBS_API_AMBIENTE: 'homologação',
  };
  const config = lerConfiguracaoCbs(env);
  assert.equal(config.chaveLigada, true);
  assert.equal(config.urlBase, 'https://api.exemplo-oficial.invalid/cbs');
  assert.equal(config.tokenPresente, true);
  assert.equal(config.ambiente, 'homologacao');
  assert.equal(config.contrato, CONTRATO_INTERNO_CBS);
  const serializado = JSON.stringify(config);
  assert.ok(!serializado.includes('segredo-super-sensivel-nao-expor'));
  assert.ok(!('token' in config));

  assert.equal(validarUrlHttps('http://exemplo.gov.br'), null);
  assert.equal(validarUrlHttps('https://usuario:senha@exemplo.gov.br'), null);
  assert.equal(validarUrlHttps('nao-e-url'), null);
  assert.equal(validarUrlHttps('https://exemplo.gov.br/path/?a=1'), 'https://exemplo.gov.br/path/?a=1');
  assert.equal(validarUrlHttps(''), null);

  assert.equal(normalizarAmbienteCbs('HOMOLOGACAO'), 'homologacao');
  assert.equal(normalizarAmbienteCbs('produção'), 'producao');
  assert.equal(normalizarAmbienteCbs('outro'), null);
  assert.equal(normalizarAmbienteCbs(undefined), null);
});

test('CBS: integração permanece bloqueada por credencial sem variáveis e nunca pode chamar', () => {
  const estado = avaliarIntegracaoCbs({});
  assert.equal(estado.estagio, 'bloqueado-por-credencial');
  assert.equal(estado.status, 'BLOQUEADO POR CREDENCIAL');
  assert.equal(estado.podeChamar, false);
  assert.equal(estado.transporteImplementado, false);
  assert.match(estado.aviso, /Nenhuma chamada/);
  assert.deepEqual(estado.credenciaisFaltantes.length, 4);
  assert.ok(estado.credenciaisFaltantes.some((item) => item.includes('CBS_API_ENABLED')));
  assert.ok(estado.credenciaisFaltantes.some((item) => item.includes('CBS_API_URL')));
  assert.ok(estado.credenciaisFaltantes.some((item) => item.includes('CBS_API_TOKEN')));
  assert.ok(estado.credenciaisFaltantes.some((item) => item.includes('CBS_API_AMBIENTE')));

  const parcial = avaliarIntegracaoCbs({ CBS_API_TOKEN: 'abc' });
  assert.equal(parcial.status, 'BLOQUEADO POR CREDENCIAL');
  assert.equal(parcial.podeChamar, false);
  assert.equal(parcial.credenciaisFaltantes.includes('CBS_API_TOKEN (credencial fornecida no credenciamento)'), false);
  assert.equal(JSON.stringify(parcial).includes('abc'), false);
  assert.equal(credenciaisFaltantesCbs({}).length, 4);
});

test('CBS: mesmo com variáveis presentes não há transporte oficial e nenhuma chamada ocorre', () => {
  const env = {
    CBS_API_ENABLED: 'true',
    CBS_API_URL: 'https://api.exemplo-oficial.invalid/cbs',
    CBS_API_TOKEN: 'token-de-teste-nao-real',
    CBS_API_AMBIENTE: 'homologacao',
  };
  const estado = avaliarIntegracaoCbs(env);
  assert.equal(estado.status, 'DESABILITADA');
  assert.equal(estado.podeChamar, false);
  assert.equal(estado.transporteImplementado, false);
  assert.deepEqual(estado.credenciaisFaltantes, []);
  assert.match(estado.aviso, /transport(e|e) oficial ainda não foi implementado/);

  let chamadas = 0;
  const transporteEspiao = async () => {
    chamadas += 1;
    throw new Error('transporte não deveria ser chamado');
  };
  const cliente = criarClienteCbsPreparacao(env);
  const resultado = cliente.consultarApuracao('2027-01', transporteEspiao);
  assert.equal(chamadas, 0);
  assert.equal(resultado.ok, true);
  if (resultado.ok) {
    assert.equal(resultado.status, 'CONTRATO_INTERNO_VALIDADO');
    assert.equal(resultado.chamadaRealizada, false);
    assert.equal(resultado.solicitacao.contrato, CONTRATO_INTERNO_CBS);
    assert.equal(resultado.solicitacao.competencia, '2027-01');
    assert.match(resultado.aviso, /não foram implementados nem validados/);
  }

  const semCredencial = criarClienteCbsPreparacao({});
  let chamadasBloqueadas = 0;
  const bloqueado = semCredencial.consultarApuracao('2027-01', async () => {
    chamadasBloqueadas += 1;
  });
  assert.equal(chamadasBloqueadas, 0);
  assert.equal(bloqueado.ok, false);
  if (!bloqueado.ok) {
    assert.equal(bloqueado.status, 'BLOQUEADO POR CREDENCIAL');
    assert.equal(bloqueado.chamadaRealizada, false);
    assert.match(bloqueado.motivo, /Nenhuma chamada foi realizada/);
  }
});

test('CBS: competência e solicitação de rascunho são validadas localmente', () => {
  assert.deepEqual(validarCompetenciaCbs('2027-01'), { competencia: '2027-01', ano: 2027, mes: 1 });
  assert.deepEqual(validarCompetenciaCbs(' 2033-12 '), { competencia: '2033-12', ano: 2033, mes: 12 });
  assert.equal(validarCompetenciaCbs('2027-13'), null);
  assert.equal(validarCompetenciaCbs('2027-00'), null);
  assert.equal(validarCompetenciaCbs('2027-1'), null);
  assert.equal(validarCompetenciaCbs('jan/2027'), null);
  assert.equal(validarCompetenciaCbs(202701), null);
  assert.equal(validarCompetenciaCbs('1999-12'), null);

  const rascunho = montarSolicitacaoApuracaoCbsRascunho('2027-01');
  assert.deepEqual(rascunho, {
    contrato: CONTRATO_INTERNO_CBS,
    competencia: '2027-01',
    observacao: 'campos oficiais pendentes de credenciamento',
  });
  assert.throws(() => montarSolicitacaoApuracaoCbsRascunho('2027-13'), /Competência inválida/);

  const cliente = criarClienteCbsPreparacao({});
  const invalida = cliente.consultarApuracao('13-2027');
  assert.equal(invalida.ok, false);
  if (!invalida.ok) {
    assert.equal(invalida.status, 'VALIDACAO');
    assert.equal(invalida.chamadaRealizada, false);
  }
  assert.equal(ESTAGIO_INTEGRACAO_CBS, 'bloqueado-por-credencial');
});
