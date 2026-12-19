import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  argumentos,
  escreverAtomico,
  hashIntegridade,
  hojeIso,
  restaurarArquivo,
} from '../scripts/tabelas/comum.mjs';
import {
  compararNcm,
  extrairNcmDoJsonSiscomex,
  gerarArquivoNcm,
  lerArquivoNcm,
  prepararAtualizacaoNcm,
} from '../scripts/tabelas/ncm-core.mjs';
import {
  compararClassificacao,
  extrairArrayDadosOriginais,
  extrairClassificacaoHtml,
  gerarArquivoClassificacao,
  hashClassificacaoDados,
  prepararAtualizacaoClassificacao,
} from '../scripts/tabelas/classificacao-core.mjs';
import { FONTES_MONITORADAS, avaliarRespostaFonte, fonteMonitorada } from '../scripts/tabelas/fontes-core.mjs';
import { verificarIntegridadeTabelasOficiais } from '../src/lib/assistente/tabelas-oficiais.ts';

const ARQ_NCM = path.resolve('src/data/tabelas/ncm-oficial.ts');
const ARQ_CLASSIFICACAO = path.resolve('src/data/tabelas/classificacao-tributaria-oficial.ts');

test('Scripts · NCM: extrai códigos folha de 8 dígitos e rejeita fonte inválida', () => {
  const json = {
    Data_Ultima_Atualizacao_NCM: 'Vigente em 01/02/2026',
    Ato: 'Resolução Gecex nº 1/2026',
    Nomenclaturas: [
      { Codigo: '01' },
      { Codigo: '0101' },
      { Codigo: '0101.21.00' },
      { Codigo: '10063021' },
      { Codigo: '9999.99.99', Descricao: 'hierarquia' },
    ],
  };
  const dados = extrairNcmDoJsonSiscomex(json);
  assert.equal(dados.atualizadoEm, '2026-02-01');
  assert.equal(dados.vigenciaTexto, 'Vigente em 01/02/2026');
  assert.equal(dados.ato, 'Resolução Gecex nº 1/2026');
  assert.deepEqual(dados.codigos, ['01012100', '10063021', '99999999']);
  assert.equal(dados.totalCodigos, 3);
  assert.equal(dados.hashConteudo, hashIntegridade('01012100\n10063021\n99999999'));
  assert.match(dados.hashConteudo, /^[0-9a-f]{64}$/);

  assert.throws(() => extrairNcmDoJsonSiscomex({}), /Nomenclaturas/);
  assert.throws(() => extrairNcmDoJsonSiscomex({ Nomenclaturas: [{ Codigo: '01012100' }] }), /Data_Ultima_Atualizacao_NCM/);
  assert.throws(() => extrairNcmDoJsonSiscomex({ Data_Ultima_Atualizacao_NCM: 'Vigente em 01/02/2026', Ato: 'x', Nomenclaturas: [] }), /Nomenclaturas/);
  assert.throws(() => extrairNcmDoJsonSiscomex({ Data_Ultima_Atualizacao_NCM: 'data ruim', Ato: 'x', Nomenclaturas: [{ Codigo: '01012100' }] }), /Data de vigência/);
  assert.throws(() => extrairNcmDoJsonSiscomex({ Data_Ultima_Atualizacao_NCM: 'Vigente em 01/02/2026', Ato: 'x', Nomenclaturas: [{ Codigo: '01' }] }), /Nenhum código/);
  assert.throws(() => extrairNcmDoJsonSiscomex({
    Data_Ultima_Atualizacao_NCM: 'Vigente em 01/02/2026', Ato: 'x',
    Nomenclaturas: [{ Codigo: '01012100' }, { Codigo: '0101.21.00' }],
  }), /duplicados/);
});

test('Scripts · NCM: geração reproduz o arquivo versionado e compara versões', async () => {
  const atualTexto = await fs.readFile(ARQ_NCM, 'utf8');
  const atual = lerArquivoNcm(atualTexto);
  assert.equal(atual.totalCodigos, 10516);
  assert.equal(atual.codigos.length, 10516);
  assert.equal(atual.hashConteudo, hashIntegridade(atual.codigos.join('\n')));
  const gerado = gerarArquivoNcm(atual, {
    consultadoEm: atual.consultadoEm,
    fonteNome: atual.fonteNome,
    fonteUrl: atual.fonteUrl,
  });
  assert.equal(gerado, atualTexto, 'gerador deve reproduzir exatamente o arquivo versionado');

  const novo = { ...atual, codigos: [...atual.codigos, '99999999'], totalCodigos: atual.totalCodigos + 1 };
  const comparacao = compararNcm(atual, novo);
  assert.equal(comparacao.mudou, true);
  assert.deepEqual(comparacao.adicionados, ['99999999']);
  assert.deepEqual(comparacao.removidos, []);
  assert.ok(comparacao.metadadosAlterados.includes('totalCodigos'));

  const jsonIgual = JSON.stringify({
    Data_Ultima_Atualizacao_NCM: atual.vigenciaTexto,
    Ato: atual.ato,
    Nomenclaturas: atual.codigos.map((codigo: string) => ({ Codigo: codigo })),
  });
  const planoIgual = prepararAtualizacaoNcm({
    jsonTexto: jsonIgual,
    arquivoAtualTexto: atualTexto,
    consultadoEm: '2026-12-18',
    fonteNome: atual.fonteNome,
    fonteUrl: atual.fonteUrl,
  });
  assert.equal(planoIgual.mudou, false);
  assert.equal(planoIgual.novoConteudo, atualTexto);

  const jsonNovo = JSON.stringify({
    Data_Ultima_Atualizacao_NCM: 'Vigente em 01/02/2026',
    Ato: 'Resolução Gecex nº 2/2026',
    Nomenclaturas: [...atual.codigos.slice(1).map((codigo: string) => ({ Codigo: codigo })), { Codigo: '99999999' }],
  });
  const planoNovo = prepararAtualizacaoNcm({
    jsonTexto: jsonNovo,
    arquivoAtualTexto: atualTexto,
    consultadoEm: '2026-02-02',
    fonteNome: atual.fonteNome,
    fonteUrl: atual.fonteUrl,
  });
  assert.equal(planoNovo.mudou, true);
  assert.ok(planoNovo.novoConteudo.includes('99999999'));
  assert.ok(planoNovo.novoConteudo.includes('2026-02-02'));
  assert.throws(() => prepararAtualizacaoNcm({
    jsonTexto: '{',
    arquivoAtualTexto: atualTexto,
    consultadoEm: '2026-12-18',
    fonteNome: atual.fonteNome,
    fonteUrl: atual.fonteUrl,
  }), /Validação da fonte NCM falhou/);
});

function htmlClassificacao(grupos: unknown) {
  return '<html><script>var dadosOriginais = ' + JSON.stringify(grupos) + '; // fim\n</script></html>';
}

const GRUPOS_BASE = [
  {
    Cst: '000', NomeCst: 'Tributação integral', DthPublicacao: '2025-05-12T00:00:00',
    ClassificacoesTributarias: [
      { CodClassTrib: '000001', Cst: '000', NomeClassTrib: 'Texto longo', NomeReduzido: 'Integral', DthPublicacao: '2026-10-30T12:00:00' },
      { CodClassTrib: '000002', Cst: '000', NomeClassTrib: 'Outro', NomeReduzido: 'Exploração de via', DthPublicacao: '2026-10-30T12:00:00' },
    ],
  },
  {
    Cst: '010', NomeCst: 'Tributação uniforme', DthPublicacao: '2025-05-12T00:00:00',
    ClassificacoesTributarias: [
      { CodClassTrib: '010001', Cst: '010', NomeClassTrib: 'FGTS', NomeReduzido: 'Operações do FGTS', DthPublicacao: '2026-10-30T12:00:00' },
    ],
  },
];

test('Scripts · Classificação: extrai dadosOriginais do HTML e valida vínculos', () => {
  const html = htmlClassificacao(GRUPOS_BASE);
  const bruto = extrairArrayDadosOriginais(html);
  assert.equal(bruto.length, 2);
  const dados = extrairClassificacaoHtml(html);
  assert.equal(dados.totalCst, 2);
  assert.equal(dados.totalCClassTrib, 3);
  assert.deepEqual(dados.cst, [
    ['000', 'Tributação integral'],
    ['010', 'Tributação uniforme'],
  ]);
  assert.deepEqual(dados.cclass, [
    ['000001', '000', 'Integral'],
    ['000002', '000', 'Exploração de via'],
    ['010001', '010', 'Operações do FGTS'],
  ]);
  assert.equal(dados.maiorAtualizacao, '2026-10-30');

  assert.throws(() => extrairArrayDadosOriginais('<html></html>'), /dadosOriginais/);
  assert.throws(() => extrairArrayDadosOriginais('<script>var dadosOriginais = [{]</script>'), /JSON válido/);
  const cstDuplicado = htmlClassificacao([GRUPOS_BASE[0], GRUPOS_BASE[0]]);
  assert.throws(() => extrairClassificacaoHtml(cstDuplicado), /CST duplicado/);
  const vinculoRuim = JSON.parse(JSON.stringify(GRUPOS_BASE));
  vinculoRuim[0].ClassificacoesTributarias[0].Cst = '010';
  assert.throws(() => extrairClassificacaoHtml(htmlClassificacao(vinculoRuim)), /vinculado a CST divergente/);
  const prefixoRuim = JSON.parse(JSON.stringify(GRUPOS_BASE));
  prefixoRuim[0].ClassificacoesTributarias[0].CodClassTrib = '00001X';
  assert.throws(() => extrairClassificacaoHtml(htmlClassificacao(prefixoRuim)), /6 dígitos/);
  const semNome = JSON.parse(JSON.stringify(GRUPOS_BASE));
  semNome[0].ClassificacoesTributarias[0].NomeReduzido = ' ';
  semNome[0].ClassificacoesTributarias[0].NomeClassTrib = '';
  assert.throws(() => extrairClassificacaoHtml(htmlClassificacao(semNome)), /sem nome/);
});

test('Scripts · Classificação: compara versões e diferença redação de estrutura', () => {
  const atual = extrairClassificacaoHtml(htmlClassificacao(GRUPOS_BASE));
  const nova = extrairClassificacaoHtml(htmlClassificacao(GRUPOS_BASE));
  const igual = compararClassificacao(atual, nova);
  assert.equal(igual.estruturalMudou, false);
  assert.equal(igual.descricoesDiferentes, 0);

  const gruposRedacao = JSON.parse(JSON.stringify(GRUPOS_BASE));
  gruposRedacao[0].ClassificacoesTributarias[0].NomeReduzido = 'Integral (redação nova)';
  const redacao = extrairClassificacaoHtml(htmlClassificacao(gruposRedacao));
  const cmpRedacao = compararClassificacao(atual, redacao);
  assert.equal(cmpRedacao.estruturalMudou, false);
  assert.equal(cmpRedacao.descricoesDiferentes, 1);
  assert.deepEqual(cmpRedacao.descricoesAlteradas, [{
    tipo: 'cClassTrib',
    codigo: '000001',
    de: 'Integral',
    para: 'Integral (redação nova)',
  }]);

  const gruposCstRedacao = JSON.parse(JSON.stringify(GRUPOS_BASE));
  gruposCstRedacao[0].NomeCst = 'CST com redação atualizada';
  const cmpCstRedacao = compararClassificacao(
    atual,
    extrairClassificacaoHtml(htmlClassificacao(gruposCstRedacao)),
  );
  assert.equal(cmpCstRedacao.descricoesDiferentes, 1);
  assert.equal(cmpCstRedacao.descricoesAlteradas[0]?.tipo, 'CST');
  assert.equal(cmpCstRedacao.descricoesAlteradas[0]?.codigo, '000');

  const gruposNovos = JSON.parse(JSON.stringify(GRUPOS_BASE));
  gruposNovos[0].ClassificacoesTributarias.push({ CodClassTrib: '000003', Cst: '000', NomeReduzido: 'Novo código' });
  gruposNovos[0].ClassificacoesTributarias[1].Cst = '000';
  const gruposEstrutura = JSON.parse(JSON.stringify(gruposNovos));
  gruposEstrutura[0].ClassificacoesTributarias = gruposEstrutura[0].ClassificacoesTributarias.filter((item: { CodClassTrib: string }) => item.CodClassTrib !== '000002');
  const estrutura = extrairClassificacaoHtml(htmlClassificacao(gruposEstrutura));
  const cmpEstrutura = compararClassificacao(atual, estrutura);
  assert.equal(cmpEstrutura.estruturalMudou, true);
  assert.deepEqual(cmpEstrutura.adicionados, ['000003']);
  assert.deepEqual(cmpEstrutura.removidos, ['000002']);
});

test('Scripts · Classificação: gera arquivo com metadados e hash e respeita dry-run lógico', async () => {
  const html = htmlClassificacao(GRUPOS_BASE);
  const dados = extrairClassificacaoHtml(html);
  const meta = {
    versao: 'IT 2025.002 v1.71',
    ato: 'Ato Técnico Conjunto nº 10, de 29 de outubro de 2026',
    publicadoEm: '2026-10-30',
    fonteNome: 'Portal DF-e SVRS',
    fonteUrl: 'https://dfe-portal.svrs.rs.gov.br/CFF/ClassificacaoTributaria',
    consultadoEm: '2026-12-18',
  };
  const gerado = gerarArquivoClassificacao(dados, meta);
  assert.equal(gerado.hashConteudo, hashClassificacaoDados(dados));
  assert.match(gerado.conteudo, /IT 2025\.002 v1\.71/);
  assert.match(gerado.conteudo, /hashConteudo: "[0-9a-f]{64}"/);
  assert.match(gerado.conteudo, /\["000001", "000", "Integral"\]/);
  assert.match(gerado.conteudo, /totalCClassTrib: 3/);

  const atualArquivo = await fs.readFile(ARQ_CLASSIFICACAO, 'utf8');
  // Confere que o arquivo real importado continua íntegro e com os metadados esperados.
  assert.match(atualArquivo, /versao: "IT 2025\.002 v1\.71"/);
  assert.ok(verificarIntegridadeTabelasOficiais().ok);

  const planoIgual = prepararAtualizacaoClassificacao({
    html,
    atual: dados,
    metaAtual: meta,
    consultadoEm: '2026-12-18',
  });
  assert.equal(planoIgual.mudou, false);
  assert.equal(planoIgual.novoConteudo, null);

  const gruposNovos = JSON.parse(JSON.stringify(GRUPOS_BASE));
  gruposNovos[0].ClassificacoesTributarias.push({ CodClassTrib: '000003', Cst: '000', NomeReduzido: 'Novo código' });
  const planoNovo = prepararAtualizacaoClassificacao({
    html: htmlClassificacao(gruposNovos),
    atual: dados,
    metaAtual: meta,
    consultadoEm: '2027-01-10',
  });
  assert.equal(planoNovo.mudou, true);
  assert.ok(planoNovo.novoConteudo?.includes('000003'));
  assert.ok(planoNovo.novoConteudo?.includes('2027-01-10'));

  const gruposRedacao = JSON.parse(JSON.stringify(GRUPOS_BASE));
  gruposRedacao[0].ClassificacoesTributarias[0].NomeReduzido = 'Integral (redação nova)';
  const planoSemDescricao = prepararAtualizacaoClassificacao({
    html: htmlClassificacao(gruposRedacao), atual: dados, metaAtual: meta, consultadoEm: '2026-12-18',
  });
  assert.equal(planoSemDescricao.mudou, false);
  const planoComDescricao = prepararAtualizacaoClassificacao({
    html: htmlClassificacao(gruposRedacao), atual: dados, metaAtual: meta, consultadoEm: '2026-12-18', incluirDescricoes: true,
  });
  assert.equal(planoComDescricao.mudou, true);
});

test('Scripts · Fontes: avalia respostas sem rede e mantém monitoramento somente leitura', () => {
  assert.ok(FONTES_MONITORADAS.length >= 5);
  assert.ok(fonteMonitorada('cfop'));
  assert.ok(fonteMonitorada('cfop-ajuste-39-25'));
  assert.ok(fonteMonitorada('nfse-anexo-c-indop-ibscbs'));
  assert.equal(fonteMonitorada('sped')?.accept, 'text/html', 'SPED deve solicitar a página HTML de visualização do PDF, não o binário');
  assert.equal(fonteMonitorada('sped')?.timeoutMs, 60000, 'SPED precisa de janela maior para resposta oficial');
  assert.equal(fonteMonitorada('sped')?.tentativas, 2, 'SPED deve repetir uma vez em falha transitória');
  assert.equal(fonteMonitorada('sped-contribuicoes-pge')?.accept, 'text/html');
  assert.equal(fonteMonitorada('sped-contribuicoes-pge')?.timeoutMs, 40000);
  assert.equal(fonteMonitorada('inexistente'), null);
  const ncm = avaliarRespostaFonte('ncm', {
    status: 200,
    texto: JSON.stringify({
      Data_Ultima_Atualizacao_NCM: 'Vigente em 18/12/2026',
      Nomenclaturas: [{ Codigo: '0101.21.00' }, { Codigo: '01' }],
    }),
    verificadoEm: '2026-12-18',
  });
  assert.equal(ncm.ok, true);
  assert.match(ncm.detalhe, /1 códigos de 8 dígitos/);
  assert.equal(ncm.verificadoEm, '2026-12-18');

  const ncmRuim = avaliarRespostaFonte('ncm', { status: 200, texto: '{"Nomenclaturas":[]}' });
  assert.equal(ncmRuim.ok, false);
  const ncmJsonInvalido = avaliarRespostaFonte('ncm', { status: 200, texto: 'não é json' });
  assert.equal(ncmJsonInvalido.ok, false);
  assert.match(ncmJsonInvalido.detalhe, /JSON inválido/);

  const cfopAtual = avaliarRespostaFonte('cfop', {
    status: 200,
    texto: '<html><h1>CFOP_CVSN_1.6.24</h1><p>Nova redação pelo Ajuste SINIEF 03/24, efeitos a partir de 01.06.24.</p></html>',
    contentType: 'text/html',
  });
  assert.equal(cfopAtual.ok, true);
  const cfopFallbackSefazPB = avaliarRespostaFonte('cfop', {
    status: 200,
    texto: '<html><h1>DECRETO Nº 45.126 DE 31 DE MAIO DE 2024</h1><p>Ajuste SINIEF 03/24</p><p>ANEXO 07 - Código Fiscal de Operações e de Prestações - CFOP</p></html>',
    url: 'https://www.sefaz.pb.gov.br/legislacao/35-decretos-estaduais/59-icms/361-icms-2024/14898-decreto-n-45-126-de-31-de-maio-de-2024',
  });
  assert.equal(cfopFallbackSefazPB.ok, true, 'reprodução oficial da SEFAZ-PB deve ser aceita');
  const cfopFallbackNfe = avaliarRespostaFonte('cfop', {
    status: 200,
    texto: '<html><h1>Diversos</h1><p>Tabela de CFOP - Publicada em 04/09/2026</p></html>',
    url: 'https://www.nfe.fazenda.gov.br/portal/listaConteudo.aspx?tipoConteudo=%2FNJarYc9nus%3D',
  });
  assert.equal(cfopFallbackNfe.ok, true, 'fallback oficial da NF-e deve ser aceito');
  const cfopHistorico = avaliarRespostaFonte('cfop', {
    status: 200,
    texto: '<html><h1>cfop_cvsn_70_vigente</h1><p>CFOP. Revogado pelo Ajuste SINIEF 03/22</p></html>',
  });
  assert.equal(cfopHistorico.ok, false, 'monitor não deve aceitar página histórica revogada como atual');
  const cfopAjuste = avaliarRespostaFonte('cfop-ajuste-39-25', {
    status: 200,
    texto: '<html><h1>AJUSTE SINIEF 39/25</h1><p>CFOP - 7.667</p></html>',
    contentType: 'text/html',
  });
  assert.equal(cfopAjuste.ok, true);
  const cfopAjusteIncorreto = avaliarRespostaFonte('cfop-ajuste-39-25', {
    status: 200,
    texto: '<html><h1>AJUSTE SINIEF 38/25</h1><p>CFOP - 7.667</p></html>',
  });
  assert.equal(cfopAjusteIncorreto.ok, false);
  const cfopAjusteSefazPB = avaliarRespostaFonte('cfop-ajuste-39-25', {
    status: 200,
    texto: '<html><h1>DECRETO Nº 47.809 DE 29 DE JANEIRO DE 2026</h1><p>CFOP - 7.667 do Anexo 07 (Ajuste SINIEF 39/25)</p><p>Efeitos a partir de 1º de fevereiro de 2026.</p></html>',
    url: 'https://www.sefaz.pb.gov.br/legislacao/397-decretos-estaduais/icms/icms-2026/17247-decreto-n-47-809-de-29-de-janeiro-de-2026',
  });
  assert.equal(cfopAjusteSefazPB.ok, true, 'decreto oficial da SEFAZ-PB deve ser aceito como alternativa');

  const spedAtual = avaliarRespostaFonte('sped', {
    status: 200,
    texto: '<html><h1>Guia Prático EFD ICMS IPI versão 3.2.5</h1><p>Publicado em 11/12/2026</p></html>',
    contentType: 'text/html',
  });
  assert.equal(spedAtual.ok, true);
  assert.match(spedAtual.detalhe, /marcador/);
  const spedAntigo = avaliarRespostaFonte('sped', {
    status: 200,
    texto: '<html><h1>Guia Prático EFD ICMS IPI versão 3.2.4</h1><p>Publicado em 10/09/2026</p></html>',
  });
  assert.equal(spedAntigo.ok, false, 'monitor não deve aceitar guia antigo como se fosse 3.2.5');
  const efdContribAtual = avaliarRespostaFonte('sped-contribuicoes-pge', {
    status: 200,
    texto: '<html><h1>EFD-Contribui&ccedil;&otilde;es</h1><p>Programa EFD-C</p><p>Vers&atilde;o 6.2.1</p><p>Atualizado em 16/12/2026 15h48</p></html>',
    contentType: 'text/html',
  });
  assert.equal(efdContribAtual.ok, true);
  const efdContribPgeAntigo = avaliarRespostaFonte('sped-contribuicoes-pge', {
    status: 200,
    texto: '<html><h1>EFD-Contribui&ccedil;&otilde;es</h1><p>Programa EFD-C</p><p>Vers&atilde;o 6.2.0</p><p>Atualizado em 10/12/2026</p></html>',
    contentType: 'text/html',
  });
  assert.equal(efdContribPgeAntigo.ok, false, 'monitor deve exigir a versão mais recente publicada do PGE');
  const nfseAtual = avaliarRespostaFonte('nfse', {
    status: 200,
    texto: '<html><h1>Documentação Atual (Produção)</h1><p>Ambientes v1.01 e v1.02: NT004+NT007 e NT009</p></html>',
    contentType: 'text/html',
  });
  assert.equal(nfseAtual.ok, true);
  const nfseSemNT009 = avaliarRespostaFonte('nfse', {
    status: 200,
    texto: '<html><h1>Documentação Atual (Produção)</h1><p>Ambientes v1.01 e v1.02</p></html>',
  });
  assert.equal(nfseSemNT009.ok, false, 'monitor exige confirmação explícita do leiaute 1.02/NT009');
  const nfseAnexo = avaliarRespostaFonte('nfse-anexo-c-indop-ibscbs', {
    status: 200,
    texto: '<html><h1>anexo-c-indop-ibscbs-snnfse-v1.01.xlsx</h1><p>Publicado em 14/08/2026</p><p>Modificado em 25/11/2026</p></html>',
    contentType: 'text/html',
  });
  assert.equal(nfseAnexo.ok, true);
  const nfseAnexoAntigo = avaliarRespostaFonte('nfse-anexo-c-indop-ibscbs', {
    status: 200,
    texto: '<html><h1>Anexo antigo sem versão</h1><p>Modificado em 25/11/2026</p></html>',
  });
  assert.equal(nfseAnexoAntigo.ok, false, 'monitor não aceita anexo sem identificação da versão oficial');
  const nfseSemVersoes = avaliarRespostaFonte('nfse', {
    status: 200,
    texto: '<html><h1>Documentação técnica antiga</h1><p>NFS-e</p></html>',
  });
  assert.equal(nfseSemVersoes.ok, false);
  const erro500 = avaliarRespostaFonte('nfse', { status: 500, texto: 'erro' });
  assert.equal(erro500.ok, false);
  assert.match(erro500.detalhe, /HTTP/);
  const vazio = avaliarRespostaFonte('sped', { status: 200, texto: '   ' });
  assert.equal(vazio.ok, false);
  const classificacao = avaliarRespostaFonte('classificacao', {
    status: 200, texto: '<script>var dadosOriginais = [{"Cst":"000"}]</script>',
  });
  assert.equal(classificacao.ok, true);
  assert.match(classificacao.detalhe, /dadosOriginais/);
  assert.throws(() => avaliarRespostaFonte('desconhecida', { status: 200, texto: 'x' }), /não monitorada/);
});

test('Scripts · Utilidades: argumentos, data, escrita atômica e restauração', async () => {
  assert.deepEqual(argumentos(['--apply', '--fonte', 'cfop', '--versao=1.0', '--dry-run']), {
    apply: true, fonte: 'cfop', versao: '1.0', 'dry-run': true,
  });
  assert.match(hojeIso(new Date('2026-12-18T23:59:00Z')), /^2026-12-18$/);

  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'wlf-tabelas-'));
  const arquivo = path.join(dir, 'tabela.ts');
  try {
    await escreverAtomico(arquivo, 'versao 1');
    assert.equal(await fs.readFile(arquivo, 'utf8'), 'versao 1');
    await escreverAtomico(arquivo, 'versao 2');
    assert.equal(await fs.readFile(arquivo, 'utf8'), 'versao 2');
    await restaurarArquivo(arquivo, 'versao 1');
    assert.equal(await fs.readFile(arquivo, 'utf8'), 'versao 1');
    const restos = (await fs.readdir(dir)).filter((nome) => nome.includes('.tmp-'));
    assert.deepEqual(restos, []);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
