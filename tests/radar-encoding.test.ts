import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { detectarTextoCorrompido } from '../radar/lib/limpeza-fonte.mjs';

test('detector pega encoding corrompido conhecido', () => {
  assert.equal(detectarTextoCorrompido('para publicagdo na Internet'), true);
  assert.equal(detectarTextoCorrompido('dominios publicos préprios'), true);
  assert.equal(detectarTextoCorrompido('Comité Gestor'), true);
  assert.equal(detectarTextoCorrompido('publicação em domínios públicos próprios'), false);
  assert.equal(detectarTextoCorrompido('Comitê Gestor do Imposto sobre Bens e Serviços'), false);
});

test('nenhum item do Radar publicado tem texto corrompido', () => {
  const dir = join(process.cwd(), 'src/content/news');
  const ruins: string[] = [];
  for (const arquivo of readdirSync(dir).filter((f) => f.endsWith('.md'))) {
    const conteudo = readFileSync(join(dir, arquivo), 'utf8');
    if (detectarTextoCorrompido(conteudo)) ruins.push(arquivo);
  }
  assert.deepEqual(ruins, []);
});
