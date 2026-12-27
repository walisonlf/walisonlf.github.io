import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('Radar: triagem empresarial preserva leitura em telas largas e empilha no celular', async () => {
  const pagina = await readFile(
    new URL('../src/pages/radar-tributario/[slug].astro', import.meta.url),
    'utf8',
  );

  const bloco = pagina.split('<section class="news-bloco news-bloco--impacto">')[1]?.split('</section>')[0];
  assert.ok(bloco, 'a seção de impacto empresarial deve existir');
  assert.match(bloco, /class="aviso aviso--neutral news-impacto__triagem"/);
  assert.match(bloco, /class="news-impacto__status"/);
  assert.match(bloco, /Problema empresarial relacionado:/);
  assert.match(bloco, /Primeiro passo:/);

  assert.match(
    pagina,
    /\.news-impacto__triagem\s*\{[^}]*grid-template-columns:\s*max-content\s+repeat\(3,\s*minmax\(0,\s*1fr\)\)/s,
    'em telas largas, o selo deve ter largura própria e os textos devem dividir o espaço restante',
  );
  assert.match(
    pagina,
    /@media\s*\(max-width:\s*760px\)\s*\{[\s\S]*?\.news-impacto__triagem\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/,
    'em telas estreitas, os quatro conteúdos devem ser empilhados em uma coluna',
  );
  assert.match(
    pagina,
    /\.news-impacto__triagem\s*>\s*p\s*\{[^}]*word-break:\s*normal/s,
    'os textos não devem quebrar palavras letra por letra',
  );
  assert.match(
    pagina,
    /\.news-impacto__status\s+\.badge\s*\{[^}]*white-space:\s*normal/s,
    'o selo deve poder ocupar mais de uma linha sem ser comprimido',
  );
});
