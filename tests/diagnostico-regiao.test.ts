import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { planos } from '../src/config/planos.ts';
import { cidadesRegiao } from '../src/data/regiao.ts';

const ler = (relativo: string) => fs.readFileSync(path.join(process.cwd(), relativo), 'utf8');

test('diagnóstico: página do processo usa preço e prazo da fonte única de planos', () => {
  const pagina = ler('src/pages/diagnostico-reforma-2027.astro');
  // Sem preço/prazo digitado à mão fora da descrição SEO: vem de planos.ts.
  assert.match(pagina, /from '\.\.\/config\/planos'/);
  assert.match(pagina, /completo\.preco/);
  assert.match(pagina, /completo\.prazo/);
  assert.match(pagina, /foraDoEscopo/);
  const completo = planos.find((plano) => plano.id === 'completo');
  assert.equal(completo?.preco, 'R$ 2.200');
  assert.match(completo?.prazo ?? '', /5 a 7 dias úteis/);
  // Etapas, envio, entrega e limites estão explicados.
  for (const trecho of ['O que você envia', 'O que você recebe', 'O que NÃO está incluído', 'Conversa inicial']) {
    assert.ok(pagina.includes(trecho), `trecho ausente: ${trecho}`);
  }
  assert.match(pagina, /contexto="planoCompleto"/);
});

test('região: três cidades com conteúdo distinto e SEO próprio', () => {
  assert.deepEqual(
    cidadesRegiao.map((cidade) => cidade.slug),
    ['contagem', 'belo-horizonte', 'betim'],
  );
  const titulos = new Set<string>();
  const descricoes = new Set<string>();
  const aberturas = new Set<string>();
  for (const cidade of cidadesRegiao) {
    // Título final = tituloSeo + " | WLF Soluções Fiscais" (24 caracteres).
    assert.ok(cidade.tituloSeo.length + 24 <= 65, `${cidade.slug}: título longo`);
    assert.ok(cidade.descricaoSeo.length >= 50 && cidade.descricaoSeo.length <= 160, cidade.slug);
    assert.ok(!titulos.has(cidade.tituloSeo));
    assert.ok(!descricoes.has(cidade.descricaoSeo));
    titulos.add(cidade.tituloSeo);
    descricoes.add(cidade.descricaoSeo);
    for (const paragrafo of cidade.abertura) {
      assert.ok(!aberturas.has(paragrafo), `abertura duplicada em ${cidade.slug}`);
      aberturas.add(paragrafo);
    }
    assert.ok(cidade.frentes.length >= 4);
    assert.ok(cidade.sinais.length >= 4);
    assert.ok(cidade.ferramentas.length >= 3);
    assert.ok(cidade.perguntas.length >= 3);
    assert.ok(cidade.mensagemWhatsApp.includes(cidade.nome));
  }
});

test('região: 100% online, sem endereço nem promessa de visita presencial', () => {
  const fontes = [
    ler('src/data/regiao.ts'),
    ler('src/pages/regiao/index.astro'),
    ler('src/pages/regiao/[cidade].astro'),
  ].join('\n');
  assert.match(fontes, /100% online/);
  // Nenhuma promessa de atendimento/visita presencial (só negações).
  assert.doesNotMatch(fontes, /atendemos presencialmente|visita presencial (incluída|garantida)|vamos até (você|sua empresa)/i);
  // Sem endereço residencial/comercial inventado.
  assert.doesNotMatch(fontes, /\bRua\b|\bAvenida\b|\bAv\.\b|CEP\s*\d/i);
  assert.doesNotMatch(fontes, /Darcy Ribeiro/);
});

test('região e diagnóstico estão ligados à navegação e às páginas comerciais', () => {
  const navegacao = ler('src/config/navegacao.ts');
  assert.ok(navegacao.includes("href: '/diagnostico-reforma-2027/'"));
  assert.ok(navegacao.includes("href: '/regiao/'"));
  assert.ok(ler('src/pages/consultoria-fiscal.astro').includes('/diagnostico-reforma-2027/'));
  assert.ok(ler('src/pages/consultoria-fiscal.astro').includes('/regiao/'));
  assert.ok(ler('src/pages/servicos-e-planos.astro').includes('/diagnostico-reforma-2027/'));
  const cidade = ler('src/pages/regiao/[cidade].astro');
  for (const href of ['/consultoria-fiscal/', '/servicos-e-planos/', '/diagnostico-reforma-2027/']) {
    assert.ok(cidade.includes(href), `link ausente na página da cidade: ${href}`);
  }
});
