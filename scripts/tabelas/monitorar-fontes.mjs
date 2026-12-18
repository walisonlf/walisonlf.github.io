#!/usr/bin/env node
/**
 * Monitoramento somente leitura das fontes oficiais. Não grava nem altera
 * tabelas: apenas verifica disponibilidade e formato mínimo, imprimindo o
 * resultado e retornando código 1 se alguma fonte solicitada falhar.
 */
import { argumentos, buscarTexto, textoOpcao } from './comum.mjs';
import { FONTES_MONITORADAS, avaliarRespostaFonte, fonteMonitorada } from './fontes-core.mjs';

const opcoes = argumentos();
const alvo = textoOpcao(opcoes, 'fonte') || 'todas';
const saidaJson = Boolean(opcoes.json);
const timeoutMs = Number(textoOpcao(opcoes, 'timeout-ms')) || 25000;

function selecionadas() {
  if (alvo === 'todas') return FONTES_MONITORADAS;
  const config = fonteMonitorada(alvo);
  if (!config) {
    console.error('[Fontes] Fonte desconhecida: ' + alvo + '. Disponíveis: ' + FONTES_MONITORADAS.map((fonte) => fonte.id).join(', ') + '.');
    process.exit(2);
  }
  return [config];
}

async function verificarFonte(config) {
  let ultimoErro = '';
  let ultimoResultado = null;
  for (const url of config.urls) {
    try {
      const resposta = await buscarTexto(url, {
        timeoutMs: config.timeoutMs ?? timeoutMs,
        tentativas: config.tentativas ?? 1,
        accept: config.accept ?? '*/*',
      });
      const resultado = avaliarRespostaFonte(config.id, {
        status: resposta.status,
        texto: resposta.texto,
        contentType: resposta.contentType,
        url: resposta.urlFinal,
      });
      if (resultado.ok) return resultado;
      ultimoResultado = resultado;
    } catch (erro) {
      ultimoErro = erro instanceof Error ? erro.message : String(erro);
    }
  }
  if (ultimoResultado) return ultimoResultado;
  return {
    id: config.id,
    nome: config.nome,
    orgao: config.orgao,
    url: config.urls[0],
    tipo: config.tipo,
    verificadoEm: new Date().toISOString().slice(0, 10),
    observacao: config.observacao,
    ok: false,
    status: null,
    bytes: 0,
    contentType: '',
    detalhe: ultimoErro || 'Falha de acesso em todas as fontes alternativas.',
  };
}

const resultados = [];
for (const config of selecionadas()) resultados.push(await verificarFonte(config));

if (saidaJson) {
  console.log(JSON.stringify({ verificadoEm: new Date().toISOString(), dryRun: true, resultados }, null, 2));
} else {
  for (const item of resultados) {
    console.log('[' + item.id + '] ' + (item.ok ? 'OK' : 'FALHA') + ' · HTTP ' + (item.status ?? '—') + ' · ' + item.bytes + ' byte(s) · ' + item.detalhe);
    console.log('  Fonte: ' + item.url);
    console.log('  Observação: ' + item.observacao);
  }
  console.log('[Fontes] Monitoramento somente leitura concluído: ' + resultados.filter((item) => item.ok).length + '/' + resultados.length + ' fonte(s) acessíveis.');
}
if (resultados.some((item) => !item.ok)) process.exitCode = 1;
