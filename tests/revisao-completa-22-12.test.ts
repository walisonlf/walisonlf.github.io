import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8');

test('revisão 22/12: pagamento, posicionamento e contador visíveis', () => {
  const home = ler('src/pages/index.astro');
  assert.ok(home.includes('Prepare sua empresa para a Reforma Tributária. Fortaleça sua gestão fiscal hoje.'));
  assert.ok(home.includes('proteger preço, margem e caixa'));
  assert.ok(home.includes('50% na contratação e 50% na entrega'));
  assert.ok(home.includes('Já tem contador? Ótimo. A WLF não substitui o seu contador.'));
  // Bloco do contador após os planos; ferramentas ficam numa vitrine só, no início.
  assert.ok(home.indexOf('<SecaoPlanos') < home.indexOf('Já tem contador?'));
  assert.ok(home.indexOf('Já tem contador?') < home.indexOf('Você contrata a WLF'));
  // Destaque próprio, fora do FAQ.
  assert.ok(home.includes('id="ja-tem-contador"'));
  assert.ok(home.includes('home-contador-destaque'));
  assert.ok(home.indexOf('Já tem contador?') < home.indexOf('Dúvidas frequentes'));
  assert.ok(ler('src/pages/servicos-e-planos.astro').includes('<SecaoPlanos>'));
  assert.ok(ler('src/components/SecaoPlanos.astro').includes('<PagamentoPix />'));
  for (const pagina of [
    'src/pages/diagnostico-reforma-2027.astro',
    'src/pages/consultoria-fiscal.astro',
  ]) {
    assert.match(ler(pagina), /PagamentoPix/, pagina);
  }
  assert.ok(ler('src/config/planos.ts').includes('50% na contratação e 50% na entrega, com nota fiscal'));
});

test('pendências noite: radar editorial, planos consultoria/reforma, escopo corrige', () => {
  const radar = ler('src/pages/radar-tributario/index.astro');
  assert.match(radar, /Situação atual, em uma leitura só/);
  // Ordenação com rebaixamento de superado vive na lib de paginação do Radar.
  assert.match(ler('src/lib/radar-paginacao.ts'), /SUPERADO/);
  assert.match(radar, /ordenarNoticiasRadar/);
  assert.match(ler('src/pages/consultoria-fiscal.astro'), /Três caminhos, preço fechado/);
  assert.match(ler('src/pages/reforma-tributaria.astro'), /Quanto custa saber o impacto/);
  assert.match(ler('src/pages/index.astro'), /Da identificação da causa à prevenção de novos erros/);
});
