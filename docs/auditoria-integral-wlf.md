# Auditoria Integral — WLF Soluções Fiscais

- **Data:** 17/12/2026 (horário local, UTC−3; atualizado após a conciliação com o PR #56)
- **Repositório:** `walisonlf/walisonlf.github.io`
- **Produção auditada:** <https://wlfsolucoesfiscais.online> (`main` em `81c0d71` — não alterada)
- **Branch de trabalho:** `auditoria-integral-wlf` (criada a partir de `81c0d71`, com os 4 commits históricos preservados)
- **Worker auditado:** `https://wlf-assistente-fiscal.walisonl-ferreira.workers.dev`
- **PR #56 conciliado localmente:** `origin/security/production-safeguards-2026-12-17` (commit `aef4578`) — adaptado sem merge e sem push
- **Responsável técnico:** Walison Leopoldino Ferreira
- **Situação:** conciliação concluída no branch local em **modo protegido** (IA externa suspensa no servidor e no site; consulta local e leitura local de XML preservadas), com `npm run verify` verde (210 testes). **Nada foi enviado ao remoto, integrado à `main` ou publicado.** O PR #56 permanece aberto e não foi mesclado. Publicação, deploy do Worker e qualquer reativação dependem de aprovação formal.

---

## 1. Resumo executivo

A auditoria revalidou o repositório, o site em produção e o Assistente Fiscal sem confiar em laudos anteriores. O resultado central após a **conciliação local com o PR #56**:

- **P0 corrigido no código, sem deploy:** o Assistente Fiscal em produção respondia HTTP 400 porque 36 das 129 entradas da base têm IDs de 81 a 94 caracteres, acima do limite de 80 do Worker (`id_invalido`). O limite foi ampliado para **160** em `ia-proxy/lib.mjs`, com testes de regressão; o bug latente de ID com acento em impacto/cronograma foi corrigido com `slugId()` ASCII (129 entradas válidas). **A confirmação em produção só ocorrerá após deploy e reativação autorizados; enquanto o modo protegido estiver ativo, POST retorna 503 antes da validação de IDs.**
- **Modo protegido (conciliação com o PR #56):** Worker com `AI_PUBLIC_ENABLED = "false"` (POST responde **503** `ia_temporariamente_desativada` antes de ler corpo, pesquisar ou chamar o provedor), site com `PUBLIC_IA_ENABLED=false` e sem endpoint embutido, origem fail-closed (**403** sem `Origin` permitida), PII bloqueada no contrato, `naturezaOperacao` removida do cliente/schema/payload, `[observability]` desativada.
- **XML local preservado:** a página mantém leitura e conferência estrutural local de XML de NF-e (prévia, alertas, “Limpar leitura do XML” e “Limpar”), **sem checkbox de consentimento e sem envio do arquivo ou resumo**. A remoção total do upload/local reader do PR #56 não foi adotada.
- **P1/P2 do baseline preservados:** políticas e termos alinhados ao modo local/proteção; descrições de 3 páginas ajustadas; logotipo WebP de ~3 KB com fallback PNG; legibilidade de rótulos e alvo de toque do atalho da home.
- **Pendências externas (bloqueiam reativação, não o modo protegido):** Turnstile server-side, rate limit durável/global, quotas, orçamento de tokens, custos NVIDIA, DPA/retenção/LGPD, política de logs da conta Cloudflare, monitoramento, testes reais supervisionados e rollback — detalhados em `docs/plano-reativacao-ia.md` (20 itens), `docs/seguranca-assistente-fiscal.md` e `docs/roteiro-publicacao.md`. Rate limit atual em memória **não é durável nem global**.
- **Qualidade:** `npm run verify` → **EXIT 0**, **210 testes**, 152 páginas, 7.194 referências internas válidas, SEO OK (149 indexáveis, 3 noindex); `npm audit --omit=dev` sem vulnerabilidades; teste funcional local em navegador real (CDP) **aprovado** com 0 hosts externos e Worker bloqueando 503 sem chamar o provedor.
- **Produção preservada:** 149 URLs do sitemap 200; 404 correto; Radar/calendário/RSS/`.ics` funcionam sem IA; preços (Diagnóstico Essencial R$ 990; Completo Reforma 2027 R$ 2.200; Completo + Correção Assistida a partir de R$ 3.900) e identidade **Walison Leopoldino Ferreira** intactos.

**Decisão necessária:** aprovação formal do responsável para publicar o modo protegido (Worker + site) e decidir o destino do PR #56; a reativação da IA externa é um processo separado, condicionado aos 20 itens do plano e a nova aprovação formal.

---

## 2. Escopo, método e limitações

### Escopo executado

- Repositório local, branch, remoto, estado do Git, dependências, workflows e documentação.
- Todas as rotas públicas geradas (152 páginas HTML), sitemap, robots, RSS, `.ics` e 404.
- Layout em 360, 390, 430, 768, 1024, 1366 e 1440 px (6 tipos de página × 7 larguras = 42 medições) via Edge headless/CDP.
- Assistente Fiscal ponta a ponta: base local, payload, Worker, CORS, rate limit, pesquisa externa, modelo NVIDIA, erros, fallback e upload de XML.
- Radar Tributário: fontes, coleta, 72 publicações, filtros, persistência local, RSS, calendário, `.ics` e separação oficial × análise.
- Fórmulas das ferramentas (amostragem manual + suíte unitária existente), preços/escopos, identidade, SEO/JSON-LD, acessibilidade básica e performance de carregamento.

### Tipos de verificação (diferenciados)

| Tipo | O que foi feito |
|---|---|
| Unitário | **210 testes** `node:test` em 22 arquivos (baseline: 205), incluindo ID longo, rejeição acima de 160, payload real da base (129 entradas), bloqueio de PII em pergunta/histórico/trechos/alertas, `naturezaOperacao` rejeitada, kill switch e origem fail-closed. |
| Integração (mock) | `ia-proxy.test.ts` e `ia-proxy-search-integration.test.ts` com provedor e busca simulados; contrato do payload e validação de saída. |
| Funcional em navegador real | Baseline em produção (Edge headless/CDP) e, após a conciliação, em build local + Worker real local em modo protegido: busca local, recusa, XML fictício local, limpeza, Radar/calendário, 14 rotas de ferramentas, 49 medições de layout e 0 requisições externas (`funcional-modo-protegido-report.json`). |
| Produção real | Sitemap/404/RSS/ICS, 42 medições de layout, 72 links externos do Radar, chamada real ao Worker com IDs curtos (HTTP 200) e reprodução do HTTP 400 com a base real. |
| Estático | Parsing de HTML/JSON-LD, títulos, descrições, canonical, sitemap, fontes, grep de identidade/preços/segredos. |

### Limitações

- Não houve acesso a Cloudflare, DNS, credenciais, secrets ou painel do GitHub; nenhuma configuração externa foi alterada.
- O Worker em produção não foi republicado; os efeitos do fix de ID só serão observáveis após deploy aprovado e reativação autorizada (no modo protegido, POST retorna 503 antes da validação de IDs).
- Sem acesso ao painel Cloudflare, não foi possível auditar logs/observabilidade externos da conta; o `wrangler.toml` desativa `[observability]` e logs/traces/issues no código, mas logs de borda da conta só podem ser verificados pelo responsável.
- Não há IDs reais de GSC/GA configurados e nenhum foi inventado.
- O teste de contraste foi um script próprio em 7 páginas a 390 px (ignora fundos com gradiente/imagem); não substitui leitor de tela, axe ou teste manual completo.
- A performance foi medida em laboratório no Edge headless; a primeira carga fria teve TTFB alto (3,57 s), enquanto `fetch` direto deu 17–175 ms — ver seção 21.
- Playwright não está instalado no projeto; o navegador real foi controlado via CDP.

---

## 3. Repositório, branch, sincronização e higiene Git

- `origin`: `https://github.com/walisonlf/walisonlf.github.io.git`.
- `main` local e `origin/main` estavam em `81c0d71` (`Allow readable practical action labels`); a branch `auditoria-integral-wlf` foi criada desse ponto, preservando a `main` sem alterações.
- `git config user.name` = `Walison Leopoldino Ferreira`; e-mail = `207941091+walisonlf@users.noreply.github.com`.
- Working tree estava limpo antes das alterações; nenhuma alteração pré-existente do usuário foi descartada.
- `.env` é ignorado e não foi lido nem impresso; nenhum segredo apareceu no diff (busca por `nvapi-`, `sk-`, `ghp_`, `github_pat_`, `CLOUDFLARE_API_TOKEN=`).
- `git diff --check` sem erros de espaço em branco.
- Commits criados **apenas no branch local**, sem push:
  - `f1ddc40` — `fix(assistente): aceita IDs longos do Radar e sanitiza resumo XML`
  - `8b03cbb` — `docs(privacidade): alinha politica e termos ao envio real do Assistente`
  - `0934a89` — `fix(seo-design): descricoes, logotipo WebP e legibilidade em telas pequenas`
  - `8b0da05` — `docs(auditoria): adiciona relatorio integral da WLF`
- Após a auditoria, a branch recebeu commits locais de conciliação com o PR #56 (código, testes, workflows e documentação), **sem push**. `main` local e `origin/main` continuam em `81c0d71`. Detalhes na seção 26.

---

## 4. Baseline de qualidade e comandos executados

| Comando | Resultado |
|---|---|
| `npm ci` | Instalação limpa concluída. |
| `npm run check` | Astro check: 171 arquivos (após a conciliação), **0 erros**, 0 warnings e 2 hints de depreciação `ts(6385)` para `XMLValidator` (ver observação). |
| `npm run test` | **210 testes, 210 aprovados, 0 falhas** (baseline: 205). |
| `npm run build` | **152 páginas** geradas em `dist/`. |
| `npm run check:links` | **7.194 referências internas** verificadas em 152 páginas. |
| `npm run check:seo` | OK (exit 0): 152 páginas (149 indexáveis, 3 noindex); 1 aviso não bloqueante de título com 71 caracteres em `/ferramentas/assistente-fiscal/`. |
| `npm run verify` | **EXIT 0** (check + test + build + links + SEO) na base inicial, após as correções do baseline e após a conciliação (210 testes, 152 páginas, 7.194 links, SEO OK). |
| `npm audit --omit=dev` | **0 vulnerabilidades** (0 baixas, 0 moderadas, 0 altas, 0 críticas). |
| `npm run radar:doctor` | 8 fontes coletadas com sucesso; 9 fontes monitoradas editorialmente sem coleta automática; IA local não configurada (classificador por regras ativo). |

Observação: o check emite 2 avisos de depreciação `ts(6385)` para `XMLValidator` em `src/lib/nfe-xml.ts` (biblioteca de parsing). Não quebram build nem testes; estão registrados como P3. Após a conciliação também foram executados `node --check tests/live-assistant-smoke.mjs`, `node --check tests/worker-privacy-smoke.mjs`, `git diff --check` e o teste funcional local em Edge headless/CDP (`aprovado: true`).

---

## 5. Inventário de arquivos e cobertura

Estados: **Analisado**, **Corrigido**, **Testado**, **Pendente**.

| Área / arquivo | O que foi verificado | Estado |
|---|---|---|
| `ia-proxy/lib.mjs` | Contrato do payload, limite de ID (80→160), bloqueio de PII em pergunta/histórico/trechos/alertas, remoção de `naturezaOperacao` do schema, limites de tamanho. | Corrigido e testado |
| `ia-proxy/handler.mjs` | Origem fail-closed (403 sem Origin permitida), kill switch 503 antes de corpo/pesquisa/provedor, CORS, métodos, rate limit em memória (não durável), timeout, orçamento de busca. | Corrigido e testado; limitação durável documentada |
| `ia-proxy/search.mjs` | Pesquisa externa e allowlist de fontes. | Analisado |
| `ia-proxy/cloudflare-worker.mjs` / `wrangler.toml` | Entry point, `AI_PUBLIC_ENABLED = "false"`, `[observability]` desativada, `WEB_SEARCH_ENABLED = "true"` (inócuo no bloqueio), modelo NVIDIA, `workers_dev = true`. | Configurado em modo protegido; deploy pendente de aprovação |
| `src/lib/assistente-fiscal.ts` | Busca local, payload (6 trechos, 8 mensagens, até 1.600 caracteres por trecho), validação de resposta, sanitização de PII. | Corrigido e testado |
| `src/lib/assistente-base.ts` | Geração dos 129 IDs, incluindo os 36 com 81–94 caracteres. | Analisado e testado |
| `src/lib/nfe-xml.ts` | Extração local do resumo NF-e, limites, rejeição de DTD/ENTITY, exclusão de identificadores. | Analisado e testado; aviso de depreciação P3 |
| `src/pages/ferramentas/assistente-fiscal.astro` | UI em modo protegido, busca local, leitura local de XML sem consentimento/envio, botões de limpeza, erros de PII/kill switch, fallback. | Corrigido e testado em navegador |
| `src/pages/politica-de-privacidade.astro` | Alinhamento ao envio real (trechos, histórico, resumo XML, provedor). | Corrigido e verificado no build |
| `src/pages/termos-de-uso.astro` | Mesmo alinhamento e aviso sobre texto livre. | Corrigido e verificado no build |
| `src/lib/ferramentas/*.ts` (15 arquivos) | Fórmulas e validações; amostragem manual de split, margem e retrabalho; suíte completa (210 testes no total). | Analisado e testado |
| `src/pages/ferramentas/*` (15 rotas) | Oferta, limites, descrições e ausência de envio automático de dados. | Analisado; melhorias futuras em P2/P3 |
| `src/pages/radar-tributario/*` | Listagem, artigo, reunião, filtros, persistência, transparência. | Analisado e testado em navegador |
| `src/pages/calendario-tributario/*` | Página, filtros e geração do `.ics`. | Analisado e testado em navegador |
| `src/content/news/*.md` (72 arquivos) | URLs únicas, hosts, links externos, dados editoriais. | Analisado e testado |
| `radar/sources.config.mjs`, `radar/doctor.mjs`, `radar/lib/ai.mjs` | Fontes ativas, fallback por regras, IA opcional. | Analisado |
| `src/components/Header.astro` | Logotipo (PNG 214,5 KB → `<picture>` WebP 3 KB + fallback). | Corrigido e testado |
| `src/components/Footer.astro` | Links legais com alvo de 44 px, aviso de conteúdo informativo. | Analisado |
| `src/components/PlanCard.astro`, `EntregaveisPreview.astro` | Rótulos pequenos e preços/escopos. | Corrigido (tipografia) e verificado |
| `src/pages/index.astro` | Descrição meta (172→137), atalho de toque, textos de confiança. | Corrigido e verificado |
| `src/pages/casos-praticos/index.astro` | Descrição meta (161→151), casos marcados como fictícios. | Corrigido e verificado |
| `src/pages/radar-tributario/reuniao.astro` | Descrição meta (204→158). | Corrigido e verificado |
| `src/pages/servicos-e-planos.astro` | Preços e tabela comparativa com scroll contido. | Analisado |
| `scripts/generate-assets.mjs` | Geração do derivado WebP do falcão. | Corrigido e testado |
| `tests/*.test.ts` (22 arquivos) | Cobertura unitária/integração; novos testes de regressão. | Testado |
| `tests/live-assistant-smoke.mjs` | Smoke real com guarda `ALLOW_LIVE_NVIDIA_TESTS=true`; não executado sem autorização. | Protegido; execução somente pós-reativação autorizada |
| `tests/worker-privacy-smoke.mjs` | Smoke sem chamada ao provedor: página pública sem consentimento/endpoint; OPTIONS 204, GET 405, POST 503 sem eco de sentinela. | Criado e testado localmente; pronto para CI |
| `.github/workflows/*.yml` | `deploy.yml` com `PUBLIC_IA_ENABLED: 'false'` e sem endpoint; `deploy-worker.yml` com smoke de privacidade; `verify-pr.yml` com `node --check` dos smokes e `wrangler deploy --dry-run`; `radar.yml` via PR com `RADAR_PR_TOKEN` (sem push direto em `main`). | Atualizados e revisados |
| `public/marca/falcao-wlf-2026-12.webp` | Novo derivado de 128 px (3 KB). | Criado e testado |

Cobertura de rotas: 152 páginas construídas, sendo 149 indexáveis no sitemap e 3 `noindex`; todas as 149 URLs do sitemap foram consultadas em produção com HTTP 200, além de 404, `robots.txt`, RSS, `.ics`, sitemap e manifest.

---

## 6. Rotas públicas e produção

- 149 URLs do `sitemap-0.xml` → **todas HTTP 200**, sem redirecionamentos inesperados.
- `/404` e rota inexistente → status **404** com página própria e navegação.
- `robots.txt` permite `/`, bloqueia `/404` e aponta `Sitemap: https://wlfsolucoesfiscais.online/sitemap-index.xml`.
- Sitemap contém exatamente as 149 páginas indexáveis; nenhuma URL do sitemap sem página correspondente e nenhuma página indexável fora do sitemap.
- `rss.xml`: 50 itens, todos com `title`, `link`, `guid`, `pubDate` e `description`, links internos do Radar.
- `calendario.ics`: 8 `VEVENT` com `DTSTART;VALUE=DATE`, `SUMMARY`, `DESCRIPTION` e `UID`; a página do calendário lista os mesmos 8 eventos.
- Títulos únicos em todas as 152 páginas; nenhuma duplicidade detectada.
- Nenhum erro de console ou requisição falha nas páginas testadas em produção.

---

## 7. Home, navegação, menu mobile e rodapé

- Home com H1 único, seções institucionais, planos, ferramentas, prova de método (sem prova social inventada) e FAQ com JSON-LD.
- Menu mobile testado a 390 px: antes do clique `aria-expanded="false"` e `#menu-principal` com `display: none`; após o clique `aria-expanded="true"` e `display: block`, com os links visíveis.
- Rodapé: links legais com `min-height: 44px`; aviso de conteúdo informativo; logo completo em WebP.
- Atalho “Tem uma dúvida fiscal? Pergunte ao Assistente” estava com 24 px de altura; passou a `min-height: 32px` com padding vertical.
- Textos de confiança do herói (experiência, responsabilidade técnica, atendimento) subiram de 11,84 px para 12,48 px em telas ≤520 px.
- Nenhum overflow horizontal global em nenhuma das 7 larguras.
- Descrição da home reduzida de 172 para 137 caracteres.

---

## 8. Páginas institucionais e conteúdo

- Sobre, consultoria, serviços e planos, contato, reforma tributária, guias, hubs, casos práticos, central de inteligência, política de privacidade, termos de uso e 404 revisados via build, links e amostras de produção.
- Identidade preservada: **Walison Leopoldino Ferreira** como responsável; nenhuma ocorrência de “Ferreira Sol” ou variações; nenhum nome alternativo inventado.
- Sem depoimentos, clientes, certificações, números de resultado, endereço físico, CNPJ ou IDs de analytics fictícios. Casos práticos continuam explicitamente marcados como fictícios.
- Preços e escopos preservados: **Diagnóstico Essencial R$ 990**, **Completo Reforma 2027 R$ 2.200**, **Completo + Correção Assistida a partir de R$ 3.900**.
- Nenhum script de terceiros (Google Tag Manager, Analytics, pixel, Hotjar, Clarity etc.) encontrado no HTML/fontes.
- `localStorage` usado apenas para preferências do Radar e salvos locais; nenhum envio automático desses dados.

---

## 9. Planos, preços e escopos

- Valores conferidos em `src/config/planos.ts` e no HTML gerado: 990, 2.200 e “A partir de R$ 3.900”, sem alteração.
- Tabela comparativa em `/servicos-e-planos/`:
  - em 390 px, `.table-scroll` tem `clientWidth = 356` e `scrollWidth = 520`, dentro de um documento de 390 px (`scrollWidth = clientWidth = 390`), ou seja, **scroll horizontal contido**, sem overflow da página;
  - o contêiner tem `tabindex="0"`, `role="region"` e `aria-label="Tabela comparativa dos planos"`; a dica “Deslize a tabela para o lado…” aparece em telas ≤720 px;
  - teste de teclado: foco no contêiner + `ArrowRight` moveu `scrollLeft` para 40 px.
- Conclusão: o comportamento é intencional e acessível por toque e teclado; não foi alterado para não comprimir o conteúdo nem esconder colunas.

---

## 10. Ferramentas e fórmulas

- 15 bibliotecas puras em `src/lib/ferramentas/` e 15 rotas em `src/pages/ferramentas/` (diagnóstico guiado, analisador fiscal, assistente fiscal, simuladores, checklists, organizador, plano de preparação, gerador de relatório, glossário, radar de complexidade etc.).
- Amostragem manual conferida:
  - **Split payment** (`receita 100.000`, `B2B 60%`, `prazo 45 dias`, `retenção 10%`): receita B2B 60.000, B2C 40.000, retido/mês 6.000, retido/ano 72.000, capital comprometido 9.000, 9% da receita; cenários otimista/base/pessimista = (5%, 30 d, 3.000), (10%, 45 d, 9.000), (15%, 75 d, 22.500). Validações de faixa rejeitam receita zero, percentual >100 e prazo >365 com `RangeError`.
  - **Simulador de margem** (`venda 1.000`, `custo 600`, margem atual 30% com 10% de tributos, hipótese 20%): tributos 100→200, margem 300 (30%)→200 (20%), preço para manter lucro 1.125, aumento 125 (12,5%), preço de equilíbrio 750.
  - **Retrabalho** (`10 h/pessoa/mês`, `R$ 100/h`, `5 pessoas`): 50 h/mês, 600 h/ano, custo mensal 5.000, anual 60.000, 75 dias úteis equivalentes.
- A suíte cobre demais ferramentas e casos de borda (baseline: 205 testes; após a conciliação: 210 testes no total).
- Limite editorial mantido: ferramentas são educativas e não substituem apuração oficial; isso está visível nas páginas e nos avisos.

### Avaliação de novas ferramentas (sem implementar nesta rodada)

| Necessidade | Situação atual | Recomendação |
|---|---|---|
| Validador NCM/cClassTrib | Não há validador dedicado; XML exibe NCM e cClassTrib. | P2 — útil, mas exige tabela oficial versionada e aviso de vigência. |
| Cadastro fiscal/ERP | `checklist-erp-cadastro` cobre preparação. | P3 — ampliar checklist, sem inventar obrigações. |
| Cenários e preços | `simulador-cbs-ibs-margem` e `calculadora-split-payment` cobrem margem e caixa. | P3 — cenário combinado (preço + caixa + margem) como evolução. |
| XML avançado | Analisador fiscal e resumo NF-e já fazem leitura local; upload XML no Assistente com consentimento. | P2 — avaliar após decisão do PR #56; não ampliar uso de dados sem governança. |
| CFOP/CST e IBS/CBS | Cobertos no resumo/analisador e guias. | P3 — tabela de consulta rápida com fonte oficial. |
| Exposição/risco e checklist 2027 | `checklist-reforma-2027`, `checklist-saude-fiscal`, `diagnostico-guiado`, `radar-complexidade-operacional`. | Manter e revisar conteúdo normativo periodicamente. |

Qualquer nova ferramenta deve seguir o padrão atual: 100% no navegador, sem cadastro/backend, com fonte oficial e sem promessa de economia tributária.

---

## 11. Assistente Fiscal: arquitetura e fluxo

- Base versionada com **129 entradas** (guias, legislação, regulamentação, Radar, análises jurídicas, casos, planos, central), com fonte, data, tipo e link.
- Busca local determinística no navegador; sem geração livre no modo local. Se não há base suficiente, há recusa explícita com sugestões, em vez de inventar regra.
- **Modo protegido (estado atual):** a análise externa por IA está suspensa no servidor (`AI_PUBLIC_ENABLED = "false"` no `wrangler.toml`) e o site é compilado com `PUBLIC_IA_ENABLED = "false"`, sem embutir endpoint. A página oferece busca local na base versionada e leitura local de XML; nenhuma pergunta, histórico, trecho ou resumo de XML é enviado. Teste funcional local: 0 requisições externas e POST direto ao Worker retorna 503 sem chamar o provedor.
- **Contrato quando reativado (previsto):** pergunta sanitizada até 1.200 caracteres, até 6 trechos pelo cliente (até 8 no contrato) com 1.600 caracteres cada, `fonteUrl` HTTPS, até 8 mensagens de histórico; IDs agora aceitam até 160 caracteres; corpo máximo de 48.000 bytes; validação de PII em pergunta, histórico, trechos e alertas do documento. O XML não faz parte do envio: `naturezaOperacao` foi removida do contrato e o resumo local não sai do navegador.
- Saída validada estruturalmente e por referência antes de renderizar; em falha de rede, validação, provedor ou payload, a resposta/referências locais permanecem e a página informa que a IA não concluiu a análise.
- Pesquisa externa opcional via `ia-proxy/search.mjs` (allowlist HTTPS); só ocorre se a IA for reativada formalmente.
- Modelo configurado em `wrangler.toml`: `nvidia/nemotron-3.5-super-vl-120b-a12b`; `AI_MODEL` aceita lista com fallback e limite de tempo/orçamento. Nenhuma chamada real foi feita nesta fase de conciliação.

---

## 12. Assistente Fiscal: HTTP 400 — causa raiz, correção e regressão

### Causa raiz confirmada

- `montarBaseAssistente` gera IDs no formato `radar-${noticia.id}` (alguns com slug longo). **36 de 129 entradas** têm IDs de 81 a 94 caracteres (máximo 94).
- O Worker validava `item.id` com `/^[a-z0-9][a-z0-9_-]{1,79}$/i`, ou seja, no máximo 80 caracteres. Qualquer pergunta que recuperasse uma dessas entradas fazia o payload inteiro ser rejeitado com `400 {"erro":"payload_invalido","detalhe":"id_invalido"}`.
- Reprodução em produção: a pergunta “Qual o prazo para informar receitas anteriores no Simples Nacional 2027?” retornou **HTTP 400**, com fallback local e a mensagem técnica “Uma referência contém identificador inválido.”.
- Chamada real com IDs curtos: **HTTP 200 em ~9,1 s**, modelo `nvidia/nemotron-3.5-super-vl-120b-a12b`, 3.679 tokens de entrada e 708 de saída, pesquisa externa com 3 fontes encontradas e 1 usada, resposta correta sobre a LC 214/2025.

### Correção no branch

- `ia-proxy/lib.mjs`: limite do ID ampliado para **160** caracteres (`/^[a-z0-9][a-z0-9_-]{1,159}$/i`), compatível com os 94 atuais e com folga.
- Testes adicionados:
  - ID real do Radar com mais de 80 caracteres é aceito;
  - ID com 161 caracteres é rejeitado;
  - uma entrada real da base com ID longo passa por `montarPayloadIA` e por `validarPayload` do Worker.
- `npm run verify` verde após a correção (210 testes na versão conciliada).
- **Pendente:** publicar o Worker (autorizado somente após aprovação formal). Enquanto o kill switch `AI_PUBLIC_ENABLED = "false"` estiver ativo, o POST em produção passará a responder **503** (modo protegido) antes de validar IDs; a confirmação do HTTP 200 com ID longo só será possível após cumprir o plano de reativação e testar com autorização formal.

---

## 13. Assistente Fiscal: experiência no navegador e fallback

- Layout do Assistente verificado a 360 e 390 px (capturas em `...\audit\assistente-360.png`), sem overflow global; formulário, exemplos, aviso de privacidade e estados de erro/fallback visíveis.
- Com o HTTP 400 atual, o fluxo preserva a experiência: exibe status de erro, informa que a IA não concluiu, mostra “Referências locais disponíveis como alternativa” e lista trechos com fonte. O problema é de contrato do Worker, não de disponibilidade da base.
- O mapeamento de erros do cliente cobre `pesquisa_externa_indisponivel`, `falha_provedor`, `tempo_excedido`, `falha_rede`, `saida_invalida`, `resposta_nao_validada`, `resposta_truncada`, `nao_configurado`, `limite_excedido` e detalhes de `payload_invalido`.
- **Histórico do baseline:** o upload de XML era testado com `tests/fixtures/nfe-ficticia-55.xml`; o arquivo nunca saía, somente o resumo após consentimento. Na conciliação com o PR #56, o consentimento de envio e o envio do resumo foram removidos; a leitura local foi preservada.
- **Estado atual (modo protegido, verificado em navegador local):** selecionar `tests/fixtures/nfe-ficticia-55.xml` exibe a prévia “NF-e modelo 55 · Emissão: 2026-12-17 · Operação: saída · UF: MG → SP · 2 item(ns) · 1 grupo(s) tributário(s) · Valor da NF-e: R$ 157,50”, dois alertas estruturais e o botão “Limpar leitura do XML”, com **0 requisições** de rede e sem checkbox/consentimento.
- **PII em XML fictício:** arquivo de teste com CPF, CNPJ, e-mail e número de pedido inseridos em texto livre foi lido localmente; a prévia e os alertas não exibiram os dados inseridos e nenhuma requisição foi disparada.
- **Limpeza:** “Limpar leitura do XML” oculta a prévia e zera resumo/alertas; “Limpar” global também restaura a leitura do XML e o formulário.
- Rótulo da prévia corrigido de “Operação: saida” para “Operação: saída”.

---

## 14. IA, Worker, CORS, rate limit e modelos NVIDIA

- **Origem/CORS fail-closed:** `POST` e `OPTIONS` sem cabeçalho `Origin` ou com origem fora de `ALLOWED_ORIGIN` recebem **403** antes de qualquer leitura de corpo. `OPTIONS` permitido retorna 204; `GET` retorna 405. `Origin`/CORS reduz abuso de navegador, mas não é autenticação.
- **Kill switch server-side:** `AI_PUBLIC_ENABLED` precisa ser exatamente `"true"` (comparação case-insensitive); ausente, `"false"` ou qualquer outro valor → **503** `{ erro: "ia_temporariamente_desativada" }` antes de ler o corpo, pesquisar fontes externas ou chamar o provedor. Sem fallback silencioso para outro provedor. Confirmado em teste local com `WEB_SEARCH_ENABLED = "true"` e `fetchImpl` sentinela: 0 chamadas ao provedor.
- **Rate limit:** permanece em memória por isolate (`Map`), útil apenas contra rajadas simples; **não é durável nem global** e não é apresentado como proteção contra abuso distribuído.
- **Provedor/modelo (quando reativado):** NVIDIA Integrate API, `https://integrate.api.nvidia.com/v1`, modelo configurado em `wrangler.toml`; `AI_TIMEOUT_MS = "150000"`, `AI_MAX_TOKENS = "6000"`, `WEB_SEARCH_ENABLED = "true"`, `workers_dev = true`. A chave `AI_API_KEY` é secret do Worker e não vai ao navegador. Custos/DPA/retenção são pendências externas.
- **Logs/observabilidade:** `[observability]` e logs/traces/issues estão desativados em `wrangler.toml` (`enabled = false`, `persist = false`, `redact_query_string = true`); o código do proxy não registra payload/PII. Logs externos da conta Cloudflare não são auditáveis sem acesso ao painel e permanecem pendência.
- **CI/CD:** `deploy.yml` compila com `PUBLIC_IA_ENABLED: 'false'` e sem `PUBLIC_IA_ENDPOINT`; `deploy-worker.yml` publica o Worker e roda `tests/worker-privacy-smoke.mjs` (sem chamada ao provedor); `verify-pr.yml` valida tipos, sintaxe dos dois smokes, testes, build, `wrangler deploy --dry-run`, links e SEO; `radar.yml` propõe atualizações via Pull Request com `RADAR_PR_TOKEN` (sem push direto em `main`; sem o secret, emite aviso e não publica).
- **Teste real:** `tests/live-assistant-smoke.mjs` só executa com `ALLOW_LIVE_NVIDIA_TESTS=true` e não é disparado pelos workflows atuais; exige autorização formal e o plano de reativação cumprido.
- **PR #56:** commit `aef4578` foi conciliado localmente sem merge. A remoção total do upload de XML não foi adotada; preservou-se a leitura local sem envio. As demais proteções foram adaptadas (ver seção 26).

---

## 15. XML, privacidade e LGPD

- O XML original **nunca sai do navegador**: é lido localmente (limite de 1 MB, um arquivo por análise, rejeição de DTD/ENTITY, validação estrutural e de modelo 55). **Na conciliação com o PR #56, o envio do resumo do XML ao Worker foi removido** da interface e do payload do cliente; o checkbox de consentimento e o texto que prometia envio foram eliminados. A página explica que a leitura é exclusivamente local e oferece “Limpar leitura do XML” e “Limpar”.
- **`naturezaOperacao` eliminada:** o campo de texto livre que podia carregar nome, CPF, CNPJ, e-mail ou número de pedido foi removido de `DocumentoNFeIA`/`extrairResumoNFe`, do schema do Worker (`CAMPOS_DOCUMENTO_NFE`) e do payload montado no cliente; `montarPayloadIA` ainda remove o campo legado por defesa em profundidade. A sanitização anterior (`sanitizarNaturezaOperacao`) foi substituída pela remoção do campo.
- **Validação de PII no Worker:** antes de qualquer chamada ao provedor, o Worker rejeita com HTTP 400 (`pergunta_com_dado_pessoal`, `historico_com_dado_pessoal`, `trecho_com_dado_pessoal` ou `documento_nfe_invalido`) padrões reconhecíveis de CPF, CNPJ, e-mail, telefones com DDD/rótulo, CEP, chave de acesso/sequências longas e rótulos CPF/CNPJ em pergunta, histórico, trechos (título, texto, `fonteNome`) e alertas. Os mesmos padrões são testados no cliente/contrato. **Não há declaração de remoção total de PII:** nomes próprios, endereços e texto livre sem padrão reconhecível não são detectados por regex; a minimização do contrato e os avisos na interface continuam necessários.
- **Contrato sem PII desnecessária:** os campos aceitos são apenas os listados em `CAMPOS_DOCUMENTO_NFE`/`CAMPOS_GRUPO_NFE`; o resumo de XML (quando viesse a ser usado) contém apenas UFs, indicadores, totais e grupos tributários agregados, sem CNPJ/CPF, nomes, endereços, chave de acesso, protocolo ou XML original. No modo atual nem isso é enviado.
- **Política de privacidade e termos:** atualizados para declarar o modo protegido, a suspensão da IA externa, a leitura local de XML sem envio e a reativação condicional a aprovação formal e novo consentimento granular. Recomenda-se revisão jurídica/LGPD, DPA com Cloudflare/NVIDIA, retenção e transferência internacional antes de qualquer reativação (ver `docs/seguranca-assistente-fiscal.md` e `docs/plano-reativacao-ia.md`).
- Dados locais: preferências/salvos do Radar em `localStorage`; demais ferramentas processam em memória. Sem analytics próprio; hospedagem pode registrar dados técnicos.
- **Decisão pendente:** manter a IA externa suspensa em modo protegido ou cumprir os 20 itens de `docs/plano-reativacao-ia.md` e obter aprovação formal para reativação.

---

## 16. Radar Tributário: fontes, classificador e integração IA

- 72 publicações em `src/content/news/` (72 URLs únicas; hosts: `www.cgibs.gov.br` 28, `www.gov.br` 25, `conjur.com.br` 19).
- Separação: **53 publicações oficiais** (CGIBS/Receita Federal/gov.br) e **19 análises jurídicas complementares** (ConJur), identificadas nas abas e nos cartões.
- `npm run radar:doctor`: todas as 8 fontes coletoras responderam (RFB notícias 15 itens, CGIBS notícias 10, atos conjuntos 18, atos técnicos 15, resoluções 24, regulamentos 4, NFS-e 24, ConJur 10); 9 fontes são monitoradas editorialmente sem coleta automática.
- IA do Radar é opcional: sem `AI_API_KEY`, o classificador por regras atua; com chave, há lista de modelos, retry, timeout, orçamento e verificação. No ambiente local de auditoria, a IA estava ausente e o classificador por regras funcionou.
- Deduplicação por URL: 72 itens, 72 URLs únicas, 0 duplicatas.
- Links externos: **72/72 retornaram HTTP 200**, sem redirecionamentos, em amostra completa (não apenas top 20).
- RSS: 50 itens (limite do feed) com metadados completos.
- Governança editorial: status de verificação, natureza da fonte (oficial × análise), prazos e links originais são exibidos; a página de transparência explica a separação.

---

## 17. Radar: filtros, RSS, calendário, transparência e separação oficial × análise

Testes funcionais em Edge headless a 390 px:

- **Radar:** 72 cartões no DOM, 12 visíveis inicialmente, contador “53 publicações oficiais encontradas — 12 exibidas”; busca “split” → 2 resultados; categoria “IBS” → 12 exibidos / “27 publicações oficiais encontradas”; filtro “Com prazo citado” combinado com IBS → 0 (combinação correta); “Somente salvos” sem salvos → estado vazio correto; “Limpar filtros” restaura 12/53; categoria IBS persistiu em `localStorage` após recarregar.
- **Calendário:** 8 eventos no total; filtro por ano 2026 → 1 evento; busca “split” com ano 2026 → 0 com estado vazio; “Limpar filtros” devolve 8 eventos e a aba “Todos”.
- **Transparência:** abas de natureza (todas/oficiais/análises) e contagens por categoria são atualizadas pelo filtro; a página evita misturar análise jurídica com ato oficial.
- **`.ics`:** 8 eventos idênticos aos da página, com descrição, status e link; sem alarmes automáticos, como documentado.

---

## 18. Guias, hubs, central, casos e conteúdo relacionado

- Links internos: 7.194 referências em 152 páginas, todas resolvidas.
- Sitemap contém 149 URLs indexáveis, incluindo guias, hubs, central de inteligência, casos práticos, ferramentas, Radar, calendário, páginas institucionais e legais.
- Conteúdo de guias/hubs/central/casos mantém avisos de caráter educativo, datas e fontes; casos são fictícios e rotulados.
- Conteúdo relacionado e metodologia de links internos cobertos por testes existentes (`conteudo-relacionado.test.ts`, `central-inteligencia.test.ts`, `radar-conteudo.test.ts`, `radar-editorial.test.ts`).
- Não foram encontradas afirmações de resultado garantido, economia tributária, prova social ou certificações.

---

## 19. SEO técnico, JSON-LD, sitemap, RSS e dados estruturados

- 152 páginas HTML; 149 indexáveis e 3 `noindex`.
- `check:seo` OK; `check:links` OK; títulos únicos; canonical sempre em `https://wlfsolucoesfiscais.online/...`; sitemap = índice (149) sem faltas nem sobras.
- JSON-LD: todos os blocos parseiam sem erro. Tipos encontrados: `ProfessionalService` (152), `Organization` (175), `Person` (170), `ImageObject` (152), `City` (456), `AdministrativeArea` (152), `Country` (152), `WebSite` (157), `BreadcrumbList` (150), `ListItem` (446), `ItemList` (2), `Article` (19), `NewsArticle` (72), `CollectionPage` (14), `FAQPage` (11), `Question`/`Answer` (46 cada), `WebApplication` (13), `Offer` (13), `WebPage` (3).
- Descrições >160 caracteres encontradas e corrigidas: `/casos-praticos` (161→151), `/radar-tributario/reuniao` (204→158); home já reduzida de 172→137. Nenhuma descrição >160 restante.
- `og:image` atual é `og-wlf-2026-12.png` (1200×630 conforme teste de marca); o `logo` do JSON-LD usa PNG 800×800 de 321,8 KB. Recomenda-se avaliar versão comprimida/WebP para o logo (P3).
- Não há IDs de GSC/GA no código; verificação do domínio em buscadores permanece a configurar pelo responsável, se desejado.

---

## 20. Design, responsividade, tipografia e acessibilidade

### Layout (produção, 7 larguras × 6 páginas = 42 medições)

- Nenhum overflow horizontal global (`documentElement.scrollWidth <= clientWidth`) em 360, 390, 430, 768, 1024, 1366 e 1440 px.
- Nenhum erro de console ou requisição falha nas páginas testadas.
- Única exceção aparente: tabela comparativa de planos em 360–430 px fica dentro de `.table-scroll` com scroll horizontal contido (documentado na seção 9), sem quebrar a página.
- Paleta navy/dourado/branco/cinza preservada; nenhum conteúdo foi removido para caber.

### Tipografia e alvos de toque (corrigidos no branch)

- Descritor da marca no cabeçalho: 10,08 px → 11,2 px.
- Rótulos de planos: 11,52 px → 12 px; tags de recursos: 11,52 px → 12 px; selo de entregáveis: 10,56 px → 11,2 px; textos de confiança da home: 11,84 px → 12,48 px.
- Atalho do Assistente na home: 24 px → 32 px de altura.
- Links autônomos do rodapé já tinham 44 px; links do herói do Radar têm 38 px; links no meio de frase (ex.: “Política de Privacidade” em contato) são isentos pela WCAG 2.2 (alvo em linha de texto).
- Rótulos decorativos em caixa alta de ~11,2 px permanecem; são complementares e não carregam instrução essencial.

### Acessibilidade (script próprio em 7 páginas a 390 px)

- `lang="pt-BR"` presente; exatamente 1 `<h1>` por página.
- Nenhuma imagem sem `alt`; nenhum link ou botão sem nome acessível; todos os campos visíveis com rótulo; sem IDs duplicados; sem `tabindex` positivo; sem `iframe` sem título; links `target="_blank"` com `noopener/noreferrer`.
- **0 violações de contraste** no cálculo automático (ignorados fundos com gradiente/imagem); foco visível definido globalmente para botões/inputs/links.
- Limitação: não foi executado leitor de tela, axe-core ou teste manual completo de teclado em todas as rotas; recomenda-se rodada manual antes de nova publicação.

---

## 21. Performance e privacidade de carregamento

- Rede direta (Node `fetch`): TTFB de **175 ms** (primeira) e **17–23 ms** (seguintes); HTML da home com ~65 KB.
- CDP no Edge headless a 390 px:
  - carga fria inicial: FCP/LCP ~4,1 s, com TTFB 3,57 s (aparente cold start do laboratório/edge);
  - recarga morna: FCP/LCP **316 ms**, CLS **0**, DCL ~248 ms, 12 recursos — todos do próprio domínio `wlfsolucoesfiscais.online`;
  - nenhuma chamada a terceiros; fontes variáveis auto-hospedadas e pré-carregadas.
- Maior ativo encontrado: `falcao-wlf-2026-12.png` com **214,5 KB** (512×512) exibido em 44×44 no cabeçalho de todas as páginas. Correção: `<picture>` com `/marca/falcao-wlf-2026-12.webp` de 128×128 e **~3 KB**, mantendo o PNG como fallback; `scripts/generate-assets.mjs` passou a gerar o derivado e o teste de marca valida o arquivo. Estimativa de transferência da home: ~374 KB → ~162 KB (−~57%).
- Demais ativos relevantes: logo completo WebP 36,9 KB; fontes 27–48 KB; CSS ~16 KB.
- Recomendações P3: comprimir/ajustar o PNG de 321,8 KB usado no JSON-LD; verificar cache/CDN do GitHub Pages; repetir medição após o deploy.

---

## 22. Segurança, dependências e supply chain

- `npm audit --omit=dev`: **0 vulnerabilidades**.
- Nenhum segredo rastreado; `.env` ignorado; workflows leem segredos via `secrets.*`/`vars.*`; sem impressão de chaves.
- Permissões dos workflows:
  - `deploy.yml`: `contents: read`, `pages: write`, `id-token: write` (necessárias ao Pages);
  - `radar.yml`: `contents: write`, `actions: write` (necessárias para commit e dispatch do deploy);
  - `deploy-worker.yml` e `verify-pr.yml`: `contents: read`.
- Ações usam tags (`actions/checkout@v4`/`v5`, `setup-node@v4`/`v5` etc.), não SHA fixo; há mistura de versões entre workflows. Recomendação P3: fixar SHAs e uniformizar versões.
- Worker: origem fail-closed (403 sem `Origin` permitida), kill switch 503 (`AI_PUBLIC_ENABLED=false`), validação de PII, limite de ID 160, sem logs de payload; rate limit em memória **não durável**, `workers_dev = true` e logs externos da conta Cloudflare não auditáveis sem acesso ao painel. Observabilidade do Worker desativada em `wrangler.toml`.
- Headers do site estático no GitHub Pages: não há CSP/HSTS customizados observados; `Access-Control-Allow-Origin: *` aparece em resposta do Pages. Para headers próprios seria necessária camada de proxy/hospedagem, fora do escopo e sem autorização para alterar.
- Nenhuma alteração de DNS, credenciais, secrets, permissões, hospedagem ou visibilidade do repositório foi realizada.

---

## 23. Correções implementadas no branch

| Commit | Arquivos | Correção |
|---|---|---|
| `f1ddc40` | `ia-proxy/lib.mjs`, `src/lib/assistente-fiscal.ts`, `tests/ia-proxy.test.ts`, `tests/assistente-fiscal.test.ts` | Limite de ID do Worker 80→160; testes de ID longo real (até 94), rejeição de 161 e contrato da base; sanitização de CPF/CNPJ/e-mail/números longos na natureza da operação do XML com teste. |
| `8b03cbb` | `politica-de-privacidade.astro`, `termos-de-uso.astro`, `assistente-fiscal.astro` | Alinhamento das políticas ao envio real (6 trechos, histórico, resumo XML, provedor, texto livre); consentimento do XML mais claro; rótulo “Operação: saída”. |
| `0934a89` | `Header.astro`, `index.astro`, `casos-praticos/index.astro`, `reuniao.astro`, `PlanCard.astro`, `EntregaveisPreview.astro`, `scripts/generate-assets.mjs`, `tests/marca-identidade.test.ts`, `public/marca/falcao-wlf-2026-12.webp` | Metadescriptions de 3 páginas encurtadas; logotipo WebP de 3 KB com fallback PNG e geração versionada; alvo de toque e tamanhos de rótulos ajustados. |
| `8b0da05` | `docs/auditoria-integral-wlf.md` | Relatório integral da auditoria inicial, evidências e pendências. |
| commits locais de conciliação (ver seção 26) | `ia-proxy/*`, `wrangler.toml`, `src/lib/*`, `src/pages/*`, `src/styles/assistente.css`, `src/components/Icon.astro`, `src/config/ferramentas.ts`, `src/env.d.ts`, `.env.example`, `tests/*`, `.github/workflows/*`, `tests/worker-privacy-smoke.mjs` | Modo protegido (kill switch 503, origem fail-closed), remoção de `naturezaOperacao`, bloqueio de PII, XML local sem envio/consentimento, observabilidade desativada, workflows atualizados, textos do site alinhados e testes. |
| commit de documentação da conciliação | `docs/*`, `ia-proxy/README.md`, `README.md` | Auditoria atualizada, plano de reativação (20 itens), segurança do Assistente, roteiro de publicação e READMEs. |

Validação final após a conciliação: `npm run verify` → **EXIT 0**; **210 testes**; 152 páginas; 7.194 links; SEO OK; teste funcional local CDP aprovado.

---

## 24. Pendências, riscos e priorização

### P0 — bloqueado por aprovação formal (nada será publicado sem aceite)

- [ ] Aprovação formal do responsável para push/merge na `main`, deploy do Worker e publicação do site (ver `docs/roteiro-publicacao.md`).
- [ ] Após autorização: publicar o Worker em modo protegido (`AI_PUBLIC_ENABLED=false`), executar `tests/worker-privacy-smoke.mjs` e confirmar **503** sem chamada ao provedor; publicar o site com `PUBLIC_IA_ENABLED=false` e conferir a página em produção.
- [ ] Confirmar o HTTP 400 com ID longo **somente após reativação autorizada** (enquanto o kill switch estiver ativo, POST retorna 503 antes da validação de IDs; o contrato de 160 caracteres já está coberto por testes).

### P1 — governança e configurações externas (fora do repositório)

- [ ] Cumprir os 20 itens de `docs/plano-reativacao-ia.md` antes de qualquer reativação da IA externa (Turnstile server-side, rate limit durável/global, quotas, orçamento de tokens, custos NVIDIA, kill switch operacional, bloqueio PII, minimização, retenção/descarte, política de logs, DPA, consentimento granular, pesquisa rastreável, validação de fontes, timeout, erros, monitoramento, testes reais supervisionados, rollback e aprovação formal).
- [ ] Cloudflare (acesso externo necessário): revisar/contratar DPA, retenção e política de logs da conta; confirmar no painel que a observabilidade/logs externos correspondem ao `wrangler.toml`; configurar Turnstile server-side, rate limit durável/global e alertas de orçamento, sem habilitar serviços pagos sem autorização.
- [ ] NVIDIA: revisar termos, DPA, retenção, disponibilidade e custos do modelo/endpoint antes de reativar; nenhum contrato ou conformidade jurídica é declarado por este relatório.
- [ ] LGPD: revisão jurídica da base legal, consentimento granular, retenção/descarte e transferência internacional antes de reativar a IA externa.
- [ ] Configurar o secret `RADAR_PR_TOKEN` no GitHub para que o workflow do Radar abra/atualize PRs; sem ele, o coletor roda mas não publica e não faz push em `main`.

### P2 — melhorias recomendadas (não bloqueiam)

- [ ] Acompanhar e corrigir o aviso de depreciação `XMLValidator` em `nfe-xml.ts` quando a biblioteca for atualizada.
- [ ] Ampliar `scripts/check-seo.mjs` para falhar/warn em descrição fora de 50–160 caracteres (a auditoria encontrou 2 casos que o script não sinalizou).
- [ ] Avaliar validador NCM/cClassTrib, leitura de XML mais avançada e cenários integrados de preço/caixa, só após a decisão de governança de dados.
- [ ] Comprimir o PNG de 321,8 KB do logo usado em JSON-LD e revisar imagem OG (hoje ok em 1200×630).
- [ ] Rodada manual de acessibilidade com leitor de tela/teclado em todas as rotas e testes com axe-core antes de nova publicação ampla.

### P3 — polimento e infraestrutura

- [ ] Uniformizar e fixar por SHA as GitHub Actions.
- [ ] Avaliar ajuste dos rótulos decorativos de ~11,2 px para 12 px onde houver espaço.
- [ ] Configurar GSC/GA somente com IDs reais fornecidos pelo responsável (nada foi inventado).
- [ ] Monitorar TTFB frio do GitHub Pages e repetir a medição de performance após o deploy.

---

## 25. Plano de publicação e critérios de aceite

**Estado atual:** branch `auditoria-integral-wlf` local, com os 4 commits da auditoria (`f1ddc40`, `8b03cbb`, `0934a89`, `8b0da05`) + commits locais de conciliação/documentação; `main` intacta em `81c0d71`; sem push, sem merge e sem deploy. O PR #56 foi conciliado localmente e permanece aberto no remoto.

O passo a passo detalhado, critérios de veto e rollback estão em **`docs/roteiro-publicacao.md`**. Resumo:

1. Aprovação formal e registrada do responsável (escopo: Worker em modo protegido + site em modo protegido + destino da branch/PR #56).
2. Rodar `npm ci`, `npm run verify`, `npm audit --omit=dev`, `git diff --check` e `node --check tests/live-assistant-smoke.mjs` / `tests/worker-privacy-smoke.mjs`.
3. Enviar a branch ao remoto e abrir/atualizar PR ou fazer merge aprovado; nunca push direto sem revisão.
4. Publicar o Worker (`deploy-worker.yml` ou Wrangler pelo responsável, com segredos no ambiente Cloudflare) mantendo `AI_PUBLIC_ENABLED = "false"`; rodar `tests/worker-privacy-smoke.mjs` (sem chamada ao provedor).
5. Publicar o site (`deploy.yml` na `main` com `PUBLIC_IA_ENABLED: 'false'` e sem endpoint).
6. Validar em produção: páginas 200, banner de modo protegido, busca local, XML local sem envio, 0 requisições externas no navegador, Worker 503 em POST, 405 em GET, 403 sem `Origin`, 204 em OPTIONS permitido; links, sitemap, RSS, `.ics`, SEO e layout em 360–1440 px.
7. Rollback: site = reverter commit de deploy no GitHub Pages; Worker = voltar versão anterior no Cloudflare/Wrangler; manter `AI_PUBLIC_ENABLED = "false"` como contenção imediata.

### Critérios de aceite

- `npm run verify` verde no commit publicado, sem segredos no diff.
- Worker responde 503 a POST, 405 a GET e 403 sem `Origin` permitida; nenhuma chamada a provedor.
- Página pública sem endpoint embutido, sem consentimento de envio de XML e com leitura local funcional (0 requisições externas).
- Política de privacidade e termos descrevem exatamente o modo protegido.
- Radar, calendário, RSS/`.ics`, 14 rotas de ferramentas, preços, escopos, identidade (`Walison Leopoldino Ferreira`), acessibilidade básica e SEO preservados.
- **HTTP 400 com ID longo:** só declarar corrigido em produção após reativação autorizada e teste real supervisionado; em modo protegido o POST retorna 503 antes da validação de IDs.
- Nenhuma reativação da IA externa sem cumprir os 20 itens de `docs/plano-reativacao-ia.md`; nada é publicado antes do aceite formal do responsável.

---

## 26. Conciliação com o PR #56 — modo protegido (atualização final)

> **Nota de atualização (18/12/2026):** os números desta seção (129 entradas de base, 210
testes, fixture `nfe-ficticia-55.xml`) descrevem o estado da conciliação. A missão seguinte
da plataforma local reduziu a base a 122 entradas (7 casos fictícios removidos do
Assistente), renomeou o fixture para `nfe-tecnica-55.xml` e levou a suíte a 230 testes — ver
seção 27.

### O que foi preservado do branch

- Correção do limite de ID do Worker (80 → 160) e testes de regressão; correção do bug latente de IDs com acento em `src/lib/assistente-base.ts` (`slugId` ASCII), garantindo que todas as 129 entradas da base cumpram o contrato.
- Leitura e validação local de XML de NF-e na página (prévia, alertas, botões “Limpar leitura do XML” e “Limpar”), sem envio do arquivo ou do resumo.
- Paleta azul-marinho/dourado/branco, conteúdo institucional, SEO técnico (Contagem, Belo Horizonte, Minas Gerais), preços (Diagnóstico Essencial R$ 990; Completo Reforma 2027 R$ 2.200; Completo + Correção Assistida a partir de R$ 3.900), Radar/calendário e as 14 rotas de ferramentas.
- Melhorias de privacidade, tipografia, logotipo WebP e textos legais do branch, atualizadas para o modo protegido.

### O que foi adotado/adaptado do PR #56

- **Kill switch server-side fail-closed:** `wrangler.toml` com `AI_PUBLIC_ENABLED = "false"`; `ia-proxy/handler.mjs` retorna 503 `ia_temporariamente_desativada` antes de ler corpo, pesquisar ou chamar provedor; site compilado com `PUBLIC_IA_ENABLED: 'false'` no `deploy.yml` e sem `PUBLIC_IA_ENDPOINT`.
- **Origem fail-closed:** `POST`/`OPTIONS` sem `Origin` ou com origem fora de `ALLOWED_ORIGIN` → 403 antes do corpo.
- **PII e contrato:** remoção de `naturezaOperacao` do contrato e do resumo; validação de PII em pergunta, histórico, trechos e alertas; limites e minimização documentados.
- **XML local sem consentimento:** removidos checkbox, autorização e envio de resumo; texto explica que a leitura é local e oferece limpeza. Não foi adotada a remoção total do upload/local reader do PR #56.
- **Observabilidade:** `[observability]` e logs/traces/issues desativados no `wrangler.toml`; código sem logs de payload/PII; limitação de logs externos da conta Cloudflare documentada.
- **Workflows:** `deploy.yml` sem endpoint e com IA desligada; `deploy-worker.yml` com `worker-privacy-smoke.mjs`; `verify-pr.yml` com `node --check` dos dois smokes e `wrangler deploy --dry-run`; `radar.yml` abre/atualiza PR via `RADAR_PR_TOKEN` (sem push direto em `main`; sem o secret, apenas aviso).
- **Smokes:** `tests/live-assistant-smoke.mjs` protegido por `ALLOW_LIVE_NVIDIA_TESTS=true` (não executado); criado `tests/worker-privacy-smoke.mjs` sem chamada ao provedor.
- **Documentação:** criados `docs/plano-reativacao-ia.md` (20 itens), `docs/seguranca-assistente-fiscal.md` e `docs/roteiro-publicacao.md`; atualizados `docs/assistente-fiscal.md`, `ia-proxy/README.md`, `README.md` e este relatório; políticas e termos alinhados ao modo protegido.

### Evidências automatizadas e funcionais (locais, sem push)

- `npm run verify`: EXIT 0; **210 testes**; 152 páginas; 7.194 referências internas; SEO OK (149 indexáveis, 3 noindex).
- Build de produção inspecionado: presentes “Modo protegido temporário”, “Análise local de XML de NF-e” e `data-assistente-xml`; ausentes `data-assistente-xml-autorizacao`, `data-assistente-xml-consentimento`, “Autorizo o envio”, “Cloudflare/NVIDIA” e o host do Worker.
- Teste funcional em navegador real local (Edge headless/CDP; build estático em `127.0.0.1` + handler real do Worker local): `aprovado: true` em 13 critérios; 49 combinações de layout (7 páginas × 7 larguras) sem overflow global nem erro inesperado de console; 655 requisições registradas, **0 hosts externos**; busca local e recusa honesta OK; XML fictício lido com 0 requisições, PII não exibida, limpeza OK; Radar/calendário OK; 14 rotas de ferramentas HTTP 200; Worker local bloqueou POST com 503 sem chamar o provedor (0 chamadas), `OPTIONS` 204, `GET` 405, POST sem `Origin` 403.
- O único erro de console observado foi o 503 esperado da chamada intencional ao Worker bloqueado, registrado separadamente em `consoleErrosEsperados503`.

### Pendências externas e limites

- Nada foi publicado, mesclado ou enviado; deploy do Worker e do site aguardam aprovação formal.
- Sem acesso ao painel Cloudflare, não foi possível verificar logs/observabilidade externos da conta, configurar Turnstile/rate limit durável ou confirmar DPA.
- A reativação da IA externa depende dos 20 itens do plano e de revisão jurídica/LGPD; o HTTP 400 só será comprovado em produção após essa reativação autorizada.

---

## 27. Plataforma de Inteligência e Análise Tributária — dados reais, modo local (18/12/2026)

### Escopo executado localmente (sem push, merge ou deploy)

- Branch local `auditoria-integral-wlf`; `main` e `origin/main` preservadas em `81c0d71`;
  commits anteriores (`f1ddc40`, `8b03cbb`, `0934a89`, `8b0da05`, `542aaf8`, `4fd4423`)
  intactos; nenhum push, merge, deploy, alteração de produção/Cloudflare/DNS/secrets ou
  ativação de IA externa/NVIDIA.
- IA externa permanece suspensa: `AI_PUBLIC_ENABLED = "false"` / `PUBLIC_IA_ENABLED=false`,
  sem endpoint embutido no HTML; o Worker segue fail-closed (POST 503 antes de ler corpo,
  pesquisar ou chamar provedor).

### O que foi construído

- **Plataforma local em `/ferramentas/assistente-fiscal`:** tela inicial “O que você precisa
  resolver na área fiscal?” com **14 atividades** em 3 trilhas (pesquisa, operação e
  Reforma), **11 categorias de intenção**, diagnóstico guiado, Central da Reforma,
  calculadora/comparador de margem e split payment reutilizando funções puras existentes,
  análise de riscos em níveis com critérios documentados, respostas adaptativas, fontes
  rastreáveis com status, relatório executivo imprimível e workspace por etapas com
  limpeza total (estado apenas em memória, sem `localStorage`/`sessionStorage`/cookies).
- **16 módulos puros em `src/lib/assistente/`:** `tipos`, `atividades`, `intencao`,
  `coleta`, `fontes`, `riscos`, `xml-analise`, `cadastro`, `calculos`, `diagnostico`,
  `calendario-ponte`, `obrigacoes`, `reforma`, `relatorio`, `workspace`, `motor`, mais
  `tabelas-oficiais`. Controller em `src/scripts/assistente-fiscal.ts`; página e estilos
  reescritos (`src/pages/ferramentas/assistente-fiscal.astro`,
  `src/styles/assistente.css`), com layout móvel e `@media print`.
- **Tabelas oficiais reais versionadas:**
  - `src/data/tabelas/ncm-oficial.ts` — 10.516 códigos NCM de 8 dígitos do Portal Único
    Siscomex, vigentes em 18/12/2026 (Resolução Gecex nº 948/2026), gerada a partir do
    download oficial JSON.
  - `src/data/tabelas/classificacao-tributaria-oficial.ts` — IT 2025.002 v1.71, Ato Técnico
    Conjunto RFB/SUFIS/CGIBS/Diretoria-Executiva nº 10 de 29/10/2026 (publicado em
    30/10/2026): 18 CST de IBS/CBS e 173 cClassTrib com vínculo de CST, extraída da planilha
    oficial do Portal DF-e SVRS.
  - `src/lib/assistente/tabelas-oficiais.ts` — consulta local de existência e vínculo
    oficial; fontes rastreáveis com status `vigente` (`tabela-ncm-siscomex` e
    `tabela-classificacao-tributaria-rt`) anexadas às respostas de XML, CSV e códigos.
- **Validação oficial integrada:** XML local (`xml-analise.ts`), auditoria CSV
  (`cadastro.ts`) e conferência manual de códigos (`diagnostico.ts`/`motor.ts`) validam
  formato e existência de NCM, CST de IBS/CBS e cClassTrib, e apontam divergência entre o
  CST informado e o CST vinculado ao cClassTrib na tabela oficial. O assistente declara que
  a existência do código não confirma a classificação correta do produto/operação.
- **Remoção de conteúdo fictício do Assistente:** removidos os 7 casos demonstrativos da
  base (`assistente-base.ts`), o tipo/rótulo/prioridade `caso`
  (`assistente-fiscal.ts`, `fontes.ts`), o `exemploCsvCadastro` fictício, placeholders e
  textos “fictícios”, e renomeado o fixture para `tests/fixtures/nfe-tecnica-55.xml` com
  códigos oficiais reais (`10063021`/`10063021`/`000`/`000001`). Rótulos de UI passaram a
  “Aplicação típica” e “Sugestões de consulta”.
- **Base do Assistente:** 122 entradas no build (82 sem notícias + 40 notícias do Radar);
  tipos sem `caso`. A base continua sem dados de clientes e todos os IDs seguem válidos no
  contrato do Worker (até 160 caracteres).

### Dados reais e fronteira editorial

- Não há PII real de terceiros no repositório (LGPD): os testes usam massas técnicas
  sintéticas, sem dados pessoais reais, combinadas com códigos fiscais oficiais válidos
  (`10063021`, `84713012`, `09012100`, CST `000`/`010`, cClassTrib `000001`/`000002`);
  `12345678` e `999999` são usados como códigos inválidos para provar a rejeição.
- “Dados reais” na plataforma = tabelas e fontes oficiais públicas reais + arquivos e
  informações fornecidos pelo usuário em tempo de uso, processados só no navegador.
- **Fronteira mantida:** páginas editoriais pré-existentes com casos fictícios rotulados
  (`/casos-praticos`, `central-inteligencia.ts`, blocos “Exemplo fictício” em páginas de
  serviços/planos e entregáveis, textos de WhatsApp/relacionados) **não** foram alteradas
  nesta missão e **não** alimentam mais a base nem o motor do Assistente. Elas permanecem
  explicitamente rotuladas como conteúdo de estudo, fora do escopo do Assistente.

### Evidências de verificação (locais)

| Verificação | Resultado |
|---|---|
| `npm run verify` | EXIT 0 — `astro check` sem erros; **230 testes** (230 pass, 0 fail); build 152 páginas; `check:links` 7.194 referências OK; `check:seo` 152 páginas (149 indexáveis, 3 noindex) OK. |
| `tests/assistente-plataforma.test.ts` | 20/20 cenários aprovados, incluindo tabelas oficiais (NCM existente/inexistente, cClassTrib existente/inexistente, CST × cClassTrib divergente), PII sem eco, CSV local, relatório e limpeza. |
| `tests/assistente-fiscal.test.ts` / `tests/nfe-xml.test.ts` | Base sem `tipo === 'caso'` e sem fictícios; fixture técnica com códigos oficiais; payload sem `naturezaOperacao`; PII sintética não propagada. |
| `tests/worker-privacy-smoke.mjs` | Aprovado contra build local + handler real do Worker: marcadores do modo protegido presentes, sem consentimento/envio de XML, endpoint do Worker ausente do HTML, OPTIONS 204, GET 405, POST sem Origin 403, POST 503 `ia_temporariamente_desativada` sem eco de sentinela e **0 chamadas ao provedor**. |
| Edge headless/CDP (`funcional-modo-protegido.mjs`) | `aprovado: true` em 13 critérios; 49 combinações de layout (7 páginas × 7 larguras, 360–1440 px) sem overflow nem erros; 695 requisições locais e **0 hosts externos**; 14 rotas de ferramentas 200; Radar e calendário locais OK; XML técnico lido com 0 requisições e PII sintética não exibida; limpeza específica e global OK; Worker local 503 sem chamar provedor (0 chamadas). |
| `tests/live-assistant-smoke.mjs` | Bloqueado por `ALLOW_LIVE_NVIDIA_TESTS` (não executado); nenhuma chamada à NVIDIA foi feita. |
| Build `dist/ferramentas/assistente-fiscal/index.html` | Presentes marcadores exigidos: hero, 3 `data-assistente-modo` (`pesquisa`, `operacao`, `reforma`), 14 `data-assistente-atividade`, `.assistente-upload`, `#form-assistente`, `data-assistente-historico` e `[data-assistente-xml-previa]`; ausentes `data-assistente-xml-autorizacao`, checkbox de consentimento, “Autorizo o envio”, “Cloudflare/NVIDIA” e host do Worker. |

### Arquivos criados/alterados nesta missão (locais)

- Novos: `src/lib/assistente/*.ts` (16 módulos + `tabelas-oficiais.ts`),
  `src/data/tabelas/ncm-oficial.ts`, `src/data/tabelas/classificacao-tributaria-oficial.ts`,
  `src/scripts/assistente-fiscal.ts`, `tests/assistente-plataforma.test.ts`,
  `tests/fixtures/nfe-tecnica-55.xml` (substitui `nfe-ficticia-55.xml`).
- Alterados: `src/pages/ferramentas/assistente-fiscal.astro`, `src/styles/assistente.css`,
  `src/lib/assistente-base.ts`, `src/lib/assistente-fiscal.ts`,
  `src/config/ferramentas.ts`, `tests/assistente-fiscal.test.ts`, `tests/nfe-xml.test.ts`,
  `tests/live-assistant-smoke.mjs`, `README.md`, `ia-proxy/README.md`, `docs/assistente-fiscal.md`,
  `docs/seguranca-assistente-fiscal.md`, `docs/plano-reativacao-ia.md`,
  `docs/roteiro-publicacao.md` e este relatório.
- Sem alteração em `main` nem em produção.

### Pendências e próximas evoluções para IA avançada

- Aprovação formal para publicar o branch/site/Worker em modo protegido (nada foi enviado).
- Atualização periódica das tabelas oficiais (`src/data/tabelas/`) a cada novo ato/versão
  (Siscomex e IT da classificação tributária), com nova geração e testes.
- Para reativar IA avançada: cumprir os 20 itens de `docs/plano-reativacao-ia.md`
  (Turnstile server-side, rate limit durável/global, quotas, orçamento de tokens, custos
  NVIDIA, DPA/retenção/LGPD, consentimento granular, logs, monitoramento, testes reais
  supervisionados e rollback) e manter a arquitetura de fatos/regras determinística como
  camada de validação. A pesquisa externa e o envio de dados continuam vedados enquanto
  `AI_PUBLIC_ENABLED=false` e `PUBLIC_IA_ENABLED=false`.

---

## Apêndice — Evidências locais da auditoria

Arquivos gerados em `C:\Users\tatit\AppData\Local\Temp\opencode\audit\` (fora do repositório):

- `layout-report.json` — 42 medições de layout (7 larguras × 6 páginas), com overflow, alvos pequenos, textos pequenos, console e requisições.
- `assistant-ui-report.json` — reprodução do HTTP 400 no Assistente e estado do fallback.
- `cdp-assistant.mjs` / `cdp-radar.mjs` / `cdp-xml.mjs` / `cdp-xml2.mjs` / `cdp-a11y.mjs` / `cdp-perf.mjs` — scripts CDP reutilizáveis (em `...\opencode\`).
- `radar-calendar-report.json` — filtros do Radar e calendário, persistência local, tabela de planos.
- `xml-upload-report.json` e `xml-payload-report.json` — evidências históricas do baseline (consentimento e payload XML antes da conciliação).
- `a11y-contrast-report.json` — checagem de acessibilidade/contraste em 7 páginas.
- `perf-report.json` — FCP/LCP/CLS e recursos.
- `verify-final.log` — saída completa do `npm run verify` (205 testes no baseline; rodada final pós-conciliação com 210 testes registrada em `funcional-summary.json`/terminal local).
- `funcional-modo-protegido.mjs` — script CDP local (build + Worker local em modo protegido).
- `funcional-modo-protegido-report.json` e `funcional-summary.json` — relatório funcional completo: `aprovado: true`, 13 critérios, 49 medições de layout, 655 requisições locais, 0 hosts externos, Worker 503 sem provedor, XML local com PII fictícia sem exposição/0 requisições e limpeza.
- `nfe-ficticia-pii-local.xml` — variante fictícia do fixture com CPF, CNPJ, e-mail e número de pedido em texto livre, usada apenas no teste local de leitura XML sem envio.
- Capturas: `home-360.png`, `assistente-360.png`, `planos-360.png`, `radar-360.png`, `assistente-form-390.png`, `assistente-resultado-390.png`, `home-menu-390.png` e equivalentes em 1440 px.

Comandos principais reproduzíveis:

```powershell
npm ci
npm run verify
npm run radar:doctor
npm audit --omit=dev
```

## 28. Evolução WLF Intelligence 2.0 — dados oficiais, validação contextual, SPED e governança (18/12/2026, local)

### Escopo e preservação

- Branch local `auditoria-integral-wlf`; `main` e `origin/main` preservadas em
  `81c0d71`. Nenhum push, merge, deploy ou alteração de produção/Cloudflare/secrets.
- IA externa mantida desligada (`AI_PUBLIC_ENABLED="false"`, `PUBLIC_IA_ENABLED=false`,
  endpoint ausente do HTML, Worker fail-closed). `ALLOW_LIVE_NVIDIA_TESTS` não foi
  definido.
- 14 atividades, 11 intenções, 3 trilhas, workspace, limpeza, relatórios e design
  preservados.

### O que foi acrescentado nesta etapa

- **Registro central de tabelas:** metadados completos (id, nome, órgão, URL, versão, ato,
  datas de publicação/atualização/consulta, vigência, status, hash, histórico, método de
  coleta, evidência, limitações), verificação de integridade e fontes pendentes (CFOP,
  SPED, NFS-e).
- **Coleta/atualização controlada:** `scripts/tabelas/` (`verificar-tabelas`,
  `atualizar-ncm`, `atualizar-classificacao`, `monitorar-fontes`) com dry-run padrão,
  escrita atômica, validação pós-gravação e restauração em falha.
- **Workflows separados:** `dados-ncm.yml`, `dados-classificacao.yml`,
  `fontes-cfop.yml`, `fontes-sped.yml`, `fontes-nfse.yml` e `radar.yml` com input
  `dry_run`, gate de `check`/`test` e PR (nunca gravação direta em `main`).
- **Transparência:** página `/fontes-e-tabelas` com tabelas, integridade, governança das
  fontes de referência, fontes não integradas, método e limitações.
- **Validação contextual:** `codigos-fiscais.ts` confere formato/contexto de CFOP e
  formato de CEST; XML e CSV classificam cada achado com `tipoAchado` (erro estrutural,
  código inexistente, código fora de contexto, divergência de relacionamento, risco,
  análise complementar); novas colunas CSV `cest`, `tipoOperacao`, `ufOrigem`,
  `ufDestino`; fixture técnica ajustada para CFOP `6102` (MG→SP).
- **SPED estrutural local:** `src/lib/assistente/sped.ts` e painel de upload no
  Assistente para EFD ICMS/IPI e EFD-Contribuições, sem rede, sem PII nos achados e com
  limitações explícitas (não é o PVA).
- **Governança de fontes:** `governanca-fontes.ts` valida domínio oficial, HTTPS, datas
  separadas/coerentes, vigência/status e ausência de prova social; `FONTES_REFERENCIA`
  ganhou `dataPublicacao` para leis e `dataConsulta` explícita para portais.
- **API CBS:** `src/lib/cbs/contratos.ts` + `tests/cbs-contratos.test.ts` +
  `docs/api-cbs.md`; integração mantida **BLOQUEADO POR CREDENCIAL**, sem rede.

### Evidências locais (18/12/2026)

| Verificação | Resultado |
|---|---|
| `npm run verify` | EXIT 0 — `astro check` 0 erros; **273 testes** (273 pass, 0 fail); build **153 páginas**; `check:links` **7.383 referências** OK; `check:seo` 153 páginas (150 indexáveis, 3 noindex) sem avisos. |
| `npm run tabelas:verificar` | OK — `ncm-siscomex` 10.516 registros, hash `d47660e0406dc11e`; `classificacao-tributaria-rt` 191 registros, hash `37a0d8215d80aa99`. |
| `npm run tabelas:atualizar-ncm` (dry-run) | Sem alterações: 10.516 códigos, hash igual, ato Resolução Gecex nº 948/2026. |
| `npm run tabelas:atualizar-classificacao` (dry-run) | Sem alteração estrutural ou de metadados: 18 CST, 173 cClassTrib, 10 diferenças de redação não gravadas. |
| `npm run fontes:monitorar` | 5/5 fontes acessíveis (NCM, classificação, CFOP, SPED, NFS-e), somente leitura. |
| `tests/worker-privacy-smoke.mjs` (local) | Aprovado contra build local + handler real do Worker; POST 503; `providerCalls=0`. |
| CDP local (`funcional-modo-protegido.mjs`) | `aprovado: true`; 695 requisições locais; 0 hosts externos; 0 erros de console; build com painel SPED, link `/fontes-e-tabelas` e 14 atividades; endpoint do Worker ausente. |
| `tests/live-assistant-smoke.mjs` | Bloqueado por `ALLOW_LIVE_NVIDIA_TESTS` (não executado). |

### Novos testes (todos passando)

- `tests/tabelas-oficiais.test.ts` (6), `tests/codigos-fiscais.test.ts` (3),
  `tests/tabelas-scripts.test.ts` (7), `tests/sped.test.ts` (8),
  `tests/validacao-contextual.test.ts` (7), `tests/governanca-fontes.test.ts` (8) e
  `tests/cbs-contratos.test.ts` (4).

### Pendências e bloqueios mantidos

- Publicação/merge/deploy dependem de autorização formal; comportamento real do Worker em
  produção só será comprovado após deploy autorizado.
- Credenciais da API de Apuração da CBS inexistentes: **BLOQUEADO POR CREDENCIAL**.
- CFOP sem tabela estruturada estável no CONFAZ, SPED sem leiaute estruturado completo e
  NFS-e sem validação de leiaute nacional: monitorados, porém não integrados como base
  local completa (**BLOQUEADO POR FONTE** para integração estruturada).
- Enriquecimento do diagnóstico por dados abertos da Receita/dados.gov.br: portais
  acessíveis (HTTP 200), mas a integração não foi implementada nesta rodada por exigir
  definição de fonte oficial de CNPJ, tratamento LGPD e validação sem PII de terceiros
  (**PENDENTE**).
- Relatório detalhado com os 27 itens obrigatórios:
  [`docs/relatorio-evolucao-wlf-intelligence-2.md`](relatorio-evolucao-wlf-intelligence-2.md).

---

Fim do relatório.