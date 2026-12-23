import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8');

test('consulta ISS: base oficial compacta por UF, honesta sobre ausências', () => {
  const indice = JSON.parse(ler('public/dados/iss/indice.json'));
  assert.equal(indice.fonteUrl, 'https://www.gov.br/nfse/pt-br/biblioteca/aliquotas');
  assert.equal(indice.extrato, '2026-09-03');
  assert.equal(indice.municipios, 5341);
  assert.equal(indice.servicos.length, 333);
  assert.equal(Object.keys(indice.ufs).length, 26);
  assert.equal(
    Object.values(indice.ufs).reduce((soma: number, n) => soma + (n as number), 0),
    5341,
  );
  // Alíquotas dentro da faixa legal de 2% a 5% (além do cadastro vazio).
  for (const aliquota of indice.aliquotas) {
    if (!aliquota) continue;
    const valor = Number(aliquota.replace(',', '.'));
    assert.ok(valor >= 2 && valor <= 5, `alíquota fora da faixa: ${aliquota}`);
  }

  const mg = JSON.parse(ler('public/dados/iss/MG.json'));
  const contagem = mg.municipios.find((m: string[]) => m[1] === 'Contagem');
  assert.ok(contagem, 'Contagem deveria estar no extrato');
  assert.equal(contagem[2].length, 333);
  // Belo Horizonte não está no arquivo oficial: ausência honesta, sem inventar.
  assert.equal(mg.municipios.some((m: string[]) => m[1] === 'Belo Horizonte'), false);

  const pagina = ler('src/pages/ferramentas/consulta-iss.astro');
  assert.match(pagina, /[Ee]xtrato oficial de 03\/09\/2026/);
  assert.match(pagina, /Confirme na lei municipal/);
  assert.match(pagina, /5\.341 municípios/);
  assert.match(pagina, /fetch\(`\/dados\/iss\/\$\{uf\}\.json`\)/);
  assert.match(ler('src/config/ferramentas.ts'), /slug: 'consulta-iss'/);
});


test('consulta ISS: busca segura, filtros previsíveis e orientação por regime', () => {
  const pagina = ler('src/pages/ferramentas/consulta-iss.astro');

  // Não escolhe silenciosamente um município apenas porque o nome começa igual.
  assert.match(pagina, /normalizar\(nome\) === busca/);
  assert.doesNotMatch(pagina, /normalizar\(nome\)\.startsWith\(busca\)/);

  // Filtro aceita códigos com pontuação ou somente dígitos.
  assert.ok(pagina.includes("filtroDigitado.replace(/\\D/g, '')"));
  assert.ok(pagina.includes("servico.replace(/\\D/g, '').startsWith(filtro)"));
  assert.match(pagina, /Nenhum código de serviço corresponde ao filtro informado/);

  // Contadores usam o conjunto efetivamente filtrado e há estado de carregamento.
  assert.match(pagina, /valoresFiltrados\.length \+ ' de ' \+ linhas\.length/);
  assert.match(pagina, /setAttribute\('aria-busy', 'true'\)/);
  assert.match(pagina, /removeAttribute\('aria-busy'\)/);
  assert.match(pagina, /municipiosPorUf = new Map/);

  // Evita confundir alíquota municipal com a apuração do Simples Nacional.
  assert.match(pagina, /Optante pelo Simples Nacional/);
  assert.match(pagina, /PGDAS-D/);
});
