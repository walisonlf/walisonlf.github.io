import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALGORITMO_HASH_TABELAS,
  FONTES_OFICIAIS_PENDENTES,
  REGISTRO_TABELAS_OFICIAIS,
  conteudoHashClassificacao,
  conteudoHashNcm,
  conteudoHashCreditoPresumido,
  hashClassificacaoCalculado,
  hashCreditoPresumidoCalculado,
  hashIntegridade,
  hashNcmCalculado,
  verificarIntegridadeTabelas,
} from '../src/lib/assistente/registro-tabelas.ts';
import {
  FONTES_TABELAS_OFICIAIS,
  consultarCClassTribOficial,
  consultarCstIbsCbsOficial,
  consultarNcmOficial,
  consultarCreditoPresumidoOficial,
  normalizarCodigoFiscal,
  resumoClassificacaoOficial,
  resumoNcmOficial,
  resumoCreditoPresumidoOficial,
  versaoClassificacaoOficial,
  verificarIntegridadeTabelasOficiais,
} from '../src/lib/assistente/tabelas-oficiais.ts';
import { CLASSIFICACAO_TRIBUTARIA_OFICIAL, CST_IBSCBS, CCLASS_TRIB } from '../src/data/tabelas/classificacao-tributaria-oficial.ts';
import { NCM_CODIGOS_BRUTO, NCM_OFICIAL } from '../src/data/tabelas/ncm-oficial.ts';
import { CREDITO_PRESUMIDO_IBSCBS, CREDITO_PRESUMIDO_OFICIAL } from '../src/data/tabelas/credito-presumido-oficial.ts';

test('Tabelas oficiais: NCM, classificação e cCredPres passam na verificação de integridade', () => {
  const integridade = verificarIntegridadeTabelas();
  assert.equal(integridade.ok, true);
  assert.equal(integridade.itens.length, 3);
  for (const item of integridade.itens) {
    assert.equal(item.ok, true, item.id + ': ' + item.erros.join(' | '));
    assert.deepEqual(item.erros, []);
    assert.match(item.hashRegistrado, /^[0-9a-f]{64}$/);
    assert.equal(item.hashRegistrado, item.hashCalculado);
  }
  const ncm = integridade.itens.find((item) => item.id === 'ncm-siscomex');
  assert.equal(ncm?.totalEncontrado, 10516);
  assert.equal(ncm?.totalEncontrado, NCM_OFICIAL.totalCodigos);
  const classificacao = integridade.itens.find((item) => item.id === 'classificacao-tributaria-rt');
  assert.equal(classificacao?.totalEncontrado, 191);
  const credito = integridade.itens.find((item) => item.id === 'credito-presumido-ibscbs');
  assert.equal(credito?.totalEncontrado, 13);
  assert.equal(CREDITO_PRESUMIDO_IBSCBS.length, CREDITO_PRESUMIDO_OFICIAL.totalCodigos);
  assert.equal(credito?.hashRegistrado, CREDITO_PRESUMIDO_OFICIAL.hashConteudo);
  assert.equal(CST_IBSCBS.length, 18);
  assert.equal(CCLASS_TRIB.length, 173);
  assert.ok(verificarIntegridadeTabelasOficiais().ok);
});

test('Tabelas oficiais: hash é determinístico, muda com o conteúdo e está documentado', () => {
  assert.equal(hashIntegridade('abc'), hashIntegridade('abc'));
  assert.notEqual(hashIntegridade('abc'), hashIntegridade('abd'));
  assert.equal(hashIntegridade(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(hashIntegridade('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(hashNcmCalculado(), hashIntegridade(conteudoHashNcm()));
  assert.equal(hashClassificacaoCalculado(), hashIntegridade(conteudoHashClassificacao()));
  assert.equal(hashCreditoPresumidoCalculado(), hashIntegridade(conteudoHashCreditoPresumido()));
  assert.match(ALGORITMO_HASH_TABELAS, /SHA-256/);
  assert.match(ALGORITMO_HASH_TABELAS, /não é assinatura digital/);
  const codigos = conteudoHashNcm().split('\n');
  assert.equal(codigos.length, 10516);
  assert.equal(new Set(codigos).size, codigos.length);
  assert.ok(codigos.every((codigo) => /^\d{8}$/.test(codigo)));
  assert.ok(codigos.every((codigo, indice) => indice === 0 || (codigos[indice - 1] ?? '') < codigo));
  assert.ok(NCM_CODIGOS_BRUTO.length > 50000);
});

test('Tabelas oficiais: consulta NCM valida formato, existência e normalização', () => {
  assert.deepEqual(consultarNcmOficial('10063021'), { codigo: '10063021', valido: true });
  assert.deepEqual(consultarNcmOficial('1006.30.21'), { codigo: '10063021', valido: true });
  assert.deepEqual(consultarNcmOficial('99999999'), { codigo: '99999999', valido: false });
  assert.deepEqual(consultarNcmOficial('123'), { codigo: '123', valido: false });
  assert.equal(normalizarCodigoFiscal('000.001'), '000001');
  assert.match(resumoNcmOficial(), /10516/);
  assert.match(resumoNcmOficial(), /Resolução Gecex/);
  assert.match(resumoNcmOficial(), /18\/12\/2026/);
  assert.match(NCM_OFICIAL.fonteNome, /Siscomex/);
});

test('Tabelas oficiais: CST, cClassTrib e vínculo oficial são consultados na versão IT 2025.002 v1.71', () => {
  const cst000 = consultarCstIbsCbsOficial('000');
  assert.equal(cst000?.codigo, '000');
  assert.match(cst000?.descricao ?? '', /Tributação integral/);
  assert.equal(consultarCstIbsCbsOficial('999'), null);

  const classe = consultarCClassTribOficial('000001');
  assert.equal(classe?.codigo, '000001');
  assert.equal(classe?.cst, '000');
  assert.match(classe?.nome ?? '', /integralmente/);
  assert.equal(consultarCClassTribOficial('999999'), null);
  assert.equal(consultarCClassTribOficial('00001'), null);

  const cstMap = new Set(CST_IBSCBS.map(([codigo]) => codigo));
  for (const [codigo, cst, nome] of CCLASS_TRIB) {
    assert.match(codigo, /^\d{6}$/);
    assert.ok(cstMap.has(cst), codigo + ' → CST inexistente ' + cst);
    assert.ok(codigo.startsWith(cst), codigo + ' deveria iniciar com ' + cst);
    assert.ok(nome.trim().length > 0);
  }
  assert.match(versaoClassificacaoOficial(), /^IT 2025\.002 v/);
  assert.match(resumoClassificacaoOficial(), /18 CST/);
  assert.match(resumoClassificacaoOficial(), /173/);
  assert.match(resumoClassificacaoOficial(), /IT 2025\.002 v1\.71/);
  assert.equal(CLASSIFICACAO_TRIBUTARIA_OFICIAL.publicadoEm, '2026-10-30');
});

test('Tabelas oficiais: consulta cCredPres retorna indicadores e vigências sem presumir direito ao crédito', () => {
  const codigo4 = consultarCreditoPresumidoOficial('4');
  assert.ok(codigo4);
  assert.match(codigo4.descricao, /bens móveis usados/i);
  assert.equal(codigo4.apropriaDfe, true);
  assert.equal(codigo4.apropriaEvento, true);
  assert.equal(codigo4.deduzCreditoPresumido, true);
  assert.equal(codigo4.documentos.nfe, true);
  assert.equal(codigo4.documentos.nfce, true);
  assert.equal(codigo4.ibs.aplicavel, true);
  assert.equal(codigo4.ibs.inicioVigencia, '2027-01-01');
  assert.equal(codigo4.cbs.inicioVigencia, '2027-01-01');
  assert.equal(consultarCreditoPresumidoOficial('999'), null);
  assert.equal(CREDITO_PRESUMIDO_IBSCBS.length, 13);
  assert.match(resumoCreditoPresumidoOficial(), /13 códigos cCredPres/);

  const codigo8 = consultarCreditoPresumidoOficial('8');
  assert.equal(codigo8?.ibs.aplicavel, true);
  assert.equal(codigo8?.ibs.inicioVigencia, null, 'mantém explícito que a fonte não informou o início');
  assert.equal(codigo8?.cbs.aplicavel, false);
});

test('Registro central: metadados completos, fontes oficiais e histórico', () => {
  const ids = new Set<string>();
  for (const item of REGISTRO_TABELAS_OFICIAIS) {
    assert.equal(ids.has(item.id), false);
    ids.add(item.id);
    assert.ok(item.nome.length > 0);
    assert.ok(item.orgao.length > 0);
    assert.match(item.url, /^https:\/\//);
    assert.ok(item.versao.length > 0);
    assert.ok(item.ato.length > 0);
    if (item.publicadoEm !== null) assert.match(item.publicadoEm, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(item.atualizadoEm ?? '', /^\d{4}-\d{2}-\d{2}$/);
    assert.match(item.consultadoEm, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(item.vigencia.length > 0);
    assert.ok(['vigente', 'parcial', 'desatualizada', 'bloqueada'].includes(item.status));
    assert.ok(item.totalRegistros > 0);
    assert.ok(item.unidade.length > 0);
    assert.match(item.hashRegistrado, /^[0-9a-f]{64}$/);
    assert.equal(item.algoritmoHash, ALGORITMO_HASH_TABELAS);
    assert.ok(item.metodoColeta.length > 0);
    assert.ok(item.evidencia.length > 0);
    assert.ok(item.historico.length >= 1);
    assert.equal(item.historico.at(-1)?.hash, item.hashRegistrado);
    assert.ok(item.limitacoes.length >= 1);
  }
  const ncm = REGISTRO_TABELAS_OFICIAIS.find((item) => item.id === 'ncm-siscomex');
  assert.equal(ncm?.totalRegistros, NCM_OFICIAL.totalCodigos);
  assert.equal(ncm?.ato, NCM_OFICIAL.ato);
  assert.equal(ncm?.versao, NCM_OFICIAL.vigenciaTexto);
  const cls = REGISTRO_TABELAS_OFICIAIS.find((item) => item.id === 'classificacao-tributaria-rt');
  assert.equal(cls?.versao, CLASSIFICACAO_TRIBUTARIA_OFICIAL.versao);
  assert.equal(cls?.publicadoEm, CLASSIFICACAO_TRIBUTARIA_OFICIAL.publicadoEm);
  assert.equal(cls?.totalRegistros, 191);
  const cred = REGISTRO_TABELAS_OFICIAIS.find((item) => item.id === 'credito-presumido-ibscbs');
  assert.equal(cred?.totalRegistros, 13);
  assert.equal(cred?.versao, CREDITO_PRESUMIDO_OFICIAL.versao);
  assert.equal(cred?.hashRegistrado, hashCreditoPresumidoCalculado());

  assert.ok(FONTES_OFICIAIS_PENDENTES.length >= 3);
  const pendentes = new Set(FONTES_OFICIAIS_PENDENTES.map((item) => item.id));
  for (const id of ['cfop', 'sped', 'sped-contribuicoes', 'nfse', 'nfse-anexo-c-indop-ibscbs']) assert.ok(pendentes.has(id), id);
  const cfop = FONTES_OFICIAIS_PENDENTES.find((item) => item.id === 'cfop');
  assert.equal(cfop?.url, 'https://www.nfe.fazenda.gov.br/portal/exibirArquivo.aspx?conteudo=74KmX8poGpM%3D');
  assert.match(cfop?.motivo ?? '', /indExclBSCBS/);
  assert.match(cfop?.usoAtual ?? '', /Ainda não verifica existência oficial/);
  assert.equal(pendentes.has('credito-presumido-ibscbs-ccredpres'), false, 'cCredPres agora está integrada no snapshot local');
  const spedContrib = FONTES_OFICIAIS_PENDENTES.find((fonte) => fonte.id === 'sped-contribuicoes');
  assert.match(spedContrib?.url ?? '', /gov\.br\/receitafederal/);
  assert.match(spedContrib?.motivo ?? '', /PGE EFD-Contribuições versão 6\.2\.1/);
  assert.match(spedContrib?.usoAtual ?? '', /não reproduz|sem.*certificação/i);
  const anexoIndop = FONTES_OFICIAIS_PENDENTES.find((fonte) => fonte.id === 'nfse-anexo-c-indop-ibscbs');
  assert.match(anexoIndop?.url ?? '', /anexo-c-indop-ibscbs-snnfse-v1\.01\.xlsx$/);
  assert.match(anexoIndop?.motivo ?? '', /é usado como regra automática pela WLF/);
  for (const fonte of FONTES_OFICIAIS_PENDENTES) {
    assert.match(fonte.url, /^https?:\/\//);
    assert.ok(fonte.motivo.length > 20);
    assert.match(fonte.verificadoEm, /^\d{4}-\d{2}-\d{2}$/);
  }
});

test('Fontes das tabelas oficiais carregam versão, datas de consulta, método, evidência e hash', () => {
  for (const fonte of Object.values(FONTES_TABELAS_OFICIAIS)) {
    assert.equal(fonte.externo, true);
    assert.equal(fonte.status, 'vigente');
    assert.match(fonte.url, /^https:\/\//);
    assert.ok(fonte.versao);
    assert.match(fonte.dataConsulta ?? '', /^\d{4}-\d{2}-\d{2}$/);
    if (fonte.dataPublicacao !== undefined) assert.match(fonte.dataPublicacao, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(fonte.dataAtualizacao ?? '', /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(fonte.metodoColeta && fonte.metodoColeta.length > 20);
    assert.ok(fonte.evidencia && fonte.evidencia.length > 20);
    assert.match(fonte.hashConteudo ?? '', /^[0-9a-f]{64}$/);
  }
  assert.equal(FONTES_TABELAS_OFICIAIS.ncm.hashConteudo, hashNcmCalculado());
  assert.equal(FONTES_TABELAS_OFICIAIS.classificacao.hashConteudo, hashClassificacaoCalculado());
  assert.equal(FONTES_TABELAS_OFICIAIS.creditoPresumido.hashConteudo, hashCreditoPresumidoCalculado());
});
