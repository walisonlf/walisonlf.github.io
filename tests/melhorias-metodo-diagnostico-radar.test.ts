import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  PAGINA_INICIAL_RADAR,
  TAMANHO_FRAGMENTO_RADAR,
  ordenarNoticiasRadar,
  paginarRadar,
} from '../src/lib/radar-paginacao.ts';
import { exemploDiagnosticoMetodo } from '../src/data/metodo-wlf.ts';
import { avaliarDiagnostico } from '../src/lib/ferramentas/diagnostico-guiado.ts';

const raiz = process.cwd();
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8');

function noticia(id: string, publicadoEm: string, oficial = true, titulo = id) {
  return { id, oficial, data: { titulo, publicadoEm, coletadoEm: publicadoEm } };
}

test('radar paginado: abertura só com oficiais e restante em fragmentos sem duplicar', () => {
  const itens = Array.from({ length: 40 }, (_, i) =>
    noticia(
      `n${i}`,
      `2026-12-${String(28 - Math.floor(i / 2)).padStart(2, '0')}T10:00:00-03:00`,
      i % 3 !== 2,
    ),
  );
  const ordenadas = ordenarNoticiasRadar(itens);
  const { iniciais, fragmentos } = paginarRadar(ordenadas, (n) => n.oficial);

  assert.equal(iniciais.length, PAGINA_INICIAL_RADAR);
  assert.ok(iniciais.every((n) => n.oficial));
  const todos = [...iniciais, ...fragmentos.flat()];
  assert.equal(todos.length, itens.length);
  assert.equal(new Set(todos.map((n) => n.id)).size, itens.length);
  assert.ok(fragmentos.every((f) => f.length <= TAMANHO_FRAGMENTO_RADAR));
});

test('radar paginado: item superado perde posição sem sumir', () => {
  const ordenadas = ordenarNoticiasRadar([
    noticia('acordo', '2026-12-20T10:00:00-03:00', true, 'Partes preparam acordo para adiar'),
    noticia('regra', '2026-12-18T10:00:00-03:00', true, 'Ato oficial publicado'),
  ]);
  assert.deepEqual(
    ordenadas.map((n) => n.id),
    ['regra', 'acordo'],
  );
});

test('fragmentos do radar são noindex, fora do sitemap e carregados sob demanda', () => {
  const fragmento = ler('src/pages/radar-tributario/fragmentos/[pagina].astro');
  assert.match(fragmento, /noindex, follow/);
  assert.match(fragmento, /rel="canonical" href=\{`\$\{site\.url\}\/radar-tributario\/`\}/);

  const config = ler('astro.config.mjs');
  assert.match(config, /\/radar-tributario\/fragmentos\//);

  const indice = ler('src/pages/radar-tributario/index.astro');
  assert.match(indice, /noticiasIniciais\.map/);
  assert.doesNotMatch(indice, /\{noticias\.map\(\(noticia\) => \(\s*<NewsCard/);
  assert.match(indice, /garantirAcervoCompleto/);
  // RSS e canonical do Radar preservados
  assert.match(indice, /radar-tributario\/rss\.xml/);
});

test('método: exemplo ilustrativo marcado, sem cliente real nem promessa', () => {
  assert.match(exemploDiagnosticoMetodo.aviso, /ilustrativo/i);
  assert.match(exemploDiagnosticoMetodo.aviso, /não é cliente real/i);
  assert.match(exemploDiagnosticoMetodo.aviso, /não promete/i);
  assert.ok(exemploDiagnosticoMetodo.achados.length >= 3);
  for (const achado of exemploDiagnosticoMetodo.achados) {
    assert.ok(achado.achado && achado.risco && achado.prova && achado.proximoPasso);
  }
  const pagina = ler('src/pages/metodo-wlf.astro');
  assert.match(pagina, /id="exemplo-diagnostico"/);
  assert.match(pagina, /Cada achado com risco, prova e próximo passo/);
});

test('diagnóstico: resumo de WhatsApp pronto, sem dado pessoal, com prioridade e ação', () => {
  const resultado = avaliarDiagnostico(
    { margem: 3, caixa: 3, preco: 2, contratos: 0, sistemas: 1, dados: 2, governanca: 0 },
    '2026-12-24T10:00:00.000Z',
  );
  const mensagem = resultado.mensagemWhatsApp;
  assert.match(mensagem, /Diagnóstico guiado/);
  assert.match(mensagem, /Prioridade principal:/);
  assert.match(mensagem, /Ação sugerida:/);
  assert.match(mensagem, /Plano sugerido pelo site:/);
  assert.doesNotMatch(mensagem, /\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/); // sem CNPJ
  assert.doesNotMatch(mensagem, /@/); // sem e-mail

  const pagina = ler('src/pages/ferramentas/diagnostico-guiado/index.astro');
  assert.match(pagina, /Resumo pronto para enviar/);
  assert.match(pagina, /data-diag-resumo-whatsapp/);
  assert.match(pagina, /Nada foi enviado para servidor nenhum/);
});
