import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { fontes, fontesMonitoradas as monitoradasColetor } from '../radar/sources.config.mjs';
import {
  NATUREZAS_CONTEUDO,
  derivarNaturezaConteudo,
  derivarStatusVerificacao,
} from '../radar/lib/status.mjs';
import { parseFeed, parseHtmlNoticias } from '../radar/lib/parse.mjs';

const ler = (caminho: string) => readFileSync(new URL(caminho, import.meta.url), 'utf8');

test('Fontes públicas: Senado respeita robots.txt e SEFAZ-MG segue na coleta oficial filtrada', () => {
  const senado: any = fontes.find((fonte) => fonte.id === 'senado-noticias');
  assert.ok(senado, 'fonte senado-noticias ausente');
  assert.equal(senado.tipo, 'rss');
  assert.equal(senado.ativo, false);
  assert.equal(senado.exigirTermoFiscal, true);
  assert.equal(senado.respeitarRobots, true);
  assert.match(senado.observacao, /robots\.txt/);
  assert.match(senado.url, /^https:\/\/www12\.senado\.leg\.br\//);

  const sefazMg: any = fontes.find((fonte) => fonte.id === 'sefaz-mg-noticias');
  assert.ok(sefazMg, 'fonte sefaz-mg-noticias ausente');
  assert.equal(sefazMg.tipo, 'html');
  assert.equal(sefazMg.ativo, true);
  assert.equal(sefazMg.exigirTermoFiscal, true);
  assert.match(sefazMg.url, /^https:\/\/www\.fazenda\.mg\.gov\.br\//);
  assert.ok(sefazMg.seletores?.item && sefazMg.seletores?.titulo);
});

test('Fontes públicas: parser lê feed do Senado e listagem da SEFAZ-MG (fixtures)', () => {
  const senado: any = fontes.find((fonte) => fonte.id === 'senado-noticias');
  const xml = `<?xml version="1.0"?><rss version="2.0"><channel><title>Agência Senado</title>
    <item><title>Senado aprova projeto que altera alíquota do IBS</title>
    <link>https://www12.senado.leg.br/noticias/materias/2026/12/22/exemplo</link>
    <pubDate>Tue, 22 Dec 2026 12:00:00 -0300</pubDate>
    <description>Texto segue para a Câmara.</description></item></channel></rss>`;
  const itensSenado = parseFeed(xml, senado);
  assert.equal(itensSenado.length, 1);
  assert.equal(itensSenado[0]!.fonteId, 'senado-noticias');
  assert.ok(itensSenado[0]!.publicadoEm);

  const sefazMg: any = fontes.find((fonte) => fonte.id === 'sefaz-mg-noticias');
  const html = `<div class="noticia"><a href="/noticias/2026/2026.12.15_IPVA_2027/index.html">
    <div class="row"><div class="title-small">Governo de Minas divulga vencimentos do IPVA 2027</div>
    <p class="card-text"><small class="text-time"><em>Tue Dec 15 06:00:00 BRT 2026</em></small></p>
    </div></a><hr /></div>`;
  const itensMg = parseHtmlNoticias(html, sefazMg);
  assert.equal(itensMg.length, 1);
  assert.match(itensMg[0]!.titulo, /IPVA 2027/);
  assert.equal(
    itensMg[0]!.url,
    'https://www.fazenda.mg.gov.br/noticias/2026/2026.12.15_IPVA_2027/index.html',
  );
});


test('Fontes públicas: cobertura municipal fica seletiva e restrita a Contagem', () => {
  const contagem: any = fontes.find((item) => item.id === 'contagem-fazenda-noticias');
  assert.ok(contagem, 'fonte de Fazenda de Contagem ausente');
  assert.equal(contagem.tipo, 'rss');
  assert.equal(contagem.url, 'https://portal.contagem.mg.gov.br/portal/rss/22');
  assert.equal(contagem.ativo, true);
  assert.equal(contagem.respeitarRobots, true);
  assert.equal(contagem.exigirTermoFiscal, true);
  assert.equal(contagem.categoriaPadrao, 'Legislação municipal');
  assert.equal(contagem.maxItens, 20);

  // Expansões estaduais/municipais sem utilidade estratégica ou que falharam
  // no diagnóstico não devem permanecer ativas só para aumentar a cobertura.
  for (const id of ['sefaz-am-noticias', 'sefaz-es-noticias', 'pbh-fazenda-noticias']) {
    assert.equal(fontes.some((item) => item.id === id && item.ativo), false, `${id} não deve ser coleta ativa`);
  }
});

test('Fontes públicas: parser reconhece RSS da Fazenda de Contagem', () => {
  const contagem: any = fontes.find((item) => item.id === 'contagem-fazenda-noticias');
  const xmlContagem = `<?xml version="1.0" encoding="UTF-8"?>
  <rss version="2.0"><channel><title>Fazenda - Contagem</title>
    <item>
      <title>Concilia Contagem: prazo para negociar débitos</title>
      <link>https://portal.contagem.mg.gov.br/portal/noticias/0/3/85276/concilia-contagem</link>
      <pubDate>Thu, 17 Dec 2026 12:00:00 GMT</pubDate>
      <description>Contribuintes podem regularizar débitos de ISSQN e taxas municipais inscritos em dívida ativa.</description>
      <category>Fazenda</category>
    </item>
  </channel></rss>`;
  const itensContagem = parseFeed(xmlContagem, contagem);
  assert.equal(itensContagem.length, 1);
  assert.match(itensContagem[0]!.resumoOriginal, /ISSQN/);
  assert.equal(itensContagem[0]!.fonteId, contagem.id);
});

test('Fontes públicas: natureza do conteúdo separa norma, notícia, proposta e análise', () => {
  assert.deepEqual(NATUREZAS_CONTEUDO, ['norma', 'noticia', 'proposta', 'analise']);
  // Proposta nunca vira norma, mesmo aprovada numa Casa.
  assert.equal(
    derivarNaturezaConteudo({ titulo: 'Senado aprova projeto que altera a CBS; texto segue para a Câmara' }),
    'proposta',
  );
  assert.equal(
    derivarNaturezaConteudo({ titulo: 'Comissão aprova PLP 108 sobre o IBS' }),
    'proposta',
  );
  assert.equal(
    derivarNaturezaConteudo({ titulo: 'Consulta pública sobre minuta de regulamento do IBS' }),
    'proposta',
  );
  assert.equal(
    derivarNaturezaConteudo({ titulo: 'Lei Complementar 214/2025 regulamenta IBS e CBS' }),
    'norma',
  );
  assert.equal(
    derivarNaturezaConteudo({ titulo: 'Resolução do CGIBS define cronograma do IBS' }),
    'norma',
  );
  assert.equal(
    derivarNaturezaConteudo({ titulo: 'Receita Federal divulga calendário de obrigações' }),
    'noticia',
  );
  assert.equal(
    derivarNaturezaConteudo({
      titulo: 'Lei Complementar 214/2025: o que muda',
      naturezaFonte: 'analise_juridica',
    }),
    'analise',
  );
  // Espelho do site existe com os mesmos rótulos (leitura textual: o módulo
  // do site importa JSON e não é carregável direto no node:test).
  const espelho = ler('../src/data/radar.ts');
  assert.match(espelho, /naturezaConteudoDaNoticia/);
  assert.match(espelho, /Proposta em tramitação \(não é norma\)/);
});

test('Fontes públicas: proposta oficial fica aguardando confirmação, nunca confirmada', () => {
  assert.equal(
    derivarStatusVerificacao({
      naturezaFonte: 'oficial',
      naturezaConteudo: 'proposta',
      url: 'https://www12.senado.leg.br/noticias/exemplo',
      verificado: true,
      iaVerificacao: 'confirmada',
    }),
    'aguardando_confirmacao',
  );
});

test('Fontes públicas: canais sem feed estável ficam monitorados com status honesto', () => {
  for (const id of ['planalto', 'dou', 'fazenda', 'confaz', 'camara', 'stf', 'ibge-cnae', 'senado', 'agencia-brasil-economia', 'conjur']) {
    const fonte: any = monitoradasColetor.find((item) => item.id === id);
    assert.ok(fonte, `${id} ausente das fontes monitoradas do coletor`);
    assert.equal(fonte.coletaAutomatica, false, `${id} não deve prometer coleta automática`);
    assert.match(fonte.url, /^https:\/\//);
  }
  for (const id of ['sefaz-mg', 'contagem-fazenda-noticias']) {
    const fonte: any = monitoradasColetor.find((item) => item.id === id);
    assert.ok(fonte && fonte.coletaAutomatica, `${id} deve constar com coleta automática`);
  }
  // Espelho do site tem os mesmos ids do coletor.
  const espelho = ler('../src/data/radar.ts');
  const bloco = espelho.split('export const fontesMonitoradas')[1]!.split('export interface StatusFonte')[0]!;
  const idsEspelho = [...bloco.matchAll(/id: '([^']+)'/g)].map((m) => m[1]).sort();
  assert.deepEqual(idsEspelho, monitoradasColetor.map((fonte) => fonte.id).sort());
  // O catálogo público deve refletir exatamente o estado do coletor.
  for (const fonte of monitoradasColetor) {
    const inicio = bloco.indexOf(`id: '${fonte.id}'`);
    assert.notEqual(inicio, -1, `${fonte.id} ausente no catálogo público`);
    const fim = bloco.indexOf('\\n  },', inicio);
    const registro = bloco.slice(inicio, fim < 0 ? undefined : fim);
    const flag = registro.match(/coletaAutomatica:\\s*(true|false)/);
    assert.ok(flag, `${fonte.id} sem flag coletaAutomatica no catálogo público`);
    assert.equal(flag[1] === 'true', fonte.coletaAutomatica, `${fonte.id}: catálogo e coletor divergentes`);
  }
});

test('Radar: cards apresentam possível impacto empresarial sem confundi-lo com texto oficial', () => {
  const card = ler('../src/components/NewsCard.astro');
  assert.match(card, /impactoEmpresarial/);
  assert.match(card, /Possível impacto na empresa:/);
  assert.match(card, /Ponto de verificação:/);
  assert.match(card, /Prazo citado na publicação:/);
  assert.match(card, /!compacto/);
  const pagina = ler('../src/pages/radar-tributario/index.astro');
  assert.match(pagina, /Reforma IBS/);
  assert.match(pagina, /preço, margem, caixa/);
  assert.match(pagina, /ERP e obrigações/);
});

test('Fontes públicas: página de fontes consultadas ligada à política editorial', () => {
  const pagina = ler('../src/pages/fontes-consultadas.astro');
  assert.match(pagina, /fontesMonitoradas/);
  assert.match(pagina, /politicaEditorial\.caminho/);
  assert.match(pagina, /Proposta em tramitação/);
  assert.match(pagina, /nunca é apresentada como norma/);
  const politica = ler('../src/pages/politica-editorial.astro');
  assert.match(politica, /\/fontes-consultadas\//);
  const schema = ler('../src/content.config.ts');
  assert.match(schema, /naturezaConteudo/);
});
