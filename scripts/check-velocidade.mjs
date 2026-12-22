import fs from 'node:fs';
import path from 'node:path';

/**
 * Orçamento de peso pós-build (velocidade, custo zero, sem requisição externa).
 *
 * Complementa a acessibilidade do PR #205: aquele check já roda no CI via
 * `check:seo`; este entra na mesma cadeia e vigia o peso do que é publicado,
 * para uma página ou um script pesado não entrar em silêncio.
 *
 * Limites deliberadamente folgados (só barram exagero, não o site atual):
 * - página HTML acima de 750 KB;
 * - arquivo JS acima de 500 KB;
 * - arquivo CSS acima de 300 KB.
 * Os 10 arquivos mais pesados de cada tipo aparecem no log como aviso, para
 * acompanhar a tendência e apertar os limites com dado real depois.
 * Não mede rede nem Core Web Vitals: é orçamento de peso, não teste de campo.
 */
const dist = path.join(process.cwd(), 'dist');

if (!fs.existsSync(dist)) {
  console.error('ERRO: dist/ não encontrado. Rode npm run build antes de check:velocidade.');
  process.exit(1);
}

const LIMITES = [
  { rotulo: 'HTML', extensoes: ['.html'], maximoKb: 750 },
  { rotulo: 'JS', extensoes: ['.js', '.mjs'], maximoKb: 500 },
  { rotulo: 'CSS', extensoes: ['.css'], maximoKb: 300 },
];

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

const arquivos = walk(dist).map((arquivo) => ({
  rel: path.relative(dist, arquivo).replace(/\\/g, '/'),
  kb: fs.statSync(arquivo).size / 1024,
}));

const erros = [];
for (const limite of LIMITES) {
  const doTipo = arquivos
    .filter((arquivo) => limite.extensoes.some((ext) => arquivo.rel.endsWith(ext)))
    .sort((a, b) => b.kb - a.kb);
  console.log(`\n${limite.rotulo} — ${doTipo.length} arquivo(s), limite ${limite.maximoKb} KB. Mais pesados:`);
  for (const arquivo of doTipo.slice(0, 10)) {
    console.log(`  ${arquivo.kb.toFixed(1).padStart(8)} KB  ${arquivo.rel}`);
  }
  for (const arquivo of doTipo) {
    if (arquivo.kb > limite.maximoKb) {
      erros.push(`${arquivo.rel}: ${arquivo.kb.toFixed(1)} KB acima do limite de ${limite.maximoKb} KB (${limite.rotulo})`);
    }
  }
}

if (erros.length > 0) {
  console.error('\nERRO de orçamento de peso:');
  for (const erro of erros) console.error(`- ${erro}`);
  process.exit(1);
}
console.log('\nOrçamento de peso OK: nenhuma página, JS ou CSS acima do limite.');
