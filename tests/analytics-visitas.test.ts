import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8');

test('analytics: Cloudflare Web Analytics instalado no layout base, sem cookie', () => {
  const layout = ler('src/layouts/BaseLayout.astro');
  assert.match(layout, /static\.cloudflareinsights\.com\/beacon\.min\.js/);
  assert.match(layout, /data-cf-beacon/);
  // Um único beacon por página: nada de duplicar o contador.
  // Um único beacon: a CSP do layout também cita o domínio do beacon
  // (script-src), então a contagem é do script, não do domínio.
  assert.equal(layout.match(/beacon\.min\.js/g)?.length, 1);
});

test('analytics: política de privacidade menciona a medição de visitas', () => {
  const privacidade = ler('src/pages/politica-de-privacidade.astro');
  assert.match(privacidade, /Cloudflare Web Analytics/);
  assert.match(privacidade, /sem cookies/i);
  assert.doesNotMatch(privacidade, /não possui sistema\s+próprio de analytics/);
});
