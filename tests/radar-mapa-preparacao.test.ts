import test from 'node:test';
import assert from 'node:assert/strict';
import { gerarMapaPreparacao, type RespostasMapa } from '../src/lib/radar-mapa-preparacao.ts';

const base: RespostasMapa = {
  regime: 'real',
  atividade: 'industria',
  preocupacao: 'preco-margem',
  interestadual: 'sim',
  erp: 'nao-revisado',
};

test('mapa: prioriza a maior preocupação e organiza até três frentes', () => {
  const resultado = gerarMapaPreparacao(base);
  assert.equal(resultado.frentes.at(0)?.codigo, 'preco-margem');
  assert.equal(resultado.frentes.at(0)?.rotulo, 'Comece por aqui');
  assert.equal(resultado.frentes.length, 3);
  assert.equal(new Set(resultado.frentes.map((item) => item.codigo)).size, resultado.frentes.length);
  assert.match(resultado.perfil, /Lucro Real/);
  assert.match(resultado.perfil, /Indústria/);
});

test('mapa: adiciona operações interestaduais quando a resposta é sim', () => {
  const resultado = gerarMapaPreparacao({
    ...base,
    preocupacao: 'creditos',
    interestadual: 'sim',
  });
  assert.ok(resultado.frentes.some((item) => item.codigo === 'interestadual'));
});

test('mapa: recomenda revisar ERP somente quando não há teste concluído', () => {
  const pendente = gerarMapaPreparacao({ ...base, interestadual: 'nao', erp: 'revisando' });
  const concluido = gerarMapaPreparacao({ ...base, interestadual: 'nao', erp: 'testado' });
  assert.ok(pendente.frentes.some((item) => item.codigo === 'erp-revisao'));
  assert.ok(!concluido.frentes.some((item) => item.codigo === 'erp-revisao'));
});

test('mapa: inclui preparação da transição quando ela não foi a preocupação principal', () => {
  const resultado = gerarMapaPreparacao({ ...base, preocupacao: 'obrigacoes', interestadual: 'nao', erp: 'testado' });
  assert.ok(resultado.frentes.some((item) => item.codigo === 'reforma-transicao'));
  assert.equal(resultado.frentes.at(0)?.codigo, 'obrigacoes');
});

test('mapa: não presume mudança de regime para empresas do Simples Nacional', () => {
  const resultado = gerarMapaPreparacao({ ...base, regime: 'simples' });
  assert.match(resultado.observacao, /não presume mudança automática/i);
});

test('mapa: mantém resultado útil quando o visitante não sabe informar o regime ou a preocupação', () => {
  const resultado = gerarMapaPreparacao({
    ...base,
    regime: 'nao-sei',
    preocupacao: 'nao-sei',
    interestadual: 'nao-sei',
    erp: 'nao-sei',
  });
  assert.match(resultado.perfil, /Não sei informar/);
  assert.equal(resultado.frentes.at(0)?.codigo, 'nao-sei');
  assert.ok(resultado.frentes.length >= 2);
});


test('mapa: evita frentes repetidas quando ICMS ou ERP já são a preocupação principal', () => {
  const icms = gerarMapaPreparacao({ ...base, preocupacao: 'icms-difal', interestadual: 'sim' });
  const erp = gerarMapaPreparacao({ ...base, preocupacao: 'cadastro-erp', erp: 'nao-revisado' });
  assert.equal(icms.frentes.filter((item) => /operações estaduais|diferentes estados/i.test(item.titulo)).length, 1);
  assert.equal(erp.frentes.filter((item) => /cadastro fiscal|prontidão do ERP/i.test(item.titulo)).length, 1);
});

test('mapa: usa atividade para adaptar a orientação complementar', () => {
  const servicos = gerarMapaPreparacao({ ...base, atividade: 'servicos' });
  assert.match(servicos.observacao, /NFS-e/i);
  const transporte = gerarMapaPreparacao({ ...base, atividade: 'transporte' });
  assert.match(transporte.observacao, /CT-e.*MDF-e/i);
});


test('mapa: página é tratada como ferramenta, não como notícia individual do Radar', async () => {
  const fs = await import('node:fs');
  const layout = fs.readFileSync(new URL('../src/layouts/BaseLayout.astro', import.meta.url), 'utf8');
  const seo = fs.readFileSync(new URL('../scripts/check-seo.mjs', import.meta.url), 'utf8');
  assert.match(layout, /ehPaginaMapaPreparacao/);
  assert.match(layout, /!ehPaginaMapaPreparacao/);
  assert.match(seo, /idsNoticiasRadar\.has\(slugNoticia\)/);
});


test('funil do mapa: distingue início, resultado gerado e clique para WhatsApp', async () => {
  const fs = await import('node:fs');
  const pagina = fs.readFileSync(new URL('../src/pages/radar-tributario/mapa-de-preparacao.astro', import.meta.url), 'utf8');
  const redirecionamento = fs.readFileSync(new URL('../src/pages/ir/whatsapp/[contexto].astro', import.meta.url), 'utf8');
  const layout = fs.readFileSync(new URL('../src/layouts/BaseLayout.astro', import.meta.url), 'utf8');
  assert.match(pagina, /history\.pushState/);
  assert.match(pagina, /navegarEtapa\('iniciado'\)/);
  assert.match(pagina, /navegarEtapa\('concluido'\)/);
  assert.match(pagina, /urlWhatsAppComTexto\(mensagem, 'mapa-preparacao'\)/);
  assert.match(redirecionamento, /contexto: 'mapa-preparacao'/);
  assert.match(layout, /spa: true/);
  assert.match(layout, /startsWith\('\/radar-tributario\/mapa-de-preparacao\/'\)/);
});
