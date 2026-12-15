#!/usr/bin/env node
/**
 * Gera um rascunho de resumo semanal do Radar Tributário em Markdown.
 *
 * Uso:
 *   node radar/resumo-semanal.mjs --dry-run
 *   node radar/resumo-semanal.mjs --data=2026-12-15
 *
 * O arquivo é salvo em radar/rascunhos/ (fora do site publicado) e nunca
 * sobrescreve um rascunho existente sem --forcar.
 */
import { access, mkdir, writeFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { carregarNoticias } from './lib/noticias-md.mjs';
import { DIR_NOTICIAS, RAIZ } from './lib/store.mjs';
import {
  dataSaoPauloISO,
  gerarResumoMarkdown,
  intervaloSemana,
  nomeArquivoResumo,
  rotuloPeriodo,
} from './lib/resumo-semanal.mjs';

const args = process.argv.slice(2);

function valorArg(nome) {
  const prefixo = `--${nome}=`;
  const item = args.find((arg) => arg.startsWith(prefixo));
  return item ? item.slice(prefixo.length) : null;
}

if (args.includes('--ajuda') || args.includes('--help')) {
  console.log('Uso: node radar/resumo-semanal.mjs [--dry-run] [--data=AAAA-MM-DD] [--saida=caminho.md] [--forcar]');
  process.exit(0);
}

const dryRun = args.includes('--dry-run');
const forcar = args.includes('--forcar');
const dataReferencia = valorArg('data') || dataSaoPauloISO(new Date());
const saidaArg = valorArg('saida');

async function existe(caminho) {
  try {
    await access(caminho, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

try {
  const { inicio, fim } = intervaloSemana(dataReferencia);
  const noticias = await carregarNoticias(DIR_NOTICIAS);
  const resultado = gerarResumoMarkdown({
    noticias,
    dataReferencia,
    geradoEm: new Date().toISOString(),
  });

  console.log(
    `Semana ${rotuloPeriodo(inicio, fim)}: ${resultado.total} publicação(ões) selecionada(s) de ${noticias.length} no acervo.`,
  );

  if (dryRun) {
    console.log('');
    console.log(resultado.markdown);
    process.exit(0);
  }

  const destino = saidaArg
    ? resolve(process.cwd(), saidaArg)
    : join(RAIZ, 'radar', 'rascunhos', nomeArquivoResumo(inicio));
  const relativo = relative(RAIZ, destino).replace(/\\/g, '/');
  if (relativo.startsWith('src/') || (!relativo.startsWith('..') && !relativo.startsWith('radar/rascunhos/'))) {
    console.error('Rascunhos só podem ser gravados em radar/rascunhos/. Nada foi escrito em src/.');
    process.exit(1);
  }
  if ((await existe(destino)) && !forcar) {
    console.error(`O rascunho já existe: ${destino}. Use --forcar para sobrescrever após revisar.`);
    process.exit(1);
  }

  await mkdir(dirname(destino), { recursive: true });
  await writeFile(destino, resultado.markdown, 'utf8');
  console.log(`Rascunho salvo em ${destino}`);
} catch (erro) {
  console.error(`Erro ao gerar resumo semanal: ${erro?.message ?? erro}`);
  process.exit(1);
}
