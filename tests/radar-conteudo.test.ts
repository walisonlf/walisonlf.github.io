import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { SEGMENTOS_AFETADOS } from '../radar/lib/ai.mjs';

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
