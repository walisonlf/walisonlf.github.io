import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8');
const existe = (rel: string) => fs.existsSync(path.join(raiz, rel));

test('monitoramento do site: YAML de 6h pronto/documentado, sem segredo novo, alerta por issue', () => {
  // IMPORTANTE — o alerta automático a cada 6h NÃO está ativo ainda.
  // O App do Muse não tem a permissão `workflows` do GitHub (403 ao gravar
  // `.github/workflows/*`), então `.github/workflows/monitorar-site.yml`
  // só passa a existir quando Walison adicionar o YAML pronto pela
  // interface web do GitHub. Até lá, este teste valida o conteúdo pronto e
  // documentado em docs/monitoramento-site.md (para o YAML não apodrecer
  // sem ninguém notar) em vez de travar a publicação do que já funciona:
  // o script de monitoramento e a facade de vídeo dormente. Quando o
  // workflow real for adicionado, o mesmo teste valida o arquivo em si.
  const workflowAtivo = existe('.github/workflows/monitorar-site.yml');
  const fonte = workflowAtivo
    ? ler('.github/workflows/monitorar-site.yml')
    : ler('docs/monitoramento-site.md');
  if (!workflowAtivo) {
    // Sem fingir que o alerta está ativo: a documentação precisa dizer,
    // com todas as letras, que ele ainda não roda sozinho.
    assert.match(fonte, /NÃO ativo/);
    assert.match(fonte, /interface web do GitHub/);
    assert.match(fonte, /\.github\/workflows\/monitorar-site\.yml/);
  }
  assert.match(fonte, /schedule:\s*\n\s*- cron: '17 \*\/6 \* \* \*'/);
  assert.match(fonte, /workflow_dispatch:/);
  assert.match(fonte, /permissions:\s*\n\s*contents: read\s*\n\s*issues: write/);
  assert.match(fonte, /run: node scripts\/monitorar-site\.mjs/);
  assert.match(fonte, /gh issue create/);
  assert.match(fonte, /gh issue close/);
  // Somente o token padrão do Actions: nenhum segredo novo é exigido.
  assert.doesNotMatch(fonte, /secrets\.(?!GITHUB_TOKEN)/);
  assert.doesNotMatch(fonte, /contents: write|pull-requests: write|git push/);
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
