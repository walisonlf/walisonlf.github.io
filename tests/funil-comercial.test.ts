import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (relativePath: string) => fs.readFileSync(path.join(root, relativePath), 'utf8');

test('funil comercial: home direciona quem está em dúvida ao quiz de planos', () => {
  const home = read('src/pages/index.astro');
  assert.match(home, /href="\/ir\/quiz-plano-iniciar\/"/);
  assert.match(read('src/pages/ir/quiz-plano-iniciar.astro'), /\/servicos-e-planos\/#quiz-plano/);
  assert.match(home, /Encontrar meu plano/);
  assert.match(home, /três perguntas rápidas/);
});

test('funil comercial: resultado do quiz mostra preço, prazo e entrega da configuração única dos planos', () => {
  const quiz = read('src/components/QuizPlano.astro');
  const planos = read('src/config/planos.ts');

  assert.match(quiz, /import \{ planos \} from '\.\.\/config\/planos'/);
  assert.match(quiz, /planoConfig\.preco/);
  assert.match(quiz, /planoConfig\.precoDetalhe/);
  assert.match(quiz, /planoConfig\.prazo/);
  assert.match(quiz, /planoConfig\.voceSaiCom/);
  assert.match(quiz, /#plano-\$\{planoConfig\.id\}/);
  assert.match(quiz, /id="quiz-plano-resultado-preco"/);
  assert.match(quiz, /id="quiz-plano-resultado-prazo"/);
  assert.match(planos, /preco: 'R\$ 990'/);
  assert.match(planos, /preco: 'R\$ 2\.200'/);
  assert.match(planos, /preco: 'A partir de R\$ 3\.900'/);
});
