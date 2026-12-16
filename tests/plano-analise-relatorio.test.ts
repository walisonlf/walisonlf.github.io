import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CHAVE_PLANO_PREPARACAO,
  VERSAO_PLANO_PREPARACAO,
  etapasPlanoPreparacao,
  estadoPadraoPlano,
  montarMensagemPlano,
  normalizarEstadoPlano,
  parsearPlanoPreparacaoSalvo,
  resumirPlanoPreparacao,
  serializarPlanoPreparacao,
} from '../src/lib/ferramentas/plano-preparacao.ts';
import {
  CHAVE_ANALISADOR_FISCAL,
  LIMITE_BYTES_ANALISE,
  LIMITE_LINHAS_CSV,
  analisarArquivoFiscal,
  parsearResumoAnaliseSalvo,
  resumirAnaliseParaSalvar,
  serializarResumoAnalise,
} from '../src/lib/ferramentas/analisador-fiscal.ts';
import {
  avaliarDiagnostico,
  perguntasDiagnostico,
  type RespostasDiagnosticoCompletas,
} from '../src/lib/ferramentas/diagnostico-guiado.ts';
import {
  FONTES_RELATORIO_EXECUTIVO,
  SECOES_RELATORIO_EXECUTIVO,
  montarRelatorioExecutivo,
  renderizarRelatorioExecutivoHtml,
  temDadosRelatorio,
  type RelatorioExecutivo,
} from '../src/lib/ferramentas/relatorio-executivo.ts';
import { renderizarOrigemDaInformacao } from '../src/lib/ferramentas/diagnostico-relatorio.ts';

const CHAVE_44 = '3'.repeat(44);

const XML_NFE_OK = `<?xml version="1.0" encoding="UTF-8"?>
<nfeProc><NFe><infNFe Id="NFe${CHAVE_44}" versao="4.00">
<ide><nNF>1234</nNF></ide>
<emit><xNome>Empresa Exemplo LTDA</xNome></emit>
<det nItem="1"><prod><NCM>84713012</NCM><CFOP>5102</CFOP></prod>
<imposto><ICMS><CST>00</CST></ICMS><IBSCBS><CST>000</CST><cClassTrib>000001</cClassTrib></IBSCBS></imposto></det>
<total><ICMSTot><vNF>1000.00</vNF></ICMSTot></total>
</infNFe></NFe></nfeProc>`;

const XML_NFE_INCOMPLETO = `<?xml version="1.0"?>
<nfeProc><NFe><infNFe><ide><nNF>987</nNF></ide></infNFe></NFe></nfeProc>`;

const XML_NFE_ITEM_RUIM = `<nfeProc><NFe><infNFe Id="NFe123"><ide><nNF>55</nNF></ide>
<det nItem="1"><prod><NCM>123</NCM><CFOP>51</CFOP></prod><imposto><ICMS><orig>0</orig></ICMS></imposto></det>
<det nItem="2"><prod><NCM>84713012</NCM><CFOP>5102</CFOP></prod><imposto><ICMS><CST>00</CST></ICMS><IBSCBS><cClassTrib>000001</cClassTrib></IBSCBS></imposto></det>
</infNFe></NFe></nfeProc>`;

const XML_NFSE_OK = `<CompNfse><NFSe><infNFSe><nNFSe>77</nNFSe>
<prest><xNome>Prestador Exemplo</xNome></prest>
<Serv><vServ>250.00</vServ></Serv>
</infNFSe></NFSe></CompNfse>`;

const XML_NFSE_INCOMPLETO = '<CompNfse><NFSe><infNFSe><nNFSe>88</nNFSe></infNFSe></NFSe></CompNfse>';

test('plano de preparação: dez etapas consistentes com fontes oficiais e ferramentas internas', () => {
  assert.equal(etapasPlanoPreparacao.length, 10);
  const ids = new Set(etapasPlanoPreparacao.map((etapa) => etapa.id));
  assert.equal(ids.size, 10);
  assert.deepEqual(
    etapasPlanoPreparacao.map((etapa) => etapa.numero),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  );
  for (const etapa of etapasPlanoPreparacao) {
    assert.ok(etapa.titulo.length > 10);
    assert.ok(etapa.objetivo.length > 20);
    assert.ok(etapa.porQue.length > 20);
    assert.ok(etapa.acoes.length >= 3);
    assert.ok(etapa.evidencias.length >= 2);
    assert.ok(etapa.orientacao.length > 20);
    assert.match(etapa.ferramenta.href, /^\/[a-z0-9-]+/);
    assert.match(etapa.fonte.url, /^https:\/\//);
    assert.ok(etapa.fonte.nome.length > 5);
  }
  assert.equal(CHAVE_PLANO_PREPARACAO, 'wlf-plano-preparacao-v1');
  assert.equal(VERSAO_PLANO_PREPARACAO, 1);
});

test('plano de preparação: estado padrão, progresso e próxima pendência', () => {
  const padrao = estadoPadraoPlano();
  assert.equal(Object.keys(padrao).length, 10);
  assert.ok(Object.values(padrao).every((valor) => valor === 'nao_iniciado'));
  const resumoVazio = resumirPlanoPreparacao(padrao);
  assert.equal(resumoVazio.concluidas, 0);
  assert.equal(resumoVazio.emAndamento, 0);
  assert.equal(resumoVazio.naoIniciadas, 10);
  assert.equal(resumoVazio.percentual, 0);
  assert.equal(resumoVazio.statusGeral, 'nao_iniciado');
  assert.equal(resumoVazio.proximaEtapa?.numero, 1);

  const status = estadoPadraoPlano();
  for (const etapa of etapasPlanoPreparacao.slice(0, 5)) status[etapa.id] = 'concluido';
  status[etapasPlanoPreparacao[5]!.id] = 'em_andamento';
  const resumoMetade = resumirPlanoPreparacao(status);
  assert.equal(resumoMetade.concluidas, 5);
  assert.equal(resumoMetade.emAndamento, 1);
  assert.equal(resumoMetade.naoIniciadas, 4);
  assert.equal(resumoMetade.percentual, 50);
  assert.equal(resumoMetade.statusGeral, 'em_andamento');
  assert.equal(resumoMetade.proximaEtapa?.numero, 6);

  for (const etapa of etapasPlanoPreparacao) status[etapa.id] = 'concluido';
  const resumoCompleto = resumirPlanoPreparacao(status);
  assert.equal(resumoCompleto.percentual, 100);
  assert.equal(resumoCompleto.statusGeral, 'concluido');
  assert.equal(resumoCompleto.proximaEtapa, null);
  assert.match(montarMensagemPlano(resumoCompleto), /Todas as etapas/);
  assert.match(montarMensagemPlano(resumoMetade), /5 de 10 etapas/);
  assert.match(montarMensagemPlano(resumoMetade), /Próxima etapa pendente/);
});

test('plano de preparação: serialização e leitura resistem a dados inválidos', () => {
  const geradoEm = '2026-12-16T12:00:00.000Z';
  const status = estadoPadraoPlano();
  status[etapasPlanoPreparacao[0]!.id] = 'concluido';
  const texto = serializarPlanoPreparacao({ ...status, extra: 'concluido', desconhecida: 'x' }, geradoEm);
  const salvo = parsearPlanoPreparacaoSalvo(texto);
  assert.ok(salvo);
  assert.equal(salvo.status[etapasPlanoPreparacao[0]!.id], 'concluido');
  assert.equal(salvo.atualizadoEm, geradoEm);
  assert.equal('extra' in salvo.status, false);

  assert.equal(parsearPlanoPreparacaoSalvo(null), null);
  assert.equal(parsearPlanoPreparacaoSalvo('não é json'), null);
  assert.equal(parsearPlanoPreparacaoSalvo(JSON.stringify({ versao: 2, status: {}, atualizadoEm: geradoEm })), null);
  assert.equal(parsearPlanoPreparacaoSalvo(JSON.stringify({ versao: 1, status: {}, atualizadoEm: 'data ruim' })), null);
  assert.throws(() => serializarPlanoPreparacao(status, 'data ruim'));

  const normalizado = normalizarEstadoPlano({ gobernanca: 'concluido', governanca: 'invalido', escopo: 'concluido' });
  assert.equal(normalizado.governanca, 'nao_iniciado');
  assert.equal(normalizado.escopo, 'concluido');
  assert.equal(Object.keys(normalizado).length, 10);
});

test('analisador fiscal: NF-e bem formada não gera achados de atenção', () => {
  const resultado = analisarArquivoFiscal('nota.xml', XML_NFE_OK);
  assert.equal(resultado.tipo, 'xml-nfe');
  assert.equal(resultado.itensAnalisados, 1);
  assert.equal(resultado.resumo.chave, CHAVE_44);
  assert.equal(resultado.resumo.numero, '1234');
  assert.equal(resultado.resumo.emitente, 'Empresa Exemplo LTDA');
  assert.equal(resultado.resumo.valorTotal, '1000.00');
  const naoInformativos = resultado.achados.filter((achado) => achado.severidade !== 'info');
  assert.deepEqual(naoInformativos, []);
  assert.ok(resultado.achados.some((achado) => achado.codigo === 'GRUPO_IBSCBS_LOCALIZADO'));
  assert.ok(resultado.avisos.some((aviso) => /não foi alterado/.test(aviso)));
});

test('analisador fiscal: NF-e incompleta e itens inválidos geram achados ordenados por severidade', () => {
  const semItens = analisarArquivoFiscal('incompleta.xml', XML_NFE_INCOMPLETO);
  const codigosSemItens = semItens.achados.map((achado) => achado.codigo);
  assert.ok(codigosSemItens.includes('CHAVE_ACESSO_AUSENTE_OU_INVALIDA'));
  assert.ok(codigosSemItens.includes('SEM_ITENS'));
  const achadoSemItens = semItens.achados.find((achado) => achado.codigo === 'SEM_ITENS');
  assert.equal(achadoSemItens?.severidade, 'alta');

  const ruim = analisarArquivoFiscal('itens.xml', XML_NFE_ITEM_RUIM);
  assert.equal(ruim.itensAnalisados, 2);
  const codigos = ruim.achados.map((achado) => achado.codigo);
  assert.ok(codigos.includes('CHAVE_ACESSO_AUSENTE_OU_INVALIDA'));
  assert.ok(codigos.includes('NCM_AUSENTE_OU_INVALIDO'));
  assert.ok(codigos.includes('CFOP_AUSENTE_OU_INVALIDO'));
  assert.ok(codigos.includes('CST_AUSENTE'));
  assert.ok(codigos.includes('CCLASSTRIB_NAO_LOCALIZADO'));
  assert.ok(codigos.includes('GRUPO_IBSCBS_LOCALIZADO'));

  const ncm = ruim.achados.find((achado) => achado.codigo === 'NCM_AUSENTE_OU_INVALIDO');
  assert.equal(ncm?.severidade, 'alta');
  assert.match(ncm?.evidencia ?? '', /1 de 2 itens/);
  assert.match(ncm?.evidencia ?? '', /item 1/);
  assert.equal(ruim.achados[0]?.severidade, 'alta');
  const ordem = { alta: 0, media: 1, baixa: 2, info: 3 } as const;
  const ordenadas = ruim.achados.map((achado) => ordem[achado.severidade]);
  assert.deepEqual(ordenadas, [...ordenadas].sort((a, b) => a - b));
});

test('analisador fiscal: NFS-e reconhecida e NFS-e sem emitente/valor', () => {
  const ok = analisarArquivoFiscal('servico.xml', XML_NFSE_OK);
  assert.equal(ok.tipo, 'xml-nfse');
  assert.equal(ok.resumo.numero, '77');
  assert.equal(ok.resumo.emitente, 'Prestador Exemplo');
  assert.equal(ok.resumo.valorTotal, '250.00');
  assert.ok(ok.achados.some((achado) => achado.codigo === 'XML_NFSE_RECONHECIDO'));

  const incompleta = analisarArquivoFiscal('servico-incompleto.xml', XML_NFSE_INCOMPLETO);
  const codigos = incompleta.achados.map((achado) => achado.codigo);
  assert.ok(codigos.includes('EMITENTE_NAO_LOCALIZADO'));
  assert.ok(codigos.includes('VALOR_NAO_LOCALIZADO'));
});

test('analisador fiscal: segurança recusa DOCTYPE/ENTITY, arquivo grande, vazio e formato desconhecido', () => {
  const doctype = analisarArquivoFiscal(
    'malicioso.xml',
    '<!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><NFe><infNFe>&xxe;</infNFe></NFe>',
  );
  assert.equal(doctype.tipo, 'desconhecido');
  assert.equal(doctype.achados[0]?.codigo, 'XML_NAO_SUPORTADO');
  assert.equal(doctype.achados[0]?.severidade, 'alta');
  assert.equal(doctype.resumo.emitente, undefined);

  const grande = analisarArquivoFiscal('grande.xml', '<NFe/>', LIMITE_BYTES_ANALISE + 1);
  assert.equal(grande.achados[0]?.codigo, 'ARQUIVO_MUITO_GRANDE');
  assert.equal(grande.achados[0]?.severidade, 'alta');
  assert.equal(grande.itensAnalisados, 0);

  const vazio = analisarArquivoFiscal('vazio.xml', '   \n  ');
  assert.equal(vazio.achados[0]?.codigo, 'ARQUIVO_VAZIO');

  const xmlDesconhecido = analisarArquivoFiscal('pagina.xml', '<html><body>teste</body></html>');
  assert.equal(xmlDesconhecido.achados[0]?.codigo, 'XML_NAO_RECONHECIDO');

  const texto = analisarArquivoFiscal('nota.txt', 'conteúdo sem estrutura');
  assert.equal(texto.achados[0]?.codigo, 'ARQUIVO_NAO_RECONHECIDO');

  const comCaminho = analisarArquivoFiscal('C:\\pasta\\sub\\nota fiscal.xml', XML_NFE_OK);
  assert.equal(comCaminho.nomeArquivo, 'nota fiscal.xml');
});

test('analisador fiscal: CSV reconhece cabeçalhos, valida formatos e limita linhas', () => {
  const bom = analisarArquivoFiscal(
    'cadastro.csv',
    'descricao;ncm;cClassTrib;cst;cfop;preco\nProduto A;84713012;000001;00;5102;100.00\nProduto B;84713012;000002;00;5102;200.00',
  );
  assert.equal(bom.tipo, 'csv');
  assert.equal(bom.itensAnalisados, 2);
  assert.equal(bom.resumo.linhas, 2);
  assert.deepEqual(bom.achados, []);
  assert.ok(bom.resumo.colunasReconhecidas?.includes('ncm'));

  const ruim = analisarArquivoFiscal(
    'clientes-confidencial.csv',
    'descricao,ncm,cClassTrib,cst,cfop\nNome Sensível,123,abc,,510\nOutro,84713012,000001,00,5102',
  );
  const codigos = ruim.achados.map((achado) => achado.codigo);
  assert.ok(codigos.includes('CSV_NCM_AUSENTE_OU_INVALIDO'));
  assert.ok(codigos.includes('CSV_CCLASSTRIB_AUSENTE'));
  assert.ok(codigos.includes('CSV_CST_AUSENTE'));
  assert.ok(codigos.includes('CSV_CFOP_INVALIDO'));
  const ncm = ruim.achados.find((achado) => achado.codigo === 'CSV_NCM_AUSENTE_OU_INVALIDO');
  assert.equal(ncm?.severidade, 'alta');
  assert.match(ncm?.evidencia ?? '', /linha 2/);

  const semColunasFiscais = analisarArquivoFiscal('lista.csv', 'descricao;preco\nProduto;10');
  assert.equal(semColunasFiscais.tipo, 'desconhecido');
  assert.equal(semColunasFiscais.achados[0]?.codigo, 'CSV_NAO_RECONHECIDO');

  const soCabecalho = analisarArquivoFiscal('vazio.csv', 'descricao;ncm;cClassTrib;cst;cfop');
  assert.equal(soCabecalho.achados[0]?.codigo, 'CSV_SEM_LINHAS');

  const linhas = Array.from({ length: LIMITE_LINHAS_CSV + 2 }, (_, i) => `Produto ${i};84713012;000001;00;5102`);
  const grande = analisarArquivoFiscal('grande.csv', 'descricao;ncm;cClassTrib;cst;cfop\n' + linhas.join('\n'));
  assert.equal(grande.itensAnalisados, LIMITE_LINHAS_CSV);
  assert.equal(grande.resumo.linhas, LIMITE_LINHAS_CSV + 2);
  assert.ok(grande.achados.some((achado) => achado.codigo === 'CSV_LIMITE_LINHAS'));
  assert.ok(grande.avisos.some((aviso) => aviso.includes('5002')));
});

test('analisador fiscal: resumo salvo guarda apenas agregados, sem nomes ou conteúdo', () => {
  const nota = analisarArquivoFiscal('nota-confidencial.xml', XML_NFE_ITEM_RUIM);
  const csv = analisarArquivoFiscal('clientes-confidencial.csv', 'descricao;ncm;cClassTrib;cst;cfop\nNome Sensível,123,abc,,510');
  const geradoEm = '2026-12-16T15:00:00.000Z';
  const resumo = resumirAnaliseParaSalvar([nota, csv], geradoEm);
  assert.equal(resumo.arquivos, 2);
  assert.equal(resumo.achados, nota.achados.length + csv.achados.length);
  assert.equal(resumo.altos, 2);
  assert.ok(resumo.codigos.includes('NCM_AUSENTE_OU_INVALIDO'));
  assert.ok(resumo.codigos.includes('CSV_NCM_AUSENTE_OU_INVALIDO'));
  assert.ok(!resumo.codigos.includes('GRUPO_IBSCBS_LOCALIZADO'));

  const serializado = serializarResumoAnalise(resumo);
  assert.ok(!serializado.includes('nota-confidencial'));
  assert.ok(!serializado.includes('clientes-confidencial'));
  assert.ok(!serializado.includes('Nome Sensível'));
  assert.ok(!serializado.includes('Empresa Exemplo'));
  assert.ok(!serializado.includes(CHAVE_44));

  const lido = parsearResumoAnaliseSalvo(serializado);
  assert.deepEqual(lido, resumo);
  assert.equal(parsearResumoAnaliseSalvo(null), null);
  assert.equal(parsearResumoAnaliseSalvo('{quebrado'), null);
  assert.equal(parsearResumoAnaliseSalvo(JSON.stringify({ ...resumo, versao: 2 })), null);
  assert.equal(parsearResumoAnaliseSalvo(JSON.stringify({ ...resumo, arquivos: -1 })), null);
  assert.equal(parsearResumoAnaliseSalvo(JSON.stringify({ ...resumo, geradoEm: 'x' })), null);

  const sanitizado = parsearResumoAnaliseSalvo(
    JSON.stringify({ ...resumo, codigos: ['codigo minusculo', '<script>', 'CODIGO_VALIDO', 'CODIGO_VALIDO'] }),
  );
  assert.deepEqual(sanitizado?.codigos, ['CODIGO_VALIDO']);
  assert.equal(CHAVE_ANALISADOR_FISCAL, 'wlf-analisador-fiscal-v1');
});

function respostasDe(valor: number): RespostasDiagnosticoCompletas {
  return Object.fromEntries(perguntasDiagnostico.map((pergunta) => [pergunta.id, valor])) as RespostasDiagnosticoCompletas;
}

test('relatório executivo: 11 seções, origem da informação e coerência dos dados parciais', () => {
  assert.equal(SECOES_RELATORIO_EXECUTIVO.length, 11);
  assert.deepEqual(
    SECOES_RELATORIO_EXECUTIVO.map((secao) => secao.numero),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  );

  const geradoEm = '2026-12-16T18:00:00.000Z';
  const diagnostico = avaliarDiagnostico(respostasDe(2), geradoEm);
  const plano = {
    status: { governanca: 'concluido', escopo: 'em_andamento' },
    atualizadoEm: geradoEm,
  };
  const analise = resumirAnaliseParaSalvar([analisarArquivoFiscal('nota.xml', XML_NFE_ITEM_RUIM)], geradoEm);

  assert.equal(temDadosRelatorio({}), false);
  assert.equal(temDadosRelatorio({ diagnostico }), true);

  const relatorio = montarRelatorioExecutivo({ diagnostico, plano, analise, geradoEm });
  assert.equal(relatorio.secoes.length, 11);
  assert.equal(relatorio.revisaoTecnica, '2026-12-16');
  assert.match(relatorio.responsavel, /Walison Leopoldino Ferreira/);
  assert.match(relatorio.aviso, /Não é auditoria/);
  assert.match(relatorio.mensagemWhatsApp, /Diagnóstico guiado/);
  assert.match(relatorio.mensagemWhatsApp, /Plano de preparação/);
  assert.match(relatorio.mensagemWhatsApp, /Análise local/);
  assert.deepEqual(
    relatorio.secoes.map((secao) => secao.id),
    SECOES_RELATORIO_EXECUTIVO.map((secao) => secao.id),
  );

  const texto = JSON.stringify(relatorio.secoes);
  assert.match(texto, /Informação fornecida/);
  assert.match(texto, /Leitura por regras determinísticas/);
  assert.match(texto, /Inferência educativa/);
  assert.match(texto, /validação humana/i);
  assert.match(texto, /1 de 10 etapas concluídas/);
  assert.match(texto, /Próxima pendência/);
  assert.match(texto, /nomes e conteúdos dos arquivos não foram armazenados/);
  assert.ok(!texto.includes('nota.xml'));
  assert.ok(!texto.includes('Empresa Exemplo'));

  for (const fonte of FONTES_RELATORIO_EXECUTIVO) {
    assert.match(fonte.url, /^https:\/\//);
    assert.ok(fonte.nome.length > 5);
  }

  const html = renderizarRelatorioExecutivoHtml(relatorio);
  assert.match(html, /class="relatorio-exec"/);
  assert.equal((html.match(/class="guia-secao relatorio-exec__secao"/g) ?? []).length, 11);
  assert.match(html, /WLF Soluções Fiscais/);
  assert.match(html, /validação humana/i);

  const vazio = montarRelatorioExecutivo({ geradoEm });
  assert.equal(vazio.secoes.length, 11);
  assert.match(JSON.stringify(vazio.secoes), /Nenhum dado local foi selecionado/);

  const origem = renderizarOrigemDaInformacao(diagnostico);
  assert.match(origem, /Informação fornecida/);
  assert.match(origem, /Leitura por regras/);
  assert.match(origem, /Inferência educativa/);
  assert.match(origem, /Validação humana/);
  assert.match(origem, /não foram auditadas/);
});

test('relatório executivo: renderização escapa HTML', () => {
  const base = montarRelatorioExecutivo({ geradoEm: '2026-12-16T18:00:00.000Z' });
  const manipulado: RelatorioExecutivo = {
    ...base,
    secoes: [
      {
        numero: 1,
        id: 'teste',
        titulo: '<script>alert(1)</script>',
        blocos: [
          {
            titulo: 'Bloco <b>x</b>',
            paragrafos: ['Texto & "aspas" <img src=x onerror=alert(1)>'],
            itens: ['Item <script>'],
          },
        ],
      },
    ],
  };
  const html = renderizarRelatorioExecutivoHtml(manipulado);
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('<img'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('Texto &amp; &quot;aspas&quot;'));
});
