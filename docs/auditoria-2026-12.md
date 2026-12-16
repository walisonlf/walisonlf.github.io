# Auditoria e evolução — dezembro/2026

Registro da auditoria técnica, editorial e de experiência conduzida em 16/12/2026 no site
**WLF Soluções Fiscais**, com correções aplicadas, evidências de teste e o que permanece
pendente de aprovação ou validação externa. Documentos relacionados:
[`avaliacao-ferramentas.md`](avaliacao-ferramentas.md) e [`operacao.md`](operacao.md).

## Resumo executivo

O ciclo corrigiu achados reais sem alterar preços, escopos, promessas comerciais, domínio
ou DNS. A árvore foi validada com `npm run verify` (tipos, 128 testes, build de 111 páginas,
links internos e SEO técnico), testes funcionais em navegador headless (Microsoft Edge via
Playwright), matriz responsiva de 360 a 1440 px, axe-core em 14 rotas × 2 larguras, impressão
das dez ferramentas e auditoria de dependências (`npm audit` sem vulnerabilidades).
A integração NVIDIA do Radar foi validada com chamada real no GitHub Actions em 16/12/2026
(execução `49830741205`), incluindo geração de resumo e conferência de fidelidade.

## Achados e correções do ciclo

- **Performance (Header):** a leitura síncrona de `window.scrollY` durante o carregamento
  foi substituída por atualização via `requestAnimationFrame` apenas em `load` e `scroll`.
  O perfil CDP confirmou a eliminação da tarefa JS de ~330 ms que forçava layout na home.
- **Impressão/PDF das ferramentas:** cada ferramenta passou a exibir na lateral as fontes
  oficiais por assunto (`src/config/fontes-ferramentas.ts`), e o bloco de metodologia
  (`.ferramenta-metodologia`) entra somente na impressão. Formulários, avisos e controles
  ficam ocultos; resultados ainda não calculados (`[hidden]`) não são impressos.
- **Split payment:** o texto foi alinhado ao modelo real — “capital comprometido” é o
  estoque estimado de tributos embutido em recebíveis B2B em aberto (`retidoMes × prazoMeses`),
  não custo adicional, perda de receita nem comparação com o calendário atual de vencimentos.
  A sensibilidade passa a omitir níveis repetidos quando a retenção está em 0% ou 100%.
- **Metodologia e revisão:** premissas, limitações e datas de revisão das ferramentas foram
  revisadas (16/12/2026 nas ferramentas; 15/12/2026 no relatório do diagnóstico). O FAQ
  corrigiu a frase do abatimento dos R$ 990.
- **SEO técnico:** `check:seo` foi adicionado ao `verify` e ao workflow de deploy; valida
  title/description (presença, tamanho e duplicidade), canonical com barra final, um único
  `h1`, `lang`, viewport, JSON-LD, imagens com `alt`, `noopener` em `target="_blank"`,
  Open Graph/Twitter, ausência de prova social inventada e sitemap sem URLs `noindex`.
  `/404`, o relatório do diagnóstico e o modo reunião ficam fora do sitemap com `noindex`.
- **Conteúdo e GEO:** guias agora identificam autoria/revisão por **Walison Leopoldino
  Ferreira** no JSON-LD (`Person`) e no texto; hubs usam “WLF Soluções Fiscais” no título
  meta; fontes oficiais e FAQ estão linkadas nas páginas de conteúdo.
- **Performance — experimento descartado:** `content-visibility: auto` nas seções da home
  reduziu o layout inicial sob CPU 4× lenta, mas causou deslocamento de altura e **deep links
  de âncora** (`/#faq-home`) caindo fora do destino em 390 px e 1366 px. O experimento foi
  removido; a âncora volta a pousar no bloco correto (`top ≈ 92 px`) após a rolagem suave.
- **Integração NVIDIA validada:** o diagnóstico seguro (`radar/test-ai.mjs`, input
  `diagnostico_ia` no `radar.yml`) confirmou o catálogo `/models` com 33 modelos e os três
  IDs configurados. A primeira execução real expôs truncamento por consumo de raciocínio e
  timeouts; a correção ampliou o orçamento de `max_tokens` (geração 8000, conferência 3000,
  editorial 6000), adicionou `AI_REASONING_EFFORT=low` com fallback automático quando o
  modelo rejeita o parâmetro e removeu o StepFun da sequência por timeout recorrente. Na
  execução `49830741205`, `melhorarComIA` respondeu com o Nemotron em 47 s (3581 tokens de
  saída) e `verificarComIA` confirmou a fidelidade com o Kimi em 57 s (confiança alta).
- **Institucional e conversão:** a home e `/sobre` passaram a destacar **Walison Leopoldino
  Ferreira** como fundador e responsável técnico (CRC ativo, mais de 15 anos), com CTA de
  WhatsApp contextual; `/consultoria-fiscal` passou a abrir o WhatsApp em vez de apenas
  levar ao formulário; `/servicos-e-planos#quiz-plano` recebeu âncora para o quiz de três
  perguntas; o título principal da home teve o espaçamento corrigido. Preços, escopos e
  promessas permaneceram inalterados.
- **Segurança:** `npm audit` e `npm audit --omit=dev` sem vulnerabilidades (Astro 7.5.2;
  override `css-what@8.1.0`). Nenhuma chave de IA ou segredo foi encontrado em `src/` ou
  `dist/`; a integração NVIDIA segue opcional, restrita ao coletor do Radar nas Actions.

## Os 20 itens auditados

| # | Item | Situação | Evidência / observação |
|---|---|---|---|
| 1 | Auditoria técnica e editorial | **Implementado/testado** | Este registro, revisão de páginas, testes e `npm run verify`. |
| 2 | Identidade visual e design system | **Implementado/testado** | Paleta navy/dourado/branco/cinza, componentes reutilizáveis e revisão visual das rotas principais. |
| 3 | Responsividade 360–1440 px | **Implementado/testado** | 36 verificações (6 rotas × 6 larguras: 360, 390, 768, 1024, 1366, 1440), sem overflow horizontal nem erros de console. |
| 4 | Ferramentas existentes e fórmulas | **Implementado/testado** | 4 checklists, 4 calculadoras/simuladores, organizador, glossário e diagnóstico; testes unitários e funcionais de resultado, validação, persistência e limpeza. |
| 5 | Metodologia, premissas, limitações e fontes | **Implementado/testado** | Premissas e limitações visíveis na lateral; fontes oficiais por ferramenta; bloco de metodologia na impressão. |
| 6 | Exportação PDF | **Implementado/testado** | Botão “Imprimir ou salvar em PDF” via impressão do navegador; QA em 10 rotas, PDF de teste do split payment com resultado, metodologia e fontes. Não há geração de PDF no servidor. |
| 7 | Novas ferramentas: NCM/cClassTrib, comparador de cenários, formação de preços, riscos fiscais e relatório 2027 | **Pendente de aprovação** | Não publicadas como ferramentas novas. Cobertura atual e critérios em `docs/avaliacao-ferramentas.md`. Dependem de escopo, premissas e regras fiscais aprovadas. |
| 8 | Integração NVIDIA no Radar | **Implementado/validado com chamada real (16/12/2026)** | Diagnóstico seguro e fluxo real no GitHub Actions: catálogo `/models` (33 modelos), `melhorarComIA` com Nemotron e `verificarComIA` com Kimi, ambos com JSON válido e conferência de trecho. Fallback para regras mantido; nenhuma chave no frontend. |
| 9 | Radar: fontes oficiais, filtros, busca, relevância, novidades, resumos e salvamento | **Implementado/testado** | Coleta de RFB, CGIBS e NFS-e; filtros por busca, categoria, relevância, período, público, regime, prazo e ação; “Meu Radar” e itens salvos em `localStorage` (`wlf-radar-salvos-v1`). Teste: 50 itens, busca “split” → 2, salvar → filtro de salvos → 1. |
| 10 | Radar: RSS, calendário .ics, hubs, guias, modo reunião e relatório | **Implementado/testado** | RSS geral/categoria/público, `/calendario-tributario/calendario.ics` (200, `text/calendar`), hubs temáticos, guias com fontes, modo reunião e relatório executivo do diagnóstico. |
| 11 | SEO técnico | **Implementado/testado** | `npm run check:seo`: 111 páginas construídas, 108 indexáveis e 3 noindex; titles/descriptions únicos, JSON-LD válido, OG/Twitter completos, sitemap coerente. |
| 12 | SEO local (Contagem, BH, Betim) | **Implementado/testado** | Cidades presentes em título/descrição, schema `ProfessionalService`, Sobre, Contato e FAQ. Sem endereço físico/CNPJ inventados e sem páginas locais artificiais. |
| 13 | GEO e confiança editorial | **Implementado/testado** | Autoria e revisão identificadas, datas reais, fontes oficiais, FAQ com `FAQPage` e respostas diretas. Monitoramento de citações em buscadores/IA depende de validação externa. |
| 14 | Jornada visitante → ferramenta → conteúdo → diagnóstico → contato | **Implementado/testado** | Home com 67 links no `main`, caminhos para consultoria, ferramentas, planos, WhatsApp contextual e diagnóstico; CTA de planos e contato preservados. |
| 15 | Performance web | **Implementado/testado (lab); aguardando validação externa (campo)** | Remoção de JS síncrono no Header (~330 ms), fontes pré-carregadas, prefetch sob demanda, CLS 0 nas 14 medições locais (perf-a11y). Dados de campo (Core Web Vitals/CrUX) ainda não existem. |
| 16 | Segurança e dependências | **Implementado/testado** | Astro 7.5.2, override `css-what@8.1.0`, `npm audit` sem vulnerabilidades, ferramentas 100% client-side, segredo de IA apenas em backend/Actions. |
| 17 | Acessibilidade WCAG 2.2 AA | **Implementado/testado (automatizado e estrutural)** | axe-core: 0 violações em 28 verificações (14 rotas × 2 larguras); alvos de toque ≥24 px, nomes acessíveis, contraste e foco revisados. Não houve teste com leitor de tela real/usuários. |
| 18 | Testes, QA, build e deploy | **Implementado/testado; deploy validado em 16/12/2026** | 128 testes Node, verify completo, QA funcional Playwright, matriz responsiva, impressão, axe e feeds. Workflows `deploy.yml` e `radar.yml` executados com sucesso e produção conferida em desktop e mobile. |
| 19 | Aprovações de negócio (preços, escopos, regras fiscais controversas e DNS) | **Pendente de aprovação** | Nada foi alterado: preços R$ 990 / R$ 2.200 / a partir de R$ 3.900, escopos, promessas e DNS permanecem como estavam. Mudanças futuras exigem aprovação prévia. |
| 20 | Google Search Console, Google Analytics e IDs de medição | **Não implementado com justificativa** | Não há IDs reais de GSC/GA no repositório; nenhum ID foi inventado. Quando o responsável fornecer os IDs reais, a instalação pode ser feita com validação e sem afetar o modo client-side das ferramentas. |

## Evidências de QA (16/12/2026)

- `npm run verify`: verde — check, 128 testes, build, links internos e `check:seo`.
- **Funcional Playwright (390 px):** ERP 24 itens (100% e parcial 17%, persistência e limpeza),
  organizador 10 documentos (5/10 com 4 essenciais pendentes, 10/10, persistência e limpeza),
  glossário 34 termos (busca “split” → 1; categoria → 11), radar (busca, limpar, salvar,
  filtrar salvos), jornada/links, sombra do header, âncora da FAQ e validação de campos.
- **Ferramentas e impressão:** checklists (reforma 24, saúde 16, ERP 24), calculadoras
  (split, margem, retrabalho, complexidade), diagnóstico (7 dimensões, 28 perguntas) e
  glossário. Na impressão, formulários/avisos ficam ocultos e metodologia/fontes visíveis;
  resultado não calculado não aparece.
- **Feeds:** `/radar-tributario/rss.xml` (200, `text/xml`, ~45 KB) e
  `/calendario-tributario/calendario.ics` (200, `text/calendar`, ~8 KB).
- **Acessibilidade automatizada:** axe-core sem violações em 28 combinações; 0 IDs duplicados,
  0 controles sem rótulo, 0 imagens sem `alt`, 0 saltos de heading e 0 alvos menores que 24 px
  nas rotas medidas.
- **Performance local:** home 390 px com LCP de laboratório ~2,0 s em renderização por software;
  demais rotas medidas entre ~0,26 s e ~1,24 s; CLS 0 em todas. Números de laboratório não
  substituem CrUX/PSI de campo.

## Validação real da IA (GitHub Actions, 16/12/2026)

- **Diagnóstico:** execução `49830741205` (`radar.yml` com `diagnostico_ia=true`) concluída
  com sucesso, sem coletar nem publicar. O catálogo `/models` respondeu HTTP 200 com 33
  modelos e os três IDs configurados estavam presentes.
- **Sondagens:** Nemotron aprovado (HTTP 200, ~2,3 s, JSON em `content`); Kimi respondeu
  HTTP 503 por sobrecarga temporária do roteador; StepFun estourou o timeout de 45 s. As
  duas falhas não interrompem a coleta: a sequência cai para o próximo modelo e, no limite,
  para as regras locais.
- **Fluxo real:** `melhorarComIA` gerou resumo/ficha com `nvidia/nemotron-3.5-super-vl-120b-a12b`
  em 47 s (874 tokens de entrada, 3581 de saída); `verificarComIA` conferiu a fidelidade com
  `moonshotai/kimi-k3.1-pro` em 57 s, resultado **confirmada**, confiança **alta** e trecho de
  apoio localizado no texto oficial. Nenhum item sintético foi salvo no acervo.
- **Configuração final:** `AI_MODEL=nvidia/nemotron-3.5-super-vl-120b-a12b,moonshotai/kimi-k3.1-pro`
  e `AI_REASONING_EFFORT=low`; o StepFun saiu da sequência por timeout recorrente. A chave
  permaneceu apenas no secret `AI_API_KEY` e não apareceu em logs, arquivos ou no frontend.
- **Coleta real sem novidades:** a execução `49831696752` (16/12, 15:22Z) leu 67 itens nas
  sete fontes ativas e não encontrou notícias novas; como a IA só é chamada para itens novos,
  não houve chamada nem gravação de conteúdo. O fluxo de dados, estado e commit automático
  seguiu normal.
- **Diagnóstico reproduzível:** `npm run radar:test-ai` e `npm run radar:test-ai -- --fluxo`
  localmente (com chave no ambiente) ou pelo input `diagnostico_ia=true` no `radar.yml`.

## Critérios de revalidação

1. Rodar `npm run verify` antes de qualquer push.
2. Em alteração de ferramenta, revisar premissas, limitações, fontes, data de revisão e a
   impressão; manter fórmulas cobertas por testes unitários.
3. Em alteração de integração de IA, manter segredos somente em secrets/variables das Actions
   e validar com `npm run radar:doctor`, `npm run radar:test-ai -- --fluxo` e execução manual
   `radar.yml` (input `diagnostico_ia=true`).
4. Não publicar prova social, endereço, CNPJ ou IDs de medição sem fonte/aprovação.
5. Alterações de preço, escopo, regra fiscal controversa, remoção de funcionalidade ou DNS
   exigem aprovação prévia do responsável.
