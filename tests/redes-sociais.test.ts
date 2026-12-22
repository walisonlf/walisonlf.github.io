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
  const blocoRedes = site.slice(site.indexOf('export const redesSociais'), site.indexOf('export const perfilPessoal'));
  for (const chave of ['site.linkedinEmpresa', 'site.facebook', 'site.instagram']) {
    assert.ok(blocoRedes.includes(`href: ${chave}`), `redesSociais sem ${chave}`);
  }
  assert.ok(!/site\.linkedin(?!Empresa)/.test(blocoRedes), 'LinkedIn pessoal não entra nas redes institucionais');
  const blocoPessoal = site.slice(site.indexOf('export const perfilPessoal'));
  assert.ok(blocoPessoal.includes('href: site.linkedin'), 'perfilPessoal sem LinkedIn pessoal');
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
  assert.ok(footer.includes('redesSociais.map'));
  assert.ok(footer.includes('perfilPessoal'));
  assert.ok(footer.includes('rel="noopener noreferrer me"'));
  assert.ok(footer.includes('aria-label'));
  assert.ok(footer.includes('target="_blank"'));
  assert.ok(!footer.includes('footer__redes'), 'sem faixa duplicada de ícones no rodapé');
  assert.ok(!footer.includes('site.linkedinEmpresa'), 'redes institucionais só via redesSociais');
  assert.ok(!footer.includes('site.facebook'), 'Facebook só via redesSociais');
  assert.ok(!footer.includes('site.instagram'), 'Instagram só via redesSociais');
  assert.equal((footer.match(/urlWhatsApp\(/g) ?? []).length, 1, 'rodapé com um único CTA de WhatsApp');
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
  const heroContato = contato.slice(contato.indexOf('<PageHero'), contato.indexOf('</PageHero>'));
  assert.ok(!heroContato.includes('site.linkedin'), 'hero de contato sem botão de LinkedIn');
  assert.ok(!heroContato.includes('LinkedIn'), 'hero de contato sem CTA de LinkedIn');
  assert.ok(contato.includes('rel="noopener noreferrer me"'));
  assert.ok(contato.includes('aria-label='));
  assert.ok(!/instagram\.com\/(embed|.*iframe)/i.test(contato));
  assert.ok(!/facebook\.com\/plugins/i.test(contato));
  assert.ok(!/seguidores|followers/i.test(contato));
});

test('redes: sameAs do JSON-LD separa redes institucionais do LinkedIn pessoal', () => {
  const layout = ler('src/layouts/BaseLayout.astro');
  const site = ler('src/config/site.ts');
  const blocoRedes = site.slice(site.indexOf('export const redesSociais'), site.indexOf('export const perfilPessoal'));
  assert.ok(!/site\.linkedin(?!Empresa)/.test(blocoRedes), 'sameAs institucional não usa LinkedIn pessoal');
  assert.ok(layout.includes('sameAs: redesSociais.map((rede) => rede.href)'));
  assert.ok(layout.includes('sameAs: [site.linkedin]'));
  assert.ok(layout.indexOf('sameAs: [site.linkedin]') < layout.indexOf('sameAs: redesSociais.map'));
  assert.ok(!/sameAs:\s*\[[^\]]*wa\.me/.test(layout), 'WhatsApp não entra em sameAs');
  assert.ok(layout.includes('${site.url}/marca/wlf-logo-completo-2026-12.webp'));
  assert.ok(layout.includes('${site.url}/og-wlf-2026-12.png'));
  assert.ok(!/aggregateRating|review\s*:/.test(layout));
});

test('redes: Sobre mantém o LinkedIn pessoal e contato mantém os cards dos canais', () => {
  const sobre = ler('src/pages/sobre.astro');
  assert.ok(sobre.includes('href={site.linkedin}'));
  assert.match(sobre, /LinkedIn pessoal de Walison Leopoldino Ferreira/);
});
test('identidade: JSON-LD sem PostalAddress mantém areaServed e atendimento 100% online', () => {
  const layout = ler('src/layouts/BaseLayout.astro');
  assert.ok(!/PostalAddress|addressLocality|addressRegion|addressCountry/.test(layout));
  assert.ok(!/\baddress\s*:/.test(layout), 'JSON-LD da organização não deve ter address');
  assert.ok(layout.includes('areaServed: ['));
  for (const area of ['Contagem', 'Belo Horizonte', 'Betim', 'Região metropolitana de Minas Gerais', 'Brasil']) {
    assert.ok(layout.includes(area), `areaServed sem ${area}`);
  }
  const arquivos = [
    'src/config/site.ts',
    'src/pages/contato.astro',
    'src/pages/sobre.astro',
    'src/pages/index.astro',
    'src/pages/consultoria-fiscal.astro',
    'src/data/faq.ts',
    'src/data/consultoria.ts',
  ];
  for (const rel of arquivos) {
    const texto = ler(rel);
    assert.ok(
      !/presencial|presencialmente/i.test(texto),
      `${rel}: promessa de atendimento presencial contraria a decisão 100% online`,
    );
    assert.match(texto, /100% online|site\.atendimento/i, `${rel}: sem menção ao atendimento online`);
  }
});

test('redes: Instagram exibido como @wlfsolucoesfiscais sem alterar o perfil externo', () => {
  const site = ler('src/config/site.ts');
  assert.ok(site.includes("instagram: 'https://www.instagram.com/wlfsolucoesfiscais'"));
  assert.ok(site.includes("detalhe: '@wlfsolucoesfiscais'"));
  const contato = ler('src/pages/contato.astro');
  assert.ok(contato.includes('@wlfsolucoesfiscais'));
  assert.ok(contato.includes('href={site.instagram}'));
  assert.ok(!contato.includes('instagram.com/wlfsolucoesfiscais'));
});
