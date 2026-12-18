# Segurança e privacidade do Assistente Fiscal — modo protegido

- **Data:** 18/12/2026 (atualizado após a missão da plataforma local de análise tributária)
- **Responsável técnico:** Walison Leopoldino Ferreira
- **Status:** documento técnico do estado publicado em 18/12/2026 (site e Worker implantados; smoke test pós-deploy aprovado; IA externa suspensa)
- **Documentos relacionados:** [`docs/plano-reativacao-ia.md`](plano-reativacao-ia.md), [`docs/roteiro-publicacao.md`](roteiro-publicacao.md), [`docs/assistente-fiscal.md`](assistente-fiscal.md)

Este documento registra os controles efetivamente implementados no repositório e as
lacunas conhecidas. Não declara conformidade jurídica, anonimização total, segurança
absoluta nem disponibilidade de serviços externos.

## 1. Resumo de controles e lacunas

| Risco / requisito | Controle atual | Estado | Pendência / limite |
|---|---|---|---|
| Publicação com pesquisa pública separada | `POST /pesquisar` é independente, exige checkbox não pré-marcado e envia somente a pergunta atual (até 400 caracteres); `POST /` permanece bloqueado por `AI_PUBLIC_ENABLED=false` | Implementado; smoke de pesquisa externa real incluído no deploy | Retenção de DuckDuckGo/sites de destino não auditada; IA generativa continua suspensa |
| Abuso por origem arbitrária | `Origin` obrigatória em POST/OPTIONS; allowlist `ALLOWED_ORIGIN`; 403 sem Origin permitida | Implementado e testado (fail-closed) | `Origin`/CORS não é autenticação nem rate limit |
| Dados pessoais em texto livre | 10 padrões de PII rejeitados no Worker em pergunta, histórico, trechos e alertas; erro 400 específico | Implementado e testado | Regex não detecta nomes/endereços/texto livre sem padrão; não declarar remoção total |
| Campo livre `naturezaOperacao` do XML | Removido do tipo do cliente, do resumo, do schema do Worker e do payload; defesa em profundidade no cliente | Implementado e testado | XML não é enviado no modo atual |
| XML de NF-e enviado a terceiros | Leitura exclusivamente local no navegador, sem consentimento/envio; limpeza manual | Implementado e testado | Não substitui validação fiscal/assinatura/SEFAZ |
| Logs com payload/PII | `[observability]` desativado no `wrangler.toml`; código sem `console.log` de payload | Configurado no repositório | Logs de borda da conta Cloudflare não são auditáveis sem acesso ao painel |
| Abuso / força bruta / custo | Rate limit com Durable Object SQLite: pesquisa 4/min por cliente + 30/min global; geração 8/min por cliente + 40/min global; contador guarda rota/janela/quantidade; chave do cliente usa SHA-256 | Binding implantado; primeira verificação real falhou com HTTP 503 e o PR de correção migra para RPC nativo | Turnstile, quotas diárias/mensais, teto global de tokens/custo, smoke positivo e monitoramento continuam pendentes |
| Rate limit durável | Classe SQLite e binding `WLF_RATE_LIMITER`; RPC nativo `consume()` e alarm de limpeza preparados; configuração exige binding e falha fechada quando ausente/indisponível | Implantado inicialmente, mas a pesquisa pública retornou 503; novo RPC aguarda CI, publicação e smoke | Testes SQL e mock RPC não substituem prova no Cloudflare entre isolates; nenhuma liberação pública da IA |
| Retenção/DPA/LGPD | Não auditados | Pendente | Depende de Cloudflare/NVIDIA e revisão jurídica |
| Pesquisa externa e fontes | Rota `POST /pesquisar` consulta DuckDuckGo e fontes HTTPS allowlisted; valida domínio no retorno, limita 4 resultados e distingue texto da página de título/resumo do índice | Implementado no modo pesquisa-only | Dependência de disponibilidade do índice/páginas, datas de publicação podem não estar disponíveis, retenção do terceiro não auditada |

## 2. Arquitetura no modo protegido

- **Site estático (GitHub Pages):** a página `/ferramentas/assistente-fiscal` recebe a base
  versionada (122 entradas no build atual, cada uma com fonte, data, tipo e link) e roda a
  plataforma local (14 atividades, 16 módulos puros, workspace por etapas e consulta
  determinística) no navegador. O formulário não usa `localStorage`/`sessionStorage` nem
  cookies; o estado do workspace e o histórico ficam apenas na memória da aba e são
  apagados por “Limpar” ou ao recarregar a página.
- **Tabelas oficiais reais:** a conferência de NCM, CST de IBS/CBS e cClassTrib usa duas
  tabelas públicas oficiais versionadas em `src/data/tabelas/` (Siscomex: 10.516 NCMs;
  IT 2025.002 v1.71: 18 CST e 173 cClassTrib com vínculo de CST). São dados públicos, sem
  PII de terceiros, consultados apenas localmente; a existência do código não confirma a
  classificação correta do produto.
- **Leitura local de XML:** o arquivo (até 1 MB, uma NF-e por análise) é lido com
  `fast-xml-parser` no navegador; DTD/ENTITY são rejeitados, o XML precisa ser bem-formado
  e do modelo 55. A prévia mostra totais e grupos agregados e alertas estruturais, e a
  análise da atividade confere NCM, CST de IBS/CBS e cClassTrib contra as tabelas oficiais;
  o arquivo e o resumo nunca são enviados enquanto a IA externa estiver suspensa. Botões
  “Limpar leitura do XML” e “Limpar” apagam a leitura da tela e o estado em memória.
- **Auditoria local de CSV:** um arquivo por vez (até 1 MB e 2.000 linhas), lido no
  navegador, sem armazenamento nem envio. Colunas não reconhecidas e possíveis dados
  pessoais são ignorados e não aparecem no resultado; NCM e cClassTrib são conferidos
  contra as mesmas tabelas oficiais, além de formato, duplicidade e CST/CSOSN simultâneos.
- **Worker Cloudflare (duas rotas independentes):** origem `Origin` é validada antes de
  qualquer corpo; `OPTIONS` permitido responde 204. `POST /pesquisar` aceita apenas
  `{consulta}` (até 400 caracteres), recusa PII reconhecível, usa pesquisa externa e
  devolve até quatro resultados HTTPS da allowlist sem chamar IA. `POST /` é a rota
  generativa e continua respondendo 503 quando `AI_PUBLIC_ENABLED=false`, antes de ler
  corpo, chamar Workers AI ou qualquer provedor. A rota generativa recebe somente fontes
  locais WLF; ela não chama pesquisa externa nem usa histórico/documento para formar
  consultas de busca. O binding Cloudflare Workers AI está preparado para Gemma 4, sem
  chave NVIDIA no frontend.
- **Fluxo generativo futuro (somente após reativação aprovada):** a interface preparada
  mostra checkbox específico e não pré-marcado para cada chamada, com a descrição da
  pergunta atual, até 8 mensagens da sessão e até 6 trechos públicos WLF. O aceite é
  consumido ao iniciar a chamada e é invalidado ao editar a pergunta; uma nova tentativa
  exige nova marcação. XML, CSV, SPED e conteúdos de arquivos não são transmitidos. O
  aceite é um controle de interface, ainda sem registro auditável/versionamento jurídico.
  A rota generativa segue bloqueada; a pesquisa pública continua separada, sem modelo.

## 3. Kill switch server-side (fail-closed)

Implementação em `ia-proxy/handler.mjs`:

```js
if (String(env.AI_PUBLIC_ENABLED ?? 'false').toLowerCase() !== 'true') {
  return responder(503, {
    erro: 'ia_temporariamente_desativada',
    mensagem: 'A análise externa assistida está temporariamente suspensa. A consulta local à base WLF continua disponível.',
  }, cors.headers);
}
```

- A verificação da rota generativa ocorre **depois** de validar origem/método e **antes**
  de ler o corpo, aplicar limite, pesquisar contexto ou chamar o modelo. A rota separada
  `/pesquisar` usa `WEB_SEARCH_ENABLED` e seu próprio limitador.
- Valores ausentes, `"false"`, `"0"`, `"FALSE"`, espaços ou qualquer outro valor diferente
  de `"true"` (case-insensitive) mantêm o bloqueio. Não há fallback silencioso para outro
  provedor.
- `wrangler.toml` fixa `AI_PUBLIC_ENABLED = "false"` e `WEB_SEARCH_ENABLED = "true"`.
  O site é compilado com `PUBLIC_IA_ENABLED=false` e sem `PUBLIC_IA_ENDPOINT`, mas inclui
  somente `PUBLIC_PESQUISA_ENDPOINT` para a rota `/pesquisar`. A pesquisa externa exige
  checkbox não pré-marcado e autorização por consulta.
- Evidência local: POST direto ao handler real com `AI_PUBLIC_ENABLED="false"`,
  `WEB_SEARCH_ENABLED="true"` e `fetchImpl` sentinela retornou 503
  `ia_temporariamente_desativada`, sem eco de sentinela e com **0 chamadas ao provedor**;
  POST sem `Origin` retornou 403; `GET` 405; `OPTIONS` com origem permitida 204.

## 4. Origem e CORS (fail-closed, sem confundir com autenticação)

- `ALLOWED_ORIGIN` aceita uma ou mais origens separadas por vírgula (padrão
  `https://wlfsolucoesfiscais.online`).
- `POST` e `OPTIONS` exigem cabeçalho `Origin` presente e permitido; ausência de `Origin`
  ou origem estranha recebe **403** `{ "erro": "origem_nao_permitida" }` antes de ler o
  corpo. Se `ALLOWED_ORIGIN` estiver vazio, só é aceita a mesma origem da URL do Worker
  (útil em desenvolvimento local); qualquer outro caso é bloqueado.
- Respostas permitidas incluem `Access-Control-Allow-Origin` apenas para a origem
  autorizada e `Vary: Origin`; preflight permitido responde 204 com métodos
  `POST, OPTIONS` e cabeçalho `content-type`.
- **Limite:** `Origin` é um cabeçalho controlado pelo cliente fora de navegadores e não
  autentica usuários. CORS/Origin reduz abuso casual por páginas de terceiros, mas não
  substitui Turnstile, rate limit durável, quotas ou autenticação.

## 5. Contrato e minimização de dados

Limites atuais em `ia-proxy/lib.mjs` (contrato) e `src/lib/assistente-fiscal.ts`
(cliente):

| Campo | Limite no contrato | Observação |
|---|---|---|
| `pergunta` | 1.200 caracteres | Sanitizada (controles removidos, espaços compactados); PII reconhecível rejeitada |
| `trechos` | 8 no Worker / 6 pelo cliente | ID `^[a-z0-9][a-z0-9_-]{1,159}$` (até 160); título 160, texto 1.600, `fonteNome` 120; `fonteUrl` HTTPS; `tipo` e `data` validados; PII rejeitada em título/texto/fonteNome |
| `historico` | 8 mensagens | Papéis apenas `user`/`assistant`; conteúdo 1.600 caracteres; PII rejeitada |
| `documento` (XML) | Não enviado no modo atual | Contrato ainda prevê schema NFE_XML mínimo, sem `naturezaOperacao`; `montarPayloadIA` nem inclui documento e remove `naturezaOperacao` legada por defesa |
| Corpo HTTP | 48.000 bytes | `content-length` ou leitura acima disso → 413 |
| `locale` / `schemaVersao` | `pt-BR` / `1` | Valores exatos |
| Saída | resposta até 4.200 caracteres, até 8 fontes | Validada estruturalmente e por IDs/URLs enviados; `validacaoHumana: true` obrigatório |

**Controles de PII no Worker (`contemDadoPessoal`):** padrões para CPF e CNPJ (com ou sem
pontuação/espaços), e-mail, telefone com DDD, telefone com rótulo, CEP com rótulo ou
hífen, chave de acesso/sequência de 44 dígitos, sequência numérica de 10+ dígitos e rótulo
explícito `CPF`/`CNPJ` seguido de dígitos. A rejeição retorna HTTP 400 com detalhe
`pergunta_com_dado_pessoal`, `historico_com_dado_pessoal`, `trecho_com_dado_pessoal` ou
`documento_nfe_invalido` (alertas). O cliente exibe mensagem específica orientando a
remover os dados.

**Limitações:** a detecção é baseada em padrões e não é um classificador de PII. Nomes
próprios, endereços, dados de saúde, números sem formato reconhecível ou dados em texto
livre podem passar; também pode haver falso positivo em números longos legítimos (ex.:
identificador de norma). Por isso a minimização do contrato (não pedir campos livres,
não enviar XML, avisos na interface) continua essencial. **Não há promessa de remoção
total de PII nem de anonimização.**

**Remoção de `naturezaOperacao`:** o campo de texto livre do XML era o principal vetor de
PII no resumo. Foi removido de `DocumentoNFeIA` e de `extrairResumoNFe`
(`src/lib/nfe-xml.ts`), de `montarPayloadIA` (que também apaga o campo legado, se
presente) e de `CAMPOS_DOCUMENTO_NFE` em `ia-proxy/lib.mjs`. A função
`sanitizarNaturezaOperacao` foi removida; a proteção passou a ser a eliminação do campo.

## 6. XML de NF-e: leitura local sem envio

- O arquivo original nunca é transmitido nem armazenado no servidor; a leitura ocorre no
  navegador (limite de 1 MB, um arquivo por análise, rejeição de DTD/ENTITY, XML
  bem-formado, modelo 55).
- A prévia local mostra: modelo, emissão, tipo de operação (entrada/saída/indefinida), UF
  de origem/destino, quantidade de itens, grupos tributários e valor da NF-e, além de
  alertas estruturais. Não exibe CNPJ/CPF, nomes, endereços, chave de acesso nem o XML.
- Não existe checkbox de consentimento de envio de XML, autorização ou promessa de
  tratamento por Cloudflare/NVIDIA na página; a seção explica que a leitura é local e
  oferece “Limpar leitura do XML” e “Limpar” (que também restauram o formulário).
- O leitor é estrutural: não valida assinatura digital, protocolo de autorização, schema
  oficial completo nem status da NF-e na SEFAZ, e não equivale a validação fiscal.
- A análise confere NCM, CST de IBS/CBS e cClassTrib contra as tabelas oficiais reais
  (existência e vínculo CST × cClassTrib), além de formatos e campos ausentes; divergências
  viram achados com fonte e versão da tabela, sem concluir o enquadramento correto.
- Teste funcional local com `tests/fixtures/nfe-tecnica-55.xml` (massa técnica com códigos
  oficiais `10063021` e `000001`/`000`) e variante com CPF, CNPJ, e-mail e número de pedido
  sintéticos em texto livre: prévia exibida corretamente, PII não exibida nos campos da
  prévia/alertas e **0 requisições de rede**; limpeza por botão específico e pelo botão
  global “Limpar” confirmada.

## 7. Logs e observabilidade

- `wrangler.toml`: `[observability]` com `enabled = false` e
  `redact_query_string = true`; `[observability.logs]` com `enabled = false`,
  `invocation_logs = false` e `persist = false`; `[observability.traces]` e
  `[observability.issues]` com `enabled/persist = false`.
- O código de `ia-proxy/` não contém chamadas de `console.log/error/warn/info` que
  registrem payload, pergunta ou PII; erros retornados ao cliente são genéricos e não
  incluem a chave.
- **Limitação importante:** logs de borda/analytics da conta Cloudflare não são
  auditáveis sem acesso ao painel do responsável. A configuração do repositório reduz a
  coleta no Worker, mas não permite afirmar que a conta não gera registros externos
  (faturamento, segurança ou borda). Confirmar no painel e revisar DPA/política de
  retenção antes de reativar.

## 8. Rate limit, Turnstile e abuso

- **Atual:** `criarLimitador` em `ia-proxy/lib.mjs` usa `Map` em memória por isolate
  (padrão 8 requisições/minuto por cliente — priorizando `cf-connecting-ip` — e 40/minuto
  por instância). Funciona contra rajadas simples, mas **não é durável nem global**: reinícios
  de isolate, múltiplas instâncias/regiões ou requisições distribuídas contornam o limite.
  Não apresentar esse mecanismo como proteção durável.
- **Especificação para reativação (não implementada):**
  - Turnstile server-side validado no Worker antes de qualquer leitura de payload ou
    chamada ao provedor, com secret no Cloudflare e falha fechada.
  - Rate limit durável/global por IP, sessão e instância (ex.: Durable Objects, KV ou WAF
    Rate Limiting da Cloudflare — decisão e custo dependem de autorização do responsável).
  - Quotas diárias e mensais, teto global, orçamento de tokens de entrada/saída e corte
    automático ao exceder.
  - Alertas de pico de uso, 429 e custo; kill switch operacional com procedimento e
    responsável definidos.
  - Nenhuma credencial, ID de conta, valor de tarifa ou serviço pago foi criado/inventado
    nesta fase. O passo a passo está em [`docs/plano-reativacao-ia.md`](plano-reativacao-ia.md).

## 9. Governança Cloudflare Workers AI e fornecedores (pendências externas)

| Item | Situação atual | Necessário antes de reativar |
|---|---|---|
| Modelo | `@cf/google/gemma-4-26b-a4b-it` configurado no binding `AI` do PR de preparação; IA pública continua bloqueada | Confirmar disponibilidade, limites, qualidade fiscal e termos/licença |
| Endpoint | Binding interno `env.AI.run()`; sem URL externa e sem chave NVIDIA | Validar comportamento, disponibilidade e limites na conta |
| Autenticação | Binding Cloudflare Workers AI; caminho NVIDIA legado exige confirmação explícita de assinatura de produção | Confirmar permissões mínimas e impedir uso de chave de avaliação em produção |
| Dados que seriam enviados | Pergunta sanitizada, até 8 mensagens de histórico e até 6 trechos públicos locais; nenhum XML/CSV/SPED; a geração não inicia pesquisa externa | Checkbox por chamada preparado na interface; falta revisão LGPD, registro/versionamento do aceite e validação antes do primeiro envio |
| Tokens / timeout | `AI_MAX_TOKENS = "6000"`; `AI.run()` ainda não tem timeout/cancelamento validado; corpo limitado a 48.000 bytes | Medir uso e latência; definir timeout, orçamentos por chamada/dia/mês e comportamento de cancelamento |
| Custos | Modelo possui preço público por token; nenhum consumo real foi medido nem teto configurado | Confirmar preço no painel, definir teto e alertas; não prometer custo zero |
| Retenção / logs | Cloudflare documenta zero data retention para inferência padrão não stateful e não uso de conteúdo para treinamento, com exceções e metadados operacionais; configuração local desativa observabilidade | Revisar contrato/DPA, exceções, logs externos da conta e retenção; confirmar no painel |
| DPA / LGPD | Não revisado; nenhuma conformidade jurídica declarada. A interface já contém consentimento específico por chamada, mas sem trilha auditável versionada | Revisão jurídica de base legal, texto/registro do consentimento e transferência internacional |
| Pesquisa externa | DuckDuckGo HTML + allowlist de domínios HTTPS (`ia-proxy/search.mjs`) | Revisar rastreabilidade, avisos de bloqueio e conformidade |

## 10. Riscos residuais e limitações conhecidas

- Sem acesso ao painel Cloudflare/DNS/Workers, não é possível auditar logs externos,
  alterar WAF/Turnstile nem verificar se a configuração publicada corresponde ao
  repositório até o deploy autorizado.
- O Durable Object SQLite foi implantado, mas a primeira execução de smoke em produção
  recebeu HTTP 503 na pesquisa externa. O código está sendo corrigido para usar RPC nativo
  e terá de passar por novo smoke antes de considerar o limitador operacional. Mesmo após
  isso, Turnstile, quotas diárias/mensais, orçamento agregado e alertas continuam necessários.
- O bloqueio de PII é heurístico e cobre formatos reconhecíveis; não cobre nomes,
  endereços ou texto livre sem padrão. A minimização do contrato é parte do controle.
- A validação estrutural da saída reduz respostas inventadas, mas não certifica correção
  jurídica nem substitui validação humana.
- O Worker continua com `workers_dev = true` e endpoint público em `workers.dev`.
  `POST /` segue em 503 sem chamar modelo enquanto `AI_PUBLIC_ENABLED=false`.
  `POST /pesquisar` faz chamadas externas ao índice e às páginas permitidas quando
  `WEB_SEARCH_ENABLED=true`; o rate limit durável está em preparação e ainda precisa de
  prova de deploy/funcionamento na conta.
- O segredo do Radar (`RADAR_PR_TOKEN`) não está configurado neste ambiente; sem ele o
  workflow do Radar não publica PRs (apenas aviso), e nenhum push direto em `main` ocorre.
- A regressão de ID longo pertence ao contrato generativo e só poderá ser confirmada
  contra NVIDIA após reativação autorizada; isso não afeta o endpoint independente de
  pesquisa-only.

## 11. Evidências de verificação (locais, sem push)

- `npm run verify` → EXIT 0: check, **230 testes** (230 pass, 0 fail), build (152
  páginas), 7.194 links e SEO (149 indexáveis, 3 noindex).
- `npm audit --omit=dev` → 0 vulnerabilidades; `git diff --check` sem erros.
- `tests/ia-proxy.test.ts`: contrato (IDs até 160, rejeição acima, PII em pergunta,
  histórico, trechos e alertas, `naturezaOperacao` rejeitada, payload real da base),
  handler (503 com `AI_PUBLIC_ENABLED` ausente/false/arbitrário antes do provedor e antes
  de corpo grande, 403 sem Origin, 204 OPTIONS, 405 GET, 429 em memória quando habilitado).
- `tests/assistente-fiscal.test.ts`: base sem casos fictícios e sem IDs
  duplicados/inválidos (122 entradas no build, IDs ASCII), resumo XML sem
  `naturezaOperacao`, defesa contra campo legado, busca/recusa, validação de saída e
  payload.
- `tests/assistente-plataforma.test.ts`: 20/20 cenários puros, incluindo bloqueio de PII
  sem eco, validação oficial de NCM/CST/cClassTrib (códigos oficiais reais e vínculo
  CST × cClassTrib), CSV local, relatório sem PII e limpeza do workspace.
- `tests/worker-privacy-smoke.mjs`: smoke sem provedor (página pública com modo protegido e
  XML local sem consentimento/endpoint; OPTIONS 204, GET 405, POST 503 sem eco de sentinela).
  Executado localmente contra o build + handler real do Worker: aprovado, com 0 chamadas ao
  provedor.
- `tests/live-assistant-smoke.mjs`: bloqueado por `ALLOW_LIVE_NVIDIA_TESTS=true`; não
  executado.
- Teste funcional local com Edge headless/CDP (`funcional-modo-protegido-report.json` em
  `C:/Users/tatit/AppData/Local/Temp/opencode/audit/`): 13/13 critérios aprovados, 49
  combinações de layout (360–1440 px) sem overflow, 695 requisições locais e **0 hosts
  externos**, Worker local bloqueando 503 sem chamar provedor, XML local com variante
  técnica de PII sintética sem exposição e com 0 requisições.
- Build inspecionado: “Modo protegido temporário” e “Análise local de XML de NF-e”
  presentes; ausentes `data-assistente-xml-autorizacao`, `data-assistente-xml-consentimento`,
  “Autorizo o envio”, “Cloudflare/NVIDIA” e o host do Worker.

## 12. Referências

- [`docs/plano-reativacao-ia.md`](plano-reativacao-ia.md) — 20 itens e critérios de liberação.
- [`docs/roteiro-publicacao.md`](roteiro-publicacao.md) — publicação e rollback após aprovação.
- [`docs/assistente-fiscal.md`](assistente-fiscal.md) — arquitetura e contrato do Assistente.
- [`docs/auditoria-integral-wlf.md`](auditoria-integral-wlf.md) — auditoria e conciliação com o PR #56.
- [`ia-proxy/README.md`](../ia-proxy/README.md) — Worker, modelo, testes e limites.
- [`politica-de-privacidade`](../src/pages/politica-de-privacidade.astro) e
  [`termos-de-uso`](../src/pages/termos-de-uso.astro) — textos públicos atuais.

## 13. Atualizações da missão WLF Intelligence 2.0 (18/12/2026, local)

- **IA externa permanece desligada:** `AI_PUBLIC_ENABLED="false"` no Worker e
  `PUBLIC_IA_ENABLED=false` no site, sem endpoint no HTML. Nenhum secret ou variável da
  Cloudflare foi alterado; `ALLOW_LIVE_NVIDIA_TESTS` não foi definido.
- **Novos processamentos locais:** arquivos SPED (`.txt`/`.sped`, até 5 MB) são lidos
  apenas no navegador pelo validador estrutural `src/lib/assistente/sped.ts`; nenhum
  conteúdo é transmitido ou armazenado, e CNPJ/CPF/nome/IE não são reproduzidos nos
  achados. A página também valida XML (até 1 MB) e CSV (até 1 MB/2.000 linhas)
  localmente, sem envio.
- **CBS sem rede:** `src/lib/cbs/contratos.ts` não faz chamadas, não lê segredos do
  ambiente e mantém a integração bloqueada por credencial; token jamais aparece em
  configuração, estado ou teste.
- **Governança de fontes:** `src/lib/assistente/governanca-fontes.ts` bloqueia domínio
  não oficial (quando exigido), HTTP sem TLS, datas inválidas/futuras/incoerentes,
  vigência ausente e conteúdo com prova social ou promessa inventada. A página
  `/fontes-e-tabelas` publica a auditoria (0 problemas críticos) e o registro de
  integridade das tabelas.
- **Scripts e workflows:** coleta/atualização de tabelas em `scripts/tabelas/` com
  dry-run padrão, escrita atômica, verificação pós-gravação e restauração em falha;
  workflows `dados-ncm.yml`, `dados-classificacao.yml`, `fontes-cfop.yml`,
  `fontes-sped.yml`, `fontes-nfse.yml` e `radar.yml` (com `dry_run`) usam PR e nunca
  gravam em `main`; sem `RADAR_PR_TOKEN` apenas avisam.
- **Evidências desta rodada:** `npm run verify` EXIT 0 (273 testes, 0 falhas; 153
  páginas; 7.383 links; SEO OK com 150 indexáveis e 3 noindex; `astro check` 0 erros);
  `git diff --check` sem erros; `npm run tabelas:verificar` OK; atualização NCM e
  classificação em dry-run sem alterações; `fontes:monitorar` 5/5 fontes acessíveis;
  smoke local do Worker (`tests/worker-privacy-smoke.mjs` + handler real local)
  aprovado com `providerCalls=0`; teste funcional CDP local `aprovado: true`, 695
  requisições locais, 0 hosts externos e 0 erros de console. Nenhum push, merge ou
  deploy foi realizado.