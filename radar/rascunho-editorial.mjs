#!/usr/bin/env node
/**
 * Gera um rascunho editorial assistido a partir de publicações reais do Radar.
 *
 * Uso:
 *   node radar/rascunho-editorial.mjs --tema="Split Payment" --dias=14 --dry-run
 *   node radar/rascunho-editorial.mjs --noticias=id1,id2 --tema="NFS-e"
 *
 * O rascunho é montado de forma determinística a partir das notícias e fontes verificáveis.
 */
import { access, mkdir, writeFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { carregarNoticias } from './lib/noticias-md.mjs';
import { DIR_NOTICIAS, RAIZ } from './lib/store.mjs';
import { dataSaoPauloISO, dataDaNoticia } from './lib/resumo-semanal.mjs';
import {
  montarRascunhoBase,
  normalizarRascunhoEditorial,
  noticiasDoTema,
  renderizarRascunhoEditorial,
  validarRascunhoEditorial,
} from './lib/editorial.mjs';

const args = process.argv.slice(2);

function valorArg(nome) {
  const prefixo = `--${nome}=`;
  const item = args.find((arg) => arg.startsWith(prefixo));
  return item ? item.slice(prefixo.length) : null;
}

if (args.includes('--ajuda') || args.includes('--help')) {
  console.log(
    'Uso: node radar/rascunho-editorial.mjs [--tema=texto] [--noticias=id1,id2] [--dias=7] [--data=AAAA-MM-DD] [--limite=8] [--titulo=texto] [--dry-run] [--saida=caminho.md] [--forcar]',
  );
  process.exit(0);
}

const dryRun = args.includes('--dry-run');
const forcar = args.includes('--forcar');
const tema = valorArg('tema') || 'Reforma Tributária';
const titulo = valorArg('titulo');
const saidaArg = valorArg('saida');
const ids = (valorArg('noticias') || '')
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean);
const diasBrutos = Number.parseInt(valorArg('dias') || '7', 10);
const dias = Number.isFinite(diasBrutos) && diasBrutos > 0 ? Math.min(diasBrutos, 120) : 7;
const limiteBruto = Number.parseInt(valorArg('limite') || '8', 10);
const limite = Number.isFinite(limiteBruto) && limiteBruto > 0 ? Math.min(limiteBruto, 15) : 8;
const dataReferencia = valorArg('data') || dataSaoPauloISO(new Date());

function somarDias(iso, quantidade) {
  const [ano, mes, dia] = iso.split('-').map(Number);
  const data = new Date(Date.UTC(ano, mes - 1, dia + quantidade));
  const y = String(data.getUTCFullYear()).padStart(4, '0');
  const m = String(data.getUTCMonth() + 1).padStart(2, '0');
  const d = String(data.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function existe(caminho) {
  try {
    await access(caminho, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

try {
  const todas = await carregarNoticias(DIR_NOTICIAS);
  let selecionadas;

  if (ids.length > 0) {
    const porId = new Map(todas.map((noticia) => [noticia.id, noticia]));
    const desconhecidas = ids.filter((id) => !porId.has(id));
    if (desconhecidas.length > 0) {
      throw new Error(`Notícia(s) não encontrada(s) no acervo: ${desconhecidas.join(', ')}`);
    }
    selecionadas = ids.map((id) => porId.get(id)).filter(Boolean);
  } else {
    const inicio = somarDias(dataReferencia, -(dias - 1));
    selecionadas = todas
      .filter((noticia) => {
        const data = dataDaNoticia(noticia);
        return Boolean(data) && data >= inicio && data <= dataReferencia;
      })
      .sort((a, b) => {
        const dataA = a.publicadoEm || a.coletadoEm || '';
        const dataB = b.publicadoEm || b.coletadoEm || '';
        return dataB.localeCompare(dataA) || a.id.localeCompare(b.id);
      });
    const doTema = noticiasDoTema(selecionadas, tema);
    if (tema && doTema.length > 0) {
      selecionadas = doTema;
    } else if (tema) {
      console.warn(`[editorial] Nenhuma notícia do período cita diretamente "${tema}"; usando as mais recentes do período.`);
    }
    selecionadas = selecionadas.slice(0, limite);
  }

  if (selecionadas.length === 0) {
    throw new Error(
      'Nenhuma publicação encontrada para o período ou ids informados. Informe --noticias=id1,id2 ou amplie --dias.',
    );
  }

  const rascunho = montarRascunhoBase({ noticias: selecionadas, tema, titulo });

  const validacao = validarRascunhoEditorial(rascunho);
  if (!validacao.ok) {
    throw new Error(`Rascunho inválido: ${validacao.erros.join('; ')}`);
  }

  const geradoEm = new Date().toISOString();
  const renderizado = renderizarRascunhoEditorial({
    rascunho,
    noticias: selecionadas,
    tema,
    geradoEm,
    iaUtilizada: false,
    iaModelo: null,
  });

  console.log(
    `Rascunho editorial determinístico de "${tema}" com ${selecionadas.length} fonte(s); sem IA externa.`,
  );

  if (dryRun) {
    console.log('');
    console.log(renderizado.markdown);
    process.exit(0);
  }

  const destino = saidaArg
    ? resolve(process.cwd(), saidaArg)
    : join(RAIZ, 'radar', 'rascunhos', renderizado.nomeSugerido);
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
  await writeFile(destino, renderizado.markdown, 'utf8');
  console.log(`Rascunho salvo em ${destino}`);
} catch (erro) {
  console.error(`Erro ao gerar rascunho editorial: ${erro?.message ?? erro}`);
  process.exit(1);
}
