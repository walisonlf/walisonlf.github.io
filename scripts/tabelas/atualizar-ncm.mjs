#!/usr/bin/env node
/**
 * Coleta e atualização controlada da tabela oficial de NCM (Portal Único Siscomex).
 * Padrão: dry-run (nenhum arquivo é alterado). Use --apply após revisar o relatório.
 * Em caso de falha de download, validação ou verificação de integridade, nada é sobrescrito.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  ARQUIVO_NCM,
  RAIZ_PROJETO,
  argumentos,
  buscarTexto,
  escreverAtomico,
  hojeIso,
  registrarSaidaGithub,
  restaurarArquivo,
  textoOpcao,
} from './comum.mjs';
import {
  NCM_API_URL,
  NCM_FONTE_NOME,
  NCM_FONTE_URL,
  prepararAtualizacaoNcm,
} from './ncm-core.mjs';

const opcoes = argumentos();
const aplicar = Boolean(opcoes.apply);
const url = textoOpcao(opcoes, 'url') || NCM_API_URL;
const arquivoFonte = textoOpcao(opcoes, 'arquivo');
const consultadoEm = textoOpcao(opcoes, 'consultado-em') || hojeIso();

async function main() {
  const arquivoAtualTexto = await fs.readFile(ARQUIVO_NCM, 'utf8');
  let jsonTexto;
  let origem = arquivoFonte ? 'arquivo local ' + arquivoFonte : 'download oficial ' + url;
  try {
    if (arquivoFonte) jsonTexto = await fs.readFile(arquivoFonte, 'utf8');
    else {
      const resposta = await buscarTexto(url, { timeoutMs: 60000, tentativas: 2, accept: 'application/json' });
      jsonTexto = resposta.texto;
    }
  } catch (erro) {
    console.error('[NCM] Falha na coleta (' + origem + '): ' + (erro instanceof Error ? erro.message : String(erro)));
    console.error('[NCM] Nenhum arquivo foi alterado.');
    process.exitCode = 1;
    return;
  }

  let plano;
  try {
    plano = prepararAtualizacaoNcm({
      jsonTexto,
      arquivoAtualTexto,
      consultadoEm,
      fonteNome: textoOpcao(opcoes, 'fonte-nome') || undefined,
      fonteUrl: textoOpcao(opcoes, 'fonte-url') || undefined,
    });
  } catch (erro) {
    console.error('[NCM] Validação falhou: ' + (erro instanceof Error ? erro.message : String(erro)));
    console.error('[NCM] Nenhum arquivo foi alterado.');
    process.exitCode = 1;
    return;
  }

  const { comparacao, novo } = plano;
  console.log('[NCM] Origem: ' + origem);
  console.log('[NCM] Versão atual no repositório: ' + plano.atual.vigenciaTexto + ' · ' + plano.atual.totalCodigos + ' códigos · hash ' + plano.atual.hashConteudo);
  console.log('[NCM] Versão coletada: ' + novo.vigenciaTexto + ' · ' + novo.totalCodigos + ' códigos · hash ' + novo.hashConteudo + ' · ato: ' + novo.ato);
  console.log('[NCM] Comparação: +' + comparacao.adicionados.length + ' / -' + comparacao.removidos.length + ' código(s); metadados alterados: ' + (comparacao.metadadosAlterados.join(', ') || 'nenhum'));
  if (comparacao.adicionados.length > 0) console.log('[NCM] Adicionados (até 20): ' + comparacao.adicionados.slice(0, 20).join(', '));
  if (comparacao.removidos.length > 0) console.log('[NCM] Removidos (até 20): ' + comparacao.removidos.slice(0, 20).join(', '));

  await registrarSaidaGithub({
    mudou: plano.mudou,
    modo: aplicar ? 'apply' : 'dry-run',
    hash_atual: plano.atual.hashConteudo ?? '',
    hash_novo: novo.hashConteudo,
    total_novo: novo.totalCodigos,
    adicionados: comparacao.adicionados.length,
    removidos: comparacao.removidos.length,
  });

  if (!plano.mudou) {
    console.log('[NCM] Sem alterações em relação à tabela versionada. Nenhum arquivo alterado.');
    return;
  }
  if (!aplicar) {
    console.log('[NCM] Modo dry-run: nenhum arquivo foi alterado. Use --apply para gravar após revisão.');
    return;
  }

  await escreverAtomico(ARQUIVO_NCM, plano.novoConteudo);
  const verificacao = spawnSync(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), 'verificar-tabelas.mjs')], {
    cwd: RAIZ_PROJETO,
    stdio: 'inherit',
  });
  if (verificacao.status !== 0) {
    await restaurarArquivo(ARQUIVO_NCM, arquivoAtualTexto);
    console.error('[NCM] Verificação pós-gravação falhou; arquivo anterior foi restaurado.');
    process.exitCode = 1;
    return;
  }
  console.log('[NCM] Tabela atualizada e integridade verificada.');
}

await main();
