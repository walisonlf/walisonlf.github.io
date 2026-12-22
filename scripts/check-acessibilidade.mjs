import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

/**
 * Validação pós-build de acessibilidade (custo zero, sem requisições externas).
 *
 * Lê o HTML estático gerado em dist/ e falha (exit 1) apenas em problemas
 * objetivos e de alto impacto para quem usa leitor de tela ou teclado:
 * - página sem lang="pt-BR" ou sem exatamente um <main>;
 * - imagem sem atributo alt;
 * - iframe sem title;
 * - link ou botão sem nome acessível (texto, aria-label, aria-labelledby,
 *   title ou alt de imagem interna);
 * - campo de formulário sem rótulo (label associado, label ancestral,
 *   aria-label ou aria-labelledby; placeholder não conta como rótulo);
 * - id duplicado na mesma página;
 * - tabindex positivo (quebra a ordem natural do teclado).
 *
 * Saltos de nível de título (ex.: h2 -> h4) são apenas avisos: aparecem no
 * log do CI para revisão, mas não bloqueiam a publicação.
 *
 * Roda automaticamente no CI porque `npm run check:seo` encadeia este script,
 * e tanto o workflow de verificação de PR quanto o de publicação já executam
 * `check:seo` após o build. Também pode ser rodado sozinho: `npm run check:a11y`.
 */
const wd = process.cwd();
const dist = path.join(wd, 'dist');
const carregar = createRequire(path.join(wd, 'package.json'));
const cheerio = carregar('cheerio');

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

if (!fs.existsSync(dist)) {
  console.error('ERRO: dist/ não encontrado. Rode npm run build antes de check:a11y.');
  process.exit(1);
}

const erros = [];
const avisos = [];
const files = walk(dist);

const textoLimpo = (valor) => String(valor ?? '').replace(/\s+/g, ' ').trim();

for (const file of files) {
  const rel = path.relative(dist, file).replace(/\\/g, '/');
  const route = '/' + rel.replace(/index\.html$/, '').replace(/\/$/, '') + (rel === 'index.html' ? '' : '/');
  const $ = cheerio.load(fs.readFileSync(file, 'utf8'));

  // /radar/ e redirect estatico (meta refresh) para /radar-tributario/:
  // nao e pagina de conteudo acessivel, e passagem imediata.
  if (route === '/radar/' || route === '/consultoria/') continue;

  if ($('html').attr('lang') !== 'pt-BR') {
    erros.push(`${route}: html sem lang="pt-BR"`);
  }

  const mains = $('main').length;
  if (mains !== 1) {
    erros.push(`${route}: ${mains} elemento(s) <main> (esperado exatamente 1)`);
  }

  // ids duplicados quebram âncoras, labels e aria-labelledby.
  const ids = new Map();
  $('[id]').each((_, el) => {
    const id = $(el).attr('id');
    ids.set(id, (ids.get(id) ?? 0) + 1);
  });
  for (const [id, total] of ids) {
    if (total > 1) erros.push(`${route}: id duplicado "${id}" (${total}x)`);
  }

  $('img:not([alt])').each((_, el) => {
    erros.push(`${route}: imagem sem alt (${$(el).attr('src') || 'sem src'})`);
  });

  $('iframe').each((_, el) => {
    if (!textoLimpo($(el).attr('title'))) {
      erros.push(`${route}: iframe sem title (${$(el).attr('src') || 'sem src'})`);
    }
  });

  $('[tabindex]').each((_, el) => {
    const valor = Number.parseInt($(el).attr('tabindex'), 10);
    if (Number.isFinite(valor) && valor > 0) {
      erros.push(`${route}: tabindex positivo (${valor}) em <${el.tagName.toLowerCase()}>`);
    }
  });

  const nomeAcessivel = (el) => {
    const node = $(el);
    const rotuloPorIds = textoLimpo(node.attr('aria-labelledby'))
      .split(' ')
      .filter(Boolean)
      .map((id) => textoLimpo($(`[id="${id.replace(/"/g, '\\"')}"]`).first().text()))
      .join(' ');
    return (
      textoLimpo(node.attr('aria-label')) ||
      rotuloPorIds ||
      textoLimpo(node.text()) ||
      textoLimpo(node.find('img[alt]').first().attr('alt')) ||
      textoLimpo(node.attr('title'))
    );
  };

  $('a[href], button').each((_, el) => {
    if ($(el).attr('aria-hidden') === 'true') return;
    if (!nomeAcessivel(el)) {
      const destino = $(el).attr('href') || $(el).attr('class') || '';
      erros.push(`${route}: <${el.tagName.toLowerCase()}> sem nome acessível (${destino})`);
    }
  });

  const tiposIsentos = new Set(['hidden', 'submit', 'button', 'reset']);
  $('input, select, textarea').each((_, el) => {
    const node = $(el);
    const tipo = textoLimpo(node.attr('type')).toLowerCase();
    if (el.tagName.toLowerCase() === 'input' && tiposIsentos.has(tipo)) return;
    if (node.attr('hidden') !== undefined || node.attr('aria-hidden') === 'true') return;
    if (tipo === 'image') {
      if (!textoLimpo(node.attr('alt'))) erros.push(`${route}: input type=image sem alt`);
      return;
    }
    const id = node.attr('id');
    const temLabel =
      textoLimpo(node.attr('aria-label')) ||
      textoLimpo(node.attr('aria-labelledby')) ||
      (id && $(`label[for="${id}"]`).length > 0) ||
      node.closest('label').length > 0;
    if (!temLabel) {
      erros.push(
        `${route}: campo sem rótulo (<${el.tagName.toLowerCase()}${id ? ` id="${id}"` : ''}${tipo ? ` type="${tipo}"` : ''}>)`,
      );
    }
  });

  // Avisos: ordem dos títulos ajuda leitor de tela, mas não bloqueia deploy.
  let nivelAnterior = 0;
  $('h1, h2, h3, h4, h5, h6').each((_, el) => {
    const nivel = Number(el.tagName.slice(1));
    if (nivelAnterior && nivel > nivelAnterior + 1) {
      avisos.push(`${route}: salto de título h${nivelAnterior} -> h${nivel} ("${textoLimpo($(el).text()).slice(0, 60)}")`);
    }
    nivelAnterior = nivel;
  });
}

if (avisos.length > 0) {
  console.warn(`Avisos de acessibilidade (${avisos.length}, não bloqueiam):`);
  for (const aviso of avisos.slice(0, 30)) console.warn('  - ' + aviso);
  if (avisos.length > 30) console.warn(`  … e mais ${avisos.length - 30} aviso(s).`);
}

if (erros.length > 0) {
  console.error(`Falhas de acessibilidade (${erros.length}):`);
  for (const erro of erros) console.error('  - ' + erro);
  process.exit(1);
}

console.log(`OK: acessibilidade básica validada em ${files.length} páginas (lang, main, alt, nomes acessíveis, rótulos, ids e tabindex).`);
