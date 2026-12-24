import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  LIMITE_ITENS_NFE,
  LIMITE_XML_NFE_CARACTERES,
  extrairResumoNFe,
} from '../src/lib/nfe-xml.ts';

const XML_NFE = readFileSync(new URL('./fixtures/nfe-tecnica-55.xml', import.meta.url), 'utf8');

test('NF-e XML: extrai e agrupa dados tributários sem transportar identificadores', () => {
  const documento = extrairResumoNFe(XML_NFE);

  assert.equal(documento.tipo, 'NFE_XML');
  assert.equal(documento.modelo, '55');
  assert.equal(documento.emissao, '2026-12-17');
  assert.equal(documento.tipoOperacao, 'saida');
  assert.equal(documento.ufOrigem, 'MG');
  assert.equal(documento.ufDestino, 'SP');
  assert.equal(documento.regimeEmitente, '3');
  assert.equal(documento.quantidadeItens, 2);
  assert.equal(documento.gruposTributarios.length, 1);
  assert.equal(documento.gruposTributarios[0]?.quantidadeItens, 2);
  assert.equal(documento.gruposTributarios[0]?.ncm, '10063021');
  assert.equal(documento.gruposTributarios[0]?.cfop, '6102');
  assert.equal(documento.gruposTributarios[0]?.cstIcms, '00');
  assert.equal(documento.gruposTributarios[0]?.cstIbsCbs, '000');
  assert.equal(documento.gruposTributarios[0]?.cClassTrib, '000001');
  assert.equal(documento.gruposTributarios[0]?.valorProdutos, 150);
  assert.equal(documento.gruposTributarios[0]?.valorIcms, 27);
  assert.equal(documento.gruposTributarios[0]?.valorCbs, 1.35);
  assert.equal(documento.totais.valorProdutos, 150);
  assert.equal(documento.totais.valorDocumento, 157.5);
  assert.equal(documento.gruposTributariosOmitidos, 0);
  assert.ok(documento.alertas.some((alerta) => /leitura estrutural/i.test(alerta)));

  const serializado = JSON.stringify(documento);
  for (const dadoQueNaoDeveSair of [
    '00000000000000',
    '11111111111111',
    'EMITENTE HOMOLOGACAO',
    'DESTINATARIO HOMOLOGACAO',
    'HOM-001',
    'ARROZ SEMIBRANQUEADO',
    '31261200000000000000550010000001231000001234',
    'enderEmit',
    'enderDest',
  ]) {
    assert.equal(serializado.includes(dadoQueNaoDeveSair), false, 'identificador ou dado original foi incluído: ' + dadoQueNaoDeveSair);
  }
});

test('NF-e XML: avisa quando o total de produtos diverge da soma dos itens', () => {
  const xmlComDiferenca = XML_NFE.replace('<vProd>150.00</vProd>', '<vProd>151.00</vProd>');
  const documento = extrairResumoNFe(xmlComDiferenca);
  assert.ok(documento.alertas.some((alerta) => /difere do total de produtos/i.test(alerta)));
});

test('NF-e XML: rejeita XML malformado, DTD/ENTITY, NFC-e e conteúdo acima do limite', () => {
  assert.throws(() => extrairResumoNFe('<NFe><infNFe><ide></NFe>'), /XML bem-formado/i);
  assert.throws(
    () => extrairResumoNFe('<!DOCTYPE foo [<!ENTITY x "bar">]><NFe></NFe>'),
    /DTD\/ENTITY/i,
  );
  assert.throws(
    () => extrairResumoNFe(XML_NFE.replace('<mod>55</mod>', '<mod>65</mod>')),
    /NFC-e modelo 65/i,
  );
  assert.throws(
    () => extrairResumoNFe('x'.repeat(LIMITE_XML_NFE_CARACTERES + 1)),
    /1 MB/i,
  );
});

test('NF-e XML: rejeita conteúdo XML que não contém uma NF-e modelo 55 completa', () => {
  assert.throws(() => extrairResumoNFe('<root><mensagem>sem documento fiscal</mensagem></root>'), /não contém o grupo infNFe/i);
  const xmlSemItens = XML_NFE.replace(/<det nItem="1">[\s\S]*?<\/det>[\s\S]*?<det nItem="2">[\s\S]*?<\/det>/, '');
  assert.throws(() => extrairResumoNFe(xmlSemItens), /está incompleta/i);
});

test('NF-e XML: rejeita mais itens (det) que o teto do leiaute', () => {
  const item = '<det nItem="1"><prod><NCM>10063021</NCM></prod></det>';
  const xml = '<nfeProc><NFe><infNFe>' + item.repeat(LIMITE_ITENS_NFE + 1) + '</infNFe></NFe></nfeProc>';
  assert.throws(() => extrairResumoNFe(xml), /limite de 990 itens/);
});
