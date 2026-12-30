import { mkdir, readFile, writeFile, access } from 'node:fs/promises';
import { constants } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hash, slugify, truncar } from './util.mjs';
import { detectarTextoCorrompido } from './limpeza-fonte.mjs';

export const RAIZ = fileURLToPath(new URL('../../', import.meta.url));
export const DIR_NOTICIAS = join(RAIZ, 'src', 'content', 'news');
export const CAMINHO_ESTADO = join(RAIZ, 'radar', 'state.json');
export const CAMINHO_STATUS = join(RAIZ, 'src', 'data', 'radar-status.json');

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
    'naturezaConteudo',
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
    'naturezaConteudo',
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
export function montarCorpoMarkdown(noticia) {
  const natureza = noticia.naturezaFonte ?? 'oficial';
  const ehAnalise = natureza !== 'oficial';
  const ehJornalistica = natureza === 'analise_jornalistica';
  const rotuloNatureza = ehJornalistica
    ? 'Conteúdo jornalístico complementar'
    : 'Análise jurídica complementar';
  const rotuloFonte = ehJornalistica ? 'Fonte jornalística' : 'Fonte da análise';
  const resumoAnalise =
    noticia.origemResumo === 'ia' && noticia.resumo?.trim()
      ? `Resumo automático com apoio de IA (não é texto do veículo nem análise da WLF). ${truncar(noticia.resumo, 1200)}`
      : 'Sem resumo editorial próprio. Consulte o título, a identificação da fonte e o link original.';

  if (ehAnalise) {
    return [
      `${rotuloNatureza} monitorado pelo WLF Radar Tributário. O texto pertence ao veículo de origem e é citado com link e atribuição. Conteúdo de fonte externa não é ato oficial nem confirma obrigação tributária por si só.`,
      '',
      `**${rotuloFonte}:** [${noticia.fonte}](${noticia.url})`,
      '',
      resumoAnalise,
      '',
      `**O que precisa de confirmação oficial:** ${noticia.confirmacaoOficial || 'Confirme a norma, o ato ou a decisão em fonte oficial competente.'}`,
      '',
    ].join('\n');
  }

  return [
    'Publicação monitorada pelo WLF Radar Tributário. O texto abaixo é um resumo automático do conteúdo oficial e não substitui a leitura da fonte original.',
    '',
    `**Fonte oficial:** [${noticia.fonte}](${noticia.url})`,
    '',
    truncar(noticia.resumoOficial, 1500) || 'A fonte não forneceu resumo textual. Consulte o link oficial.',
    '',
  ].join('\n');
}

export function montarArquivoMarkdown(noticia) {
  const id = noticia.id || idNoticia(noticia);
  const corpo = montarCorpoMarkdown(noticia);
  return `---\n${montarFrontmatter({ ...noticia, id })}\n---\n\n${corpo}`;
}

export async function salvarNoticia(noticia) {
  await mkdir(DIR_NOTICIAS, { recursive: true });
  const id = noticia.id || idNoticia(noticia);
  const arquivo = join(DIR_NOTICIAS, `${id}.md`);
  if (await existe(arquivo)) {
    return { id, arquivo: `src/content/news/${id}.md`, criado: false };
  }

  // Trava editorial: resumo com encoding corrompido não é publicado;
  // entra o aviso honesto com link para a fonte oficial.
  const limpa = { ...noticia, id };
  for (const campo of ['resumo', 'resumoOficial', 'oQueMudou']) {
    if (detectarTextoCorrompido(limpa[campo])) {
      console.warn(`[radar] texto corrompido em ${campo} de ${id}; resumo substituído por aviso.`);
      limpa[campo] = '';
    }
  }
  const conteudo = montarArquivoMarkdown(limpa);
  await writeFile(arquivo, conteudo, 'utf8');
  return { id, arquivo: `src/content/news/${id}.md`, criado: true };
}

/**
 * Remove do índice de deduplicação registros cujo arquivo editorial não existe.
 * Isso recupera itens coletados cujo PR de conteúdo não chegou a ser publicado.
 * Caminhos fora de src/content/news são ignorados por segurança.
 */
export async function reconciliarEstadoComNoticias(estado) {
  const removidos = [];
  for (const [id, registro] of Object.entries(estado.itens ?? {})) {
    if (!registro?.arquivo) continue;
    const caminho = resolve(RAIZ, registro.arquivo);
    if (!caminho.startsWith(`${DIR_NOTICIAS}${sep}`)) continue;
    if (!(await existe(caminho))) {
      delete estado.itens[id];
      removidos.push(id);
    }
  }
  return removidos;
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
