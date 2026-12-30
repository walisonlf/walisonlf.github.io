/**
 * Servidor estático mínimo para a prévia do site Astro (pasta `dist`).
 * Usa apenas módulos nativos do Node — não precisa de dependências em produção.
 * Escuta em 0.0.0.0 e respeita a variável PORT fornecida pela hospedagem.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist');
const porta = Number(process.env.PORT) || 3000;
const host = '0.0.0.0';

const tipos = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.xml', 'application/xml; charset=utf-8'],
  ['.txt', 'text/plain; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.avif', 'image/avif'],
  ['.ico', 'image/x-icon'],
  ['.woff', 'font/woff'],
  ['.woff2', 'font/woff2'],
  ['.pdf', 'application/pdf'],
  ['.ics', 'text/calendar; charset=utf-8'],
  ['.webmanifest', 'application/manifest+json'],
]);

function resolverArquivo(caminhoUrl) {
  let relativo;
  try {
    relativo = decodeURIComponent(caminhoUrl);
  } catch {
    return null;
  }
  if (relativo.includes('\0')) return null;

  const candidato = path.join(raiz, relativo);
  if (candidato !== raiz && !candidato.startsWith(raiz + path.sep)) return null;

  const tentativas = [];
  if (relativo.endsWith('/')) tentativas.push(path.join(candidato, 'index.html'));
  else tentativas.push(candidato, `${candidato}.html`, path.join(candidato, 'index.html'));
  if (!path.extname(candidato) && candidato !== raiz) {
    // Já coberto por `${candidato}.html` e `index.html`.
  }

  for (const tentativa of tentativas) {
    try {
      const info = fs.statSync(tentativa);
      if (info.isFile()) return tentativa;
    } catch {
      // Segue para a próxima tentativa.
    }
  }
  return null;
}

const servidor = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'content-type': 'text/plain; charset=utf-8', allow: 'GET, HEAD' });
    res.end('Método não permitido');
    return;
  }

  let caminhoUrl;
  try {
    caminhoUrl = new URL(req.url ?? '/', 'http://localhost').pathname;
  } catch {
    caminhoUrl = '/';
  }

  let arquivo = resolverArquivo(caminhoUrl);
  let status = 200;
  if (!arquivo) {
    status = 404;
    arquivo = path.join(raiz, '404.html');
    if (!fs.existsSync(arquivo)) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Página não encontrada');
      return;
    }
  }

  const ext = path.extname(arquivo).toLowerCase();
  const cacheavel = /^\/(_astro|dados|marca|fonts?)\//.test(caminhoUrl);
  const headers = {
    'content-type': tipos.get(ext) ?? 'application/octet-stream',
    'content-length': String(fs.statSync(arquivo).size),
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'strict-origin-when-cross-origin',
    'cache-control': cacheavel ? 'public, max-age=31536000, immutable' : 'public, max-age=300',
  };

  res.writeHead(status, headers);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(arquivo)
    .on('error', () => {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    })
    .pipe(res);
});

servidor.listen(porta, host, () => {
  console.log(`WLF Soluções Fiscais — prévia estática em http://${host}:${porta}`);
});
