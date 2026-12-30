import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('Consulta Fiscal CNPJ aponta para o app versionado publicado', () => {
  const page = readFileSync('src/pages/consulta-fiscal-cnpj.astro', 'utf8');
  const app = readFileSync('public/consulta-fiscal-cnpj/app-20261230.html', 'utf8');

  assert.match(page, /src="\/consulta-fiscal-cnpj\/app-20261230\.html"/);
  assert.match(app, /id="batch"[^>]*>Consultar todos de uma vez</);
  assert.match(app, /id="basefile"/);
});
