#!/usr/bin/env node
/**
 * Coleta e atualização controlada da tabela oficial de CST/cClassTrib (IBS/CBS).
 * Fonte: página oficial do Portal DF-e SVRS (bloco JSON dadosOriginais).
 * Padrão: dry-run. Use --apply para gravar após revisão; a integridade é
 * verificada em seguida e o arquivo anterior é restaurado se a verificação falhar.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  ARQUIVO_CLASSIFICACAO,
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
  CLASSIFICACAO_URL,
  prepararAtualizacaoClassificacao,
} from './classificacao-core.mjs';
import {
  CLASSIFICACAO_TRIBUTARIA_OFICIAL,
  CST_IBSCBS,
  CCLASS_TRIB,
} from '../../src/data/tabelas/classificacao-tributaria-oficial.ts';

const opcoes = argumentos();
const aplicar = Boolean(opcoes.apply);
const incluirDescricoes = Boolean(opcoes['incluir-descricoes']);
const url = textoOpcao(opcoes, 'url') || CLASSIFICACAO_URL;
const arquivoFonte = textoOpcao(opcoes, 'arquivo');
const consultadoEm = textoOpcao(opcoes, 'consultado-em') || hojeIso();

async function main() {
  const arquivoAtualTexto = await fs.readFile(ARQUIVO_CLASSIFICACAO, 'utf8');
  let html;
  const origem = arquivoFonte ? 'arquivo local ' + arquivoFonte : 'download oficial ' + url;
  try {
    if (arquivoFonte) html = await fs.readFile(arquivoFonte, 'utf8');
    else {
      const resposta = await buscarTexto(url, { timeoutMs: 60000, tentativas: 2, accept: 'text/html,*/*' });
      html = resposta.texto;
    }
  } catch (erro) {
    console.error('[Classificação] Falha na coleta (' + origem + '): ' + (erro instanceof Error ? erro.message : String(erro)));
    console.error('[Classificação] Nenhum arquivo foi alterado.');
    process.exitCode = 1;
    return;
  }

  const metaAtual = {
    versao: CLASSIFICACAO_TRIBUTARIA_OFICIAL.versao,
    ato: CLASSIFICACAO_TRIBUTARIA_OFICIAL.ato,
    publicadoEm: CLASSIFICACAO_TRIBUTARIA_OFICIAL.publicadoEm,
    fonteNome: CLASSIFICACAO_TRIBUTARIA_OFICIAL.fonteNome,
    fonteUrl: CLASSIFICACAO_TRIBUTARIA_OFICIAL.fonteUrl,
    consultadoEm: CLASSIFICACAO_TRIBUTARIA_OFICIAL.consultadoEm,
    hashConteudo: CLASSIFICACAO_TRIBUTARIA_OFICIAL.hashConteudo,
  };
  const metaNovos = {};
  if (textoOpcao(opcoes, 'versao')) metaNovos.versao = textoOpcao(opcoes, 'versao');
  if (textoOpcao(opcoes, 'ato')) metaNovos.ato = textoOpcao(opcoes, 'ato');
  if (textoOpcao(opcoes, 'publicado-em')) metaNovos.publicadoEm = textoOpcao(opcoes, 'publicado-em');
  if (textoOpcao(opcoes, 'fonte-nome')) metaNovos.fonteNome = textoOpcao(opcoes, 'fonte-nome');
  if (textoOpcao(opcoes, 'fonte-url')) metaNovos.fonteUrl = textoOpcao(opcoes, 'fonte-url');

  let plano;
  try {
    plano = prepararAtualizacaoClassificacao({
      html,
      atual: { cst: CST_IBSCBS, cclass: CCLASS_TRIB },
      metaAtual,
      metaNovos,
      consultadoEm,
      incluirDescricoes,
    });
  } catch (erro) {
    console.error('[Classificação] Validação falhou: ' + (erro instanceof Error ? erro.message : String(erro)));
    console.error('[Classificação] Nenhum arquivo foi alterado.');
    process.exitCode = 1;
    return;
  }

  const { nova, comparacao, meta } = plano;
  console.log('[Classificação] Origem: ' + origem);
  console.log('[Classificação] Versão no repositório: ' + metaAtual.versao + ' · ' + CST_IBSCBS.length + ' CST e ' + CCLASS_TRIB.length + ' cClassTrib · hash ' + (metaAtual.hashConteudo ?? '—'));
  console.log('[Classificação] Fonte coletada: ' + nova.totalCst + ' CST e ' + nova.totalCClassTrib + ' cClassTrib · maior data de publicação ' + (nova.maiorAtualizacao ?? 'não informada'));
  console.log('[Classificação] Comparação: +' + comparacao.adicionados.length + ' / -' + comparacao.removidos.length + ' cClassTrib; vínculos alterados: ' + comparacao.vinculosAlterados.length + '; CST +' + comparacao.cstAdicionados.length + '/-' + comparacao.cstRemovidos.length + '; descrições diferentes: ' + comparacao.descricoesDiferentes);
  if (comparacao.adicionados.length > 0) console.log('[Classificação] Adicionados (até 20): ' + comparacao.adicionados.slice(0, 20).join(', '));
  if (comparacao.removidos.length > 0) console.log('[Classificação] Removidos (até 20): ' + comparacao.removidos.slice(0, 20).join(', '));
  if (comparacao.vinculosAlterados.length > 0) console.log('[Classificação] Vínculos alterados: ' + comparacao.vinculosAlterados.slice(0, 10).map((item) => item.codigo + ' ' + item.de + '→' + item.para).join('; '));
  if (comparacao.descricoesAlteradas.length > 0) {
    console.log('[Classificação] Diferenças individuais de redação (até 30):');
    for (const item of comparacao.descricoesAlteradas.slice(0, 30)) {
      console.log('  - ' + item.tipo + ' ' + item.codigo + ': "' + item.de + '" → "' + item.para + '"');
    }
    if (comparacao.descricoesAlteradas.length > 30) {
      console.log('  ... ' + (comparacao.descricoesAlteradas.length - 30) + ' diferença(s) adicional(is) não exibidas.');
    }
  }
  if (comparacao.descricoesDiferentes > 0 && !incluirDescricoes) {
    console.log('[Classificação] Aviso: as diferenças acima não serão gravadas sem --incluir-descricoes e revisão humana.');
  }
  if (!plano.mudou && !comparacao.estruturalMudou) {
    console.log('[Classificação] Sem alteração estrutural ou de metadados em relação à base versionada.');
  }

  await registrarSaidaGithub({
    mudou: plano.mudou,
    modo: aplicar ? 'apply' : 'dry-run',
    hash_atual: metaAtual.hashConteudo ?? '',
    hash_novo: plano.hashConteudo ?? '',
    total_cst: nova.totalCst,
    total_cclass: nova.totalCClassTrib,
    descricoes_diferentes: comparacao.descricoesDiferentes,
  });

  if (!plano.mudou) {
    console.log('[Classificação] Nenhum arquivo foi alterado.');
    return;
  }
  if (!aplicar) {
    console.log('[Classificação] Modo dry-run: nenhum arquivo foi alterado. Use --apply para gravar após revisão.');
    return;
  }
  if (!plano.novoConteudo) {
    console.error('[Classificação] Conteúdo gerado ausente; nada foi gravado.');
    process.exitCode = 1;
    return;
  }

  await escreverAtomico(ARQUIVO_CLASSIFICACAO, plano.novoConteudo);
  const verificacao = spawnSync(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), 'verificar-tabelas.mjs')], {
    cwd: RAIZ_PROJETO,
    stdio: 'inherit',
  });
  if (verificacao.status !== 0) {
    await restaurarArquivo(ARQUIVO_CLASSIFICACAO, arquivoAtualTexto);
    console.error('[Classificação] Verificação pós-gravação falhou; arquivo anterior foi restaurado.');
    process.exitCode = 1;
    return;
  }
  console.log('[Classificação] Tabela atualizada e integridade verificada.');
}

await main();
