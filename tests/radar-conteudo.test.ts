import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { SEGMENTOS_AFETADOS } from '../radar/lib/classify.mjs';

const ler = (rel: string) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');

const DIR_NOTICIAS = fileURLToPath(new URL('../src/content/news/', import.meta.url));

function lerFrontmatter(texto: string): Record<string, string> {
  const bloco = texto.split('---')[1] ?? '';
  const campos: Record<string, string> = {};
  for (const linha of bloco.split(/\r?\n/)) {
    const match = linha.match(/^([a-zA-Z0-9_]+):\s*(.*)$/);
    if (!match) continue;
    let valor = match[2]!.trim();
    if (valor.startsWith('"') && valor.endsWith('"')) {
      try {
        valor = JSON.parse(valor);
      } catch {
        valor = valor.slice(1, -1);
      }
    }
    campos[match[1]!] = valor;
  }
  return campos;
}

test('conteúdo: notícias do acervo respeitam as regras de verificação e vocabulário', () => {
  const arquivos = readdirSync(DIR_NOTICIAS).filter((nome) => nome.endsWith('.md'));
  assert.ok(arquivos.length > 0, 'deve existir notícias no acervo');

  for (const arquivo of arquivos) {
    const fm = lerFrontmatter(readFileSync(join(DIR_NOTICIAS, arquivo), 'utf8'));
    const verificado = fm.verificado === 'true';
    const iaVerificacao = fm.iaVerificacao;

    if (verificado) {
      assert.equal(iaVerificacao, 'confirmada', `${arquivo}: verificado exige iaVerificacao confirmada`);
      assert.ok((fm.trechoApoio ?? '').length >= 24, `${arquivo}: verificado exige trecho de apoio`);
      assert.ok(['alta', 'media', 'baixa'].includes(fm.confianca ?? ''), `${arquivo}: confiança inválida`);
    }
    if (iaVerificacao === 'confirmada') {
      assert.equal(verificado, true, `${arquivo}: verificação confirmada exige verificado: true`);
    }
    if (fm.quemAfetado) {
      const afetados = JSON.parse(fm.quemAfetado) as string[];
      assert.ok(Array.isArray(afetados), `${arquivo}: quemAfetado deve ser lista`);
      for (const afetado of afetados) {
        assert.ok(
          (SEGMENTOS_AFETADOS as string[]).includes(afetado),
          `${arquivo}: rótulo fora do vocabulário controlado: ${afetado}`,
        );
      }
    }
  }
});

test('status e transparência: deduplicação tem nome próprio e revisão humana não é ambígua', () => {
  const status = JSON.parse(ler('src/data/radar-status.json')) as Record<string, unknown>;
  assert.equal(typeof status.itensDeduplicados, 'number');
  assert.equal('totalItens' in status, false);
  assert.equal(Object.keys(status).includes('totalItens'), false);

  for (const rel of ['radar/lib/store.mjs', 'radar/collect.mjs', 'src/data/radar.ts']) {
    const texto = ler(rel);
    assert.ok(texto.includes('itensDeduplicados'), `${rel}: usa itensDeduplicados`);
    assert.equal(texto.includes('totalItens'), false, `${rel}: não deve manter totalItens`);
  }
  const collect = ler('radar/collect.mjs');
  assert.ok(!collect.includes('Total no acervo:'), 'log do coletor não confunde deduplicação com acervo');

  const normalizar = (texto: string) => texto.replace(/\s+/g, ' ');
  const transparencia = normalizar(ler('src/components/RadarTransparencia.astro'));
  assert.ok(transparencia.includes('Revisados por humanos'));
  assert.ok(transparencia.includes('Verificação parcial'));
  assert.ok(transparencia.includes('Verificação não confirmada'));
  assert.ok(transparencia.includes('Não analisado por IA'));
  assert.ok(transparencia.includes('A ausência de análise por IA não indica erro nem reprovação.'));
  assert.ok(transparencia.includes('Conferência automática não é revisão humana nem validação jurídica.'));
  assert.ok(transparencia.includes('Nenhum item passou por revisão humana até o momento.'));

  const indice = normalizar(ler('src/pages/radar-tributario/index.astro'));
  assert.equal(indice.includes('Radar com revisão humana'), false);
  assert.ok(indice.includes('A conferência automática não é validação jurídica nem revisão humana'));

  const detalhe = normalizar(ler('src/pages/radar-tributario/[slug].astro'));
  assert.ok(detalhe.includes('Revisado por humano (WLF)'));
  assert.ok(detalhe.includes('não realizada até o momento.'));
  assert.ok(detalhe.includes('Conferência automática de fidelidade não é revisão humana nem validação jurídica.'));

  assert.ok(!ler('README.md').includes('base revisada'));
  assert.ok(!ler('src/config/ferramentas.ts').includes('base revisada'));
  assert.ok(!ler('src/config/ferramentas.ts').includes('trechos revisados'));
});
