# Plano de reativação da IA pública do Assistente Fiscal

- **Data:** 17/12/2026 (atualizado em 18/12/2026 após a plataforma local de análise tributária)
- **Responsável técnico:** Walison Leopoldino Ferreira
- **Status:** PLANO NÃO EXECUTADO — IA externa suspensa por padrão
- **Documentos relacionados:** [`docs/seguranca-assistente-fiscal.md`](seguranca-assistente-fiscal.md), [`docs/roteiro-publicacao.md`](roteiro-publicacao.md), [`ia-proxy/README.md`](../ia-proxy/README.md), [`wrangler.toml`](../wrangler.toml)

> Este documento trata exclusivamente da **IA generativa pública** (modelo NVIDIA), não da
> função de pesquisa pública de fontes. A pesquisa-only é um recurso independente: recebe
> apenas a pergunta atual após autorização específica e não gera resposta por modelo.
> Nenhuma IA generativa foi reativada. A reativação da análise generativa exige **aprovação
> formal do responsável** e o cumprimento integral dos 20 itens abaixo. Até lá, o estado
> padrão do modelo continua bloqueado por `AI_PUBLIC_ENABLED=false`.

## 1. Estado atual (modo protegido)

- **Worker — IA generativa:** `AI_PUBLIC_ENABLED = "false"` em `wrangler.toml`. A rota
  `POST /` responde **503** `ia_temporariamente_desativada` antes de ler o corpo, pesquisar
  contexto ou chamar o modelo. Não há fallback silencioso.
- **Worker — pesquisa-only:** `POST /pesquisar` é separado e controlado por
  `WEB_SEARCH_ENABLED=true`. Aceita apenas `{consulta}` até 400 caracteres, rejeita PII
  reconhecível, tem limitador em memória de 4/min por cliente e 30/min por isolate e
  devolve até quatro fontes HTTPS permitidas sem chamar modelo generativo.
- **Site:** compilado com `PUBLIC_IA_ENABLED=false` e sem `PUBLIC_IA_ENDPOINT`; embute
  apenas `PUBLIC_PESQUISA_ENDPOINT` para `/pesquisar`. A pesquisa é opcional e exige
  autorização não pré-marcada por consulta. A consulta local usa base versionada (122
  entradas no build atual) e a plataforma de análise (14 atividades, diagnóstico guiado,
  Central da Reforma, XML/CSV, cálculos e relatórios). Arquivos permanecem locais e não
  são transmitidos.
- **Origem:** `POST` e `OPTIONS` sem cabeçalho `Origin` ou com origem fora de
  `ALLOWED_ORIGIN` recebem **403** antes de qualquer leitura de corpo.
- **Observabilidade:** bloco `[observability]` do `wrangler.toml` desativado
  (`enabled = false`, logs/traces/issues com `persist = false`). O código do proxy não
  registra payload/PII.
- **O que permanece funcionando:** página do Assistente Fiscal em modo local como
  plataforma de análise (14 atividades em 3 trilhas, diagnóstico guiado, Central da
  Reforma, leitura/validação local de XML com prévia, alertas e limpeza, auditoria local
  de CSV, conferência de NCM/CST/cClassTrib contra tabelas oficiais reais, calculadora e
  comparador reutilizando as funções das ferramentas, riscos com critérios, relatório
  executivo imprimível e workspace por etapas), busca determinística com recusa honesta,
  fontes e trechos, Radar Tributário, calendário, RSS/`.ics`, 14 rotas de ferramentas,
  conteúdo institucional, SEO e preços.

## 2. Os 20 itens obrigatórios antes de reativar

Cada item só pode ser marcado como **Concluído** com evidência anexada ao registro de
aprovação (seção 7). Esses 20 itens são critérios da IA generativa; a pesquisa-only
independente tem seus próprios limites documentados e não equivale à liberação do modelo.
Quando houver dependência externa (Cloudflare/NVIDIA/advocacia), ela é listada como
pendência — não é presumida nem contratada por este plano.

| Nº | Item | Estado atual (17/12/2026) | Critério de aceite / evidência exigida |
|---|---|---|---|
| 1 | **Turnstile server-side** | Pendente. Não há widget, validação server-side nem secret configurado. | Widget em modo gerenciado/invisível quando cabível, token validado no Worker antes de qualquer processamento, secret no Cloudflare (nunca no frontend), tratamento de falha fechado, teste de token inválido/expirado/ausente e acessibilidade revisada. Não habilitar serviço pago sem autorização. |
| 2 | **Rate limit durável/global** | Pendente. Hoje existe apenas `Map` em memória por isolate do Worker. | Mecanismo durável e distribuído (Durable Objects, KV/WAF Rate Limiting ou equivalente aprovado), contabilizando entre isolates/regiões, com janela e chave definidas no servidor. Documentar custo/limitações e provar em teste que o limite não zera a cada isolate. |
| 3 | **Limites por IP e por sessão** | Parcial. `criarLimitador` em memória: padrão 8/min por cliente e 40/min por instância. Sessão não autenticada. | Limites por IP (usando `cf-connecting-ip` como prioridade), por sessão/identificador de conversa e por instância, com valores documentados, resposta 429 com `Retry-After`, sem armazenar PII em claro. |
| 4 | **Quotas diárias e mensais (e teto global)** | Pendente. | Quotas diárias e mensais por IP/sessão e teto global de requisições, com bloqueio automático ao atingir e alerta ao responsável. Definir valores iniciais conservadores em documento aprovado. |
| 5 | **Orçamento de tokens** | Parcial. Existe `AI_MAX_TOKENS = "6000"` por chamada e limite de tokens de entrada/saída no contrato; não há orçamento agregado. | Orçamento máximo de tokens de entrada e saída por requisição, por dia e por mês, com corte fail-closed ao estourar, registro agregado sem conteúdo de conversa e teste de estouro. |
| 6 | **Custos NVIDIA** | Pendente. O endpoint/modelo atuais constam como gratuitos no catálogo no momento da revisão, sem garantia de continuidade; nenhum custo foi contratado ou estimado como fixo. | Confirmar com a NVIDIA termos, disponibilidade, limites e eventual tarifa; documentar custo por milhão de tokens apenas com valores oficiais vigentes, definir teto de gasto e procedimento de desligamento se houver cobrança inesperada. |
| 7 | **Kill switch da IA generativa** | Implementado e testado na rota `POST /`: `AI_PUBLIC_ENABLED = "false"` → 503 antes de corpo/pesquisa de contexto/provedor. A pesquisa-only tem chave distinta `WEB_SEARCH_ENABLED`. | Manter `AI_PUBLIC_ENABLED = "false"` como padrão; documentar quem pode acionar, onde (Cloudflare vars/secrets e/ou workflow), tempo de propagação, teste periódico do bloqueio e registro de incidentes. Reativar apenas por alteração explícita e aprovada. |
| 8 | **Bloqueio PII** | Parcialmente implementado no código: 10 padrões (CPF, CNPJ, e-mail, telefone com DDD, telefone com rótulo, CEP com rótulo/pontuado, chave de acesso/sequência longa, sequência numérica de 10+ dígitos e rótulo CPF/CNPJ) em pergunta, histórico, trechos e alertas. | Manter rejeição HTTP 400 para PII reconhecível; ampliar apenas com testes que cubram falsos positivos e negativos; documentar que nomes próprios, endereços e texto livre sem padrão não são detectáveis por regex. Nunca declarar remoção total de PII. |
| 9 | **Minimização** | Parcial. Contrato aceita apenas campos permitidos; `naturezaOperacao` foi removida do cliente, do Worker e do payload; o XML não é enviado no modo atual. | Revisar o contrato antes de reativar: manter somente pergunta, histórico máximo de 8 mensagens, até 6 trechos públicos (1.600 caracteres cada), limites de tamanho e IDs até 160 caracteres; não reintroduzir texto livre de XML sem aprovação e análise de PII. |
| 10 | **Retenção e descarte** | Pendente quanto a Cloudflare/NVIDIA. O site não persiste perguntas (histórico apenas em memória da aba); a leitura de XML é local e pode ser limpa. | Obter e documentar prazos de retenção/descarte de logs e dados de inferência da Cloudflare e da NVIDIA, ou configurar retenção mínima/zero; definir prazo de descarte e procedimento de exclusão sob solicitação. Sem acesso ao painel, manter como pendência bloqueante. |
| 11 | **Política de logs** | Parcial. `[observability]` desativado no `wrangler.toml` (`enabled = false`, `persist = false`, `redact_query_string = true`); o código não registra payload/PII; logs externos da conta Cloudflare não são auditáveis sem acesso ao painel. | Confirmar no painel Cloudflare que logs/traces/issues estão desativados para o Worker; definir se haverá logs operacionais mínimos (sem PII), quem acessa, retenção e auditoria; documentar que logs de borda da conta só podem ser verificados pelo responsável. |
| 12 | **DPA e governança de fornecedores** | Pendente. Nenhum contrato/DPA foi revisado nesta fase; nenhuma conformidade jurídica é declarada. | Obter/revisar DPA e termos da NVIDIA e da Cloudflare, base legal LGPD, transferência internacional, papéis de controlador/operador e canal de contato; anexar parecer/revisão jurídica ao registro de aprovação. |
| 13 | **Consentimento granular da IA generativa** | Pendente. A função de pesquisa-only tem autorização própria, não pré-marcada e consumida por consulta, enviando apenas `{consulta}`. Isso não autoriza envio ao modelo. | Ao reativar o modelo, exibir consentimento explícito e não pré-marcado separado para pergunta/histórico/trechos ao Worker/NVIDIA. Qualquer documento exigirá autorização própria. Registrar a versão do texto e permitir recusa sem bloquear busca local ou pesquisa-only. |
| 14 | **Pesquisa rastreável da IA generativa** | Parcial. A rota pública `POST /pesquisar` implementa pesquisa-only e retorna fontes HTTPS permitidas, sem IA. | Exibir/registrar fontes externas efetivamente usadas, com URL HTTPS e trecho limitado; separar claramente fonte local WLF, fonte oficial recuperada e resumo de índice; não afirmar pesquisa externa quando ela não ocorreu. |
| 15 | **Validação de fontes** | Parcial. Saída validada por schema e por IDs/URLs enviados; `validacaoHumana: true` obrigatório; HTML/script proibidos. | Manter validação estrita de IDs e URLs HTTPS, rejeitar citações fora do conjunto enviado, tratar páginas bloqueadas/PDF sem inventar conteúdo, revisar modelo/prompt e incluir aviso de que a validação estrutural não certifica interpretação jurídica. |
| 16 | **Timeout** | Implementado no código: `AI_TIMEOUT_MS = "150000"` no `wrangler.toml`, `AbortController` no handler e límites de leitura de busca. | Revisar o valor com base em medições reais após aprovação, garantir aborto e resposta de erro em tempo hábil, testar timeout do provedor e da pesquisa externa sem travar a página. |
| 17 | **Tratamento de erros** | Implementado no código: erros como `ia_temporariamente_desativada`, `origem_nao_permitida`, `limite_excedido`, `payload_invalido` (incluindo erros de PII), `pesquisa_externa_indisponivel`, `falha_provedor`, `tempo_excedido`; mensagens amigáveis na página; fallback local. | Revisar mensagens para não vazar segredo, stack ou payload; manter fallback local; testar todos os códigos HTTP (400/403/405/413/429/500/503) e garantir que o navegador nunca exiba conteúdo não validado. |
| 18 | **Monitoramento e alertas** | Pendente. Observabilidade desativada no Worker; sem painel/alerta configurado. | Definir métricas mínimas (requisições, erros, latência, timeout, 429, tokens, custo estimado, chamadas bloqueadas pelo kill switch) sem conteúdo de conversa; configurar alertas de pico de erro, abuso e orçamento; registrar rotina de revisão. |
| 19 | **Testes reais supervisionados** | Pendente. `tests/live-assistant-smoke.mjs` só roda com `ALLOW_LIVE_NVIDIA_TESTS=true` e não é executado por `npm test` nem pelos workflows atuais. | Após aprovação e com Worker/reativação em ambiente controlado, executar o smoke real com autorização formal, registrar modelo, tokens, latência, fontes e resultado; incluir a pergunta de regressão de ID longo (ex.: “Qual o prazo para informar receitas anteriores no Simples Nacional 2027?”) e confirmar HTTP 200; nunca executar em produção sem autorização. |
| 20 | **Rollback e aprovação formal de liberação** | Pendente. O procedimento de rollback está descrito em `docs/roteiro-publicacao.md`; não houve aprovação formal. | Plano de rollback testado (desligar `AI_PUBLIC_ENABLED=false` e `PUBLIC_IA_ENABLED=false`, reverter deploy do Worker/site), janela de observação, responsável pelo acionamento e **aprovação formal registrada** preenchendo a seção 7. |

## 3. Critérios de liberação explícitos

A reativação só pode ser aprovada se **todos** os critérios abaixo forem verdadeiros e
estiverem documentados no registro de aprovação:

1. **Aprovação formal:** decisão registrada pelo responsável, com escopo, data, janela e
   responsável pelo rollback. Sem registro, permanece desligado.
2. **Segurança e abuso:** itens 1, 2, 3, 4, 5, 7, 16 e 17 concluídos e testados; o kill
   switch continua funcionando e é fail-closed.
3. **Dados e LGPD:** itens 8, 9, 10, 11, 12, 13 e 15 concluídos, com DPA/revisão jurídica
   anexados e consentimento granular publicado antes do primeiro envio.
4. **Rastreabilidade e qualidade:** itens 14, 18 e 19 concluídos, com evidências de
   pesquisa rastreável, monitoramento sem PII e teste real supervisionado.
5. **Rollback:** item 20 concluído, com ensaio de desligamento e reversão documentados.
6. **Qualidade do repositório:** `npm ci`, `npm run check`, `npm run test`, `npm run build`,
   `npm run check:links`, `npm run check:seo`, `npm run verify`, `npm audit --omit=dev` e
   `git diff --check` verdes no commit a ser publicado, sem segredos no diff.
7. **Sem prova social ou promessa:** conteúdo e respostas continuam educativos, com fontes,
   data, limitações e validação humana; nenhuma nova afirmação de conformidade jurídica,
   disponibilidade garantida ou custo zero é feita sem contrato/medição.

Qualquer item não cumprido **veta** a reativação. A ausência de um secret ou de acesso ao
painel Cloudflare não é contornada com valores fictícios: o item permanece pendente e o
sistema permanece em modo protegido.

## 4. O que permanece válido durante a suspensão

- Por padrão, a consulta local não envia dados. Se o usuário marcar a autorização e clicar
  em pesquisar, somente a pergunta atual (até 400 caracteres) é enviada ao Worker e ao
  DuckDuckGo; a rota não envia histórico ou arquivos. A IA generativa não recebe dados,
  e seu endpoint não é embutido na página.
- A consulta local à base WLF, a recusa honesta, as fontes e os trechos continuam
  disponíveis sem cadastro e sem backend, junto com as 14 atividades da plataforma local.
- A leitura de XML de NF-e é local (limite de 1 MB, uma NF-e por vez, rejeição de
  DTD/ENTITY, prévia e alertas estruturais, botões de limpeza) e confere NCM, CST de
  IBS/CBS e cClassTrib contra tabelas oficiais versionadas; não equivale a validação
  fiscal, de assinatura ou de situação na SEFAZ.
- A auditoria de CSV é local (até 1 MB e 2.000 linhas, sem armazenamento nem envio) e usa
  as mesmas tabelas oficiais; nenhum dado de cliente é incluído no repositório.
- O Radar Tributário, o calendário, os feeds RSS/`.ics`, as 14 rotas de ferramentas, o
  conteúdo institucional, o SEO e os preços permanecem funcionando sem depender da IA.
- `docs/seguranca-assistente-fiscal.md` descreve os controles atuais e as limitações
  conhecidas.

## 5. Sequência sugerida quando a aprovação ocorrer

1. **Preparação:** cumprir os 20 itens, revisar contrato/política e rodar `npm run verify`.
2. **Reativação controlada (canário):** manter `PUBLIC_IA_ENABLED=false` no site público;
   habilitar o Worker apenas para janela interna autorizada com Turnstile/quotas ativas e
   executar o smoke real supervisionado (item 19), incluindo a regressão de ID longo.
3. **Piloto público limitado:** publicar o site com consentimento granular apenas após
   DPA/LGPD e monitoramento aprovados; acompanhar custo, tokens, latência, 429 e erros.
4. **Operação pública:** somente com orçamento, alertas, kill switch testado, revisão
   periódica de fontes e rollback disponível. O XML continua fora do envio; qualquer
   retorno do envio de documentos exigirá plano e consentimento próprios.

## 6. Riscos e decisão pendente

- Reativar sem Turnstile/rate limit durável expõe o Worker e o provedor a abuso e custo
  imprevisível.
- Reativar sem DPA/revisão LGPD mantém risco jurídico sobre dados enviados (mesmo com
  minimização e bloqueio de PII reconhecível).
- Nomes próprios, endereços e textos livres sem padrão reconhecível não são detectados
  automaticamente; a minimização do contrato é o principal controle, não uma garantia de
  anonimização.
- O HTTP 400 por ID longo está corrigido no código e coberto por testes, mas só poderá ser
  confirmado em produção após reativação autorizada; enquanto o kill switch estiver
  ativo, o POST retorna 503 antes da validação de IDs.
- **Decisão pendente:** manter a IA externa suspensa por tempo indeterminado (modo
  protegido) ou autorizar a execução faseada deste plano. A primeira opção é o padrão
  seguro até deliberação formal.

## 7. Registro de aprovação

Preencher somente após decisão formal e evidências anexadas:

| Campo | Conteúdo |
|---|---|
| Decisão | Não aprovado (pendente de aprovação formal) |
| Data / responsável | — |
| Itens 1–20 concluídos | 0/20 |
| Evidências anexadas (DPA, jurídico, testes, custos) | — |
| Janela de reativação e rollback | — |
| Assinatura/registro do responsável | — |