import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8');

test('medição WhatsApp: CTAs passam pela página intermediária contada, sem mudar número nem mensagens', () => {
  const lib = ler('src/lib/whatsapp.ts');
  // Todo link de contato nasce na rota intermediária /ir/whatsapp/<contexto>/.
  assert.match(lib, /\/ir\/whatsapp\//);
  assert.match(lib, /slugContextoWhatsApp/);
  // Mensagem dinâmica viaja no fragmento, que não chega ao servidor.
  assert.match(lib, /#t=\$\{encodeURIComponent\(texto\)\}/);
  // A lib não monta mais o link direto (quem monta é a página intermediária).
  assert.doesNotMatch(lib, /site\.whatsapp\.base/);

  const site = ler('src/config/site.ts');
  assert.ok(site.includes("base: 'https://wa.me/5531987100285'"), 'número de WhatsApp intacto');

  const mensagens = ler('src/config/whatsapp.ts');
  assert.ok(mensagens.includes('R$ 990'));
  assert.ok(mensagens.includes('R$ 2.200'));
  assert.ok(mensagens.includes('R$ 3.900'));
});

test('medição WhatsApp: página intermediária é noindex, conta a visita e redireciona rápido', () => {
  const pagina = ler('src/pages/ir/whatsapp/[contexto].astro');
  assert.match(pagina, /noindex, nofollow/);
  // Mesmo beacon do layout base: a visualização desta página é a contagem do clique.
  assert.match(pagina, /static\.cloudflareinsights\.com\/beacon\.min\.js/);
  // Redirecionamento rápido com botão manual e meta refresh de reserva (sem JS).
  assert.match(pagina, /location\.replace\(destino\)/);
  assert.match(pagina, /http-equiv="refresh"/);
  assert.match(pagina, /id="ir-whatsapp"/);
  // Fragmento com a mensagem é removido do endereço antes da medição.
  assert.match(pagina, /history\.replaceState/);
  // Destino sempre o WhatsApp comercial configurado, nunca URL arbitrária.
  assert.match(pagina, /site\.whatsapp\.base/);
  assert.doesNotMatch(pagina, /searchParams\.get\(['"](url|destino|redirect)/);

  const astroConfig = ler('astro.config.mjs');
  assert.match(astroConfig, /startsWith\('\/ir\/'\)/, 'rotas /ir/ fora do sitemap');
});


test('medição do quiz: entrada e cliques após a recomendação têm caminhos exclusivos', () => {
  const entrada = ler('src/pages/ir/quiz-plano-iniciar.astro');
  assert.match(entrada, /noindex, nofollow/);
  assert.match(entrada, /static\\.cloudflareinsights\\.com\\/beacon\\.min\\.js/);
  assert.match(entrada, /location\\.replace\\(destino\\)/);
  assert.match(entrada, /http-equiv="refresh"/);
  assert.match(entrada, /servicos-e-planos\\/#quiz-plano/);
  assert.match(entrada, /700/);

  const quiz = ler('src/components/QuizPlano.astro');
  assert.match(quiz, /data-href-essencial=\\{urlWhatsApp\\('quizPlanoEssencial'\\)\\}/);
  assert.match(quiz, /data-href-completo=\\{urlWhatsApp\\('quizPlanoCompleto'\\)\\}/);
  assert.match(quiz, /data-href-correcao=\\{urlWhatsApp\\('quizPlanoCorrecao'\\)\\}/);

  const mensagens = ler('src/config/whatsapp.ts');
  for (const contexto of ['quizPlanoEssencial', 'quizPlanoCompleto', 'quizPlanoCorrecao']) {
    assert.match(mensagens, new RegExp(contexto));
  }
  assert.match(ler('src/pages/ir/whatsapp/[contexto].astro'), /Object\\.keys\\(mensagensWhatsApp\\)/);
});

test('checklist gratuito: entregue aberto, captura com consentimento e sem serviço novo', () => {
  const pagina = ler('src/pages/checklist-reforma-gratuito.astro');
  // Material aberto na página, sem cadastro para ler.
  assert.match(pagina, /sem cadastro/);
  assert.match(pagina, /Cadastro de produtos e serviços/);
  assert.match(pagina, /split payment/);
  // Consentimento explícito, não pré-marcado, com finalidade e descadastro.
  assert.match(pagina, /id="checklist-consentimento" type="checkbox" required/);
  assert.doesNotMatch(pagina, /id="checklist-consentimento"[^>]*checked/);
  assert.match(pagina, /Autorizo a WLF Soluções Fiscais/);
  assert.match(pagina, /Sem spam/);
  assert.match(pagina, /SAIR/);
  assert.match(pagina, /Política de Privacidade/);
  // Captura pelo WhatsApp: nenhum formulário de terceiro nem envio a servidor.
  assert.match(pagina, /Confirmar pelo WhatsApp/);
  assert.doesNotMatch(pagina, /fetch\(|XMLHttpRequest|formspree|mailchimp|brevo|sendinblue/i);
  // Botão só libera com nome, e-mail válido e consentimento.
  assert.match(pagina, /id="checklist-enviar" disabled/);

  const navegacao = ler('src/config/navegacao.ts');
  assert.match(navegacao, /\/checklist-reforma-gratuito\//);

  const privacidade = ler('src/pages/politica-de-privacidade.astro');
  assert.match(privacidade, /Clique no WhatsApp contado de forma agregada/);
  assert.match(privacidade, /Checklist gratuito e avisos por e-mail/);
});
