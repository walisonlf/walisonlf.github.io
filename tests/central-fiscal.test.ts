import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ferramentasPorSlug } from '../src/config/ferramentas.ts';

const PAGINA = readFileSync(new URL('../src/pages/central-fiscal.astro', import.meta.url), 'utf8');
const PAGINA_DOSSIE = readFileSync(new URL('../src/pages/ferramentas/dossie-pesquisa.astro', import.meta.url), 'utf8');

test('Central Fiscal descreve os módulos existentes sem prometer funções não implementadas', () => {
  assert.match(PAGINA, /Consultar fontes oficiais/);
  assert.match(PAGINA, /Gerar relatório executivo/);
  assert.match(PAGINA, /Combine dados locais do Diagnóstico, do Plano de Preparação e da análise de arquivos/);
  assert.match(PAGINA, /Cada módulo abre uma ferramenta existente da plataforma/);
  assert.doesNotMatch(PAGINA, /Investigar uma norma|Criar um dossiê/);
});

test('Central Fiscal oferece dossiê local real, com escopo de privacidade explícito', () => {
  assert.ok(ferramentasPorSlug.has('dossie-pesquisa'));
  assert.match(PAGINA, /Montar dossiê de pesquisa/);
  assert.match(PAGINA, /href: '\/ferramentas\/dossie-pesquisa'/);
  assert.match(PAGINA_DOSSIE, /armazenamento\s+local deste navegador/);
  assert.match(PAGINA_DOSSIE, /não armazena perguntas, histórico/i);
  assert.match(PAGINA_DOSSIE, /Imprimir ou salvar PDF/);
  assert.match(PAGINA_DOSSIE, /Exportar JSON/);
  assert.match(PAGINA_DOSSIE, /Importar JSON/);
});
