import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8');

test('monitoramento do site: agendado a cada 6h, sem segredo novo, alerta por issue', () => {
  const workflow = ler('.github/workflows/monitorar-site.yml');
  assert.match(workflow, /schedule:\s*\n\s*- cron: '17 \*\/6 \* \* \*'/);
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /permissions:\s*\n\s*contents: read\s*\n\s*issues: write/);
  assert.match(workflow, /run: node scripts\/monitorar-site\.mjs/);
  assert.match(workflow, /gh issue create/);
  assert.match(workflow, /gh issue close/);
  // Somente o token padrão do Actions: nenhum segredo novo é exigido.
  assert.doesNotMatch(workflow, /secrets\.(?!GITHUB_TOKEN)/);
  assert.doesNotMatch(workflow, /contents: write|pull-requests: write|git push/);
});

test('monitoramento do site: script confere páginas-chave e links internos publicados', () => {
  const script = ler('scripts/monitorar-site.mjs');
  assert.match(script, /https:\/\/wlfsolucoesfiscais\.online/);
  for (const caminho of ['/', '/consultoria-fiscal', '/servicos-e-planos', '/reforma-tributaria', '/ferramentas', '/guias', '/radar-tributario', '/sobre', '/contato']) {
    assert.ok(script.includes(`caminho: '${caminho}'`), `página-chave ausente: ${caminho}`);
  }
  assert.match(script, /Link interno quebrado/);
  assert.match(script, /process\.exit\(1\)/);
});

test('vídeo da semana: facade leve, sem iframe/autoplay antes do clique, acessível', () => {
  const componente = ler('src/components/VideoSemanal.astro');
  // Nenhum iframe no HTML inicial: ele só nasce no clique do visitante.
  assert.doesNotMatch(componente, /<iframe/);
  assert.match(componente, /youtube-nocookie\.com\/embed/);
  assert.match(componente, /addEventListener\('click'/);
  assert.match(componente, /aria-label=\{`Assistir ao vídeo:/);
  assert.match(componente, /iframe\.title =/);
  assert.match(componente, /iframe\.loading = 'lazy'/);
  // Sem vídeo configurado, a seção não renderiza (home intacta e leve).
  assert.match(componente, /idValido && \(/);
  const config = ler('src/config/video-semanal.ts');
  assert.match(config, /youtubeId: string \| null/);
  const home = ler('src/pages/index.astro');
  assert.match(home, /import VideoSemanal from '\.\.\/components\/VideoSemanal\.astro'/);
  assert.match(home, /<VideoSemanal \/>/);
});
