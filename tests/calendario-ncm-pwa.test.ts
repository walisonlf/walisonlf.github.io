import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import {
  filtrarObrigacoes,
  obrigacoesFiscais,
} from '../src/lib/ferramentas/obrigacoes-fiscais.ts';
import {
  buscarCClassTrib,
  buscarCst,
  buscarNcm,
  formatarNcm,
} from '../src/lib/ferramentas/busca-ncm-cclasstrib.ts';
import {
  CCLASS_TRIB,
  CST_IBSCBS,
} from '../src/data/tabelas/classificacao-tributaria-oficial.ts';
import { NCM_CODIGOS_BRUTO, NCM_OFICIAL } from '../src/data/tabelas/ncm-oficial.ts';
import { ferramentas } from '../src/config/ferramentas.ts';

const ler = (caminho: string) => readFile(new URL(`../${caminho}`, import.meta.url), 'utf8');

test('obrigações recorrentes: cada item tem regra, base legal e fonte oficial HTTPS', () => {
  assert.ok(obrigacoesFiscais.length >= 18);
  const ids = new Set<string>();
  for (const obrigacao of obrigacoesFiscais) {
    assert.ok(!ids.has(obrigacao.id), `id duplicado: ${obrigacao.id}`);
    ids.add(obrigacao.id);
    assert.ok(obrigacao.regraPrazo.length > 30, obrigacao.id);
    assert.ok(obrigacao.diaNaoUtil.length > 10, obrigacao.id);
    assert.ok(obrigacao.baseLegal.length > 10, obrigacao.id);
    assert.match(obrigacao.fonteUrl, /^https:\/\//, obrigacao.id);
    assert.ok(obrigacao.aplicaA.length >= 1, obrigacao.id);
    // Regra recorrente, não data de um ano específico disfarçada.
    assert.doesNotMatch(obrigacao.regraPrazo, /\b20(2[6-9]|3\d)\b/, obrigacao.id);
  }
});

test('obrigações recorrentes: prazos conferidos nas normas vigentes', () => {
  const porId = new Map(obrigacoesFiscais.map((item) => [item.id, item]));
  // DCTFWeb mensal: último dia útil (IN 2.237/2024, red. IN 2.248/2025), não dia 15.
  assert.match(porId.get('dctfweb-mensal')!.regraPrazo, /último dia útil do mês seguinte/);
  // ECD: junho (IN 2.142/2023), não maio.
  assert.match(porId.get('ecd')!.regraPrazo, /junho/);
  assert.match(porId.get('ecf')!.regraPrazo, /julho/);
  assert.match(porId.get('pgdas-d-das-simples')!.regraPrazo, /dia 20/);
  assert.match(porId.get('efd-reinf')!.regraPrazo, /dia 15/);
  assert.match(porId.get('fgts-digital')!.regraPrazo, /dia 20/);
  assert.match(porId.get('pis-cofins')!.regraPrazo, /dia 25/);
  assert.match(porId.get('efd-contribuicoes')!.regraPrazo, /10º dia útil do 2º mês/);
  assert.match(porId.get('defis')!.regraPrazo, /31 de março/);
  assert.match(porId.get('dasn-simei')!.regraPrazo, /31 de maio/);
  // Sem data nacional inventada para ICMS/ISS e EFD ICMS/IPI.
  assert.match(porId.get('icms-iss-pagamento')!.regraPrazo, /Sem data nacional única/);
  assert.match(porId.get('efd-icms-ipi')!.regraPrazo, /cada UF/);
});

test('obrigações recorrentes: filtros por periodicidade, regime e busca', () => {
  const anuais = filtrarObrigacoes(obrigacoesFiscais, { periodicidade: 'Anual' });
  assert.ok(anuais.length >= 4);
  assert.ok(anuais.every((item) => item.periodicidade === 'Anual'));

  const simples = filtrarObrigacoes(obrigacoesFiscais, { regime: 'Simples Nacional' });
  assert.ok(simples.some((item) => item.id === 'pgdas-d-das-simples'));
  assert.ok(!simples.some((item) => item.id === 'ecf'));

  const busca = filtrarObrigacoes(obrigacoesFiscais, { busca: 'dctfweb mensal' });
  assert.deepEqual(
    busca.map((item) => item.id),
    ['dctfweb-mensal'],
  );
  assert.equal(filtrarObrigacoes(obrigacoesFiscais, { busca: 'xyz-inexistente' }).length, 0);
});

test('busca NCM: existência exata e prefixo sobre a tabela oficial versionada', () => {
  const codigos = NCM_CODIGOS_BRUTO.split('\n').filter(Boolean);
  assert.equal(codigos.length, NCM_OFICIAL.totalCodigos);
  const primeiro = codigos[0]!;
  const exato = buscarNcm(codigos, formatarNcm(primeiro));
  assert.equal(exato.exato, primeiro);
  assert.equal(formatarNcm('84713012'), '8471.30.12');

  const prefixo = buscarNcm(codigos, primeiro.slice(0, 4), 5);
  assert.ok(prefixo.totalPrefixo >= prefixo.prefixo.length);
  assert.ok(prefixo.prefixo.every((codigo) => codigo.startsWith(primeiro.slice(0, 4))));

  assert.equal(buscarNcm(codigos, '99999999').exato, null);
  assert.equal(buscarNcm(codigos, '8').totalPrefixo, 0);
});

test('busca cClassTrib/CST: código, CST vinculado e nome oficial sem acento', () => {
  const itens = CCLASS_TRIB.map(([codigo, cst, nome]) => ({ codigo, cst, nome }));
  assert.equal(buscarCClassTrib(itens, '000001')[0]?.codigo, '000001');
  const porCst = buscarCClassTrib(itens, '200', 500);
  assert.ok(porCst.length > 0);
  assert.ok(porCst.some((item) => item.cst === '200'));
  const porNome = buscarCClassTrib(itens, 'alimentacao humana', 500);
  assert.ok(porNome.some((item) => item.codigo === '200003'));
  assert.equal(buscarCClassTrib(itens, 'xyz-inexistente').length, 0);

  const csts = CST_IBSCBS.map(([codigo, descricao]) => ({ codigo, descricao }));
  assert.equal(buscarCst(csts, '000')[0]?.descricao, 'Tributação integral');
});

test('catálogo: novas ferramentas registradas sem duplicar slugs', () => {
  const slugs = ferramentas.map((ferramenta) => ferramenta.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  assert.ok(slugs.includes('calendario-obrigacoes-fiscais'));
  assert.ok(slugs.includes('busca-ncm-cclasstrib'));
});

test('impressão/PDF: botão nas ferramentas e regras de página no CSS global', async () => {
  const layout = await ler('src/layouts/FerramentaLayout.astro');
  assert.match(layout, /Imprimir ou salvar em PDF/);
  assert.match(layout, /window\.print\(\)/);
  const css = await ler('src/styles/global.css');
  assert.match(css, /@page\s*{/);
  assert.match(css, /@media print/);
  assert.match(css, /table-header-group/);
});

test('PWA conservador: manifest, service worker sem cache de HTML e registro seguro', async () => {
  const manifest = JSON.parse(await ler('public/site.webmanifest')) as {
    name: string;
    start_url: string;
    display: string;
    icons: unknown[];
    shortcuts?: { url: string }[];
  };
  assert.equal(manifest.name, 'WLF Soluções Fiscais');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.icons.length >= 4);
  assert.ok(
    manifest.shortcuts?.some((atalho) => atalho.url === '/ferramentas/busca-ncm-cclasstrib/'),
  );

  const sw = await ler('public/sw.js');
  // Navegação sempre da rede, com página offline como único reserva.
  assert.match(sw, /requisicao\.mode === 'navigate'/);
  assert.match(sw, /offline\.html/);
  // Sem assumir controle na hora: atualização espera as abas fecharem.
  assert.doesNotMatch(sw, /skipWaiting\(\)/);
  // Cache apenas de assets com hash, marca e reserva da tabela NCM.
  assert.match(sw, /\/_astro\//);
  assert.match(sw, /ncm-codigos\.json/);

  const offline = await ler('public/offline.html');
  assert.match(offline, /noindex/);
  assert.match(offline, /sem conexão/i);

  const base = await ler('src/layouts/BaseLayout.astro');
  assert.match(base, /serviceWorker\.register\('\/sw\.js'/);
});
