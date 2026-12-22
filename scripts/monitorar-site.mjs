/**
 * Monitoramento público do site WLF (custo zero, roda no GitHub Actions).
 *
 * Verifica, no site publicado (não no build local):
 *  1. páginas-chave respondem 200 e contêm o marcador esperado;
 *  2. links internos encontrados nessas páginas não estão quebrados.
 *
 * Uso: node scripts/monitorar-site.mjs [--relatorio <arquivo.md>]
 * Variável opcional: SITE_BASE_URL (padrão https://wlfsolucoesfiscais.online)
 * Sai com código 1 se algo falhar (após 1 nova tentativa por URL).
 */
import { writeFile } from 'node:fs/promises';

const BASE = (process.env.SITE_BASE_URL || 'https://wlfsolucoesfiscais.online').replace(/\/+$/, '');
const TIMEOUT_MS = 20_000;
const MAX_LINKS = 250;

/** Páginas-chave: caminho + texto que precisa existir no HTML publicado. */
const PAGINAS_CHAVE = [
  { caminho: '/', marcador: 'WLF Soluções Fiscais' },
  { caminho: '/consultoria-fiscal', marcador: 'WLF' },
  { caminho: '/servicos-e-planos', marcador: 'WLF' },
  { caminho: '/reforma-tributaria', marcador: 'WLF' },
  { caminho: '/ferramentas', marcador: 'WLF' },
  { caminho: '/guias', marcador: 'WLF' },
  { caminho: '/radar-tributario', marcador: 'WLF' },
  { caminho: '/sobre', marcador: 'Walison' },
  { caminho: '/contato', marcador: 'WLF' },
];

async function buscar(url) {
  let ultimoErro;
  for (let tentativa = 1; tentativa <= 2; tentativa += 1) {
    try {
      const resposta = await fetch(url, {
        redirect: 'follow',
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { 'user-agent': 'WLF-monitor-site/1.0 (+https://wlfsolucoesfiscais.online)' },
      });
      const texto = await resposta.text();
      return { status: resposta.status, texto, urlFinal: resposta.url };
    } catch (erro) {
      ultimoErro = erro;
      if (tentativa === 1) await new Promise((r) => setTimeout(r, 3_000));
    }
  }
  return { status: 0, texto: '', urlFinal: url, erro: String(ultimoErro?.message || ultimoErro) };
}

const falhas = [];
const htmls = new Map();

for (const pagina of PAGINAS_CHAVE) {
  const url = `${BASE}${pagina.caminho}`;
  const r = await buscar(url);
  if (r.status !== 200) {
    falhas.push(`Página-chave ${pagina.caminho} respondeu ${r.status || `erro (${r.erro})`}`);
    continue;
  }
  if (!r.texto.includes(pagina.marcador)) {
    falhas.push(`Página-chave ${pagina.caminho} sem o marcador esperado "${pagina.marcador}"`);
    continue;
  }
  htmls.set(pagina.caminho, r.texto);
  console.log(`OK página-chave ${pagina.caminho} (200)`);
}

/** Links internos (href/src absolutos do próprio domínio ou relativos à raiz). */
const links = new Map(); // caminho -> página onde foi encontrado
for (const [origem, html] of htmls) {
  for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const bruto = match[1].trim();
    if (!bruto || bruto.startsWith('#') || bruto.startsWith('mailto:') || bruto.startsWith('tel:')) continue;
    let caminho;
    if (bruto.startsWith(`${BASE}/`) || bruto === BASE) caminho = bruto.slice(BASE.length) || '/';
    else if (bruto.startsWith('/') && !bruto.startsWith('//')) caminho = bruto;
    else continue; // externo: fora do escopo (evita falso alerta por site de terceiro)
    caminho = caminho.split('#')[0];
    if (!caminho) continue;
    if (!links.has(caminho)) links.set(caminho, origem);
  }
}

const listaLinks = [...links.entries()].slice(0, MAX_LINKS);
let linksOk = 0;
/** Pool simples: até 8 requisições simultâneas (gentil com o site, rápido no Actions). */
let proximo = 0;
async function trabalhador() {
  while (proximo < listaLinks.length) {
    const [caminho, origem] = listaLinks[proximo];
    proximo += 1;
    const r = await buscar(`${BASE}${caminho}`);
    if (r.status >= 200 && r.status < 400) {
      linksOk += 1;
    } else {
      falhas.push(`Link interno quebrado: ${caminho} (encontrado em ${origem}) respondeu ${r.status || `erro (${r.erro})`}`);
    }
  }
}
await Promise.all(Array.from({ length: 8 }, () => trabalhador()));
console.log(`Links internos verificados: ${listaLinks.length} (${linksOk} ok)`);

const agora = new Date().toISOString();
const relatorio = [
  `## Monitoramento do site WLF — ${agora}`,
  '',
  `- Base verificada: ${BASE}`,
  `- Páginas-chave: ${htmls.size}/${PAGINAS_CHAVE.length} ok`,
  `- Links internos: ${linksOk}/${listaLinks.length} ok`,
  '',
  ...(falhas.length
    ? ['### Falhas encontradas', '', ...falhas.map((f) => `- ${f}`)]
    : ['Nenhuma falha: site no ar e links internos íntegros.']),
  '',
].join('\n');

console.log(relatorio);
const idx = process.argv.indexOf('--relatorio');
if (idx !== -1 && process.argv[idx + 1]) {
  await writeFile(process.argv[idx + 1], relatorio, 'utf8');
}
if (process.env.GITHUB_STEP_SUMMARY) {
  await writeFile(process.env.GITHUB_STEP_SUMMARY, `${relatorio}\n`, { flag: 'a' });
}

if (falhas.length > 0) {
  console.error(`FALHA: ${falhas.length} problema(s) no site publicado.`);
  process.exit(1);
}
console.log('OK: site no ar, páginas-chave e links internos íntegros.');
