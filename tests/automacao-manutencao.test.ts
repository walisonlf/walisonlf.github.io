import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8');

test('automação: acessibilidade roda no CI via check:seo (PR e deploy já chamam check:seo)', () => {
  const pkg = JSON.parse(ler('package.json')) as { scripts: Record<string, string> };
  assert.match(pkg.scripts['check:seo'] ?? '', /check-acessibilidade\.mjs/);
  assert.match(pkg.scripts['check:a11y'] ?? '', /check-acessibilidade\.mjs/);
  const script = ler('scripts/check-acessibilidade.mjs');
  // Falha só em problema objetivo; salto de título é aviso, não bloqueio.
  assert.match(script, /sem nome acessível/);
  assert.match(script, /campo sem rótulo/);
  assert.match(script, /id duplicado/);
  assert.match(script, /tabindex positivo/);
  assert.match(script, /não bloqueiam/);
});

test('automação: Dependabot gratuito, agrupado, com limite e sem major do núcleo', () => {
  const dependabot = ler('.github/dependabot.yml');
  assert.match(dependabot, /package-ecosystem: github-actions/);
  assert.match(dependabot, /package-ecosystem: npm/);
  assert.match(dependabot, /open-pull-requests-limit: 3/);
  assert.match(dependabot, /cooldown:/);
  assert.match(dependabot, /dependency-name: "astro"/);
  assert.match(dependabot, /dependency-name: "typescript"/);
  assert.match(dependabot, /version-update:semver-major/);
});

test('automação: documento de operação cobre backup, reversão e aprovação do guia', () => {
  const doc = ler('docs/automacao-e-reversao.md');
  assert.match(doc, /Backup: o GitHub já é o backup/);
  assert.match(doc, /Revert/);
  assert.match(doc, /nunca apagar histórico/);
  assert.match(doc, /Nenhuma afirmação\s+fiscal nova é publicada sem esse "sim"/);
  assert.match(doc, /Custo zero/);
});
