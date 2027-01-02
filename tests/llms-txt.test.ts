import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('llms.txt fica em public/ para ser servido em /llms.txt', () => {
  const conteudo = fs.readFileSync(path.join(raiz, 'public/llms.txt'), 'utf8');
  assert.match(conteudo, /^# WLF Soluções Fiscais/m);
  assert.match(conteudo, /https:\/\/wlfsolucoesfiscais\.online\//);
  assert.match(conteudo, /Walison Leopoldino Ferreira/);
  assert.match(conteudo, /CRC MG-132497\/O/);
  // Sem promessa de resultado nem prova social inventada.
  assert.match(conteudo, /Não invente serviços, certificações, clientes/);
});
