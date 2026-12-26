import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import testCase from 'node:test';

const read = (path: string) => readFile(new URL(path, import.meta.url), 'utf8');

testCase('public site remains a static Astro build on the WLF domain', async () => {
  const [astro, domain, deploy] = await Promise.all([
    read('../astro.config.mjs'),
    read('../dominio.mjs'),
    read('../.github/workflows/deploy.yml'),
  ]);

  assert.match(astro, /output:\s*'static'/);
  assert.match(domain, /https:\/\/wlfsolucoesfiscais\.online/);
  assert.match(deploy, /branches:\s*\[main\]/);
  assert.match(deploy, /actions\/deploy-pages/);
});

testCase('public operations page explicitly remains informational and unauthenticated', async () => {
  const page = await read('../src/pages/gestao-wlf.astro');

  assert.match(page, /sem autenticação/i);
  assert.match(page, /GitHub Pages publica páginas estáticas/i);
  assert.match(page, /Não insira informações confidenciais aqui/i);
  assert.match(page, /Painel privado/i);
});

testCase('public operations page never links or embeds the private admin Worker', async () => {
  const page = await read('../src/pages/gestao-wlf.astro');
  const layout = await read('../src/layouts/BaseLayout.astro');
  const navigation = await read('../src/config/navegacao.ts');
  const publicSources = [page, layout, navigation].join('\n');

  for (const forbidden of [
    'wlf-ai-os-admin',
    'wlf-ai-os-admin-preview',
    '/api/session',
    '/api/agents',
    '/api/tasks',
    '/mcp',
  ]) {
    assert.equal(
      publicSources.includes(forbidden),
      false,
      `Public source must not reference private admin surface: ${forbidden}`,
    );
  }

  assert.match(page, /sem autenticação/i);
  assert.match(page, /Painel privado/i);
});

testCase('private admin architecture keeps sensitive operational data outside the public site', async () => {
  const architecture = await read('../docs/wlf-site-integration-architecture.md');

  assert.match(architecture, /### Plano de controle privado/);
  assert.match(architecture, /Não deve conter tarefas administrativas/i);
  assert.match(architecture, /CPF\/CNPJ/);
  assert.match(architecture, /aprovação explícita/i);
  assert.match(architecture, /gerenciado na Hostinger/i);
  assert.ok(architecture.includes('Não apagar ou alterar MX/TXT/nameservers por tentativa'));
});
