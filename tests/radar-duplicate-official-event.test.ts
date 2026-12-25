import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const duplicateId = '2026-12-24-comunicado-conjunto-receita-federal-do-brasil-rfb-e-comite-gestor-do-63f8863b';
const primaryId = '2026-12-23-comite-gestor-do-ibs-e-receita-federal-emitem-comunicado-conjunto-so-a90f7015';

test('comunicado RFB de 24/12 fica no arquivo histórico, não duplica o item público do CGIBS', async () => {
  const [archive, primary, state] = await Promise.all([
    readFile(new URL('../radar/arquivo/noticias/' + duplicateId + '.md', import.meta.url), 'utf8'),
    readFile(new URL('../src/content/news/' + primaryId + '.md', import.meta.url), 'utf8'),
    readFile(new URL('../radar/state.json', import.meta.url), 'utf8').then(JSON.parse),
  ]);

  await assert.rejects(
    readFile(new URL('../src/content/news/' + duplicateId + '.md', import.meta.url), 'utf8'),
    { code: 'ENOENT' },
  );

  assert.match(archive, /\*\*Destino editorial \(25\/12\/2026\):\*\* arquivado por duplicidade do mesmo fato/i);
  assert.match(primary, /Complemento oficial da Receita Federal publicado em 24\/12\/2026/);
  assert.match(primary, /https:\/\/www\.gov\.br\/receitafederal\/pt-br\/assuntos\/noticias\/2026\/dezembro\/comunicado-conjunto/);
  assert.match(primary, /01\/03\/2027/);
  assert.match(primary, /10,4%/);
  assert.match(primary, /0,1%/);

  const record = state.itens?.[duplicateId];
  assert.ok(record, 'a URL arquivada deve permanecer no índice de deduplicação');
  assert.match(record.url, /gov\.br\/receitafederal/);
  assert.equal(record.arquivo, 'radar/arquivo/noticias/' + duplicateId + '.md');
});
