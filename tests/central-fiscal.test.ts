import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const PAGINA = readFileSync(new URL('../src/pages/central-fiscal.astro', import.meta.url), 'utf8');

test('Central Fiscal descreve os módulos existentes sem prometer funções não implementadas', () => {
  assert.match(PAGINA, /Consultar fontes oficiais/);
  assert.match(PAGINA, /Gerar relatório executivo/);
  assert.match(PAGINA, /Combine dados locais do Diagnóstico, do Plano de Preparação e da análise de arquivos/);
  assert.match(PAGINA, /Cada módulo abre uma ferramenta existente da plataforma/);
  assert.doesNotMatch(PAGINA, /Investigar uma norma|Criar um dossiê/);
});
