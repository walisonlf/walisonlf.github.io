import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { ferramentas } from '../src/config/ferramentas.ts';
import { guias } from '../src/data/guias.ts';
import {
  termosGlossario,
  relacionadosDoTermo,
  publicacaoGlossario,
  revisaoGlossario,
} from '../src/lib/ferramentas/glossario-data.ts';

const ler = (caminho: string) => fs.readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8');

test('autor assinado: assinatura pública exata, sem foto, JSON-LD consistente', () => {
  // Leitura como texto: autor.ts importa site.ts (import.meta.env do Astro),
  // que não carrega no runner Node dos testes.
  const configAutor = ler('src/config/autor.ts');
  assert.match(configAutor, /autorEditorial/);
  assert.match(ler('src/config/editorial.ts'), /registro: 'CRC MG-132497\/O'/);
  assert.match(configAutor, /value: 'MG-132497\/O'/);
  assert.match(configAutor, /'@type': 'Person'/);
  assert.doesNotMatch(configAutor, /image:/, 'autor não deve ter foto no JSON-LD');
  assert.match(ler('src/config/site.ts'), /responsavel: 'Walison Leopoldino Ferreira'/);

  for (const pagina of [
    'src/pages/guias/[slug].astro',
    'src/pages/radar-tributario/[slug].astro',
    'src/pages/ferramentas/glossario/[termo].astro',
  ]) {
    const fonte = ler(pagina);
    assert.match(fonte, /AutorAssinado/, `${pagina} sem bloco de autoria`);
    assert.match(fonte, /jsonLdAutor/, `${pagina} sem author JSON-LD consistente`);
  }
  const componente = ler('src/components/AutorAssinado.astro');
  assert.match(componente, /autor\.registro/);
  assert.doesNotMatch(componente, /<img/, 'bloco de autoria não usa foto');
});

test('guias: publicação e revisão separadas e visíveis', () => {
  for (const guia of guias) {
    assert.match(guia.publicacao, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(guia.revisao, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(guia.publicacao <= guia.revisao);
  }
  const pagina = ler('src/pages/guias/[slug].astro');
  assert.match(pagina, /datePublished: guia\.publicacao/);
  assert.match(pagina, /dateModified: guia\.revisao/);
});

test('glossário: página própria por termo, termos da Reforma e relacionados', () => {
  const ids = new Set(termosGlossario.map((termo) => termo.id));
  for (const id of [
    'ibs',
    'cbs',
    'imposto-seletivo',
    'split-payment',
    'cclasstrib',
    'credito-presumido',
    'nao-cumulatividade',
    'regime-especifico',
  ]) {
    assert.ok(ids.has(id), `termo ausente: ${id}`);
  }
  assert.equal(ids.size, termosGlossario.length, 'ids duplicados');
  assert.match(publicacaoGlossario, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(revisaoGlossario, /^\d{4}-\d{2}-\d{2}$/);

  const titulos = new Set<string>();
  const descricoes = new Set<string>();
  for (const termo of termosGlossario) {
    assert.ok(termo.fonte, `termo sem base oficial: ${termo.id}`);
    const relacionados = relacionadosDoTermo(termo);
    assert.ok(relacionados.length > 0, `termo sem relacionados: ${termo.id}`);
    for (const link of relacionados) assert.match(link.href, /^\//);
    titulos.add(termo.sigla ?? termo.termo);
    descricoes.add(termo.definicao);
  }
  assert.equal(descricoes.size, termosGlossario.length, 'definições duplicadas');

  const indice = ler('src/pages/ferramentas/glossario.astro');
  assert.match(indice, /\/ferramentas\/glossario\/\$\{termo\.id\}\//);
  const paginaTermo = ler('src/pages/ferramentas/glossario/[termo].astro');
  assert.match(paginaTermo, /EC 132\/2023/);
  assert.match(paginaTermo, /LC 214\/2025/);
  assert.match(paginaTermo, /LC 227\/2026/);
  assert.match(paginaTermo, /DefinedTerm/);
});

test('simulador IBS/CBS: entrada renomeada sem duplicar, estimativa e referência datada', () => {
  const simuladores = ferramentas.filter((f) => f.slug.includes('simulador'));
  assert.equal(simuladores.length, 1, 'não duplicar simulador');
  assert.equal(simuladores[0]?.nomeCurto, 'Simulador IBS/CBS');
  assert.match(simuladores[0]?.nome ?? '', /^Simulador IBS\/CBS/);

  const pagina = ler('src/pages/ferramentas/simulador-cbs-ibs-margem.astro');
  assert.match(pagina, /estimativa, não uma apuração/i);
  assert.match(pagina, /não promete/i);
  assert.match(pagina, /Resolução do Senado nº 61\/2026/);
  assert.match(pagina, /10,5%/);
  assert.match(pagina, /Vigente\/teste/);
  assert.match(pagina, /Futuro publicado/);
  assert.match(pagina, /Pendente/);
  assert.match(pagina, /22\/12\/2026, 18h/);
  assert.match(pagina, /sem resultado afirmado/);
  assert.match(pagina, /EC 132\/2023, LC 214\/2025 e LC 227\/2026/);
});
