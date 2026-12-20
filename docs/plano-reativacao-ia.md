# Registro arquivado: reativação da IA generativa pública

- **Data:** 17/12/2026 (atualizado em 18/12/2026 após a plataforma local de análise tributária)
- **Responsável técnico:** Walison Leopoldino Ferreira
- **Status:** ARQUIVADO — IA generativa retirada do produto público; não há plano ativo de reativação
- **Documentos relacionados:** [`docs/seguranca-assistente-fiscal.md`](seguranca-assistente-fiscal.md), [`docs/roteiro-publicacao.md`](roteiro-publicacao.md), [`ia-proxy/README.md`](../ia-proxy/README.md), [`wrangler.toml`](../wrangler.toml)

> Este documento trata exclusivamente da **IA generativa pública**, separada da pesquisa
> pública de fontes. O provider preparado no Worker é Cloudflare Workers AI (Gemma 4); a
> rota continua bloqueada e ainda não houve inferência real. A pesquisa-only é independente: recebe
> apenas a pergunta atual após autorização específica e não gera resposta por modelo.
 > **Decisão de produto em 18/12/2026:** a IA generativa foi retirada da interface e do cliente público. Este documento fica arquivado como histórico técnico dos controles do Worker legado; não autoriza nem representa um plano ativo de reativação. Qualquer reconsideração exige nova decisão formal, reavaliação integral de segurança, privacidade, custo e implementação.

## 1. Estado atual (modo protegido)

- **Worker — IA generativa:** `AI_PUBLIC_ENABLED = "false"` em `wrangler.toml`. A rota
  `POST /` responde **503** `ia_temporariamente_desativada` antes de ler o corpo ou chamar
  qualquer modelo. O binding Cloudflare Workers AI está preparado para Gemma 4, mas não
  ativa a rota. A geração usa apenas fontes WLF enviadas no pedido; não inicia pesquisa web.
- **Worker — pesquisa-only:** `POST /pesquisar` é separado e controlado por
  `WEB_SEARCH_ENABLED=true`. Aceita apenas `{consulta}` até 400 caracteres, rejeita PII
  reconhecível e devolve até quatro fontes HTTPS permitidas sem chamar IA. O PR de
  preparação inclui Durable Object SQLite com rate limit de 4/min por cliente e 30/min
  global para pesquisa e 8/min por cliente e 40/min global para a rota legada. O deploy e o
  smoke real de 18/12/2026 confirmaram a pesquisa externa e o bloqueio da rota generativa.
- **Site:** a interface pública não inclui endpoint, consentimento, histórico ou chamadas generativas. Embute apenas `PUBLIC_PESQUISA_ENDPOINT` para `/pesquisar`. A pesquisa externa é opcional e exige autorização não pré-marcada por consulta. A busca local usa base versionada; atividades, XML/CSV, cálculos e relatórios permanecem no navegador.
- **Origem:** `POST` e `OPTIONS` sem cabeçalho `Origin` ou com origem fora de
  `ALLOWED_ORIGIN` recebem **403** antes de qualquer leitura de corpo.
- **Observabilidade:** bloco `[observability]` do `wrangler.toml` desativado
  (`enabled = false`, logs/traces/issues com `persist = false`). O código do proxy não
  registra payload/PII.
- **O que permanece funcionando:** página Pesquisa Tributária em modo local como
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

| Nº | Item | Estado atual (18/12/2026) | Critério de aceite / evidência exigida |
|---|---|---|---|
| 1 | **Turnstile server-side** | Pendente. Não há widget, validação server-side nem secret configurado. | Widget em modo gerenciado/invisível quando cabível, token validado no Worker antes de qualquer processamento, secret no Cloudflare (nunca no frontend), tratamento de falha fechado, teste de token inválido/expirado/ausente e acessibilidade revisada. Não habilitar serviço pago sem autorização. |
| 2 | **Rate limit durável/global** | Implementado e implantado com Durable Object SQLite, RPC nativo `consume()` e limpeza por alarm. Smoke real aprovado em 18/12/2026: pesquisa externa respondeu com fontes HTTPS permitidas; Worker bloqueou a rota generativa sem chamar o modelo; monitoramento pós-deploy aprovado. | Manter teste periódico de limite por cliente e global, limpeza via alarm, falha fechada e revisão de custo/limites. A prova atual valida o caminho publicado, mas quotas diárias/mensais e Turnstile permanecem pendentes. |
| 3 | **Limites por IP e por sessão** | Parcial. O identificador derivado do IP de origem é convertido em SHA-256; o Durable Object mantém contagem de pesquisa (4/min por cliente e 30/min global) e geração (8/min por cliente e 40/min global), sem persistir IP em claro. Não há identidade de sessão autenticada. | Manter limites por cliente e global, avaliar quota de sessão sem criar identificador persistente de visitante e conservar resposta 429 com `Retry-After`. |
| 4 | **Quotas diárias e mensais (e teto global)** | Pendente. | Quotas diárias e mensais por IP/sessão e teto global de requisições, com bloqueio automático ao atingir e alerta ao responsável. Definir valores iniciais conservadores em documento aprovado. |
| 5 | **Orçamento de tokens** | Parcial. Existe `AI_MAX_TOKENS = "6000"` por chamada e limite de tokens de entrada/saída no contrato; não há orçamento agregado. | Orçamento máximo de tokens de entrada e saída por requisição, por dia e por mês, com corte fail-closed ao estourar, registro agregado sem conteúdo de conversa e teste de estouro. |
| 6 | **Custos e termos do provider** | Cloudflare Workers AI/Gemma 4 está configurado no PR de preparação, mas não houve inferência real, medição de consumo nem validação da cobrança da conta. O modelo possui preço publicado por token; isso não é teto de gasto. | Confirmar termos/contrato, preço vigente no painel, limites e orçamento; medir uma amostra supervisionada, definir teto de uso e procedimento de desligamento. Não considerar preço público ou quota gratuita como garantia de custo zero. |
| 7 | **Kill switch da IA generativa** | Implementado e testado na rota `POST /`: `AI_PUBLIC_ENABLED = "false"` → 503 antes de corpo/pesquisa de contexto/provedor. A pesquisa-only tem chave distinta `WEB_SEARCH_ENABLED`. | Manter `AI_PUBLIC_ENABLED = "false"` como padrão; documentar quem pode acionar, onde (Cloudflare vars/secrets e/ou workflow), tempo de propagação, teste periódico do bloqueio e registro de incidentes. Reativar apenas por alteração explícita e aprovada. |
| 8 | **Bloqueio PII** | Parcialmente implementado no código: 10 padrões (CPF, CNPJ, e-mail, telefone com DDD, telefone com rótulo, CEP com rótulo/pontuado, chave de acesso/sequência longa, sequência numérica de 10+ dígitos e rótulo CPF/CNPJ) em pergunta, histórico, trechos e alertas. | Manter rejeição HTTP 400 para PII reconhecível; ampliar apenas com testes que cubram falsos positivos e negativos; documentar que nomes próprios, endereços e texto livre sem padrão não são detectáveis por regex. Nunca declarar remoção total de PII. |
| 9 | **Minimização** | Parcial. Contrato aceita apenas campos permitidos; `naturezaOperacao` foi removida do cliente, do Worker e do payload; o XML não é enviado no modo atual. | Revisar o contrato antes de reativar: manter somente pergunta, histórico máximo de 8 mensagens, até 6 trechos públicos (1.600 caracteres cada), limites de tamanho e IDs até 160 caracteres; não reintroduzir texto livre de XML sem aprovação e análise de PII. |
| 10 | **Retenção e descarte** | Pendente quanto a Cloudflare/NVIDIA. O site não persiste perguntas (histórico apenas em memória da aba); a leitura de XML é local e pode ser limpa. | Obter e documentar prazos de retenção/descarte de logs e dados de inferência da Cloudflare e da NVIDIA, ou configurar retenção mínima/zero; definir prazo de descarte e procedimento de exclusão sob solicitação. Sem acesso ao painel, manter como pendência bloqueante. |
| 11 | **Política de logs** | Parcial. `[observability]` desativado no `wrangler.toml` (`enabled = false`, `persist = false`, `redact_query_string = true`); o código não registra payload/PII; logs externos da conta Cloudflare não são auditáveis sem acesso ao painel. | Confirmar no painel Cloudflare que logs/traces/issues estão desativados para o Worker; definir se haverá logs operacionais mínimos (sem PII), quem acessa, retenção e auditoria; documentar que logs de borda da conta só podem ser verificados pelo responsável. |
| 12 | **DPA e governança de fornecedores** | Pendente. Nenhum contrato/DPA foi revisado nesta fase; nenhuma conformidade jurídica é declarada. | Obter/revisar DPA e termos da NVIDIA e da Cloudflare, base legal LGPD, transferência internacional, papéis de controlador/operador e canal de contato; anexar parecer/revisão jurídica ao registro de aprovação. |
| 13 | **Consentimento granular da IA generativa** | Retirado da interface pública junto com o fluxo generativo. Não existe checkbox, cliente de modelo ou chamada generativa no produto atual. | Qualquer reintrodução exige nova decisão formal e implementação integralmente revisada; este registro não autoriza ativação. |
| 14 | **Pesquisa rastreável da IA generativa** | Parcial. A rota generativa não inicia pesquisa externa nem reutiliza histórico/documento para pesquisar. `POST /pesquisar` continua separado e com checkbox próprio. | Manter a separação; eventual envio de fontes externas ao modelo dependerá de nova autorização específica e envio apenas de resultados já obtidos por pesquisa consentida. |
| 15 | **Validação de fontes** | Parcial. Saída validada por schema e por IDs/URLs enviados; `validacaoHumana: true` obrigatório; HTML/script proibidos. | Manter validação estrita de IDs e URLs HTTPS, rejeitar citações fora do conjunto enviado, tratar páginas bloqueadas/PDF sem inventar conteúdo, revisar modelo/prompt e incluir aviso de que a validação estrutural não certifica interpretação jurídica. |
| 16 | **Timeout** | Parcial. O caminho legado NVIDIA possui `AbortController`; a chamada pelo binding Workers AI ainda precisa de estratégia de timeout validada, pois não foi demonstrado que a inferência possa ser cancelada pelo mesmo sinal. | Definir timeout mensurável para o binding, testar comportamento do navegador/Worker, e não declarar cancelamento da inferência se a plataforma não confirmar cancelamento efetivo. |
| 17 | **Tratamento de erros** | Implementado no código: além dos erros de validação e provedor, falhas do Durable Object retornam categorias técnicas sanitizadas (binding ausente, RPC, resposta inválida ou SQLite), sem mensagem interna, stack, IP ou payload. O smoke real confirma o caminho operacional atual. | Manter mensagens sem segredos, stack ou payload; testar códigos HTTP (400/403/405/413/429/500/503), preservar fallback local e não exibir conteúdo não validado. |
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
  conhecidas. O smoke real do Worker e o monitoramento do deploy de 18/12/2026 foram
  aprovados; isso não libera a IA generativa.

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
- **Decisão vigente:** a IA generativa não faz parte do produto público. A rota legada permanece bloqueada por `AI_PUBLIC_ENABLED=false`; a interface e o cliente não oferecem caminho de ativação. Este documento é referência histórica e não substitui uma nova aprovação de produto.

## 7. Registro de aprovação

Preencher somente após decisão formal e evidências anexadas:

| Campo | Conteúdo |
|---|---|
| Decisão | Escopo mínimo de dados autorizado pelo responsável em 19/12/2026; liberação pública ainda não aprovada. |
| Data / responsável | 19/12/2026 — autorização explícita do responsável para enviar somente a pergunta atual e trechos públicos selecionados da base WLF ao Cloudflare Workers AI, com aviso e consentimento explícito por geração. |
| Itens 1–20 concluídos | 0/20 — autorização de escopo não substitui evidências técnicas, contratuais ou jurídicas. |
| Evidências anexadas (DPA, jurídico, testes, custos) | Autorização do usuário registrada nesta conversa; DPA, revisão jurídica, Turnstile, quotas, teto de custos, logs e teste real ainda pendentes. |
| Janela de reativação e rollback | Não definida; `AI_PUBLIC_ENABLED=false` e `PUBLIC_IA_ENABLED=false` permanecem obrigatórios até aprovação de todos os gates. |
| Assinatura/registro do responsável | Autorização expressa registrada em conversa ChatGPT em 19/12/2026; não representa assinatura de DPA nem parecer jurídico. |

## Aditivo de escopo — PR #118 (20/12/2026)

A autorização registrada em 19/12/2026 é uma autorização limitada de escopo de dados: permite considerar, em uma futura geração controlada, somente a pergunta atual e até seis trechos públicos selecionados da base WLF, com aviso e consentimento explícito por geração. Ela não altera a decisão de manter a IA generativa desligada em produção e não substitui nenhum dos 20 itens obrigatórios.

A PR #118 contém uma interface experimental que só aparece quando o build recebe `PUBLIC_IA_ENABLED=true` e um endpoint HTTPS válido; o Worker continua exigindo `AI_PUBLIC_ENABLED=true`. Ambos devem permanecer falsos/ausentes até que todos os critérios de segurança, dados/LGPD, custos, qualidade, monitoramento e rollback sejam demonstrados e registrados. O estado da PR é preparação em revisão, não piloto público autorizado.
