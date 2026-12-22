import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { guias } from '../src/data/guias.ts';
import { ferramentas } from '../src/config/ferramentas.ts';
import { gerarRssGuias } from '../src/lib/guias-rss.ts';
import {
  linksCompartilhar,
  montarSvgOg,
  quebrarTitulo,
  rotuloFrescor,
} from '../src/lib/compartilhamento.ts';

const ler = (caminho: string) => fs.readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8');

test('autor: nome, CRC e LinkedIn confirmados, sem foto', () => {
  // editorial.ts importa site.ts (import.meta.env do Astro): conferir como texto.
  const editorial = ler('src/config/editorial.ts');
  assert.match(editorial, /CRC MG-132497\/O/);
  assert.match(editorial, /nome: site\.responsavel/);
  assert.match(ler('src/config/site.ts'), /responsavel: 'Walison Leopoldino Ferreira'/);
  assert.match(ler('src/config/site.ts'), /linkedin\.com\/in\/walison-ferreira/);
  const pagina = ler('src/pages/autor.astro');
  assert.match(pagina, /ProfilePage/);
  assert.doesNotMatch(pagina, /<img|Image/);
  assert.doesNotMatch(pagina, /aggregateRating|"@type":\s*"Review"/i);
});

test('política editorial pública com correções e fontes', () => {
  const pagina = ler('src/pages/politica-editorial.astro');
  for (const trecho of ['Fontes: oficial primeiro', 'Correções', 'frescor', 'não promete']) {
    assert.match(pagina, new RegExp(trecho, 'i'), `política sem: ${trecho}`);
  }
  assert.match(ler('src/config/editorial.ts'), /revisao: '\d{4}-\d{2}-\d{2}'/);
});

test('RSS dos guias: itens com link canônico e data de revisão', () => {
  const xml = gerarRssGuias({
    siteUrl: 'https://wlfsolucoesfiscais.online',
    siteNome: 'WLF Soluções Fiscais',
    guias,
  });
  assert.match(xml, /<rss version="2.0"/);
  for (const guia of guias) {
    assert.ok(xml.includes(`https://wlfsolucoesfiscais.online${guia.caminho}/`), guia.caminho);
  }
  assert.equal((xml.match(/<item>/g) ?? []).length, guias.length);
  const editorial = ler('src/config/editorial.ts');
  assert.ok(editorial.includes("href: '/guias/rss.xml'"));
  assert.ok(editorial.includes("href: '/radar-tributario/rss.xml'"));
});

test('compartilhar: links leves sem SDK', () => {
  const links = linksCompartilhar('https://wlfsolucoesfiscais.online/guias/split-payment/', 'Split Payment no caixa');
  assert.deepEqual(
    links.map((link) => link.rotulo),
    ['WhatsApp', 'LinkedIn', 'X', 'E-mail'],
  );
  for (const link of links) assert.match(link.href, /split-payment/);
  const componente = ler('src/components/Compartilhar.astro');
  assert.doesNotMatch(componente, /connect\.facebook|platform\.twitter|apis\.google/);
});

test('imagem social própria por guia e ferramenta, gerada no build', () => {
  const svg = montarSvgOg('Checklist de Prontidão para a Reforma 2027', 'Ferramenta gratuita');
  assert.match(svg, /width="1200" height="630"/);
  assert.match(svg, /#0a1c36/);
  assert.match(svg, /#c9a548/);
  assert.match(svg, /WLF Soluções Fiscais/);
  assert.ok(quebrarTitulo('Um título bem longo para testar a quebra em linhas da imagem social').length >= 2);
  assert.match(ler('src/pages/og/guias/[slug].png.ts'), /getStaticPaths/);
  assert.match(ler('src/pages/og/ferramentas/[slug].png.ts'), /getStaticPaths/);
  assert.ok(guias.length >= 3 && ferramentas.length >= 10);
});

test('selo de frescor honesto com a data', () => {
  const hoje = new Date('2026-12-22T12:00:00Z');
  assert.equal(rotuloFrescor('2026-12-22', hoje), 'Revisado hoje');
  assert.equal(rotuloFrescor('2026-12-14', hoje), 'Revisado há 8 dias');
  assert.equal(rotuloFrescor('2026-10-22', hoje), 'Revisado há 2 meses');
  assert.equal(rotuloFrescor('data-invalida', hoje), 'Data de revisão não informada');
});

test('IndexNow preparado sem conta: chave hospedada e script', () => {
  const script = ler('scripts/indexnow.mjs');
  const chave = script.match(/const CHAVE = '([a-f0-9]{32})'/)?.[1];
  assert.ok(chave, 'chave IndexNow ausente no script');
  assert.equal(ler(`public/${chave}.txt`).trim(), chave);
  assert.match(script, /api\.indexnow\.org/);
});
