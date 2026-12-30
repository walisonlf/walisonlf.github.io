import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('Radar: mantém busca e filtros principais visíveis e agrupa os secundários em detalhes', async () => {
  const pagina = await readFile(
    new URL('../src/pages/radar-tributario/index.astro', import.meta.url),
    'utf8',
  );
  const form = pagina.split('<form class="filter-bar" data-filtros-radar')[1]?.split('</form>')[0];
  assert.ok(form, 'o formulário de filtros deve existir');

  const inicioAvancados = form.indexOf('<details class="radar-filtros-avancados"');
  const fimAvancados = form.indexOf('</details>', inicioAvancados);
  assert.ok(inicioAvancados >= 0 && fimAvancados > inicioAvancados, 'filtros secundários devem usar details nativo');
  const principais = form.slice(0, inicioAvancados);
  const secundarios = form.slice(inicioAvancados, fimAvancados);

  for (const seletor of ['data-busca-radar', 'data-categoria-radar', 'data-relevancia-radar', 'data-periodo-radar']) {
    assert.match(principais, new RegExp(seletor), `${seletor} deve continuar visível fora do grupo recolhido`);
  }
  for (const seletor of ['data-afetado-radar', 'data-regime-radar', 'data-prazo-radar', 'data-acao-radar', 'data-apenas-salvos-radar']) {
    assert.match(secundarios, new RegExp(seletor), `${seletor} deve continuar acessível nos filtros secundários`);
  }
  assert.match(secundarios, /<summary>\s*Mais filtros/s, 'o grupo deve ter um resumo acessível e explícito');
  assert.match(secundarios, /data-radar-filtros-status[^>]*role="status"[^>]*aria-live="polite"[^>]*>Nenhum filtro avançado ativo/, 'o status visível deve anunciar em linguagem clara quando nenhum filtro está ativo');
  assert.doesNotMatch(form.slice(inicioAvancados, inicioAvancados + 100), /\bopen\b/, 'o grupo começa recolhido no HTML');
});

test('Radar: abre filtros avançados restaurados por URL ou preferências e identifica quantos estão ativos', async () => {
  const pagina = await readFile(
    new URL('../src/pages/radar-tributario/index.astro', import.meta.url),
    'utf8',
  );
  const restauracao = pagina.slice(pagina.indexOf('const restaurado = restaurarMeuRadar();'));

  assert.match(pagina, /Boolean\(filtros\.afetado\)[\s\S]*Boolean\(filtros\.regime\)[\s\S]*filtros\.comPrazo[\s\S]*filtros\.exigeAcao[\s\S]*filtros\.apenasSalvos/, 'a detecção deve cobrir todos os filtros avançados');
  assert.match(pagina, /painelFiltrosAvancados\.open = ativos > 0/, 'o painel abre quando há pelo menos um filtro avançado');
  assert.match(pagina, /ativos === 0[\s\S]*1 filtro avançado ativo[\s\S]*filtros avançados ativos/, 'o estado ativo deve ser anunciado de forma explícita e contável');
  assert.match(restauracao, /const restaurado = restaurarMeuRadar\(\);\s*aplicarParametrosUrl\(\);\s*const filtrosIniciais = filtrosAtuais\(\);\s*atualizarPainelFiltrosAvancados\(filtrosIniciais, true\);/, 'abertura e status devem refletir preferências e URL já aplicadas');
});

test('Radar: triagem empresarial preserva leitura em telas largas e empilha no celular', async () => {
  const pagina = await readFile(
    new URL('../src/pages/radar-tributario/[slug].astro', import.meta.url),
    'utf8',
  );

  const bloco = pagina.split('<section class="news-bloco news-bloco--impacto">')[1]?.split('</section>')[0];
  assert.ok(bloco, 'a seção de impacto empresarial deve existir');
  assert.match(bloco, /class="aviso aviso--neutral news-impacto__triagem"/);
  assert.match(bloco, /class="news-impacto__status"/);
  assert.match(bloco, /Problema empresarial relacionado:/);
  assert.match(bloco, /Primeiro passo:/);

  assert.match(
    pagina,
    /\.news-impacto__triagem\s*\{[^}]*grid-template-columns:\s*max-content\s+repeat\(3,\s*minmax\(0,\s*1fr\)\)/s,
    'em telas largas, o selo deve ter largura própria e os textos devem dividir o espaço restante',
  );
  assert.match(
    pagina,
    /@media\s*\(max-width:\s*760px\)\s*\{[\s\S]*?\.news-impacto__triagem\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/,
    'em telas estreitas, os quatro conteúdos devem ser empilhados em uma coluna',
  );
  assert.match(
    pagina,
    /\.news-impacto__triagem\s*>\s*p\s*\{[^}]*word-break:\s*normal/s,
    'os textos não devem quebrar palavras letra por letra',
  );
  assert.match(
    pagina,
    /\.news-impacto__status\s+\.badge\s*\{[^}]*white-space:\s*normal/s,
    'o selo deve poder ocupar mais de uma linha sem ser comprimido',
  );
});
