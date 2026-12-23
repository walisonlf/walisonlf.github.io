/**
 * Verifica links internos do build estático em dist/.
 * Uso: node scripts/check-links.mjs
 * Sai com código 1 se encontrar links internos quebrados.
 */
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(raiz, 'dist');

async function listarHtml(dir) {
  const entradas = await readdir(dir, { withFileTypes: true });
  const arquivos = [];
  for (const entrada of entradas) {
    const completo = path.join(dir, entrada.name);
    if (entrada.isDirectory()) arquivos.push(...(await listarHtml(completo)));
    else if (entrada.name.endsWith('.html')) arquivos.push(completo);
  }
  return arquivos;
}

async function existe(caminho) {
  try {
    const info = await stat(caminho);
    return info.isFile();
  } catch {
    return false;
  }
}

async function resolver(caminhoUrl) {
  const semHash = caminhoUrl.split('#')[0].split('?')[0];
  if (!semHash) return true;
  const decodificado = decodeURIComponent(semHash);
  const relativo = decodificado.replace(/^\/+/, '');
  const alvo = path.join(dist, relativo);
  if (relativo === '' || relativo.endsWith('/')) {
    return (await existe(path.join(alvo, 'index.html'))) || (await existe(path.join(dist, 'index.html')));
  }
  if (await existe(alvo)) return true;
  if (await existe(path.join(alvo, 'index.html'))) return true;
  if (await existe(`${alvo}.html`)) return true;
  return false;
}

const htmls = await listarHtml(dist);
const quebrados = [];
let totalLinks = 0;

for (const arquivo of htmls) {
  const conteudo = await readFile(arquivo, 'utf8');
  const urls = new Set();
  for (const match of conteudo.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const url = match[1];
    if (!url.startsWith('/') || url.startsWith('//')) continue;
    // Barras duplicadas no caminho podem ser normalizadas pelo servidor e
    // esconder URLs malformadas; trate-as como falha explícita do build.
    const caminho = url.split(/[?#]/, 1)[0];
    if (caminho.slice(1).includes('//')) {
      quebrados.push({ pagina: path.relative(dist, arquivo), url, motivo: 'barra duplicada no caminho' });
      continue;
    }
    urls.add(url);
  }
  for (const url of urls) {
    totalLinks += 1;
    if (!(await resolver(url))) {
      quebrados.push({ pagina: path.relative(dist, arquivo), url });
    }
  }
}

if (quebrados.length > 0) {
  console.error(`Links internos quebrados: ${quebrados.length}`);
  for (const item of quebrados) console.error(`- ${item.pagina} -> ${item.url}`);
  process.exit(1);
}

console.log(`OK: ${totalLinks} referências internas verificadas em ${htmls.length} páginas.`);
