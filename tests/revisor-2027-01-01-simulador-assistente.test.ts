import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { montarBaseAssistente } from '../src/lib/assistente-base.ts';
import { fontesDaFerramenta } from '../src/config/fontes-ferramentas.ts';

const ler = (caminho: string) => readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8');

test('simulador de margem informa o destaque de jan-fev/2027 sem recolhimento', () => {
  const pagina = ler('src/pages/ferramentas/simulador-cbs-ibs-margem.astro');
  assert.match(pagina, /revisao="2027-01-01"/);
  assert.match(pagina, /destaque[^<]*CBS de 10,4%[^<]*IBS de 0,1%/i);
  assert.match(pagina, /0,05% estadual[^<]*0,05% municipal/i);
  assert.match(pagina, /sem incidência ou recolhimento[^<]*28\/02\/2027/i);
  assert.match(pagina, /conformidade[^<]*28\/02\/2027/i);
  assert.match(pagina, /destaque do Imposto Seletivo[^<]*01\/03\/2027/i);
  assert.match(pagina, /Ato Conjunto RFB\/CGIBS nº 29\/2026/);
  assert.match(pagina, /Ato Conjunto RFB\/CGIBS nº 28\/2026/);
  assert.match(pagina, /data-preset-hipotetica="10,5"/);
  assert.doesNotMatch(pagina, /não fixa percentual futuro de IBS/);
  assert.doesNotMatch(pagina, /revisão de 22\/12\/2026|Revisão[^<]*22\/12\/2026/i);
});

test('base do assistente traz Atos 28/29, destaque e split de 30/12 com fonte oficial', () => {
  const base = montarBaseAssistente();
  const porId = new Map(base.map((entrada) => [entrada.id, entrada]));

  const destaque = porId.get('reforma-destaque-jan-fev-2027');
  assert.ok(destaque, 'entrada do destaque jan-fev/2027 ausente');
  assert.match(destaque.texto, /10,4%/);
  assert.match(destaque.texto, /0,05% estadual e 0,05% municipal/);
  assert.match(destaque.texto, /sem incidência ou recolhimento/);
  assert.match(destaque.texto, /Imposto Seletivo só a partir de 01\/03\/2027/);
  assert.match(destaque.fonteOficial?.url ?? '', /^https:\/\/(www\.)?(gov\.br|cgibs\.gov\.br)\//);

  const ato28 = porId.get('reforma-ato-conjunto-28-2026-conformidade');
  assert.ok(ato28, 'entrada do Ato 28/2026 ausente');
  assert.match(ato28.texto, /28\/02\/2027/);
  assert.match(ato28.texto, /retificação/);

  const ato29 = porId.get('reforma-ato-conjunto-29-2026-aliquotas');
  assert.ok(ato29, 'entrada do Ato 29/2026 ausente');
  assert.match(ato29.texto, /referência[^.]*10,5%/i);
  assert.match(ato29.texto, /aplicável[^.]*10,4%/i);
  assert.match(ato29.texto, /0,05% estadual e 0,05% municipal/);

  for (const entrada of [ato28, ato29]) {
    assert.match(entrada.fonteOficial?.url ?? '', /^https:\/\/www\.cgibs\.gov\.br\//);
  }

  const split = porId.get('reforma-split-payment-gradual-2027');
  assert.ok(split, 'entrada do split payment de 30/12 ausente');
  assert.match(split.texto, /opcional/);
  assert.match(split.texto, /B2B|entre empresas/);
  assert.match(split.texto, /2028/);
  assert.match(split.texto, /segundo semestre de 2027/);
  assert.match(split.texto, /não altera[^.]*01\/03\/2027/i);
  assert.match(split.fonteOficial?.url ?? '', /^https:\/\/www\.gov\.br\//);
});

test('página do assistente exibe revisão atual e fontes das ferramentas citam os atos', () => {
  const pagina = ler('src/pages/ferramentas/assistente-fiscal.astro');
  assert.match(pagina, /revisao="2027-01-01"/);
  assert.match(pagina, /Base local revisada em 01\/01\/2027/);

  for (const slug of ['simulador-cbs-ibs-margem', 'assistente-fiscal']) {
    const fontes = fontesDaFerramenta(slug);
    assert.ok(fontes.some((fonte) => /nº 28\/2026/.test(fonte.nome)), `${slug} sem Ato 28`);
    assert.ok(fontes.some((fonte) => /nº 29\/2026/.test(fonte.nome)), `${slug} sem Ato 29`);
    assert.ok(
      fontes.every((fonte) => /^https:\/\//.test(fonte.url)),
      `${slug} com fonte sem https`,
    );
  }
});
