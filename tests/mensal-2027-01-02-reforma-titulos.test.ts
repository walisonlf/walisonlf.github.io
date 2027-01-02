import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const ler = (caminho: string) => readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8');

// Reconciliação da auditoria mensal de 02/01/2027: split payment (ENG-08, PR #488)
// e llms.txt (ENG-11, PR #489) já foram entregues na main e têm testes próprios;
// este arquivo cobre só o restante do PR #487 (Reforma, FAQ de planos e títulos).

test('página da Reforma traz destaque jan–fev/2027, cobrança definitiva e split opcional B2B', () => {
  const dados = ler('src/data/reforma-tributaria.ts');
  const pagina = ler('src/pages/reforma-tributaria.astro');

  assert.match(dados, /revisaoReforma = '2027-01-02'/);
  assert.match(dados, /CBS de 10,4% e IBS de 0,1%[^']*sem recolhimento até 28\/02\/2027/);
  assert.match(dados, /cobrança de CBS, IBS e Imposto Seletivo começam em 01\/03\/2027/);
  assert.match(dados, /definitiva e improrrogável/);
  assert.match(dados, /referendo do Plenário do STF[^']*não suspende/);
  assert.match(dados, /Ato Conjunto RFB\/CGIBS nº 28\/2026, de 29\/12\/2026/);
  assert.match(dados, /Ato Conjunto nº 29\/2026, da mesma data/);
  assert.match(dados, /opcional e restrito a operações entre empresas \(B2B\)/);
  assert.match(dados, /comunicado conjunto RFB\/CGIBS de 30\/12\/2026/);
  assert.doesNotMatch(dados, /ainda pode mudar|ainda podendo mudar/);
  assert.doesNotMatch(dados, /genericamente facultativo|afirmação genérica de facultatividade/);

  assert.match(pagina, /CBS de 10,4% e IBS de 0,1% em teste, sem recolhimento até 28\/02\/2027/);
  assert.match(pagina, /cobrança nova começa em 01\/03\/2027, data definitiva/);
  assert.doesNotMatch(pagina, /ainda pode mudar|ainda podendo mudar/);
});

test('FAQ de planos alinhado ao comunicado de 23/12/2026', () => {
  const planos = ler('src/config/planos.ts');
  assert.match(planos, /CBS de 10,4% e IBS de 0,1% em teste, sem recolhimento até 28\/02\/2027/);
  assert.match(planos, /cobrança nova começa em 01\/03\/2027, data definitiva/);
  assert.doesNotMatch(planos, /ainda pode mudar por decisão do STF/);
});

test('títulos sem marca duplicada em modelo de relatório e SAP Reforma', () => {
  const modelo = ler('src/pages/modelo-relatorio-diagnostico.astro');
  assert.match(modelo, /titulo="Modelo de relatório de diagnóstico fiscal \| WLF Soluções Fiscais"\s+tituloCompleto/);

  const sap = ler('src/pages/sap-reforma.astro');
  assert.match(sap, /titulo="Reforma Tributária no SAP S\/4HANA \| WLF Reforma Lab"\s+tituloCompleto/);
});

test('diagnóstico Reforma 2027 alinhado ao comunicado RFB/CGIBS de 23/12/2026 (P2 do Juiz, PR #490)', () => {
  const diagnostico = ler('src/pages/diagnostico-reforma-2027.astro');
  assert.doesNotMatch(diagnostico, /ainda podendo mudar/);
  assert.doesNotMatch(diagnostico, /ainda pode mudar por decisão do STF/);
  assert.match(diagnostico, /CBS de 10,4% e IBS de 0,1% em teste, sem recolhimento até 28\/02\/2027/);
  assert.match(diagnostico, /cobrança nova começa em 01\/03\/2027, data definitiva/);

  const dados = ler('src/data/reforma-tributaria.ts');
  assert.match(dados, /aproveitamento de créditos não depende exclusivamente do split payment/);
});
