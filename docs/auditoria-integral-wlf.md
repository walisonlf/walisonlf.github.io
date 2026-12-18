# Auditoria Integral — WLF Soluções Fiscais

**Data:** 17/12/2026 (horário local, UTC−3)  
**Repositório:** `walisonlf/walisonlf.github.io`  
**Produção auditada:** <https://wlfsolucoesfiscais.online> (`main` em `81c0d71` — não alterada)  
**Branch de trabalho:** `auditoria-integral-wlf` (criada a partir de `81c0d71`)  
**Worker auditado:** `https://wlf-assistente-fiscal.walisonl-ferreira.workers.dev`  
**Responsável técnico:** Walison Leopoldino Ferreira  
**Situação:** auditoria e correções concluídas no branch local, com `npm run verify` verde. **Nada foi enviado ao remoto, integrado à `main` ou publicado.** O PR #56 (`security/production-safeguards-2026-12-17`, commit `aef4578`) permanece aberto e não foi mesclado.

---

## 1. Resumo executivo

A auditoria revalidou o repositório, o site em produção e o Assistente Fiscal sem confiar em laudos anteriores. O resultado central:

- **P0 confirmado e corrigido no branch:** o Assistente Fiscal em produção responde HTTP 400 porque 36 das 129 entradas da base têm IDs de 81 a 94 caracteres, acima do limite de 80 do Worker (`id_invalido`). O limite foi ampliado para 160 em `ia-proxy/lib.mjs`, com testes de regressão. **A produção continua afetada até o Worker ser publicado.**
- **P1 corrigido no branch:** política de privacidade, termos de uso e consentimento do XML estavam defasados em relação ao envio real (até 6 trechos, histórico da conversa e resumo XML). Foram alinhados ao comportamento efetivo.
- **P1 corrigido no branch:** a natureza da operação do XML (texto livre) podia levar CPF, CNPJ, e-mail ou números longos ao provedor de IA. Passou a ser sanitizada no cliente antes do envio, com aviso explícito no consentimento e nas políticas.
- **P2 corrigidos no branch:** descrições de 3 páginas acima de 160 caracteres; logotipo do cabeçalho de 214,5 KB (PNG 512 px exibido em 44 px) substituído por WebP de 3 KB com fallback PNG; legibilidade de rótulos e alvo de toque do atalho da home.
- **P1/P2 pendentes de decisão:** PR #56 (desativar IA pública, remover upload de XML, bloquear PII, desativar logs, Radar via PR), política de retenção do provedor, rate limit durável e aceitação de `Origin` no Worker.
- **Qualidade:** `npm ci` + `npm run verify` → 205 testes aprovados, 152 páginas geradas, 7.194 referências internas válidas, SEO técnico OK (149 indexáveis, 3 noindex), `npm audit` sem vulnerabilidades em dependências de produção.
- **Produção:** 149 URLs do sitemap retornam 200; 404 correto; 72/72 links externos do Radar retornam 200; RSS com 50 itens válidos; `.ics` com 8 eventos coerentes com a página do calendário; nenhum overflow horizontal global em 42 combinações de página × largura.

**Decisão necessária antes de publicar:** reconciliar o presente branch com o PR #56 e autorizar (ou não) o deploy do Worker e do site.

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
| Unitário | 205 testes `node:test` em 22 arquivos, incluindo os novos casos de ID longo, rejeição acima de 160 e sanitização de PII. |
| Integração (mock) | `ia-proxy.test.ts` e `ia-proxy-search-integration.test.ts` com provedor e busca simulados; contrato do payload e validação de saída. |
| Funcional em navegador real | Edge headless via CDP em produção: layout, menu mobile, filtros do Radar e calendário, upload de XML, consentimento e payload efetivamente transmitido. |
| Produção real | Sitemap/404/RSS/ICS, 42 medições de layout, 72 links externos do Radar, chamada real ao Worker com IDs curtos (HTTP 200) e reprodução do HTTP 400 com a base real. |
| Estático | Parsing de HTML/JSON-LD, títulos, descrições, canonical, sitemap, fontes, grep de identidade/preços/segredos. |

### Limitações

- Não houve acesso a Cloudflare, DNS, credenciais, secrets ou painel do GitHub; nenhuma configuração externa foi alterada.
- O Worker em produção não foi republicado; os efeitos do fix de ID só serão observáveis após deploy aprovado.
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
  - o commit deste relatório é o seguinte, na mesma branch.

---

## 4. Baseline de qualidade e comandos executados

| Comando | Resultado |
|---|---|
| `npm ci` | Instalação limpa concluída. |
| `npm run check` | Astro check: 170 arquivos, **0 erros**; resumo do Astro indica 0 warnings, mas a saída traz 2 avisos de depreciação `ts(6385)` para `XMLValidator` (ver observação). |
| `npm run test` | **205 testes, 205 aprovados, 0 falhas**. |
| `npm run build` | **152 páginas** geradas em `dist/`. |
| `npm run check:links` | **7.194 referências internas** verificadas em 152 páginas. |
| `npm run check:seo` | OK: 152 páginas (149 indexáveis, 3 noindex), sem avisos. |
| `npm run verify` | **EXIT 0** (check + test + build + links + SEO) na base inicial e após todas as correções. |
| `npm audit --omit=dev` | **0 vulnerabilidades** (0 baixas, 0 moderadas, 0 altas, 0 críticas). |
| `npm run radar:doctor` | 8 fontes coletadas com sucesso; 9 fontes monitoradas editorialmente sem coleta automática; IA local não configurada (classificador por regras ativo). |

Observação: o check emite 2 avisos de depreciação `ts(6385)` para `XMLValidator` em `src/lib/nfe-xml.ts` (biblioteca de parsing). Não quebram build nem testes; estão registrados como P3.

---

## 5. Inventário de arquivos e cobertura

Estados: **Analisado**, **Corrigido**, **Testado**, **Pendente**.

| Área / arquivo | O que foi verificado | Estado |
|---|---|---|
| `ia-proxy/lib.mjs` | Contrato do payload, limite de ID (80→160), validação de PII no resumo, limites de tamanho. | Corrigido e testado |
| `ia-proxy/handler.mjs` | CORS, métodos, rate limit em memória, timeout, orçamento de busca, chamada NVIDIA, logs. | Analisado; hardening pendente (PR #56) |
| `ia-proxy/search.mjs` | Pesquisa externa e allowlist de fontes. | Analisado |
| `ia-proxy/cloudflare-worker.mjs` / `wrangler.toml` | Entry point, vars, modelo NVIDIA, `workers_dev = true`, `WEB_SEARCH_ENABLED = "true"`. | Analisado; configuração pública pendente de decisão |
| `src/lib/assistente-fiscal.ts` | Busca local, payload (6 trechos, 8 mensagens, até 1.600 caracteres por trecho), validação de resposta, sanitização de PII. | Corrigido e testado |
| `src/lib/assistente-base.ts` | Geração dos 129 IDs, incluindo os 36 com 81–94 caracteres. | Analisado e testado |
| `src/lib/nfe-xml.ts` | Extração local do resumo NF-e, limites, rejeição de DTD/ENTITY, exclusão de identificadores. | Analisado e testado; aviso de depreciação P3 |
| `src/pages/ferramentas/assistente-fiscal.astro` | UI, modos, upload XML, consentimento, chamadas, fallback, erros, rótulos. | Corrigido e testado em navegador |
| `src/pages/politica-de-privacidade.astro` | Alinhamento ao envio real (trechos, histórico, resumo XML, provedor). | Corrigido e verificado no build |
| `src/pages/termos-de-uso.astro` | Mesmo alinhamento e aviso sobre texto livre. | Corrigido e verificado no build |
| `src/lib/ferramentas/*.ts` (15 arquivos) | Fórmulas e validações; amostragem manual de split, margem e retrabalho; suíte de 205 testes. | Analisado e testado |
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
| `tests/live-assistant-smoke.mjs` | Smoke real do Worker no CI; não executado localmente sem credenciais. | Analisado; execução em deploy |
| `.github/workflows/*.yml` | Permissões, gatilhos, ações, deploy do site e do Worker. | Analisado; recomendações P3 |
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
- A suíte cobre demais ferramentas e casos de borda (205 testes no total).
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
- Modo IA: envia pergunta sanitizada, até **6 trechos** públicos (cada um até 1.600 caracteres) com `fonteUrl` HTTPS, até **8 mensagens** de histórico e, opcionalmente, o resumo fiscal do XML com consentimento.
- Contrato do Worker: pergunta até 1.200 caracteres (limite do cliente e do proxy), até 8 trechos no contrato (o cliente envia no máximo 6), limite de corpo, validação de IDs, URLs, tipos, datas, histórico e resposta; saída validada estruturalmente e por referência antes de renderizar.
- Fallback: qualquer falha de rede, validação, provedor ou payload mantém a resposta/referências locais e informa que a IA não concluiu a análise.
- Pesquisa externa opcional via `ia-proxy/search.mjs`; fontes externas retornadas precisam ser HTTPS e entram na validação da resposta.
- Modelo configurado em `wrangler.toml`: `nvidia/nemotron-3.5-super-vl-120b-a12b`; `AI_MODEL` aceita lista com fallback e limite de tempo/orçamento.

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
- `npm run verify` verde após a correção (205 testes).
- **Pendente:** publicar o Worker para que a produção deixe de responder 400. O deploy está bloqueado até aceite formal.

---

## 13. Assistente Fiscal: experiência no navegador e fallback

- Layout do Assistente verificado a 360 e 390 px (capturas em `...\audit\assistente-360.png`), sem overflow global; formulário, exemplos, aviso de privacidade e estados de erro/fallback visíveis.
- Com o HTTP 400 atual, o fluxo preserva a experiência: exibe status de erro, informa que a IA não concluiu, mostra “Referências locais disponíveis como alternativa” e lista trechos com fonte. O problema é de contrato do Worker, não de disponibilidade da base.
- O mapeamento de erros do cliente cobre `pesquisa_externa_indisponivel`, `falha_provedor`, `tempo_excedido`, `falha_rede`, `saida_invalida`, `resposta_nao_validada`, `resposta_truncada`, `nao_configurado`, `limite_excedido` e detalhes de `payload_invalido`.
- Upload de XML testado com `tests/fixtures/nfe-ficticia-55.xml`:
  - ao selecionar o arquivo: **0 requisições** ao Worker; prévia local exibida (“NF-e modelo 55 · Emissão: 2026-12-17 · Operação: saída · UF: MG → SP · 2 item(ns) · 1 grupo(s) tributário(s) · Valor da NF-e: R$ 157,50” no branch — em produção o rótulo ainda aparece como “saida” até o deploy);
  - consentimento visível e desmarcado; envio sem marcar exibe “Para analisar o XML com a IA, marque a autorização de envio do resumo fiscal. O arquivo original permanece no navegador.” e **0 requisições**;
  - com autorização marcada, o POST de **4.448 bytes** continha 3 trechos e o resumo fiscal (`tipo: NFE_XML`, 2 itens, 1 grupo, UFs MG/SP, natureza “VENDA DE MERCADORIA”), **sem** CNPJ/CPF, nome do emitente/destinatário, chave de acesso, tags XML ou o arquivo original;
  - a resposta continuou 400 em produção por causa do ID longo (bug da seção 12), com fallback local.
- Rótulo da prévia corrigido de “Operação: saida” para “Operação: saída”.

---

## 14. IA, Worker, CORS, rate limit e modelos NVIDIA

- **CORS:** preflight `OPTIONS` da origem de produção retorna 204 com `Access-Control-Allow-Origin` correto; origem estranha recebe 403; `GET` recebe 405. Porém, um `POST` **sem cabeçalho `Origin`** é aceito (útil para o smoke do CI via `fetch`, mas amplia superfície de abuso fora do navegador).
- **Rate limit:** implementado em memória por isolate do Worker; funciona contra rajadas simples, mas **não é durável nem global** entre isolates/regiões.
- **Provedor/modelo:** NVIDIA Integrate API; modelo configurado em `wrangler.toml`; `AI_MODEL` aceita lista em ordem de preferência; `AI_TIMEOUT_MS = 150000`, `AI_MAX_TOKENS = 6000`; `WEB_SEARCH_ENABLED = "true"`; `workers_dev = true` mantém o endpoint público em `workers.dev`.
- **Logs/observabilidade:** sem acesso ao painel Cloudflare nesta auditoria; revisar retenção de logs e payloads antes de manter IA pública (o PR #56 propõe desativar logs).
- **CI/CD:** `.github/workflows/deploy-worker.yml` publica o Worker em push na `main` (paths de `ia-proxy`, `nfe-xml`, fixtures, smoke, package, `wrangler.toml`) e roda `tests/live-assistant-smoke.mjs` com chamada real; `verify-pr.yml` valida PRs.
- **Não confundir:** arquivo do Worker existe no repositório e workflow está configurado, mas **o Worker publicado ainda executa a versão anterior** ao fix desta auditoria até novo deploy.
- **PR #56:** commit `aef4578` propõe desativar IA pública, remover upload XML, bloquear PII, desativar logs e Radar via PR. Está aberto e mergeável; **não foi mesclado nem duplicado**. É uma mitigação de contenção que conflita com a continuidade do Assistente público e precisa de decisão explícita.

---

## 15. XML, privacidade e LGPD

- O XML original **nunca é enviado automaticamente** e não sai do navegador; é lido localmente, com limite de 1 MB, um arquivo por análise, rejeição de DTD/ENTITY, validação de XML bem-formado e de modelo 55.
- O envio do resumo só ocorre após marcar a autorização e confirmar a consulta. O resumo contém UFs, natureza da operação, modelo, emissão, finalidade, tipo de operação, regime, indicador de destinatário, itens agregados (NCM, CEST, CFOP, CST/CSOSN, cClassTrib, alíquotas, bases, valores e totais) e alertas — sem CNPJ/CPF, nomes, endereço, chave de acesso, protocolo ou XML original.
- **Risco residual encontrado:** `naturezaOperacao` é texto livre do XML e podia carregar nome, CPF, CNPJ, e-mail ou número de pedido. Correção no branch: `sanitizarNaturezaOperacao` remove e-mails, CPF, CNPJ e sequências de 6+ dígitos antes de montar o payload, com teste de regressão. Nomes próprios em texto livre ainda não são detectáveis automaticamente; por isso o consentimento e as políticas agora avisam para não autorizar quando houver dados pessoais nesse campo.
- Política de privacidade e termos foram atualizados: até 6 trechos (não 4), histórico da conversa, plano de fundo do provedor (Cloudflare/NVIDIA), possibilidade de resumo XML com consentimento e alerta sobre texto livre. Também foi removida a afirmação de que “o modo IA está desativado”, que não correspondia à produção.
- Dados locais: preferências/salvos do Radar em `localStorage`; demais ferramentas processam em memória. Sem analytics próprio; hospedagem pode registrar dados técnicos.
- Recomendação jurídica/técnica (P1): revisar base legal, contrato/DPA com NVIDIA/Cloudflare, retenção e transferência internacional antes de manter IA pública com XML; alternativa mais conservadora é aprovar o PR #56 ou remover o campo `naturezaOperacao` do payload.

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
- Worker: aceita POST sem `Origin`, rate limit em memória, `workers_dev = true`, logs e retenção não auditáveis sem acesso à Cloudflare. O PR #56 endereça parte disso; a decisão é de produto/segurança.
- Headers do site estático no GitHub Pages: não há CSP/HSTS customizados observados; `Access-Control-Allow-Origin: *` aparece em resposta do Pages. Para headers próprios seria necessária camada de proxy/hospedagem, fora do escopo e sem autorização para alterar.
- Nenhuma alteração de DNS, credenciais, secrets, permissões, hospedagem ou visibilidade do repositório foi realizada.

---

## 23. Correções implementadas no branch

| Commit | Arquivos | Correção |
|---|---|---|
| `f1ddc40` | `ia-proxy/lib.mjs`, `src/lib/assistente-fiscal.ts`, `tests/ia-proxy.test.ts`, `tests/assistente-fiscal.test.ts` | Limite de ID do Worker 80→160; testes de ID longo real (até 94), rejeição de 161 e contrato da base; sanitização de CPF/CNPJ/e-mail/números longos na natureza da operação do XML com teste. |
| `8b03cbb` | `politica-de-privacidade.astro`, `termos-de-uso.astro`, `assistente-fiscal.astro` | Alinhamento das políticas ao envio real (6 trechos, histórico, resumo XML, provedor, texto livre); consentimento do XML mais claro; rótulo “Operação: saída”. |
| `0934a89` | `Header.astro`, `index.astro`, `casos-praticos/index.astro`, `reuniao.astro`, `PlanCard.astro`, `EntregaveisPreview.astro`, `scripts/generate-assets.mjs`, `tests/marca-identidade.test.ts`, `public/marca/falcao-wlf-2026-12.webp` | Metadescriptions de 3 páginas encurtadas; logotipo WebP de 3 KB com fallback PNG e geração versionada; alvo de toque e tamanhos de rótulos ajustados. |
| commit deste relatório | `docs/auditoria-integral-wlf.md` | Relatório integral, evidências, pendências e plano de publicação. |

Validação final: `npm run verify` → **EXIT 0**; 205 testes; 152 páginas; 7.194 links; SEO OK.

---

## 24. Pendências, riscos e priorização

### P0 — bloqueia o Assistente em produção (corrigido no código, **pendente de deploy**)

- [ ] Publicar o Worker com `ia-proxy/lib.mjs` atualizado e confirmar com a pergunta que hoje retorna 400 (ID longo do Radar) que a resposta passa a ser 200 com fontes.
- [ ] Rodar `tests/live-assistant-smoke.mjs` no deploy do Worker.

### P1 — decisões de segurança, privacidade e governança

- [ ] Decidir o destino do PR #56 vs. este branch: manter IA pública com hardening ou aprovar a contenção (desativar IA pública, remover upload XML, bloquear PII, desativar logs, Radar via PR). **Não mesclar os dois sem conciliação.**
- [ ] Se a IA pública continuar: exigir `Origin` permitido também em POST (ajustar smoke do CI para enviar cabeçalho), avaliar rate limit durável (KV/Durable Objects/Turnstile) e revisar retenção/logs na Cloudflare.
- [ ] Revisar com o responsável/apoio jurídico LGPD a base legal e o contrato com NVIDIA/Cloudflare para envio de pergunta, histórico, trechos e resumo XML; considerar remover `naturezaOperacao` do payload ou substituí-lo por categoria controlada.
- [ ] Revisar o aviso de privacidade após qualquer mudança de comportamento (ex.: se o upload XML for removido, atualizar política/termos e a UI novamente).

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

**Estado atual:** branch `auditoria-integral-wlf` local, com 4 commits (3 de código + este relatório), `main` intacta em `81c0d71`, sem push, sem merge e sem deploy.

### Passos propostos após aceite formal

1. Revisar este relatório e decidir:
   - aprovar o deploy do Worker com o fix de ID;
   - decidir entre manter a IA pública (com os hardening P1) ou aprovar o PR #56 (contenção);
   - autorizar (ou não) a continuidade do upload de XML com o consentimento atual.
2. Se aprovado manter IA pública:
   - publicar primeiro o Worker (`deploy-worker.yml` ou `wrangler deploy` pelo responsável) e rodar o smoke real;
   - validar em produção a pergunta de regressão (ID longo) e o upload XML com consentimento;
   - só então publicar o site com as correções de privacidade, SEO, imagem e tipografia.
3. Se aprovado o PR #56: conciliar os dois branches (o PR #56 altera handler/lib/wrangler/docs e remove upload XML; o fix de ID precisa ser preservado se a IA permanecer em qualquer forma), rodar `npm run verify` novamente e publicar em etapa única coordenada.
4. Publicação do site: abrir PR ou merge aprovado na `main` conforme fluxo do repositório; acompanhar `deploy.yml` e verificar:
   - `https://wlfsolucoesfiscais.online` (home, assistente, planos, radar, calendário, 404);
   - `sitemap`, `robots.txt`, RSS e `.ics`;
   - layout em 360/390/430 px;
   - CORS do Worker na origem de produção e resposta 200 do Assistente.
5. Rollback: reverter os commits de conteúdo/imagem se necessário; no Worker, voltar à versão anterior pelo histórico do Wrangler/Cloudflare; o fix de ID é isolado e de baixo risco.

### Critérios de aceite

- `npm run verify` verde no commit publicado.
- Pergunta que retornava 400 passa a retornar 200 com resposta validada e fontes; fallback local continua funcionando em falha.
- Nenhum dado pessoal do XML (CNPJ/CPF, nomes, chave, arquivo) sai no payload; consentimento continua obrigatório.
- Política de privacidade e termos descrevem exatamente o que é enviado.
- Nenhuma regressão de preços, escopos, identidade, acessibilidade básica ou SEO.
- Nada é publicado antes do aceite formal do responsável.

---

## Apêndice — Evidências locais da auditoria

Arquivos gerados em `C:\Users\tatit\AppData\Local\Temp\opencode\audit\` (fora do repositório):

- `layout-report.json` — 42 medições de layout (7 larguras × 6 páginas), com overflow, alvos pequenos, textos pequenos, console e requisições.
- `assistant-ui-report.json` — reprodução do HTTP 400 no Assistente e estado do fallback.
- `cdp-assistant.mjs` / `cdp-radar.mjs` / `cdp-xml.mjs` / `cdp-xml2.mjs` / `cdp-a11y.mjs` / `cdp-perf.mjs` — scripts CDP reutilizáveis (em `...\opencode\`).
- `radar-calendar-report.json` — filtros do Radar e calendário, persistência local, tabela de planos.
- `xml-upload-report.json` e `xml-payload-report.json` — consentimento e payload XML capturado.
- `a11y-contrast-report.json` — checagem de acessibilidade/contraste em 7 páginas.
- `perf-report.json` — FCP/LCP/CLS e recursos.
- `verify-final.log` — saída completa do `npm run verify` (205 testes, 152 páginas, links e SEO).
- Capturas: `home-360.png`, `assistente-360.png`, `planos-360.png`, `radar-360.png`, `assistente-form-390.png`, `assistente-resultado-390.png`, `home-menu-390.png` e equivalentes em 1440 px.

Comandos principais reproduzíveis:

```powershell
npm ci
npm run verify
npm run radar:doctor
npm audit --omit=dev
```

Fim do relatório.