#!/usr/bin/env node
/**
 * Atualização controlada do snapshot cCredPres.
 * Padrão dry-run; --apply exige versão, ato e data de publicação explicitamente informados.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  RAIZ_PROJETO,
  argumentos,
  buscarTexto,
  escreverAtomico,
  hojeIso,
  registrarSaidaGithub,
  restaurarArquivo,
  textoOpcao,
} from './comum.mjs';
import { CREDITO_PRESUMIDO_URL, compararCreditoPresumido, extrairCreditoPresumidoHtml, gerarArquivoCreditoPresumido, hashCreditoPresumidoDados } from './credito-presumido-core.mjs';
import { CREDITO_PRESUMIDO_IBSCBS, CREDITO_PRESUMIDO_OFICIAL } from '../../src/data/tabelas/credito-presumido-oficial.ts';

const opcoes = argumentos();
const aplicar = Boolean(opcoes.apply);
const arquivoFonte = textoOpcao(opcoes, 'arquivo');
const url = textoOpcao(opcoes, 'url') || CREDITO_PRESUMIDO_URL;

async function main() {
  const caminhoArquivo = fileURLToPath(new URL('../../src/data/tabelas/credito-presumido-oficial.ts', import.meta.url));
  const arquivoAtual = await fs.readFile(caminhoArquivo, 'utf8');
  let html;
  try {
    if (arquivoFonte) html = await fs.readFile(arquivoFonte, 'utf8');
    else {
      const resposta = await buscarTexto(url, { timeoutMs: 60000, tentativas: 2, accept: 'text/html,*/*' });
      html = resposta.texto;
    }
  } catch (erro) {
    console.error('[cCredPres] Falha na coleta: ' + (erro instanceof Error ? erro.message : String(erro)));
    console.error('[cCredPres] Nenhum arquivo foi alterado.');
    process.exitCode = 1;
    return;
  }

  let nova;
  try {
    nova = extrairCreditoPresumidoHtml(html);
  } catch (erro) {
    console.error('[cCredPres] Validação da fonte falhou: ' + (erro instanceof Error ? erro.message : String(erro)));
    console.error('[cCredPres] Nenhum arquivo foi alterado.');
    process.exitCode = 1;
    return;
  }

  const atual = CREDITO_PRESUMIDO_IBSCBS;
  const comparacao = compararCreditoPresumido(atual, nova);
  const hashAtual = hashCreditoPresumidoDados(atual);
  const hashNovo = hashCreditoPresumidoDados(nova);
  console.log('[cCredPres] Origem: ' + (arquivoFonte || url));
  console.log('[cCredPres] Base local: ' + atual.length + ' códigos · ' + CREDITO_PRESUMIDO_OFICIAL.versao + ' · hash ' + hashAtual);
  console.log('[cCredPres] Fonte: ' + nova.length + ' códigos · hash ' + hashNovo);
  console.log('[cCredPres] Comparação: +' + comparacao.adicionados.length + ' / -' + comparacao.removidos.length + ' códigos; alterados: ' + comparacao.alterados.length);
  if (comparacao.adicionados.length) console.log('[cCredPres] Adicionados: ' + comparacao.adicionados.join(', '));
  if (comparacao.removidos.length) console.log('[cCredPres] Removidos: ' + comparacao.removidos.join(', '));
  if (comparacao.alterados.length) console.log('[cCredPres] Alterados: ' + comparacao.alterados.join(', '));

  await registrarSaidaGithub({
    mudou: comparacao.mudou,
    hash_atual: hashAtual,
    hash_novo: hashNovo,
    total_codigos: nova.length,
    modo: aplicar ? 'apply' : 'dry-run',
  });

  if (!comparacao.mudou) {
    console.log('[cCredPres] Nenhuma diferença encontrada; nenhum arquivo foi alterado.');
    return;
  }
  if (!aplicar) {
    console.log('[cCredPres] Dry-run: nenhum arquivo foi alterado. Revise as diferenças antes de usar --apply.');
    return;
  }

  const versao = textoOpcao(opcoes, 'versao');
  const ato = textoOpcao(opcoes, 'ato');
  const publicadoEm = textoOpcao(opcoes, 'publicado-em');
  if (!versao || !ato || !publicadoEm) {
    console.error('[cCredPres] Para aplicar uma alteração, informe --versao, --ato e --publicado-em após confirmar a nova publicação oficial.');
    process.exitCode = 1;
    return;
  }
  let plano;
  try {
    plano = gerarArquivoCreditoPresumido(nova, {
      versao,
      ato,
      publicadoEm,
      consultadoEm: textoOpcao(opcoes, 'consultado-em') || hojeIso(),
      fonteUrl: textoOpcao(opcoes, 'fonte-url') || url,
    });
  } catch (erro) {
    console.error('[cCredPres] Não foi possível gerar o snapshot: ' + (erro instanceof Error ? erro.message : String(erro)));
    process.exitCode = 1;
    return;
  }

  await escreverAtomico(caminhoArquivo, plano.conteudo);
  const verificacao = spawnSync(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), 'verificar-tabelas.mjs')], {
    cwd: RAIZ_PROJETO,
    stdio: 'inherit',
  });
  if (verificacao.status !== 0) {
    await restaurarArquivo(caminhoArquivo, arquivoAtual);
    console.error('[cCredPres] Integridade pós-gravação falhou; snapshot anterior restaurado.');
    process.exitCode = 1;
    return;
  }
  console.log('[cCredPres] Snapshot atualizado e integridade verificada. Revise o diff e os atos antes de publicar.');
}

await main();
