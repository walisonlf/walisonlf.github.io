import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { montarBaseAssistente } from '../src/lib/assistente-base.ts';
import { buscarNaBase } from '../src/lib/assistente-fiscal.ts';
import { atividades, trilhas } from '../src/lib/assistente/atividades.ts';
import { classificarIntencao, intencaoDaAtividade } from '../src/lib/assistente/intencao.ts';
import { validarColeta } from '../src/lib/assistente/coleta.ts';
import { executarAnalise } from '../src/lib/assistente/motor.ts';
import { analisarXmlNFe } from '../src/lib/assistente/xml-analise.ts';
import {
  LIMITE_CSV_CARACTERES,
  LIMITE_LINHAS_CADASTRO,
  auditarCadastroCsv,
} from '../src/lib/assistente/cadastro.ts';
import {
  PREMISSAS_CALCULO,
  calcularSplitComMemoria,
  compararCenariosMargem,
  compararMargens,
  validarEntradasMargem,
  validarEntradasSplit,
} from '../src/lib/assistente/calculos.ts';
import { calcularMargem } from '../src/lib/ferramentas/simulador-margem.ts';
import { calcularSplit } from '../src/lib/ferramentas/split-payment.ts';
import { itensReforma } from '../src/lib/ferramentas/checklist-reforma.ts';
import {
  TOTAL_ITENS_REFORMA,
  compararCenariosReforma,
  diagnosticarMaturidade,
  marcosTransicao,
} from '../src/lib/assistente/reforma.ts';
import { consultarObrigacoes } from '../src/lib/assistente/obrigacoes.ts';
import { CRITERIOS_RISCO, nivelPorSeveridade, resumoRiscos } from '../src/lib/assistente/riscos.ts';
import {
  htmlRelatorio,
  limparTextoRelatorio,
  montarRelatorio,
  relatorioDaResposta,
} from '../src/lib/assistente/relatorio.ts';
import {
  LIMITE_HISTORICO_WORKSPACE,
  atualizarDados,
  avancar,
  criarWorkspace,
  limparWorkspace,
  marcarRelatorio,
  marcarVerificado,
  podeAvancar,
  registrarResposta,
  selecionarAtividade,
  voltar,
} from '../src/lib/assistente/workspace.ts';
import type { IntencaoId } from '../src/lib/assistente/tipos.ts';

/**
 * 20 cenários fiscais da plataforma do Assistente Fiscal WLF.
 * As massas de teste são sintéticas, sem PII, e usam códigos fiscais oficiais reais;
 * os testes são puros: sem rede, storage ou DOM.
 * Cada cenário registra nos comentários a entrada, o resultado esperado e a
 * fonte/fórmula correspondente no código.
 */

const XML_NFE = readFileSync(new URL('./fixtures/nfe-tecnica-55.xml', import.meta.url), 'utf8');
const PAGINA_ASSISTENTE = readFileSync(new URL('../src/pages/ferramentas/assistente-fiscal.astro', import.meta.url), 'utf8');
const SCRIPT_ASSISTENTE = readFileSync(new URL('../src/scripts/assistente-fiscal.ts', import.meta.url), 'utf8');
const base = montarBaseAssistente();

function normalizarMoeda(texto: string): string {
  return texto.replace(/\u00a0/g, ' ');
}

const OPERACAO_INTERESTADUAL = {
  regime: 'presumido',
  ufOrigem: 'mg',
  ufDestino: 'sp',
  tipoOperacao: 'venda-mercadoria',
  descricao: 'Venda de mercadoria para revenda com ICMS-ST',
  finalidade: 'revenda',
  ncm: '10063021',
  documento: 'nfe',
  valor: '10000',
  temSt: 'sim',
  temCredito: 'nao-sei',
};

function respostasReformaCompletas(): Record<string, string> {
  const dados: Record<string, string> = {};
  itensReforma.forEach((item, indice) => {
    dados[item.id] = indice < 8 ? 'pronto' : indice < 16 ? 'parcial' : indice < 22 ? 'pendente' : 'nao-sei';
  });
  return dados;
}

test('Segurança · IA opcional com consentimento separado e envio mínimo', () => {
  assert.match(PAGINA_ASSISTENTE, /data-assistente-ia-endpoint/);
  assert.match(PAGINA_ASSISTENTE, /data-assistente-ia-consentimento/);
  assert.match(PAGINA_ASSISTENTE, /data-assistente-ia-gerar/);
  assert.match(PAGINA_ASSISTENTE, /somente minha pergunta atual e até quatro trechos públicos selecionados da base WLF/i);
  assert.match(PAGINA_ASSISTENTE, /não autorizo envio de arquivos, histórico, dados do workspace ou informações de clientes/i);
  assert.match(PAGINA_ASSISTENTE, /uma única geração/i);
  assert.match(SCRIPT_ASSISTENTE, /iaConsentimento\?\.checked/);
  assert.match(SCRIPT_ASSISTENTE, /iaEndpoint/);
  assert.match(SCRIPT_ASSISTENTE, /data-assistente-ia-gerar/);
  assert.doesNotMatch(SCRIPT_ASSISTENTE, /historicoConversa|contextoDoTurno/);

  const inicioPesquisa = PAGINA_ASSISTENTE.indexOf('data-assistente-pesquisa-consentimento');
  assert.notEqual(inicioPesquisa, -1, 'Consentimento da pesquisa pública não encontrado.');
  const trechoPesquisa = PAGINA_ASSISTENTE.slice(inicioPesquisa - 180, inicioPesquisa + 620);
  assert.match(trechoPesquisa, /type="checkbox"/);
  assert.equal(trechoPesquisa.includes('checked'), false, 'A pesquisa externa não pode vir pré-autorizada.');
  assert.match(trechoPesquisa, /somente o texto desta pergunta/i);
  assert.ok(SCRIPT_ASSISTENTE.includes('body: JSON.stringify({ consentimento: true, consulta })'));
  assert.ok(SCRIPT_ASSISTENTE.includes('pesquisaConsentimento?.checked'));
});

test('Pesquisa Tributária · pergunta primeiro e avançado recolhido', () => {
  const pergunta = PAGINA_ASSISTENTE.indexOf('Sua pergunta');
  const resultado = PAGINA_ASSISTENTE.indexOf('data-assistente-resultado');
  const ia = PAGINA_ASSISTENTE.indexOf('data-assistente-ia-consentimento');
  const avancado = PAGINA_ASSISTENTE.indexOf('Opções avançadas');
  const atividades = PAGINA_ASSISTENTE.indexOf('data-assistente-atividade');
  assert.ok(pergunta > -1 && pergunta < resultado, 'A pergunta deve vir antes do resultado.');
  assert.ok(resultado < ia, 'A autorização de IA deve ficar depois do resultado.');
  assert.ok(avancado > -1 && avancado < atividades, 'As atividades devem ficar dentro de Opções avançadas.');
  assert.match(PAGINA_ASSISTENTE, /Como funciona a privacidade/);
  assert.match(PAGINA_ASSISTENTE, /data-assistente-xml/);
  assert.match(PAGINA_ASSISTENTE, /data-assistente-sped/);
});

test('Pesquisa Tributária · permite guardar referências públicas no dossiê local', () => {
  assert.match(PAGINA_ASSISTENTE, /data-assistente-dossie-status/);
  assert.match(SCRIPT_ASSISTENTE, /adicionarFonteDossie/);
  assert.match(SCRIPT_ASSISTENTE, /Adicionar ao dossiê/);
  assert.match(SCRIPT_ASSISTENTE, /categoria: 'base-wlf'/);
  assert.match(SCRIPT_ASSISTENTE, /categoria: 'externa'/);
  assert.match(SCRIPT_ASSISTENTE, /Consultado em/);
  assert.match(SCRIPT_ASSISTENTE, /consultadoEmIso/);
  assert.match(SCRIPT_ASSISTENTE, /data da consulta, não da publicação/);
});

test('Pesquisa Tributária · amplia resultados e filtra referências por natureza', () => {
  for (const tipo of ['todas', 'legislacao', 'regulamentacao', 'guia', 'glossario', 'radar', 'outros']) {
    assert.ok(PAGINA_ASSISTENTE.includes('data-assistente-resultado-filtro="' + tipo + '"'), 'Filtro ausente: ' + tipo);
  }
  assert.match(SCRIPT_ASSISTENTE, /buscarNaBase\(perguntaLimpa, base, \{ limite: 6 \}\)/);
  assert.match(SCRIPT_ASSISTENTE, /function aplicarFiltroResultados\(filtro: string\)/);
  assert.match(SCRIPT_ASSISTENTE, /data-assistente-resultado-tipo/);
});

test('Cenário 01 · Intenção: classifica as 11 categorias e mantém 14 atividades em 3 trilhas', () => {
  // Massa técnica: frases curtas de dúvidas fiscais.
  // Esperado: 11 intenções distintas classificadas e 14 atividades em 3 trilhas.
  // Fonte/fórmula: src/lib/assistente/intencao.ts e atividades.ts (regras determinísticas por termos).
  const casos: Array<[string, IntencaoId]> = [
    ['O que é o IBS?', 'consulta-conceitual'],
    ['O que diz a LC 214/2025 sobre créditos?', 'interpretacao-normativa'],
    ['Como analisar uma venda interestadual de mercadoria para revenda?', 'analise-operacao'],
    ['Preciso conferir o CFOP e o CST de um XML de NF-e', 'analise-documento'],
    ['Como calcular a margem com split payment?', 'calculo-tributario'],
    ['Quero comparar cenários de preço e margem', 'comparacao-cenarios'],
    ['Quais riscos existem no meu cadastro fiscal?', 'diagnostico-risco'],
    ['Como fica a transição da Reforma Tributária em 2027?', 'reforma-tributaria'],
    ['Quais os prazos e obrigações da NFS-e?', 'obrigacao-acessoria'],
    ['Como auditar NCM, CST e cClassTrib do cadastro?', 'auditoria-cadastro'],
    ['Onde encontro a legislação oficial sobre IBS?', 'pesquisa-legislacao'],
  ];
  for (const [frase, esperada] of casos) {
    const resultado = classificarIntencao(frase);
    assert.equal(resultado.intencao, esperada, frase);
    assert.ok(resultado.confianca >= 0.35 && resultado.confianca <= 0.95, frase);
    assert.ok(resultado.justificativa.length > 0, frase);
    assert.ok(resultado.termos.length > 0, frase);
  }
  assert.equal(classificarIntencao('texto sem sinal fiscal', 'cenarios').intencao, 'comparacao-cenarios');
  assert.equal(classificarIntencao('texto sem sinal fiscal', 'xml').intencao, 'analise-documento');
  assert.equal(intencaoDaAtividade('reforma'), 'reforma-tributaria');
  assert.equal(atividades.length, 14);
  assert.equal(new Set(atividades.map((item) => item.id)).size, 14);
  assert.equal(trilhas.length, 3);
  for (const atividade of atividades) {
    assert.ok(atividade.titulo.length > 3, atividade.id);
    assert.ok(atividade.descricao.length > 10, atividade.id);
    assert.ok(atividade.icone.length > 0, atividade.id);
    assert.ok(atividade.exemplo.length > 10, atividade.id);
    assert.ok(trilhas.some((trilha) => trilha.id === atividade.trilha), atividade.id);
  }
});

test('Cenário 02 · Coleta: valida campos, normaliza UF/NCM/valor e mantém pendência sem suposição', () => {
  // Massa técnica: operação com regime informado e demais campos ausentes; depois operação completa.
  // Esperado: 4 campos obrigatórios ausentes; UF/NCM/valor normalizados; dados incompletos viram pendência.
  // Fonte/fórmula: src/lib/assistente/coleta.ts (camposPorAtividade e validarColeta) e motor.ts (fail-closed).
  const parcial = validarColeta('operacao', { regime: 'presumido' });
  assert.equal(parcial.ok, false);
  assert.deepEqual(parcial.ausentes, [
    'UF de origem',
    'UF de destino',
    'Tipo de operação',
    'Descreva a operação ou a dúvida',
  ]);
  assert.deepEqual(parcial.erros, []);
  assert.deepEqual(parcial.alertasPii, []);

  const completa = validarColeta('operacao', {
    ...OPERACAO_INTERESTADUAL,
    ufOrigem: 'mg',
    ufDestino: 'sp',
    ncm: '10.063.021',
    valor: '10.000,00',
  });
  assert.equal(completa.ok, true);
  assert.equal(completa.dados.ufOrigem, 'MG');
  assert.equal(completa.dados.ufDestino, 'SP');
  assert.equal(completa.dados.ncm, '10063021');
  assert.equal(completa.dados.valor, 10000);

  const ufInvalida = validarColeta('operacao', {
    regime: 'presumido',
    ufOrigem: 'Minas',
    ufDestino: 'SP',
    tipoOperacao: 'venda-mercadoria',
    descricao: 'Operação com UF inválida',
  });
  assert.equal(ufInvalida.ok, false);
  assert.match(ufInvalida.erros[0] ?? '', /sigla de UF válida/i);

  const percentualInvalido = validarColeta('cenarios', {
    valorVenda: '1000',
    custo: '600',
    percentualAtual: '10',
    percentualHipotetico: '120',
  });
  assert.equal(percentualInvalido.ok, false);
  assert.match(percentualInvalido.erros[0] ?? '', /entre 0% e 100%/i);

  const operacaoPendente = executarAnalise({ atividade: 'operacao', dados: { regime: 'presumido' }, base });
  assert.equal(operacaoPendente.pendente, true);
  assert.equal(operacaoPendente.calculos.length, 0);
  assert.equal(operacaoPendente.relatorio, undefined);
  assert.ok(operacaoPendente.secoes.some((secao) => secao.id === 'pendentes'));
  assert.ok(operacaoPendente.informacoesPendentes.some((item) => item.includes('Preencher: UF de origem')));
  assert.ok(operacaoPendente.achados.every((achado) => achado.nivelRisco === 'informacao-insuficiente'));

  const xmlSemArquivo = executarAnalise({ atividade: 'xml', dados: {}, base });
  assert.equal(xmlSemArquivo.pendente, true);
  assert.ok(xmlSemArquivo.informacoesPendentes.includes('Arquivo XML não selecionado.'));
  assert.deepEqual(xmlSemArquivo.secoes.map((secao) => secao.id), ['pendentes', 'orientacao']);
});

test('Cenário 03 · Coleta: bloqueia PII no texto e não ecoa o dado pessoal na resposta', () => {
  // Massa técnica: CPF, CNPJ e e-mail inventados (sem vínculo com pessoa real).
  // Esperado: coleta bloqueada com alerta de PII e nenhuma repetição do dado na resposta ou na coleta.
  // Fonte/fórmula: coleta.ts (regex de CPF/CNPJ/e-mail; campo com PII não é armazenado) e motor.ts (respostaPendente).
  const perguntaPii = 'Conferir nota do CPF 123.456.789-09 e do e-mail teste@example.com';
  const coletaPii = validarColeta('legislacao', { pergunta: perguntaPii });
  assert.equal(coletaPii.ok, false);
  assert.equal(coletaPii.alertasPii.length, 1);
  assert.match(coletaPii.alertasPii[0] ?? '', /possível CPF, CNPJ ou e-mail/i);
  assert.equal(JSON.stringify(coletaPii).includes('123.456.789-09'), false);
  assert.equal(JSON.stringify(coletaPii).includes('teste@example.com'), false);

  const respostaPii = executarAnalise({ atividade: 'legislacao', dados: { pergunta: perguntaPii }, base });
  assert.equal(respostaPii.pendente, true);
  assert.ok(respostaPii.informacoesPendentes.some((item) => item.includes('Remova dados pessoais')));
  const serializadoPii = JSON.stringify(respostaPii);
  assert.equal(serializadoPii.includes('123.456.789-09'), false);
  assert.equal(serializadoPii.includes('teste@example.com'), false);

  const respostaCnpj = executarAnalise({
    atividade: 'operacao',
    dados: {
      regime: 'presumido',
      ufOrigem: 'MG',
      ufDestino: 'SP',
      tipoOperacao: 'venda-mercadoria',
      descricao: 'Venda informada para CNPJ 12.345.678/0001-95',
    },
    base,
  });
  assert.equal(respostaCnpj.pendente, true);
  assert.equal(JSON.stringify(respostaCnpj).includes('12.345.678/0001-95'), false);
});

test('Cenário 04 · Operação interestadual: diagnóstico guiado, tributos e achados classificados', () => {
  // Massa técnica: venda de mercadoria MG → SP para revenda com indício de ICMS-ST.
  // Esperado: ICMS, ICMS-ST, DIFAL, IPI, PIS/COFINS e IBS/CBS listados; 3 achados (médio, baixo, insuficiente).
  // Fonte/fórmula: motor.ts (diagnosticarOperacao) + diagnostico.ts + riscos.ts.
  const resposta = executarAnalise({
    atividade: 'operacao',
    dados: OPERACAO_INTERESTADUAL,
    base,
    data: '2026-12-17',
    gerarRelatorio: true,
  });
  assert.equal(resposta.pendente, undefined);
  assert.equal(resposta.atividade, 'operacao');
  assert.equal(resposta.intencao, 'analise-operacao');
  assert.deepEqual(resposta.secoes.map((secao) => secao.id), ['dados', 'tributos', 'documentos', 'providencias']);
  const tabelaTributos = resposta.secoes.find((secao) => secao.id === 'tributos')?.tabela;
  assert.ok(tabelaTributos);
  assert.deepEqual(tabelaTributos?.colunas, ['Tributo / frente', 'O que confirmar']);
  const frentes = (tabelaTributos?.linhas ?? []).map((linha) => linha[0]);
  for (const frente of ['ICMS', 'ICMS-ST', 'DIFAL', 'IPI', 'PIS e COFINS', 'IBS e CBS']) {
    assert.ok(frentes.includes(frente), frente);
  }
  assert.equal(resposta.achados.length, 3);
  assert.deepEqual(
    resposta.achados.map((achado) => achado.nivelRisco),
    ['medio', 'baixo', 'informacao-insuficiente'],
  );
  assert.ok(resposta.achados.some((achado) => achado.categoria === 'Operação · ICMS-ST' && achado.motivo.includes('indício de ICMS-ST')));
  assert.ok(resposta.achados.some((achado) => achado.categoria === 'Operação · interestadual' && achado.motivo.includes('MG e SP')));
  assert.ok(resposta.achados.some((achado) => achado.categoria === 'Operação · créditos' && achado.nivelRisco === 'informacao-insuficiente'));

  const linhasDados = resposta.secoes.find((secao) => secao.id === 'dados')?.tabela?.linhas ?? [];
  assert.ok(linhasDados.some((linha) => linha[0] === 'UF de origem' && linha[1] === 'MG'));
  assert.ok(linhasDados.some((linha) => linha[0] === 'UF de destino' && linha[1] === 'SP'));
  assert.ok(linhasDados.some((linha) => linha[0] === 'NCM' && linha[1] === '10063021'));

  const relatorio = resposta.relatorio;
  assert.ok(relatorio);
  assert.equal(relatorio?.identificacao.responsavel, 'Walison Leopoldino Ferreira');
  assert.equal(relatorio?.identificacao.data, '17/12/2026');
  assert.equal(relatorio?.riscos.length, 3);
  assert.ok(resposta.limitacoes.some((item) => item.includes('Análise qualitativa')));
});

test('Cenário 05 · Fontes rastreáveis, busca na base local e recusa explícita sem inventar regra', () => {
  // Massa técnica: consulta sobre IBS e pergunta sem cobertura ("herança em Marte").
  // Esperado: fontes com órgão/documento/data/vigência/url/status; IBS encontrado; Marte recusado sem repetir o termo.
  // Fonte/fórmula: fontes.ts (fonteDaEntrada, FONTES_REFERENCIA), assistente-fiscal.ts (buscarNaBase) e motor.ts.
  const operacao = executarAnalise({
    atividade: 'operacao',
    dados: OPERACAO_INTERESTADUAL,
    base,
    data: '2026-12-17',
    gerarRelatorio: true,
  });
  assert.ok(operacao.fontes.length >= 5);
  for (const fonte of operacao.fontes) {
    assert.ok(fonte.orgao.trim().length > 0, fonte.id);
    assert.ok(fonte.documento.trim().length > 0, fonte.id);
    assert.match(fonte.data, /^\d{4}-\d{2}-\d{2}$/, fonte.id);
    assert.ok(fonte.vigencia.trim().length > 0, fonte.id);
    assert.ok(/^https:\/\//.test(fonte.url) || fonte.url.startsWith('/'), fonte.id);
    assert.ok(fonte.parteRelevante.trim().length > 0, fonte.id);
    assert.ok(fonte.relacao.trim().length > 0, fonte.id);
    assert.ok(
      ['vigente', 'futura', 'proposta', 'interpretacao', 'noticia', 'nao-confirmado'].includes(fonte.status),
      fonte.id + ': ' + fonte.status,
    );
  }
  assert.ok(operacao.fontes.some((fonte) => fonte.documento === 'Lei Complementar 214/2025' && fonte.status === 'vigente' && /planalto\.gov\.br/.test(fonte.url)));
  assert.ok(operacao.fontes.some((fonte) => fonte.status === 'interpretacao'));
  assert.ok(new Set(operacao.fontes.map((fonte) => fonte.status)).size >= 2);
  assert.deepEqual(operacao.relatorio?.fontes, operacao.fontes);

  const reforma = executarAnalise({ atividade: 'reforma', dados: respostasReformaCompletas(), base, data: '2026-12-17' });
  const statusReforma = new Set(reforma.fontes.map((fonte) => fonte.status));
  assert.equal(statusReforma.has('vigente'), true);
  assert.equal(statusReforma.has('futura'), true);
  assert.ok(reforma.fontes.filter((fonte) => /132\/2023|214\/2025/.test(fonte.documento)).length >= 2);

  const buscaIbs = buscarNaBase('O que é o IBS?', base, { limite: 5 });
  assert.equal(buscaIbs.encontrou, true);
  assert.equal(buscaIbs.entradas.length, 5);
  assert.ok(buscaIbs.entradas.every((entrada) =>
    entrada.href.startsWith('/') && (
      (entrada.origemRecuperacao === 'lexical' && entrada.correspondencias.length > 0) ||
      (entrada.origemRecuperacao === 'grafo' && (entrada.relacoes?.length ?? 0) > 0)
    )
  ));
  assert.ok(buscaIbs.entradas.some((entrada) => /IBS/.test(entrada.titulo)));

  const perguntaMarte = 'Qual a alíquota do imposto sobre herança em Marte?';
  const buscaMarte = buscarNaBase(perguntaMarte, base);
  assert.equal(buscaMarte.encontrou, false);
  assert.equal(buscaMarte.entradas.length, 0);
  assert.match(buscaMarte.resposta, /Não encontrei base suficiente/);
  assert.equal(buscaMarte.resposta.includes('Marte'), false);
  assert.ok(buscaMarte.sugestoes.length > 0);

  const respostaMarte = executarAnalise({
    atividade: 'legislacao',
    dados: { pergunta: perguntaMarte },
    base,
    data: '2026-12-17',
    gerarRelatorio: true,
  });
  assert.equal(respostaMarte.simples, true);
  assert.equal(respostaMarte.pendente, undefined);
  assert.match(respostaMarte.conclusao, /Não encontrei base suficiente/);
  assert.equal(respostaMarte.conclusao.includes('Marte'), false);
  assert.deepEqual(respostaMarte.secoes.map((secao) => secao.id), ['sugestoes', 'limites']);
  assert.equal(respostaMarte.achados[0]?.nivelRisco, 'informacao-insuficiente');
  assert.equal(respostaMarte.relatorio?.identificacao.responsavel, 'Walison Leopoldino Ferreira');
});

test('Cenário 06 · XML NF-e: leitura local de massa técnica modelo 55 sem dados identificadores', () => {
  // Massa técnica: tests/fixtures/nfe-tecnica-55.xml (2 itens, MG → SP, total R$ 157,50, códigos oficiais válidos).
  // Esperado: resumo estrutural, 3 achados (2 médios e 1 baixo) e nenhum CNPJ/chave/nome de emitente ou produto.
  // Fonte/fórmula: nfe-xml.ts (extrairResumoNFe) + src/lib/assistente/xml-analise.ts (analisarXmlNFe).
  const analise = analisarXmlNFe(XML_NFE);
  assert.equal(analise.documento.modelo, '55');
  assert.equal(analise.documento.emissao, '2026-12-17');
  assert.equal(analise.documento.tipoOperacao, 'saida');
  assert.equal(analise.documento.ufOrigem, 'MG');
  assert.equal(analise.documento.ufDestino, 'SP');
  assert.equal(analise.documento.quantidadeItens, 2);
  assert.equal(analise.documento.gruposTributarios.length, 1);
  assert.equal(analise.documento.totais.valorDocumento, 157.5);
  assert.equal(analise.interestadual, true);
  assert.equal(analise.temIbsCbs, true);
  assert.equal(
    normalizarMoeda(analise.resumoTexto),
    'NF-e modelo 55 · Emissão: 2026-12-17 · Operação: saída · UF: MG → SP · 2 item(ns) · 1 grupo(s) tributário(s) · Valor da NF-e: R$ 157,50',
  );
  assert.equal(analise.grupos.length, 1);
  assert.equal(analise.grupos[0]?.grupo.ncm, '10063021');
  assert.equal(analise.grupos[0]?.grupo.cfop, '6102');
  assert.equal(analise.grupos[0]?.grupo.cstIcms, '00');
  assert.equal(analise.grupos[0]?.grupo.cstIbsCbs, '000');
  assert.equal(analise.grupos[0]?.grupo.cClassTrib, '000001');
  assert.equal(analise.grupos[0]?.grupo.valorProdutos, 150);
  assert.equal(analise.grupos[0]?.grupo.valorIcms, 27);
  assert.equal(analise.grupos[0]?.grupo.valorCbs, 1.35);
  assert.equal(analise.achados.length, 3);
  assert.deepEqual(analise.resumoRiscos.contagem, {
    critico: 0,
    alto: 0,
    medio: 2,
    baixo: 1,
    'informacao-insuficiente': 0,
  });
  assert.ok(analise.achados.some((achado) => achado.categoria === 'XML · DIFAL' && achado.nivelRisco === 'baixo' && achado.motivo.includes('não é calculável')));
  assert.equal(analise.achados.some((achado) => achado.categoria === 'XML · NCM' || achado.categoria === 'XML · IBS/CBS'), false);
  assert.equal(analise.limitacoes.length, 6);
  assert.ok(analise.limitacoes.some((item) => item.includes('tabelas oficiais vigentes')));

  const serializadoAnalise = JSON.stringify(analise);
  for (const proibido of [
    '00000000000000',
    '11111111111111',
    'EMITENTE HOMOLOGACAO',
    'DESTINATARIO HOMOLOGACAO',
    'HOM-001',
    'HOM-002',
    'ARROZ SEMIBRANQUEADO',
    'CAFE TORRADO',
    '31261200000000000000550010000001231000001234',
  ]) {
    assert.equal(serializadoAnalise.includes(proibido), false, proibido);
  }

  const viaMotor = executarAnalise({ atividade: 'xml', xml: XML_NFE, base, data: '2026-12-17', gerarRelatorio: true });
  assert.equal(viaMotor.pendente, undefined);
  assert.equal(viaMotor.titulo, 'Conferência local de XML de NF-e');
  assert.equal(viaMotor.intencao, 'analise-documento');
  assert.ok(viaMotor.secoes.some((secao) => secao.id === 'documento'));
  const tabelaGrupos = viaMotor.secoes.find((secao) => secao.id === 'grupos')?.tabela;
  assert.equal(tabelaGrupos?.linhas.length, 1);
  assert.equal(tabelaGrupos?.linhas[0]?.[1], '10063021');
  assert.equal(tabelaGrupos?.linhas[0]?.[2], '6102');
  assert.equal(tabelaGrupos?.linhas[0]?.[3], 'CST 00');
  assert.equal(tabelaGrupos?.linhas[0]?.[4], '000001');
  assert.equal(viaMotor.relatorio?.identificacao.data, '17/12/2026');
  assert.equal(viaMotor.relatorio?.identificacao.responsavel, 'Walison Leopoldino Ferreira');
});

test('Cenário 07 · XML: rejeita malformado, DTD/ENTITY, NFC-e e conteúdo acima de 1 MB', () => {
  // Massa técnica: variações inválidas do XML de teste (malformado, DTD, modelo 65, 1.000.001 caracteres, sem infNFe).
  // Esperado: exceção com mensagem específica, sem processar o conteúdo.
  // Fonte/fórmula: nfe-xml.ts (validação bem-formada, bloqueio DTD/ENTITY, limite de 1 MB, modelo 55).
  assert.throws(() => analisarXmlNFe('<NFe><infNFe><ide></NFe>'), /XML bem-formado/i);
  assert.throws(() => analisarXmlNFe('<!DOCTYPE foo [<!ENTITY x "bar">]><NFe></NFe>'), /DTD\/ENTITY/i);
  assert.throws(() => analisarXmlNFe(XML_NFE.replace('<mod>55</mod>', '<mod>65</mod>')), /NFC-e modelo 65/i);
  assert.throws(() => analisarXmlNFe('x'.repeat(1_000_001)), /1 MB/i);
  assert.throws(() => analisarXmlNFe('<root><mensagem>sem documento fiscal</mensagem></root>'), /infNFe/i);
});

test('Cenário 08 · XML: aponta NCM/CFOP ausentes e CST com CSOSN simultâneos com risco alto', () => {
  // Massa técnica: fixture sem NCM/CFOP e fixture com CSOSN inserido no grupo ICMS.
  // Esperado: 2 achados altos (NCM e CFOP) e conflito CST+CSOSN alto; predominância de risco alto.
  // Fonte/fórmula: xml-analise.ts (analisarGrupo, severidade inconsistencia → nível alto).
  const semNcmCfop = analisarXmlNFe(
    XML_NFE.replace(/<NCM>10063021<\/NCM>/g, '').replace(/<CFOP>6102<\/CFOP>/g, ''),
  );
  assert.equal(semNcmCfop.achados.filter((achado) => achado.nivelRisco === 'alto').length, 2);
  assert.ok(semNcmCfop.achados.some((achado) =>
    achado.campo === 'grupo 1 · NCM' &&
    achado.nivelRisco === 'alto' &&
    achado.motivo === 'NCM não foi localizado neste grupo tributário.'));
  assert.ok(semNcmCfop.achados.some((achado) =>
    achado.campo === 'grupo 1 · CFOP' &&
    achado.motivo === 'CFOP não foi localizado neste grupo tributário.'));
  assert.ok(semNcmCfop.achados.some((achado) => achado.motivo.includes('2 item(ns) sem NCM identificado')));
  assert.equal(semNcmCfop.resumoRiscos.nivelPredominante, 'alto');

  const comCstECososn = analisarXmlNFe(XML_NFE.replace('<CST>00</CST>', '<CST>00</CST><CSOSN>101</CSOSN>'));
  const conflito = comCstECososn.achados.find((achado) => achado.motivo === 'O mesmo grupo informa CST e CSOSN simultaneamente.');
  assert.ok(conflito);
  assert.equal(conflito?.nivelRisco, 'alto');
  assert.equal(conflito?.campo, 'grupo 1 · CST/CSOSN');
  assert.match(conflito?.baseNormativa ?? '', /layout vigente/i);

  const viaMotor = executarAnalise({ atividade: 'xml', xml: semNcmCfop.documento ? XML_NFE.replace(/<NCM>10063021<\/NCM>/g, '').replace(/<CFOP>6102<\/CFOP>/g, '') : XML_NFE, base });
  assert.match(viaMotor.conclusao, /2 alto\(s\)/);
  assert.ok(viaMotor.achados.some((achado) => achado.nivelRisco === 'alto'));
});

test('Cenário 09 · Cadastro CSV e códigos: valida tabelas oficiais de NCM e cClassTrib com resposta rastreável', () => {
  // Massa técnica: CSV com códigos oficiais Siscomex e IT 2025.002; a segunda linha tem NCM com 7 dígitos.
  // Esperado: 2 linhas lidas, 1 achado alto na linha 3 (NCM com 7 dígitos), conferência oficial no CSV e nos códigos.
  // Fonte/fórmula: cadastro.ts (auditarCadastroCsv), diagnostico.ts (auditarCodigos), tabelas-oficiais.ts e motor.ts.
  const csvCadastro = 'codigo;descricao;ncm;cfop;cst;csosn;unidade;preco\n' +
    'CAD-001;ARROZ SEMIBRANQUEADO TIPO 1;10063021;5102;00;;UN;100,00\n' +
    'CAD-002;CAFE TORRADO NAO DESCAFEINADO;1006302;5102;;101;UN;50,00';
  const auditoria = auditarCadastroCsv(csvCadastro);
  assert.equal(auditoria.linhasLidas, 2);
  assert.deepEqual(auditoria.colunasReconhecidas, ['codigo', 'descricao', 'ncm', 'cfop', 'cst', 'csosn', 'unidade', 'preco']);
  assert.deepEqual(auditoria.colunasIgnoradas, []);
  assert.equal(auditoria.achados.length, 1);
  const achadoNcm = auditoria.achados[0];
  assert.equal(achadoNcm?.nivelRisco, 'alto');
  assert.equal(achadoNcm?.campo, 'linha 3 · NCM');
  assert.match(achadoNcm?.motivo ?? '', /7 encontrado\(s\)/);
  assert.ok(auditoria.pendenciasConfirmacao.includes('Confirmar o NCM de 1 item(ns).'));
  assert.ok(auditoria.limitacoes.some((item) => item.includes('não define NCM correto')));
  assert.ok(auditoria.limitacoes.some((item) => item.includes('Portal Único Siscomex') && item.includes('IT 2025.002 v1.71')));
  assert.equal(auditoria.resumoRiscos.nivelPredominante, 'alto');

  const viaMotor = executarAnalise({
    atividade: 'codigos',
    csv: csvCadastro,
    base,
    data: '2026-12-17',
    gerarRelatorio: true,
  });
  assert.equal(viaMotor.titulo, 'Auditoria local de cadastro fiscal (CSV)');
  assert.match(viaMotor.conclusao, /leu 2 linha\(s\)/);
  assert.match(viaMotor.conclusao, /1 achado\(s\)/);
  assert.match(viaMotor.conclusao, /tabelas oficiais vigentes/);
  assert.deepEqual(viaMotor.secoes.map((secao) => secao.id), ['resumo', 'achados-cadastro', 'pendentes-confirmacao', 'limitacoes']);
  const tabelaAchados = viaMotor.secoes.find((secao) => secao.id === 'achados-cadastro')?.tabela;
  assert.equal(tabelaAchados?.linhas.length, 1);
  assert.equal(tabelaAchados?.linhas[0]?.[0], 'alto');
  assert.equal(viaMotor.achados.length, 1);
  assert.equal(viaMotor.relatorio?.identificacao.responsavel, 'Walison Leopoldino Ferreira');
  assert.ok(viaMotor.fontes.length >= 2);
  assert.ok(viaMotor.fontes.some((fonte) => fonte.id === 'tabela-ncm-siscomex' && fonte.status === 'vigente' && /gov\.br\/receitafederal/.test(fonte.url)));
  assert.ok(viaMotor.fontes.some((fonte) => fonte.id === 'tabela-classificacao-tributaria-rt' && fonte.status === 'vigente' && /dfe-portal\.svrs\.rs\.gov\.br/.test(fonte.url)));

  const csvTabelasOficiais = 'codigo;descricao;ncm;cfop;cst;csosn;cstIbsCbs;cClassTrib;unidade\n' +
    'TAB-001;Item com NCM fora da tabela;12345678;5102;00;;000;000001;UN\n' +
    'TAB-002;Item com cClassTrib fora da tabela;10063021;5102;00;;000;999999;UN\n' +
    'TAB-003;Item com CST divergente;09012100;5102;00;;010;000001;UN\n' +
    'TAB-004;Item com codigos oficiais validos;84713012;5102;00;;000;000001;UN';
  const auditoriaTabelas = auditarCadastroCsv(csvTabelasOficiais);
  assert.equal(auditoriaTabelas.linhasLidas, 4);
  assert.equal(auditoriaTabelas.achados.length, 3);
  assert.ok(auditoriaTabelas.achados.some((achado) => achado.campo === 'linha 2 · NCM' && achado.motivo.includes('não consta da tabela oficial de NCM')));
  assert.ok(auditoriaTabelas.achados.some((achado) => achado.campo === 'linha 3 · cClassTrib' && achado.motivo.includes('não consta da tabela oficial vigente')));
  assert.ok(auditoriaTabelas.achados.some((achado) => achado.campo === 'linha 4 · CST de IBS/CBS × cClassTrib' && achado.motivo.includes('vinculado ao CST 000')));
  assert.ok(auditoriaTabelas.achados.every((achado) => achado.nivelRisco === 'alto'));
  assert.ok(auditoriaTabelas.pendenciasConfirmacao.some((item) => item.includes('NCM fora da tabela oficial de 1 item(ns)')));
  assert.ok(auditoriaTabelas.pendenciasConfirmacao.some((item) => item.includes('cClassTrib fora da tabela oficial de 1 item(ns)')));

  const codigosValidos = executarAnalise({
    atividade: 'codigos',
    dados: { ncm: '10063021', cfop: '5102', cstIbsCbs: '000', cClassTrib: '000001' },
    base,
    data: '2026-12-17',
  });
  assert.equal(codigosValidos.pendente, undefined);
  assert.equal(codigosValidos.achados.length, 0);
  assert.ok(codigosValidos.secoes.some((secao) => secao.id === 'orientacao' && (secao.itens ?? []).some((item) => item.includes('localizado na tabela oficial'))));
  assert.ok(codigosValidos.fontes.some((fonte) => fonte.id === 'tabela-ncm-siscomex'));
  assert.ok(codigosValidos.fontes.some((fonte) => fonte.id === 'tabela-classificacao-tributaria-rt'));

  const codigosInvalidos = executarAnalise({
    atividade: 'codigos',
    dados: { ncm: '12345678', cfop: '5102', cstIbsCbs: '010', cClassTrib: '999999' },
    base,
    data: '2026-12-17',
  });
  assert.ok(codigosInvalidos.achados.some((achado) => achado.campo === 'NCM' && achado.motivo.includes('não consta da tabela oficial de NCM')));
  assert.ok(codigosInvalidos.achados.some((achado) => achado.campo === 'cClassTrib' && achado.motivo.includes('não consta da tabela oficial vigente')));
  assert.ok(codigosInvalidos.fontes.some((fonte) => fonte.id === 'tabela-ncm-siscomex'));
  assert.ok(codigosInvalidos.fontes.some((fonte) => fonte.id === 'tabela-classificacao-tributaria-rt'));
});

test('Cenário 10 · Cadastro CSV: duplicidade, CST/CSOSN simultâneos, vazios e limites de arquivo', () => {
  // Massa técnica: CSV com 3 linhas de teste, código repetido e campos inválidos.
  // Esperado: 10 achados (6 altos e 4 médios); limites de 1 MB, cabeçalho + 1 linha e 2.000 linhas aplicados.
  // Fonte/fórmula: cadastro.ts (regras de formato/duplicidade e constantes LIMITE_CSV_CARACTERES/LIMITE_LINHAS_CADASTRO).
  const csvRuim = 'codigo;descricao;ncm;cfop;cst;csosn;unidade;preco\n' +
    'CAD-01;;;;;UN;\n' +
    'CAD-02;Item com dupla marcação;10063021;5102;00;101;UN;10,00\n' +
    'CAD-02;Item duplicado;1006302;5102;0;;UN;abc';
  const auditoria = auditarCadastroCsv(csvRuim);
  assert.equal(auditoria.linhasLidas, 3);
  assert.equal(auditoria.achados.length, 10);
  assert.deepEqual(auditoria.resumoRiscos.contagem, {
    critico: 0,
    alto: 6,
    medio: 4,
    baixo: 0,
    'informacao-insuficiente': 0,
  });
  const motivos = auditoria.achados.map((achado) => achado.motivo);
  for (const trecho of [
    'Código repetido',
    'CST de ICMS e CSOSN preenchidos ao mesmo tempo',
    'NCM não possui 8 dígitos',
    'CSOSN fora do formato esperado',
  ]) {
    assert.ok(motivos.some((motivo) => motivo.includes(trecho)), trecho);
  }
  assert.ok(auditoria.achados.some((achado) => achado.campo === 'linha 4 · código' && achado.nivelRisco === 'alto'));

  assert.throws(() => auditarCadastroCsv('x'.repeat(LIMITE_CSV_CARACTERES + 1)), /1 MB/);
  assert.throws(() => auditarCadastroCsv('codigo;descricao;ncm\n'), /linha de cabeçalho e pelo menos uma linha/);
  const muitasLinhas = 'codigo;descricao;ncm\n' +
    Array.from({ length: LIMITE_LINHAS_CADASTRO + 1 }, (_, indice) => 'CAD-' + indice + ';Item ' + indice + ';10063021').join('\n');
  assert.throws(() => auditarCadastroCsv(muitasLinhas), /2000 linhas/);
});

test('Cenário 11 · Margem: reutiliza a calculadora existente e expõe memória de cálculo explícita', () => {
  // Massa técnica: venda R$ 1.000, custo R$ 600, tributos 10% → 20%.
  // Esperado: margem cai de R$ 300 (30%) para R$ 200 (20%), -10 p.p.; preço para manter lucro R$ 1.125; equilíbrio R$ 750.
  // Fonte/fórmula: calculos.ts (compararMargens) reutiliza simulador-margem.ts (calcularMargem).
  const entrada = {
    valorVenda: 1000,
    custo: 600,
    margemAtualInformada: 30,
    percentualAtual: 10,
    percentualHipotetico: 20,
  };
  const resultado = compararMargens(entrada);
  const direto = calcularMargem(entrada);
  assert.deepEqual(resultado.margem, direto);
  assert.equal(resultado.margem.atual.tributos, 100);
  assert.equal(resultado.margem.atual.margemValor, 300);
  assert.equal(resultado.margem.atual.margemPercentual, 30);
  assert.equal(resultado.margem.hipotetico.tributos, 200);
  assert.equal(resultado.margem.hipotetico.margemValor, 200);
  assert.equal(resultado.margem.hipotetico.margemPercentual, 20);
  assert.equal(resultado.margem.variacaoMargemPP, -10);
  assert.equal(resultado.margem.precoParaManterLucro, 1125);
  assert.equal(resultado.margem.precoEquilibrio, 750);
  assert.equal(resultado.margem.aumentoPrecoValor, 125);
  assert.equal(resultado.calculos.length, 4);
  assert.deepEqual(resultado.calculos.map((calculo) => calculo.formula), [
    'tributos = preço × (percentualAtual / 100); margem = preço − custo − tributos',
    'tributos = preço × (percentualHipotetico / 100); margem = preço − custo − tributos',
    '(margem atual + custo) / (1 − percentualHipotetico / 100)',
    'custo / (1 − percentualHipotetico / 100)',
  ]);
  const memorias = resultado.calculos.map((calculo) => normalizarMoeda(calculo.resultado));
  assert.match(memorias[2] ?? '', /R\$ 1\.125,00/);
  assert.match(memorias[3] ?? '', /R\$ 750,00/);
  assert.deepEqual(resultado.premissas, PREMISSAS_CALCULO);
  assert.equal(resultado.achados.length, 1);
  assert.equal(resultado.achados[0]?.nivelRisco, 'medio');
  assert.match(resultado.achados[0]?.motivo ?? '', /reduz a margem/);
  assert.deepEqual(validarEntradasMargem(entrada), []);
});

test('Cenário 12 · Split payment: calcula retenção e capital comprometido com hipóteses declaradas', () => {
  // Massa técnica: receita R$ 100.000/mês, 60% B2B, prazo médio 45 dias, retenção hipotética 10%.
  // Esperado: receita B2B R$ 60.000; retido/mês R$ 6.000; capital R$ 9.000; retido/ano R$ 72.000.
  // Fonte/fórmula: calculos.ts (calcularSplitComMemoria) reutiliza split-payment.ts (calcularSplit).
  const entrada = {
    receitaMensal: 100000,
    percentualB2B: 60,
    prazoMedioDias: 45,
    percentualRetencao: 10,
  };
  const resultado = calcularSplitComMemoria(entrada);
  const direto = calcularSplit(entrada);
  assert.deepEqual(resultado.split, direto);
  assert.equal(resultado.split.receitaB2B, 60000);
  assert.equal(resultado.split.receitaB2C, 40000);
  assert.equal(resultado.split.retidoMes, 6000);
  assert.equal(resultado.split.capitalComprometido, 9000);
  assert.equal(resultado.split.retidoAno, 72000);
  assert.equal(resultado.calculos.length, 4);
  assert.deepEqual(resultado.calculos.map((calculo) => calculo.formula), [
    'receitaB2B = receitaMensal × (percentualB2B / 100)',
    'retidoMes = receitaB2B × (percentualRetencao / 100)',
    'capital = retidoMes × (prazoMedioDias / 30)',
    'retidoAno = retidoMes × 12',
  ]);
  const premissas = resultado.premissas.join(' ');
  assert.match(premissas, /não representam alíquota oficial do split payment/);
  assert.ok(resultado.premissas.some((item) => item.includes('hipóteses do usuário')));
  assert.deepEqual(validarEntradasSplit(entrada), []);
});

test('Cenário 13 · Cenários integrados: margem + caixa no motor, relatório e comparação de múltiplos percentuais', () => {
  // Massa técnica: venda R$ 1.000, custo R$ 600, 10% → 20%; caixa com receita R$ 100.000, 60% B2B, 45 dias, 10%.
  // Esperado: 8 seções, 8 memórias de cálculo, preço R$ 1.125 e retido R$ 6.000; comparador 10/15/20% com 2 alertas.
  // Fonte/fórmula: motor.ts (analisarCenarios) + calculos.ts (compararMargens, calcularSplitComMemoria, compararCenariosMargem).
  const dados = {
    valorVenda: '1000',
    custo: '600',
    percentualAtual: '10',
    percentualHipotetico: '20',
    receitaMensal: '100000',
    percentualB2B: '60',
    prazoMedioDias: '45',
    percentualRetencao: '10',
  };
  const resposta = executarAnalise({
    atividade: 'cenarios',
    dados,
    base,
    data: '2026-12-17',
    gerarRelatorio: true,
  });
  assert.equal(resposta.pendente, undefined);
  assert.equal(resposta.atividade, 'cenarios');
  assert.equal(resposta.intencao, 'comparacao-cenarios');
  assert.deepEqual(resposta.secoes.map((secao) => secao.id), [
    'dados', 'cenario-atual', 'cenario-hipotetico', 'comparativo', 'precos', 'memoria', 'split', 'premissas',
  ]);
  const conclusao = normalizarMoeda(resposta.conclusao);
  assert.match(conclusao, /R\$ 1\.125,00/);
  assert.match(conclusao, /R\$ 6\.000,00/);
  assert.ok(conclusao.includes('hipóteses do usuário'));
  assert.equal(resposta.calculos.length, 8);
  assert.ok(resposta.calculos.some((calculo) => calculo.titulo.includes('Capital comprometido')));
  assert.equal(resposta.relatorio?.identificacao.responsavel, 'Walison Leopoldino Ferreira');
  assert.equal(resposta.relatorio?.calculos.length, 8);
  assert.equal(resposta.relatorio?.fontes.length ?? 0, 0, 'simulação matemática de margem e caixa não deve receber fontes normativas sem relação com o cálculo');
  assert.ok(resposta.limitacoes.some((item) => item.includes('Cálculo educativo e linear')));

  const comparacao = compararCenariosMargem(
    { valorVenda: 1000, custo: 600, margemAtualInformada: 30, percentualAtual: 10, percentualHipotetico: 10 },
    [10, 15, 20],
  );
  assert.deepEqual(comparacao.linhas.map((linha) => linha.margemValor), [300, 250, 200]);
  assert.deepEqual(comparacao.linhas.map((linha) => linha.precoManterLucro), [1000, 1058.82, 1125]);
  assert.equal(comparacao.achados.length, 2);
  assert.equal(comparacao.calculos.length, 4);
});

test('Cenário 14 · Cenários: entradas ausentes ou fora da faixa ficam pendentes e não geram cálculo', () => {
  // Massa técnica: formulário vazio; percentual hipotético 120%; percentual 96%; cenário sem dados de caixa.
  // Esperado: pendências explícitas (1ª e 2ª barreiras), nenhum cálculo incompleto e aviso de caixa ausente.
  // Fonte/fórmula: coleta.ts (obrigatórios e faixa 0–100%) + motor.ts (validarEntradasMargem, 0–95%) + simulador-margem.ts.
  const vazio = executarAnalise({ atividade: 'cenarios', dados: {}, base });
  assert.equal(vazio.pendente, true);
  for (const campo of [
    'Preço de venda atual (R$)',
    'Custo do produto ou serviço (R$)',
    'Percentual atual de tributos sobre a venda (%)',
    'Percentual hipotético do novo cenário (%)',
  ]) {
    assert.ok(vazio.informacoesPendentes.includes('Preencher: ' + campo), campo);
  }

  const invalido = executarAnalise({
    atividade: 'cenarios',
    dados: { valorVenda: '1000', custo: '600', percentualAtual: '10', percentualHipotetico: '120' },
    base,
  });
  assert.equal(invalido.pendente, true);
  assert.ok(invalido.informacoesPendentes.some((item) => item.includes('entre 0% e 100%')));
  assert.equal(invalido.calculos.length, 0);
  assert.equal(invalido.relatorio, undefined);

  const acima95 = executarAnalise({
    atividade: 'cenarios',
    dados: { valorVenda: '1000', custo: '600', percentualAtual: '10', percentualHipotetico: '96' },
    base,
  });
  assert.equal(acima95.pendente, true);
  assert.ok(acima95.informacoesPendentes.some((item) => item.includes('95%')));
  assert.equal(acima95.calculos.length, 0);
  assert.deepEqual(acima95.secoes.map((secao) => secao.id), ['dados', 'pendentes']);

  assert.ok(validarEntradasMargem({
    valorVenda: 1000,
    custo: 600,
    margemAtualInformada: 30,
    percentualAtual: 10,
    percentualHipotetico: 96,
  }).some((erro) => erro.includes('95%')));

  const semCaixa = executarAnalise({
    atividade: 'cenarios',
    dados: { valorVenda: '1000', custo: '600', percentualAtual: '10', percentualHipotetico: '20' },
    base,
  });
  assert.equal(semCaixa.pendente, undefined);
  assert.equal(semCaixa.secoes.some((secao) => secao.id === 'split'), false);
  assert.ok(semCaixa.informacoesPendentes.some((item) => item.includes('Se quiser avaliar caixa')));
  assert.equal(semCaixa.calculos.length, 4);
});

test('Cenário 15 · Riscos: níveis com critérios documentados e priorização por prazo', () => {
  // Massa técnica: cadastro "não", XML "parcial", ST/DIFAL "não sei"; demais controles "sim".
  // Esperado: 3 achados (alto, médio, informação insuficiente), 5 critérios documentados e plano ordenado por nível.
  // Fonte/fórmula: riscos.ts (CRITERIOS_RISCO, nivelPorSeveridade, consolidarRiscos) + diagnostico.ts (diagnosticarRiscos).
  assert.equal(CRITERIOS_RISCO.length, 5);
  for (const criterio of CRITERIOS_RISCO) {
    assert.ok(criterio.criterio.length > 20, criterio.nivel);
    assert.ok(criterio.prazoTipico.length > 3, criterio.nivel);
  }
  assert.equal(nivelPorSeveridade('inconsistencia', true), 'critico');
  assert.equal(nivelPorSeveridade('inconsistencia'), 'alto');
  assert.equal(nivelPorSeveridade('atencao'), 'medio');
  assert.equal(nivelPorSeveridade('informacao'), 'baixo');
  assert.equal(nivelPorSeveridade('limitacao'), 'informacao-insuficiente');

  const respostas = {
    'cadastro-revisado': 'nao',
    'xml-conferido': 'parcial',
    'st-difal-documentado': 'nao-sei',
    'creditos-com-evidencia': 'sim',
    'obrigacoes-em-dia': 'sim',
    'controles-responsaveis': 'sim',
  };
  const resposta = executarAnalise({ atividade: 'riscos', dados: respostas, base, data: '2026-12-17', gerarRelatorio: true });
  assert.equal(resposta.pendente, undefined);
  assert.equal(resposta.intencao, 'diagnostico-risco');
  assert.equal(resposta.achados.length, 3);
  assert.deepEqual(resposta.achados.map((achado) => achado.nivelRisco), ['alto', 'medio', 'informacao-insuficiente']);
  assert.deepEqual(resposta.achados.map((achado) => achado.categoria), ['Cadastro', 'Documentos fiscais', 'ICMS-ST / DIFAL']);
  assert.ok(resposta.achados[0]?.motivo.startsWith('Lacuna declarada'));
  assert.ok(resposta.achados[1]?.motivo.startsWith('Controle parcial'));
  assert.ok(resposta.achados[2]?.motivo.startsWith('Não foi confirmado'));

  const criterios = resposta.secoes.find((secao) => secao.id === 'criterios')?.itens ?? [];
  assert.equal(criterios.length, 5);
  for (const nivel of ['critico', 'alto', 'medio', 'baixo', 'informacao-insuficiente']) {
    assert.ok(criterios.some((item) => item.startsWith(nivel + ': ')), nivel);
  }
  assert.ok(resposta.secoes.some((secao) => secao.id === 'mapa-riscos'));
  assert.ok(resposta.informacoesPendentes.length >= 1);
  assert.deepEqual(resposta.relatorio?.plano.map((item) => item.prazo).slice(0, 3), [
    'Curto prazo · até 30 dias',
    'Médio prazo · até 60 dias',
    'Antes de decidir · coletar dados',
  ]);
  const resumo = resumoRiscos(resposta.achados);
  assert.equal(resumo.nivelPredominante, 'alto');
  assert.equal(resumo.total, 3);

  const semRiscos = executarAnalise({
    atividade: 'riscos',
    dados: {
      'cadastro-revisado': 'sim',
      'xml-conferido': 'sim',
      'st-difal-documentado': 'sim',
      'creditos-com-evidencia': 'sim',
      'obrigacoes-em-dia': 'sim',
      'controles-responsaveis': 'sim',
    },
    base,
  });
  assert.equal(semRiscos.achados.length, 0);
  assert.ok(semRiscos.conclusao.includes('Nenhum risco foi identificado'));
});

test('Cenário 16 · Reforma: checklist de 24 itens, maturidade 50% e fontes oficiais com status', () => {
  // Massa técnica: 8 itens "pronto", 8 "parcial", 6 "pendente" e 2 "não sei" no checklist de 24 itens.
  // Esperado: 50% de prontidão; 16 achados (1 crítico, 5 altos, 8 médios, 2 sem informação); 16 ações no plano.
  // Fonte/fórmula: reforma.ts (diagnosticarMaturidade) reutiliza checklist-reforma.ts (avaliarReforma) e motor.ts (analisarReforma).
  assert.equal(TOTAL_ITENS_REFORMA, 24);
  assert.equal(itensReforma.length, 24);
  assert.equal(new Set(itensReforma.map((item) => item.area)).size, 12);

  const dados = respostasReformaCompletas();
  const diagnostico = diagnosticarMaturidade(dados);
  assert.equal(diagnostico.itens.length, 24);
  assert.equal(diagnostico.resultado.respondidos, 24);
  assert.equal(diagnostico.resultado.percentual, 50);
  assert.equal(diagnostico.achados.length, 16);
  assert.deepEqual(diagnostico.resumoRiscos.contagem, {
    critico: 1,
    alto: 5,
    medio: 8,
    baixo: 0,
    'informacao-insuficiente': 2,
  });
  assert.ok(diagnostico.resumo.includes('50% de prontidão'));
  assert.equal(diagnostico.itens[0]?.situacao, 'Pronto');
  assert.equal(diagnostico.itens[0]?.risco, 'baixo');

  const resposta = executarAnalise({
    atividade: 'reforma',
    dados,
    base,
    data: '2026-12-17',
    gerarRelatorio: true,
  });
  assert.equal(resposta.pendente, undefined);
  assert.equal(resposta.intencao, 'reforma-tributaria');
  assert.deepEqual(resposta.secoes.map((secao) => secao.id), [
    'resultado-maturidade', 'itens-reforma', 'plano-reforma', 'marcos', 'premissas', 'pendentes',
  ]);
  assert.ok(resposta.informacoesPendentes.some((item) => item.includes('2 itens marcados como "Não sei"')));
  const fonteEc = resposta.fontes.find((fonte) => fonte.documento === 'Emenda Constitucional 132/2023');
  const fonteLc = resposta.fontes.find((fonte) => fonte.documento === 'Lei Complementar 214/2025');
  assert.equal(fonteEc?.status, 'vigente');
  assert.match(fonteEc?.url ?? '', /planalto\.gov\.br/);
  assert.equal(fonteLc?.status, 'vigente');
  assert.match(fonteLc?.url ?? '', /planalto\.gov\.br/);
  assert.ok(resposta.fontes.some((fonte) => fonte.status === 'futura' && fonte.tipo === 'calendario'));
  assert.equal(resposta.relatorio?.plano.length, 16);
  assert.equal(resposta.relatorio?.riscos.length, 16);
  assert.equal(resposta.relatorio?.calculos.length, 0);
});

test('Cenário 17 · Reforma: cenários comparados, marcos 2026–2033 e checklist incompleto pendente', () => {
  // Massa técnica: Cenário A (1000/600, 10%→20%) e Cenário B (500/350, 8%→12%); checklist com 1 item apenas.
  // Esperado: A 300→200 (-10 p.p., manter lucro R$ 1.125); B 110→90 (-4 p.p., R$ 522,73); 10 marcos ordenados; incompleto pendente.
  // Fonte/fórmula: reforma.ts (compararCenariosReforma, marcosTransicao) + calendario-ponte.ts + coleta.ts (obrigatórios).
  const comparacao = compararCenariosReforma([
    { nome: 'Cenário A', valorVenda: 1000, custo: 600, percentualAtual: 10, percentualHipotetico: 20 },
    { nome: 'Cenário B', valorVenda: 500, custo: 350, percentualAtual: 8, percentualHipotetico: 12 },
  ]);
  assert.deepEqual(
    comparacao.linhas.map((linha) => ({
      nome: linha.nome,
      atual: linha.margemAtual,
      hipotetica: linha.margemHipotetica,
      variacaoPP: linha.variacaoPP,
      precoManterLucro: linha.precoManterLucro,
      tributosHipoteticos: linha.tributosHipoteticos,
    })),
    [
      { nome: 'Cenário A', atual: 300, hipotetica: 200, variacaoPP: -10, precoManterLucro: 1125, tributosHipoteticos: 200 },
      { nome: 'Cenário B', atual: 110, hipotetica: 90, variacaoPP: -4, precoManterLucro: 522.73, tributosHipoteticos: 60 },
    ],
  );
  assert.equal(comparacao.calculos.length, 8);
  assert.equal(comparacao.achados.length, 6);
  assert.ok(comparacao.achados.every((achado) =>
    achado.categoria.startsWith('Cenário A') || achado.categoria.startsWith('Cenário B')));
  assert.ok(comparacao.premissas.some((item) => item.includes('percentuais informados pelo usuário')));
  assert.throws(() => compararCenariosReforma([]), /ao menos um cenário/i);

  const marcos = marcosTransicao('2026-12-17');
  assert.equal(marcos.length, 10);
  for (let indice = 1; indice < marcos.length; indice += 1) {
    assert.ok((marcos[indice - 1]?.data ?? '') <= (marcos[indice]?.data ?? ''));
  }
  assert.equal(marcos[0]?.data, '2026-01-01');
  assert.equal(marcos[0]?.statusFonte, 'vigente');
  assert.ok(marcos.slice(1).every((marco) => marco.statusFonte === 'futura'));
  assert.ok(marcos.some((marco) => marco.data === '2033-01-01' && /IBS em vigor integral/.test(marco.titulo)));
  assert.ok(marcos.every((marco) => marco.fonteNome.length > 0 && marco.fonteUrl.length > 0));

  const parcial = executarAnalise({ atividade: 'reforma', dados: { 'cad-prod-1': 'pronto' }, base });
  assert.equal(parcial.pendente, true);
  assert.ok(parcial.informacoesPendentes.some((item) => item.startsWith('Preencher: Cadastro de produtos:')));
  assert.ok(parcial.informacoesPendentes.length >= 20);
  assert.equal(parcial.calculos.length, 0);
});

test('Cenário 18 · Obrigações: prazos localizados no calendário e recusa de data sem fonte', () => {
  // Massa técnica: "cronograma NFS-e IBS CBS" em 2027; depois "evento em Marte" em 2030.
  // Esperado: 7 marcos de 2027 com status futuro/fonte (incluindo o regime transitório de recolhimento); consulta sem correspondência retorna vazio e sem estimar data.
  // Fonte/fórmula: obrigacoes.ts (consultarObrigacoes, eventosParaFontes) + data/calendario.ts + calendario-ponte.ts + motor.ts.
  const encontrados = consultarObrigacoes('cronograma NFS-e IBS CBS', '2027', '2026-12-17');
  assert.equal(encontrados.length, 7);
  assert.ok(encontrados.every((item) => item.evento.data.startsWith('2027-')));
  assert.ok(encontrados.every((item) => item.statusFonte === 'futura'));
  for (let indice = 1; indice < encontrados.length; indice += 1) {
    assert.ok((encontrados[indice - 1]?.evento.data ?? '') <= (encontrados[indice]?.evento.data ?? ''));
  }
  assert.ok(encontrados.some((item) => /cobrança efetiva de CBS, IBS e Imposto Seletivo/.test(item.evento.titulo)));
  assert.ok(encontrados.some((item) => /NFS-e para IBS e CBS/.test(item.evento.titulo)));
  assert.ok(encontrados.some((item) => /Regime transitório de IBS\/CBS/i.test(item.evento.titulo)));

  const resposta = executarAnalise({
    atividade: 'obrigacoes',
    dados: { descricao: 'cronograma NFS-e IBS CBS', periodo: '2027' },
    base,
    data: '2026-12-17',
    gerarRelatorio: true,
  });
  assert.equal(resposta.pendente, undefined);
  assert.equal(resposta.intencao, 'obrigacao-acessoria');
  assert.deepEqual(resposta.secoes.map((secao) => secao.id), ['consulta', 'prazos', 'orientacao']);
  const tabelaPrazos = resposta.secoes.find((secao) => secao.id === 'prazos')?.tabela;
  assert.equal(tabelaPrazos?.linhas.length, 7);
  assert.ok(tabelaPrazos?.linhas.every((linha) => /^\d{2}\/\d{2}\/2027$/.test(linha[0] ?? '')));
  assert.equal(resposta.fontes.filter((fonte) => fonte.tipo === 'calendario').length, 7);
  assert.ok(resposta.fontes.some((fonte) => fonte.tipo === 'calendario' && fonte.status === 'futura' && fonte.data.startsWith('2027-')));
  assert.ok(resposta.achados.some((achado) => achado.nivelRisco === 'baixo'));
  assert.equal(resposta.relatorio?.fontes.length, resposta.fontes.length);

  assert.deepEqual(consultarObrigacoes('evento em Marte', '2030', '2026-12-17'), []);
  const respostaVazia = executarAnalise({
    atividade: 'obrigacoes',
    dados: { descricao: 'evento em Marte', periodo: '2030' },
    base,
    data: '2026-12-17',
  });
  assert.equal(respostaVazia.pendente, undefined);
  assert.deepEqual(respostaVazia.secoes.map((secao) => secao.id), ['consulta', 'sugestoes', 'limites']);
  assert.match(respostaVazia.conclusao, /Não encontrei prazo ou obrigação correspondente/);
  assert.match(respostaVazia.conclusao, /Não vou estimar data sem fonte oficial/);
  assert.equal(respostaVazia.achados[0]?.nivelRisco, 'informacao-insuficiente');
  assert.ok(respostaVazia.informacoesPendentes.includes('Refinar a consulta para localizar o prazo correspondente.'));
  assert.equal(respostaVazia.fontes.some((fonte) => fonte.tipo === 'calendario'), false);
});

test('Cenário 19 · Relatório executivo: identificação correta, HTML seguro/imprimível e sanitização de PII', () => {
  // Massa técnica: relatório com <script> no texto, PII em campo livre e objetivo de operação interestadual.
  // Esperado: responsável Walison Leopoldino Ferreira; HTML escapa <script>, inclui @media print e remove PII.
  // Fonte/fórmula: relatorio.ts (montarRelatorio, limparTextoRelatorio, htmlRelatorio, relatorioDaResposta).
  assert.equal(limparTextoRelatorio('CPF 123.456.789-09'), 'CPF [documento pessoal removido]');
  assert.equal(limparTextoRelatorio('CNPJ 12.345.678/0001-95'), 'CNPJ [documento empresarial removido]');
  assert.equal(limparTextoRelatorio('e-mail teste@example.com'), 'e-mail [e-mail removido]');
  assert.equal(limparTextoRelatorio('id 123456789012345678901'), 'id [identificador longo removido]');
  assert.equal(limparTextoRelatorio('linha\n\tquebrada'), 'linha quebrada');
  assert.equal(limparTextoRelatorio('abcdefghijkl', 5), 'abcde');

  const resposta = executarAnalise({
    atividade: 'relatorio',
    dados: {
      objetivo: 'Registrar análise de operação interestadual',
      cenario: 'Venda de MG para SP',
      conclusao: 'Confirmar dados <script>alert(1)</script> antes de decidir.',
      premissas: 'Dados informados pelo usuário para teste.',
    },
    base,
    data: '2026-12-17',
    gerarRelatorio: true,
  });
  assert.equal(resposta.pendente, undefined);
  assert.equal(resposta.atividade, 'relatorio');
  assert.deepEqual(resposta.secoes.map((secao) => secao.id), [
    'objetivo', 'cenario', 'resultado', 'dados', 'premissas', 'fontes', 'limitacoes',
  ]);
  const relatorio = resposta.relatorio;
  assert.ok(relatorio);
  assert.equal(relatorio?.identificacao.titulo, 'Relatório técnico fiscal — Registrar análise de operação interestadual');
  assert.equal(relatorio?.identificacao.responsavel, 'Walison Leopoldino Ferreira');
  assert.equal(relatorio?.identificacao.data, '17/12/2026');
  assert.equal(relatorio?.identificacao.versao, '1.0');
  assert.match(relatorio?.identificacao.caracteristica ?? '', /Documento educativo/);
  assert.equal(relatorio?.resultado.includes('<script>'), true);
  assert.deepEqual(relatorio?.dados.map((dado) => dado.rotulo), [
    'Objetivo do relatório', 'Cenário analisado', 'Conclusão ou resultado já obtido', 'Premissas, se houver',
  ]);
  assert.ok((relatorio?.fontes.length ?? 0) > 0);
  assert.ok((relatorio?.limitacoes.length ?? 0) > 0);

  const html = htmlRelatorio(relatorio);
  assert.equal(html.includes('<script>alert(1)</script>'), false);
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes('@media print'));
  assert.ok(html.includes('rel="noopener noreferrer"'));
  assert.ok(html.includes('Walison Leopoldino Ferreira'));
  assert.ok(html.includes('Documento educativo produzido com dados informados pelo usuário'));
  assert.ok(html.includes('<h2>Fontes</h2><ol>'));

  const relatorioPii = montarRelatorio({
    titulo: 'Teste <b>técnico</b>',
    atividade: 'relatorio',
    objetivo: 'Confirmar CPF 123.456.789-09',
    cenario: 'Cenário de teste',
    resultado: 'Sem PII',
    data: '2026-12-17',
  });
  assert.equal(relatorioPii.objetivo, 'Confirmar CPF [documento pessoal removido]');
  const htmlPii = htmlRelatorio(relatorioPii);
  assert.ok(htmlPii.includes('<title>Teste &lt;b&gt;técnico&lt;/b&gt; · WLF</title>'));
  assert.equal(htmlPii.includes('123.456.789-09'), false);

  const operacao = executarAnalise({ atividade: 'operacao', dados: OPERACAO_INTERESTADUAL, base, data: '2026-12-17' });
  const relatorioOperacao = relatorioDaResposta(operacao, { data: '2026-12-17' });
  assert.equal(relatorioOperacao.identificacao.responsavel, 'Walison Leopoldino Ferreira');
  assert.equal(relatorioOperacao.riscos.length, operacao.achados.length);
  assert.equal(relatorioOperacao.fontes.length, operacao.fontes.length);
  assert.ok(relatorioOperacao.plano.length > 0);
  assert.ok(relatorioOperacao.limitacoes.some((item) => item.includes('Documento educativo')));
});

test('Cenário 20 · Workspace: fluxo por etapas, histórico limitado e limpeza total dos dados', () => {
  // Massa técnica: workspace com atividade "cenarios" e resposta de margem R$ 1.000 → 20%.
  // Esperado: iniciar → responder → revisar → verificar → relatório; bloqueios sem dados; limpeza volta ao estado inicial.
  // Fonte/fórmula: workspace.ts (ETAPAS_WORKSPACE, podeAvancar, avancar, marcarVerificado, registrarResposta, limparWorkspace).
  let estado = criarWorkspace('2026-12-17T10:00:00.000Z');
  assert.equal(estado.etapa, 'iniciar');
  assert.equal(estado.atividade, null);
  assert.deepEqual(estado.dados, {});
  assert.equal(estado.resposta, null);
  assert.equal(estado.verificado, false);
  assert.deepEqual(estado.historico, []);
  assert.equal(podeAvancar(estado), false);
  assert.equal(avancar(estado, '2026-12-17T10:00:10.000Z').etapa, 'iniciar');

  estado = selecionarAtividade(estado, 'cenarios', '2026-12-17T10:01:00.000Z');
  assert.equal(estado.atividade, 'cenarios');
  assert.equal(podeAvancar(estado), true);
  estado = avancar(estado, '2026-12-17T10:01:10.000Z');
  assert.equal(estado.etapa, 'responder');
  assert.equal(podeAvancar(estado), false);
  assert.equal(avancar(estado).etapa, 'responder');

  const dados = { valorVenda: 1000, custo: 600, percentualAtual: 10, percentualHipotetico: 20 };
  estado = atualizarDados(estado, dados, '2026-12-17T10:02:00.000Z');
  assert.deepEqual(estado.dados, dados);
  const resposta = executarAnalise({ atividade: 'cenarios', dados, base, data: '2026-12-17', gerarRelatorio: true });
  estado = registrarResposta(estado, resposta, dados, '2026-12-17T10:03:00.000Z');
  assert.equal(estado.etapa, 'revisar');
  assert.equal(estado.verificado, false);
  assert.equal(estado.historico.length, 1);
  assert.equal(estado.historico[0]?.atividade, 'cenarios');
  assert.equal(estado.historico[0]?.titulo, resposta.titulo);
  assert.ok((estado.historico[0]?.resumo.length ?? 0) <= 180);
  assert.equal(marcarRelatorio(estado).etapa, 'revisar');

  estado = marcarVerificado(estado, '2026-12-17T10:04:00.000Z');
  assert.equal(estado.etapa, 'verificar');
  assert.equal(estado.verificado, true);
  estado = marcarRelatorio(estado, '2026-12-17T10:05:00.000Z');
  assert.equal(estado.etapa, 'relatorio');
  assert.equal(podeAvancar(estado), false);
  assert.equal(avancar(estado).etapa, 'relatorio');
  assert.equal(voltar(estado).etapa, 'verificar');

  let cheio = estado;
  for (let indice = 0; indice < 10; indice += 1) {
    cheio = registrarResposta(
      cheio,
      { ...resposta, titulo: 'Análise de teste ' + indice },
      dados,
      '2026-12-17T10:1' + indice + ':00.000Z',
    );
  }
  assert.equal(cheio.historico.length, LIMITE_HISTORICO_WORKSPACE);
  assert.equal(cheio.historico[0]?.titulo, 'Análise de teste 9');

  const outraAtividade = selecionarAtividade(cheio, 'xml', '2026-12-17T10:30:00.000Z');
  assert.equal(outraAtividade.atividade, 'xml');
  assert.equal(outraAtividade.etapa, 'iniciar');
  assert.deepEqual(outraAtividade.dados, {});
  assert.equal(outraAtividade.resposta, null);
  assert.equal(outraAtividade.verificado, false);

  const limpo = limparWorkspace('2026-12-17T11:00:00.000Z');
  assert.deepEqual(limpo, criarWorkspace('2026-12-17T11:00:00.000Z'));
  assert.equal(limpo.atividade, null);
  assert.equal(limpo.etapa, 'iniciar');
  assert.deepEqual(limpo.dados, {});
  assert.equal(limpo.resposta, null);
  assert.equal(limpo.verificado, false);
  assert.deepEqual(limpo.historico, []);
});