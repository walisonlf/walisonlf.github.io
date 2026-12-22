import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { mensagensWhatsApp } from '../src/config/whatsapp.ts';
import { planos } from '../src/config/planos.ts';

const ler = (relativo: string) => fs.readFileSync(path.join(process.cwd(), relativo), 'utf8');

test('agendamento: qualificação curta monta a mensagem, sem coletar dado sensível', () => {
  const componente = ler('src/components/AgendarDiagnostico.astro');
  for (const trecho of ['Regime tributário', 'Faturamento anual (faixa', 'ERP/sistema fiscal', 'Janela preferida']) {
    assert.ok(componente.includes(trecho), `trecho ausente: ${trecho}`);
  }
  // Caminho contado existente, mensagem no fragmento, sem servidor novo.
  assert.match(componente, /urlIrWhatsApp\('agendamento-diagnostico'\)/);
  assert.match(componente, /#t=\$\{encodeURIComponent/);
  // Janela é preferência, não reserva prometida.
  assert.match(componente, /preferência, não uma reserva/);
  // Anti-spam: honeypot + tempo mínimo, sem captcha.
  assert.match(componente, /agendar-website/);
  assert.match(componente, /TEMPO_MINIMO_MS = 3000/);
  assert.doesNotMatch(componente, /recaptcha|hcaptcha|turnstile\.cloudflare/i);
  // Sem pedir dado sensível (CPF, CNPJ, senha, documento).
  assert.doesNotMatch(componente, /CPF|CNPJ|senha/i);
  // Página do diagnóstico usa o componente e o contexto existe na fonte única.
  assert.ok(ler('src/pages/diagnostico-reforma-2027.astro').includes('<AgendarDiagnostico />'));
  assert.ok(mensagensWhatsApp.agendamentoDiagnostico.includes('agendar a conversa inicial'));
});

test('parceiro comercial: regras do teste e preços da fonte única', () => {
  const pagina = ler('src/pages/parceiro-comercial.astro');
  for (const trecho of ['30%', '90 dias', '2 clientes pagantes', 'Sem exclusividade', 'O cliente é da WLF', '100% online']) {
    assert.ok(pagina.includes(trecho), `regra ausente: ${trecho}`);
  }
  assert.match(pagina, /from '..\/config\/planos'/);
  assert.match(pagina, /contexto="parceiroComercial"/);
  assert.ok(mensagensWhatsApp.parceiroComercial.includes('parceiro comercial'));
  // Preços intactos e ligados ao rodapé.
  assert.deepEqual(planos.map((plano) => plano.preco), ['R$ 990', 'R$ 2.200', 'A partir de R$ 3.900']);
  assert.ok(ler('src/config/navegacao.ts').includes("href: '/parceiro-comercial/'"));
  // Sem depoimento inventado nem promessa de economia.
  assert.doesNotMatch(pagina, /economia garantida|resultado garantido/i);
});

test('teste A/B de CTA: mesma mensagem, contextos contados, sem cookie', () => {
  const componente = ler('src/components/CtaTesteAB.astro');
  assert.match(componente, /ctaDiagnosticoA/);
  assert.match(componente, /ctaDiagnosticoB/);
  assert.equal(mensagensWhatsApp.ctaDiagnosticoA, mensagensWhatsApp.ctaDiagnosticoB);
  assert.doesNotMatch(componente, /document\.cookie\s*=|localStorage\.|sessionStorage\./);
  assert.ok(ler('src/pages/diagnostico-reforma-2027.astro').includes('<CtaTesteAB />'));
  // Como ler o resultado está documentado.
  const doc = ler('docs/conversao-e-medicao.md');
  assert.match(doc, /cta-diagnostico-a/);
  assert.match(doc, /Search Console/);
});

test('segurança: meta CSP e Referrer-Policy compatíveis com IA e analytics', () => {
  const layout = ler('src/layouts/BaseLayout.astro');
  assert.match(layout, /name="referrer" content="strict-origin-when-cross-origin"/);
  assert.match(layout, /http-equiv="Content-Security-Policy"/);
  // Beacon do Cloudflare e conexões https (Worker do Assistente) permitidos.
  assert.match(layout, /static\.cloudflareinsights\.com/);
  assert.match(layout, /connect-src 'self' https:/);
  assert.match(layout, /object-src 'none'/);
  assert.match(layout, /youtube-nocookie/);
});

test('anti-spam no checklist e orçamento de peso no CI', () => {
  const checklist = ler('src/pages/checklist-reforma-gratuito.astro');
  assert.match(checklist, /checklist-website/);
  assert.match(checklist, /TEMPO_MINIMO_MS = 3000/);
  const pacote = JSON.parse(ler('package.json'));
  assert.match(pacote.scripts['check:seo'], /check-acessibilidade/);
  assert.match(pacote.scripts['check:seo'], /check-velocidade/);
  assert.ok(fs.existsSync(path.join(process.cwd(), 'scripts/check-velocidade.mjs')));
});
