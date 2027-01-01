import test from 'node:test';
import assert from 'node:assert/strict';
import { urlsFonte } from '../radar/lib/fonte-urls.mjs';
import { parseHtmlNoticias } from '../radar/lib/parse.mjs';

const fonte = {
  id: 'sefaz-mg-noticias',
  tipo: 'html',
  url: 'https://www.fazenda.mg.gov.br/noticias/',
  fallbackAnoAnterior: true,
  seletores: { item: 'div.noticia', titulo: '.title-small', link: 'a', data: '.text-time em' },
};

test('fallback de ano anterior gera ?ano=ano-1', () => {
  assert.deepEqual(urlsFonte(fonte, new Date('2027-01-01T12:00:00Z')), [
    'https://www.fazenda.mg.gov.br/noticias/',
    'https://www.fazenda.mg.gov.br/noticias/?ano=2026',
  ]);
  assert.deepEqual(urlsFonte({ url: fonte.url }), [fonte.url]);
});

test('listagem vazia do ano corrente falha e a do ano anterior parseia', () => {
  assert.throws(() => parseHtmlNoticias('<html><body>Notícias do ano: 2027</body></html>', fonte));
  const fixture = `<div class="noticia"><a href="/noticias/2026/x"><span class="title-small">SEF automatiza pagamento do ICMS/ST</span></a><span class="text-time"><em>30/12/2026</em></span></div>`;
  const itens = parseHtmlNoticias(fixture, fonte);
  assert.equal(itens.length, 1);
  assert.match(itens[0].titulo, /ICMS\/ST/);
});
