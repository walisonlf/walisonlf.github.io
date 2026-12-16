import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8');

const CANAIS = {
  linkedin: 'https://www.linkedin.com/in/walison-ferreira',
  linkedinEmpresa: 'https://www.linkedin.com/company/wlf-solucoes-fiscais',
  facebook: 'https://www.facebook.com/profile.php?id=61597339214551',
  instagram: 'https://www.instagram.com/wlfsolucoesfiscais',
};

test('redes: configuração central contém os quatro canais oficiais sem UTM', () => {
  const site = ler('src/config/site.ts');
  for (const [chave, url] of Object.entries(CANAIS)) {
    assert.ok(site.includes(`${chave}: '${url}'`), `site.ts sem ${chave}`);
    assert.ok(!url.includes('utm_'), `URL com UTM: ${url}`);
  }
  assert.ok(site.includes("whatsapp:"));
  assert.ok(site.includes("base: 'https://wa.me/5531987100285'"));
  const blocoRedes = site.slice(site.indexOf('export const redesSociais'));
  for (const chave of ['site.linkedin', 'site.linkedinEmpresa', 'site.facebook', 'site.instagram']) {
    assert.ok(blocoRedes.includes(`href: ${chave}`), `redesSociais sem ${chave}`);
  }
});

test('redes: ícones de Facebook e Instagram seguem o padrão dos ícones sólidos', () => {
  const icons = ler('src/components/Icon.astro');
  assert.match(icons, /^\s{2}facebook:\s*$/m);
  assert.match(icons, /^\s{2}instagram:\s*$/m);
  const blocoSolid = icons.slice(icons.indexOf('const solid'), icons.indexOf('const stroke'));
  assert.ok(blocoSolid.includes('facebook:'));
  assert.ok(blocoSolid.includes('instagram:'));
  assert.match(blocoSolid, /<path d="M24 12\.07/);
});

test('redes: rodapé e contato exibem os canais com nova aba, rel completo e aria-label', () => {
  const footer = ler('src/components/Footer.astro');
  assert.ok(footer.includes('footer__redes'));
  assert.ok(footer.includes('redesSociais.map'));
  assert.ok(footer.includes('rel="noopener noreferrer me"'));
  assert.ok(footer.includes('aria-label'));
  assert.ok(footer.includes('target="_blank"'));
  assert.ok(!/instagram\.com\/(embed|.*iframe)/i.test(footer));
  assert.ok(!/facebook\.com\/plugins/i.test(footer));
  assert.ok(!/seguidores|followers/i.test(footer));

  const contato = ler('src/pages/contato.astro');
  for (const chave of ['linkedin', 'linkedinEmpresa', 'facebook', 'instagram']) {
    assert.ok(contato.includes(`site.${chave}`), `contato sem site.${chave}`);
  }
  for (const rotulo of ['LinkedIn pessoal', 'LinkedIn da empresa', 'Facebook', 'Instagram', 'WhatsApp comercial']) {
    assert.ok(contato.includes(rotulo), `contato sem rótulo ${rotulo}`);
  }
  assert.ok(contato.includes('rel="noopener noreferrer me"'));
  assert.ok(contato.includes('aria-label='));
  assert.ok(!/instagram\.com\/(embed|.*iframe)/i.test(contato));
  assert.ok(!/facebook\.com\/plugins/i.test(contato));
  assert.ok(!/seguidores|followers/i.test(contato));
});

test('redes: sameAs do JSON-LD usa os quatro canais e logo absoluto versionado', () => {
  const layout = ler('src/layouts/BaseLayout.astro');
  assert.ok(layout.includes('sameAs: redesSociais.map((rede) => rede.href)'));
  assert.ok(layout.includes('${site.url}/marca/wlf-logo-completo-2026-12.png'));
  assert.ok(layout.includes('${site.url}/og-wlf-2026-12.png'));
  assert.ok(!/aggregateRating|review\s*:/.test(layout));
});