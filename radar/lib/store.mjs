import { mkdir, readFile, writeFile, access } from 'node:fs/promises';
import { constants } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hash, slugify, truncar } from './util.mjs';

export const RAIZ = fileURLToPath(new URL('../../', import.meta.url));
export const DIR_NOTICIAS = join(RAIZ, 'src', 'content', 'news');
export const CAMINHO_ESTADO = join(RAIZ, 'radar', 'state.json');
export const CAMINHO_STATUS = join(RAIZ, 'src', 'data', 'radar-status.json');
export const CAMINHO_CACHE_IA = join(RAIZ, 'radar', 'ai-cache.json');

async function existe(caminho) {
  try {
    await access(caminho, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

async function lerJSON(caminho, fallback) {
  try {
    const texto = await readFile(caminho, 'utf8');
    return JSON.parse(texto);
  } catch {
    return fallback;
  }
}

export async function lerEstado() {
  const estado = await lerJSON(CAMINHO_ESTADO, null);
  if (!estado || typeof estado !== 'object' || !estado.itens) {
    return { versao: 1, atualizadoEm: null, itens: {} };
  }
  return estado;
}

export async function salvarEstado(estado) {
  await mkdir(join(RAIZ, 'radar'), { recursive: true });
  const conteudo = `${JSON.stringify(estado, null, 2)}\n`;
  await writeFile(CAMINHO_ESTADO, conteudo, 'utf8');
}

export async function lerStatus() {
  return lerJSON(CAMINHO_STATUS, {
    versao: 1,
    ultimaTentativa: null,
    ultimaExecucaoOk: null,
    itensDeduplicados: 0,
    totalNovos: 0,
    fontes: [],
    aviso: 'Nenhuma coleta realizada ainda.',
  });
}

export async function salvarStatus(status) {
  await mkdir(join(RAIZ, 'src', 'data'), { recursive: true });
  await writeFile(CAMINHO_STATUS, `${JSON.stringify(status, null, 2)}\n`, 'utf8');
}

/**
 * Cache de verificação de fidelidade. Fica versionado no repositório para
 * evitar reprocessar a mesma publicação a cada execução do workflow.
 * Contém apenas metadados de verificação — nunca a chave ou dados de cliente.
 */
export async function lerCacheIA() {
  const cache = await lerJSON(CAMINHO_CACHE_IA, null);
  if (!cache || typeof cache !== 'object' || !cache.entradas || typeof cache.entradas !== 'object') {
    return { versao: 1, atualizadoEm: null, entradas: {} };
  }
  return cache;
}

export async function salvarCacheIA(cache) {
  await mkdir(join(RAIZ, 'radar'), { recursive: true });
  await writeFile(CAMINHO_CACHE_IA, `${JSON.stringify(cache, null, 2)}\n`, 'utf8');
}

function serializarYaml(valor) {
  if (typeof valor === 'boolean' || typeof valor === 'number') return String(valor);
  if (Array.isArray(valor)) return JSON.stringify(valor);
  return JSON.stringify(String(valor ?? ''));
}

function vazio(valor) {
  if (valor === undefined || valor === null) return true;
  if (Array.isArray(valor)) return valor.length === 0;
  return typeof valor === 'string' && valor.trim() === '';
}

export function montarFrontmatter(noticia) {
  const chaves = [
    'id',
    'titulo',
    'fonte',
    'fonteId',
    'orgao',
    'url',
    'publicadoEm',
    'coletadoEm',
    'categoria',
    'relevancia',
    'motivoRelevancia',
    'resumoOficial',
    'resumo',
    'analiseWlf',
    'origemResumo',
    'naturezaFonte',
    'statusVerificacao',
    'oQueInforma',
    'interpretacaoAnalise',
    'impactoEmpresarial',
    'confirmacaoOficial',
    'oQueMudou',
    'quemAfetado',
    'prazo',
    'acaoSugerida',
    'trechoApoio',
    'confianca',
    'iaModelo',
    'iaVerificacao',
    'verificado',
    'revisado',
  ];

  // Campos opcionais vazios são omitidos para não poluir o frontmatter.
  const opcionais = new Set([
    'naturezaFonte',
    'statusVerificacao',
    'oQueInforma',
    'interpretacaoAnalise',
    'impactoEmpresarial',
    'confirmacaoOficial',
    'oQueMudou',
    'quemAfetado',
    'prazo',
    'acaoSugerida',
    'trechoApoio',
    'confianca',
    'iaModelo',
    'iaVerificacao',
  ]);

  return chaves
    .filter((chave) => !(opcionais.has(chave) && vazio(noticia[chave])))
    .map((chave) => `${chave}: ${serializarYaml(noticia[chave])}`)
    .join('\n');
}

export function idNoticia(noticia) {
  const dia = (noticia.publicadoEm || noticia.coletadoEm || new Date().toISOString()).slice(0, 10);
  const base = slugify(noticia.titulo, 68) || 'publicacao';
  const sufixo = hash(noticia.url).slice(0, 8);
  return `${dia}-${base}-${sufixo}`;
}

/**
 * Cria o arquivo Markdown apenas se ele ainda não existir.
 * Nunca sobrescreve nem apaga conteúdo já publicado.
 */
export async function salvarNoticia(noticia) {
  await mkdir(DIR_NOTICIAS, { recursive: true });
  const id = noticia.id || idNoticia(noticia);
  const arquivo = join(DIR_NOTICIAS, `${id}.md`);
  if (await existe(arquivo)) {
    return { id, arquivo: `src/content/news/${id}.md`, criado: false };
  }

  const ehAnalise =
    noticia.naturezaFonte && noticia.naturezaFonte !== 'oficial';
  const resumoAnalise =
    noticia.origemResumo === 'ia' && noticia.resumo?.trim()
      ? `Resumo automático com apoio de IA (não é texto do veículo nem análise da WLF). ${truncar(noticia.resumo, 1200)}`
      : 'Sem resumo editorial próprio. Consulte o título, a identificação da fonte e o link original.';
  const corpo = ehAnalise
    ? [
        'Análise jornalística/jurídica complementar monitorada pelo WLF Radar Tributário. O texto pertence ao veículo de origem e é citado com link e atribuição; a natureza da fonte é externa e não é ato oficial. A ConJur é análise jurídica complementar e não confirma obrigação tributária por si só.',
        '',
        `**Fonte da análise:** [${noticia.fonte}](${noticia.url})`,
        '',
        resumoAnalise,
        '',
        `**O que precisa de confirmação oficial:** ${noticia.confirmacaoOficial || 'Confirme a norma, o ato ou a decisão em fonte oficial competente.'}`,
        '',
      ].join('\n')
    : [
        'Publicação monitorada pelo WLF Radar Tributário. O texto abaixo é um resumo automático do conteúdo oficial e não substitui a leitura da fonte original.',
        '',
        `**Fonte oficial:** [${noticia.fonte}](${noticia.url})`,
        '',
        truncar(noticia.resumoOficial, 1500) || 'A fonte não forneceu resumo textual. Consulte o link oficial.',
        '',
      ].join('\n');

  const conteudo = `---\n${montarFrontmatter({ ...noticia, id })}\n---\n\n${corpo}`;
  await writeFile(arquivo, conteudo, 'utf8');
  return { id, arquivo: `src/content/news/${id}.md`, criado: true };
}

export function indexarEstado(estado) {
  const urls = new Set();
  const titulos = new Set();
  const registros = [];
  for (const [id, registro] of Object.entries(estado.itens ?? {})) {
    if (!registro) continue;
    if (registro.urlCanonica) urls.add(registro.urlCanonica);
    if (registro.chaveTitulo) titulos.add(registro.chaveTitulo);
    registros.push({ id, ...registro });
  }
  return { urls, titulos, registros };
}
