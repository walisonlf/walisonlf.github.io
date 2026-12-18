import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analisarXmlNFe } from '../src/lib/assistente/xml-analise.ts';
import { auditarCadastroCsv } from '../src/lib/assistente/cadastro.ts';
import type { TipoAchado } from '../src/lib/assistente/tipos.ts';

const XML_NFE = readFileSync(new URL('./fixtures/nfe-tecnica-55.xml', import.meta.url), 'utf8');
const TIPOS: TipoAchado[] = [
  'erro-estrutural',
  'codigo-inexistente',
  'codigo-fora-de-contexto',
  'divergencia-relacionamento',
  'risco',
  'analise-complementar',
];

test('XML: todo achado tem tipoAchado classificado e o cenário técnico separa risco de análise complementar', () => {
  const analise = analisarXmlNFe(XML_NFE);
  assert.ok(analise.achados.length > 0);
  for (const achado of analise.achados) {
    assert.ok(TIPOS.includes(achado.tipoAchado), achado.id + ': ' + achado.tipoAchado);
    assert.ok(achado.motivo.length > 0);
  }
  assert.equal(analise.achados.some((achado) => achado.tipoAchado === 'codigo-fora-de-contexto'), false);
  assert.equal(analise.achados.some((achado) => achado.tipoAchado === 'codigo-inexistente'), false);
  assert.ok(analise.achados.some((achado) => achado.tipoAchado === 'risco'), 'DIFAL/alerta devem ser risco');
});

test('XML: CFOP 5102 em operação interestadual MG→SP gera código fora de contexto, não erro de formato', () => {
  const xml = XML_NFE.replace('<CFOP>6102</CFOP>', '<CFOP>5102</CFOP>');
  const analise = analisarXmlNFe(xml);
  const contextual = analise.achados.filter((achado) => achado.tipoAchado === 'codigo-fora-de-contexto');
  assert.equal(contextual.length, 1);
  assert.equal(contextual[0]?.valor, '5102');
  assert.equal(contextual[0]?.campo, 'grupo 1 · CFOP');
  assert.match(contextual[0]?.motivo ?? '', /interna.*MG → SP/);
  assert.equal(analise.achados.some((achado) => achado.tipoAchado === 'erro-estrutural' && achado.campo?.includes('CFOP')), false);
});

test('XML: CFOP malformado é erro estrutural; NCM inexistente e CST/cClassTrib divergentes têm tipo próprio', () => {
  const cfopInvalido = analisarXmlNFe(XML_NFE.replace('<CFOP>6102</CFOP>', '<CFOP>612</CFOP>'));
  const erroCfop = cfopInvalido.achados.find((achado) => achado.campo === 'grupo 1 · CFOP');
  assert.equal(erroCfop?.tipoAchado, 'erro-estrutural');

  const ncmInexistente = analisarXmlNFe(XML_NFE.replace('<NCM>10063021</NCM>', '<NCM>99999999</NCM>'));
  const erroNcm = ncmInexistente.achados.find((achado) => achado.campo === 'grupo 1 · NCM');
  assert.equal(erroNcm?.tipoAchado, 'codigo-inexistente');
  assert.match(erroNcm?.motivo ?? '', /não consta da tabela oficial/);

  const relacao = analisarXmlNFe(XML_NFE.replace('<CST>000</CST><cClassTrib>000001</cClassTrib>', '<CST>010</CST><cClassTrib>000001</cClassTrib>'));
  const erroRelacao = relacao.achados.find((achado) => achado.campo === 'grupo 1 · CST de IBS/CBS × cClassTrib');
  assert.equal(erroRelacao?.tipoAchado, 'divergencia-relacionamento');
  assert.match(erroRelacao?.motivo ?? '', /vinculado ao CST 000/);

  const classeInexistente = analisarXmlNFe(XML_NFE.replace('<cClassTrib>000001</cClassTrib>', '<cClassTrib>999999</cClassTrib>'));
  const erroClasse = classeInexistente.achados.find((achado) => achado.campo === 'grupo 1 · cClassTrib');
  assert.equal(erroClasse?.tipoAchado, 'codigo-inexistente');
});

test('XML: CEST fora do formato de 7 dígitos é erro estrutural', () => {
  const xml = XML_NFE.replace('<NCM>10063021</NCM><CFOP>6102</CFOP>', '<NCM>10063021</NCM><CEST>123</CEST><CFOP>6102</CFOP>');
  const analise = analisarXmlNFe(xml);
  const cest = analise.achados.find((achado) => achado.campo === 'grupo 1 · CEST');
  assert.equal(cest?.tipoAchado, 'erro-estrutural');
  assert.equal(cest?.valor, '123');

  const cestValido = analisarXmlNFe(XML_NFE.replace('<NCM>10063021</NCM><CFOP>6102</CFOP>', '<NCM>10063021</NCM><CEST>1234567</CEST><CFOP>6102</CFOP>'));
  assert.equal(cestValido.achados.some((achado) => achado.campo === 'grupo 1 · CEST'), false);
});

const CABECALHO = 'codigo;descricao;ncm;cest;cfop;tipooperacao;uforigem;ufdestino;cst;cstibscbs;cclasstrib;unidade;preco';
function csv(...linhas: string[]): string {
  return [CABECALHO, ...linhas].join('\n');
}

test('CSV: CFOP e contexto (tipo de operação e UFs) diferenciam código fora de contexto de erro estrutural', () => {
  const valido = auditarCadastroCsv(csv(
    'P001;Arroz;10063021;1234567;5102;saida;SP;SP;00;000;000001;UN;10.00',
    'P002;Feijão;10063021;1234567;6102;saida;MG;SP;00;000;000001;UN;20.00',
  ));
  assert.deepEqual(valido.achados, []);

  const fora = auditarCadastroCsv(csv('P001;Arroz;10063021;1234567;5102;saida;MG;SP;00;000;000001;UN;10.00'));
  assert.equal(fora.achados.length, 1);
  assert.equal(fora.achados[0]?.tipoAchado, 'codigo-fora-de-contexto');
  assert.equal(fora.achados[0]?.valor, '5102');
  assert.match(fora.achados[0]?.motivo ?? '', /interna.*MG → SP/);
  assert.equal(fora.achados[0]?.campo, 'linha 2 · CFOP');

  const tipoDivergente = auditarCadastroCsv(csv('P001;Arroz;10063021;;6102;entrada;MG;SP;00;000;000001;UN;10.00'));
  assert.equal(tipoDivergente.achados.length, 1);
  assert.equal(tipoDivergente.achados[0]?.tipoAchado, 'codigo-fora-de-contexto');
  assert.match(tipoDivergente.achados[0]?.motivo ?? '', /indica saída.*entrada/);

  const externo = auditarCadastroCsv(csv('P001;Arroz;10063021;;7102;saida;SP;SP;00;000;000001;UN;10.00'));
  assert.equal(externo.achados.length, 1);
  assert.match(externo.achados[0]?.motivo ?? '', /exterior.*destino informado é SP/);

  const formato = auditarCadastroCsv(csv('P001;Arroz;10063021;;510;saida;SP;SP;00;000;000001;UN;10.00'));
  assert.equal(formato.achados.length, 1);
  assert.equal(formato.achados[0]?.tipoAchado, 'erro-estrutural');
  assert.match(formato.achados[0]?.motivo ?? '', /4 dígitos/);

  const tipoInvalido = auditarCadastroCsv(csv('P001;Arroz;10063021;;5102;devolucao;SP;SP;00;000;000001;UN;10.00'));
  assert.ok(tipoInvalido.achados.some((achado) => achado.categoria === 'Cadastro · tipo de operação' && achado.tipoAchado === 'erro-estrutural'));
});

test('CSV: CEST, NCM, CST/cClassTrib e duplicidade mantêm tipos de achado distintos', () => {
  const cest = auditarCadastroCsv(csv('P001;Arroz;10063021;12345;6102;saida;MG;SP;00;000;000001;UN;10.00'));
  assert.equal(cest.achados.length, 1);
  assert.equal(cest.achados[0]?.categoria, 'Cadastro · CEST');
  assert.equal(cest.achados[0]?.tipoAchado, 'erro-estrutural');
  assert.match(cest.achados[0]?.motivo ?? '', /7 dígitos/);

  const ncmInexistente = auditarCadastroCsv(csv('P001;Arroz;99999999;;6102;saida;MG;SP;00;000;000001;UN;10.00'));
  assert.equal(ncmInexistente.achados.length, 1);
  assert.equal(ncmInexistente.achados[0]?.campo, 'linha 2 · NCM');
  assert.equal(ncmInexistente.achados[0]?.tipoAchado, 'codigo-inexistente');

  const relacao = auditarCadastroCsv(csv('P001;Arroz;10063021;;6102;saida;MG;SP;00;010;000001;UN;10.00'));
  assert.equal(relacao.achados.length, 1);
  assert.equal(relacao.achados[0]?.tipoAchado, 'divergencia-relacionamento');
  assert.match(relacao.achados[0]?.motivo ?? '', /vinculado ao CST 000/);

  const duplicado = auditarCadastroCsv(csv(
    'P001;Arroz;10063021;;6102;saida;MG;SP;00;000;000001;UN;10.00',
    'P001;Arroz;10063021;;6102;saida;MG;SP;00;000;000001;UN;10.00',
  ));
  assert.equal(duplicado.achados.length, 1);
  assert.equal(duplicado.achados[0]?.tipoAchado, 'divergencia-relacionamento');
  assert.equal(duplicado.achados[0]?.categoria, 'Cadastro · duplicidade');
});

test('CSV: exemplo da massa técnica sem achados mantém limitações sobre CFOP/CEST', () => {
  const csvBasico = [
    'codigo;descricao;ncm;cfop;cst;unidade;preco',
    'P001;Arroz;10063021;5102;00;UN;10.00',
  ].join('\n');
  const auditoria = auditarCadastroCsv(csvBasico);
  assert.deepEqual(auditoria.achados, []);
  const textoLimites = auditoria.limitacoes.join(' ');
  assert.match(textoLimites, /CFOP.*formato/);
  assert.match(textoLimites, /CEST.*formato/);
  assert.match(textoLimites, /não confirma a classificação correta/);
});
