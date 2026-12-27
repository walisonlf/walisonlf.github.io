# WLF AI OS — runbook de ativação do preview protegido

**Estado atualizado em 27/12/2026:** Walison confirmou plano Cloudflare Free, Access owner-only e D1 `wlf-ai-os-preview` exclusivo do Worker administrativo de Preview, com smoke autenticado anterior em health/operations/painel. O probe atual exige 22 migrations, schema obrigatório e cadeia de auditoria íntegra. O runtime publicado inclui ciclos internos determinísticos e ledger D1; build do Worker comprova publicação de versão, mas não substitui leitura autenticada do ledger nem inspeção do Secret de kill switch.

## Estado corrente — D1 conectado e auditado (27/12/2026)

O binding DB do D1 de Preview está configurado. A interface deve refletir `runtime.database.state = connected_audited` somente quando o probe do binding efetivo comprovar todas as 22 migrations, schema obrigatório e auditoria válida; até essa resposta autenticada, o estado remoto pós-0022 permanece não verificado. `not_bound`, `probe_failed`, `migrations_incomplete`, falha de schema ou auditoria inválida continuam estados de falha reais e não podem ser mascarados. Cloudflare Queue continua desconectada; isso não altera o estado do D1. As notas posteriores abaixo que descrevem fases de migração anteriores são históricas e não representam o estado atual.

## Objetivo e escopo

Publicar somente o Worker isolado `wlf-ai-os-admin-preview` em `workers.dev`, protegido pelo Cloudflare Access. O binding `DB` foi confirmado pelo proprietário como apontando exclusivamente para o D1 de preview `wlf-ai-os-preview`. O workflow #52023611614 confirmou as migrations 0001–0018 aplicadas antes da operação, aplicou 0019 e validou 0001–0019 depois; em seguida, o proprietário confirmou smoke remoto 21/21 após 0020–0021. A migration 0022 adiciona o ledger dos ciclos e o probe versionado agora exige 22/22; até novo smoke autenticado, a confirmação remota de 21/21 permanece histórica. Isso não autoriza uso de dados reais nem ações externas.

O preview não pode:
- alterar o site Astro/GitHub Pages;
- alterar o Worker do Assistente Fiscal;
- usar domínio personalizado, rota DNS ou subdomínio WLF;
- conectar qualquer D1 de produção (o único banco permitido é `wlf-ai-os-preview`);
- criar tarefas, gravar decisões ou executar endpoints de escrita durante esta etapa; o smoke de fechamento é somente leitura;
- executar tarefas, publicar conteúdo, enviar mensagens, emitir documentos, pagar ou alterar dados fiscais;
- ativar inferência generativa ou provedores pagos.

## Evidências locais já implementadas

A configuração versionada `wrangler.wlf-ai-os.preview.toml` aponta exclusivamente para `wlf-ai-os/worker.mjs`, usa o nome `wlf-ai-os-admin-preview` e habilita somente `workers.dev`. Ela não contém o Database ID: Wrangler exige `database_id` em cada binding D1, e não oferece referência por nome para reutilizar um banco existente. O ID permanece fora do Git. Para Workers Builds, o script `npm run wlf-ai-os:preview:deploy:build` lê a variável de build `WLF_PREVIEW_D1_DATABASE_ID`, gera um TOML temporário ignorado com o binding `DB` para `wlf-ai-os-preview`, executa o deploy e remove o arquivo. Sem variável válida, o deploy é bloqueado antes de chamar Wrangler.

O runtime:
- exige `ctx.access.getIdentity()` e correspondência com o secret server-side `WLF_OWNER_EMAIL` antes de responder com qualquer conteúdo;
- retorna 401 quando a identidade Access ou a configuração do proprietário está ausente ou inválida;
- aceita `GET`/`HEAD` e somente os `POST` explicitamente roteados para fila, aprovação e MCP; outros métodos retornam 405;
- sem binding `DB`, `POST /api/tasks` e a API de aprovação retornam 503 `database_not_provisioned`; com o D1 de preview provisionado, somente os handlers explicitamente habilitados podem persistir no banco de preview;
- o MCP permanece deny-by-default: `WLF_AI_OS_MCP_ENABLED` e `WLF_AI_OS_MCP_SUBMIT_ENABLED` só permitem operação se explicitamente `true`; mantê-los ausentes ou `false` e não configurar a allowlist de host; não executar submissão ou listagem persistida nesta etapa, mesmo com D1 conectado;
- não executa tarefas de negócio; ciclos internos determinísticos R0/R1 são executados somente pelo cron quando o kill switch permitir; nenhuma ação externa é habilitada.

A CI executa testes, simulação local de Access e `wrangler deploy --dry-run`. Isso valida o código e a configuração local, **não** comprova o SHA atualmente publicado no Worker preview, o valor do secret de kill switch ou a leitura autenticada do Access. O preflight `wlf-ai-os:preview:preflight` verifica somente os contratos estáticos; seu resultado `static_checks_passed_remote_state_unverified` significa que os checks de código passaram, não que a infraestrutura remota foi consultada. O estado de Access/D1 informado pelo proprietário e a execução do workflow de migration são evidências separadas.


## Piloto visual sintético — Radar (R0, simulação somente leitura)

A interface inclui um botão **Executar demonstração** e o endpoint autenticado `GET /api/demo/radar`. Isto é um simulador determinístico e não ativa o agente Radar nem chama o executor.

- Fixture fixa: `WLF-DEMO-RADAR-001`, conteúdo fictício com rótulos `SINTÉTICO`, `DEMONSTRAÇÃO` e `SEM VALOR OPERACIONAL`.
- Mapeamento fixo: `radar → classify_public_item → classify_cached_public_item → cached_public_items → read → R0`.
- O servidor calcula SHA-256 do payload canônico. Nenhum dado é aceito do navegador; query string é rejeitada.
- O endpoint só aceita GET/HEAD, exige a identidade Cloudflare Access validada pelo Worker e o secret de proprietário já previsto no runbook.
- Sem D1, fila, ledger, nonce, modelo, chamada externa, persistência, gravação, tarefa, lease ou efeito colateral. É stateless e idempotente; replay devolve o mesmo hash. Concorrência de chamadas não compartilha estado nem reserva recursos.
- Limites da demonstração: um único fixture fixo, entrada do cliente de 0 bytes, resposta limitada a 4 KiB, R0, sem approval flow.
- Decisão do proprietário em 27/12/2026: habilitar somente este piloto sintético R0 no Worker de preview. `WLF_SYNTHETIC_DEMO_ENABLED = "true"` no TOML de preview; o endpoint continua protegido por Cloudflare Access e identidade owner-only. O valor não habilita o executor sintético R0/R1, as rotinas D1, agentes reais, fila, MCP ou qualquer ação externa. Ausência ou valor diferente de `true` continua retornando 503.
- O cartão do painel valida a resposta e apresenta o hash e os controles. Se o endpoint estiver desativado, não mostra resultado como sucesso.

**Limite importante:** a demonstração Radar R0 usa fixture fixa e stateless; prova somente o fluxo sintético de classificação e não invoca o ciclo real do agente Radar, não prova execução persistida no D1, ledger de rotinas, consumo de nonce em corrida ou autorização transacional. Os ciclos internos determinísticos autorizados são um fluxo separado, com evidência no ledger de agentes. Rotinas R0/R1 D1-backed continuam bloqueadas enquanto `WLF_AI_OS_ROUTINES_KILL_SWITCH` estiver ON/ausente.

## Condições antes de atualizar o Worker de preview

- A CI do SHA a publicar precisa estar verde no mesmo commit. A PR #410 foi mesclada e o GitHub Pages foi publicado; isso não comprova o build remoto do Worker.
- Executar `npm run wlf-ai-os:preview:preflight`. O resultado esperado é `static_checks_passed_remote_state_unverified`: valida apenas o código, não consulta Cloudflare.
- Walison confirmou o plano Cloudflare Free, Access somente para sua identidade inclusive previews, e binding D1 `wlf-ai-os-preview` somente no Worker administrativo de preview. Não recriar D1, não alterar Access sem necessidade e não criar Queue.
- O workflow #52023611614 confirmou 0001–0018 aplicadas antes e 0001–0019 aplicadas depois de executar a migration 0019.
- O Worker de preview já foi criado/publicado anteriormente, segundo a confirmação do proprietário. Não criar Worker duplicado. O SHA atualmente publicado não foi verificado nesta sessão.
- Não criar DNS, domínio personalizado, rota de produção ou binding no Worker fiscal.
- Não inserir IDs, e-mails, audience tags, tokens ou secrets em Git, chat, documentação, logs ou screenshots.

## Precedência de políticas Cloudflare Access

A política owner-only foi confirmada pelo proprietário. Não altere a política existente. Se houver necessidade futura de revisão, considere que uma aplicação por hostname/caminho tem precedência sobre a regra Worker-level, e esta é avaliada antes da regra de conta. Bypass e Service Auth são avaliados antes de Allow; não deixe regras Bypass, Service Auth ou Allow amplas que alcancem o Worker.

**Condição obrigatória para atualizar o Worker:** preservar o Secret `WLF_AI_OS_ROUTINES_KILL_SWITCH` e verificar seu estado no painel. Ausente ou `true` pausa rotinas/ciclos; `false` habilita somente o escopo interno R0/R1 já autorizado, sem liberar executor de tarefas, MCP, submit, nonce, handlers sensíveis ou efeitos externos.

## Estado dos kill switches antes de qualquer build/deploy do Worker

As flags de rotina/ciclos estão declaradas `true` no TOML, mas o kill switch é um Secret Cloudflare separado e não pode ser lido pelo preflight. Seu estado permanece não verificado nesta sessão; ausência/true pausa, false permite somente ciclos internos determinísticos.

1. Em **Workers & Pages → wlf-ai-os-admin-preview → Deployments**, conferir o SHA do último deployment. Se já for `e28a6587b7991e2dbf22dcf5d8b63351b596a704`, não redeployar.
2. Se estiver desatualizado, em **Settings → Build** conferir o Deploy command `npm run wlf-ai-os:preview:deploy:build` e a variável de build `WLF_PREVIEW_D1_DATABASE_ID`, que deve apontar para o D1 já existente. O valor não deve ser copiado para o repositório, logs ou chat.
3. Conferir a presença do Secret server-side `WLF_OWNER_EMAIL` sem revelar seu valor. A política Access owner-only já foi configurada pelo proprietário; não criar uma política mais ampla nem usar Bypass/Service Auth.
4. Após o Workers Build, consultar `/api/health`, `/api/operations`, `/api/agents` e `/api/agent-cycles` pela sessão Access do proprietário; confirmar o estado real do Secret e do ledger. Não executar deploy manual do Worker fiscal.
5. Se o Deploy command ou a variável de build estiverem ausentes, interromper. Não usar o TOML base diretamente: ele não contém binding D1. Corrigir a configuração do build no painel e manter o ID fora do Git.

Após o deploy, com a sessão Access do Walison, validar:

- `GET /api/health`: `runtime.database.state=connected_audited` somente após probe real de 22 migrations e auditoria; `diagnostics.audit.state=valid` no escopo `preview_worker`; o endpoint lê D1, mas não inicia execução nem grava.
- `GET /api/goals`: protocolo `WLF-GOALS/1`, oito metas com fontes e pendências explicitadas.
- `GET /api/learning`: seis de seis evals sintéticas; zero modelo, rede ou gasto pago; `persistentStore=connected` somente se o probe D1 estiver `connected_audited`; propostas continuam sujeitas a aprovação humana.
- `GET /api/routines`: apresenta configuração efetiva do cron e ledger; kill switch ausente/ON pausa as rotinas; `false` permite somente rotinas R0/R1 e ciclos internos sem efeitos externos.

Se qualquer endpoint responder de forma incompatível, manter o Worker em fail-closed, sem tarefas de negócio ou efeitos externos, e interromper a etapa.

## Testes de aceite após atualizar o Worker de preview

Executar os testes com sessão Access do proprietário, depois de confirmar o SHA do deployment. A política Access já foi configurada pelo proprietário; não a recriar.

| Teste | Resultado exigido |
|---|---|
| Abrir `workers.dev` sem sessão | Access solicita autenticação ou bloqueia antes de servir o painel |
| Usuário não autorizado | Bloqueado pelo Access |
| Proprietário autenticado | HTML da Central retornado com status 200 |
| `GET /api/session` do proprietário | `authenticated=true`, `actor=owner`, capacidade somente `dashboard.read` e sem campo de e-mail |
| `GET /api/health` | `WLF-HEALTH/1.1`, probe D1 `connected_audited` com 22 migrations, auditoria `valid` no escopo Preview, ledger/ciclos com estado verificado, Cloudflare Queue física `not_connected`, modelo `not_enabled`, ações externas desativadas |
| `GET /api/agents` | 9 agentes com estado individual derivado do ledger D1; `runtimeExecution` separa registros observados da governança estática; nenhum agente pode aprovar |
| `GET /api/goals` | 8 metas com fontes, estados, métricas e pendências de definição/medição explícitas |
| `GET /api/learning` | 3 lições versionadas, 6/6 evals sintéticas aprovadas; persistência D1 confirmada somente pelo probe atual; propostas sem autoaprovação/aplicação |
| `GET /api/routines` | Configuração efetiva e ledger; kill switch ON/ausente pausa rotinas/ciclos, OFF permite somente escopo interno R0/R1; nenhum efeito externo |
| `POST /api/session` autenticado | 405 |
| `POST /api/tasks` | Não executar neste fechamento: endpoint de escrita, mesmo que o D1 esteja conectado |
| `POST /api/tasks/:id/approval` autenticado | Não executar neste fechamento: endpoint de escrita/decisão |
| MCP com host fora da allowlist | 403 |
| MCP com qualquer host | Continua desligado pelos kill switches; não habilitar nem testar submissão/listagem |
| `wlf_neuralese_submit` e `wlf_neuralese_list_tasks` | Não executar neste fechamento: não criar tarefas nem gravar dados no D1 |
| Qualquer chamada MCP | `executionStarted=false`; nenhuma ferramenta de aprovação ou execução |
| Rota administrativa desconhecida | 404 |
| Recursos CSS/JS | Somente depois da autenticação, com headers de segurança e `Cache-Control: private, no-store` |

Se um teste divergir, não executar endpoints de escrita. Manter Access ativo, não compartilhar a URL e investigar o estado da conta. O smoke remoto permitido nesta etapa é somente leitura e não envia dados reais.

## Critério para encerrar o preview

O preview só é considerado protegido quando:
- Access exige login no Worker em **All traffic**;
- política Allow admite somente o proprietário;
- o secret server-side confere com a identidade do Access;
- usuário anônimo e usuário não autorizado não recebem HTML/JSON;
- proprietário acessa a Central e a validação MCP somente pelo host permitido;
- nenhum endpoint de escrita, submissão, aprovação ou execução é acionado durante o fechamento;
- D1 é conectado/auditado somente quando o probe atual confirma 22 migrations e auditoria; Cloudflare Queue física continua desconectada;
- coletor Radar é separado do ciclo Radar; execução do agente exige registro válido no ledger D1;
- executor de tarefas, MCP, nonce, handlers sensíveis e ações externas continuam desativados.

## Reversão segura

Se houver falha:
1. manter a política Access aplicada;
2. não cadastrar o secret, ou não o disponibilizar enquanto o acesso estiver inconsistente;
3. não alterar outros Workers, DNS ou o site principal;
4. interromper a divulgação do endpoint;
5. quando necessário, desabilitar a rota `workers.dev` do preview pelo painel ou por uma alteração/configuração aprovada com `workers_dev = false`, verificando também as Version/Preview URLs.

Não apagar a zona DNS, não trocar nameservers e não remover políticas de Access de outros Workers como tentativa de correção.

## Referências oficiais verificadas em 25/12/2026

- Cloudflare Access para Workers (documentação atualizada em 02/11/2026; identidade `ctx.access`, simulação local, proteção por Worker e hierarquia de aplicações): https://developers.cloudflare.com/workers/configuration/cloudflare-access/
- Políticas Access (documentação atualizada em 17/11/2026; seletores Emails, Include, ordem de avaliação de Bypass/Service Auth/Allow): https://developers.cloudflare.com/cloudflare-one/access-controls/policies/
- URLs e acesso `workers.dev`: https://developers.cloudflare.com/workers/configuration/routing/workers-dev/
- Zero Trust Free: https://www.cloudflare.com/plans/zero-trust-services/

## Histórico do build Git conectado ao preview (26/12/2026)

O texto abaixo registra o estado antes da PR #431 e está superado quanto à existência de build posterior: o check Workers Builds do commit de main pós-PR #431 concluiu com sucesso e gerou a versão indicada no cabeçalho. Ainda não há smoke visual autenticado após esse build nesta sessão. Não inferir publicação do Worker a partir do GitHub Pages.

**Registro histórico:** PR #410/commit `e28a6587b7991e2dbf22dcf5d8b63351b596a704` foi uma versão anterior. A referência da main após PR #431 era `420f86239beff017e2a8ee15976f226d37f31af2`; o Workers Build posterior concluiu com sucesso (build/version acima).

Próxima conferência remota, somente leitura:
1. em **Workers & Pages → wlf-ai-os-admin-preview → Deployments**, comparar o SHA publicado com o SHA da main;
2. se estiver desatualizado, conferir Deploy command e variável D1 conforme a seção de atualização segura acima;
3. conferir o estado do kill switch no painel; se estiver ausente ou `true`, os ciclos permanecem pausados. O proprietário pode definir `false` para ativar somente o escopo interno já autorizado; tarefas de negócio e efeitos externos continuam bloqueados.
4. depois do deploy, executar somente GETs autenticados de health, goals, learning e routines;
5. não executar POST, não ativar MCP, nonce, executor de tarefas ou efeitos externos; ciclos internos R0/R1 seguem somente o kill switch; não executar deploy do Worker fiscal.

**Limite de verificação:** GitHub registra o check Workers Builds como sucesso e fornece build ID/version ID. Isso não comprova, por si só, a resposta autenticada atual de `/api/health`, `/api/operations`, `/api/goals` ou `/api/learning`, a política Access efetiva ou o valor do Secret kill switch. Esses pontos exigem sessão Access do proprietário ou API autenticada de leitura; não contornar Access. Não declarar o piloto publicado até obter essas evidências.

O commit-gatilho deve manter o custo adicional em zero: não habilitar planos pagos, Workers AI, provedores externos, outros bancos, filas ou ações externas.


## Auditoria incremental e fase de mapeamento (26/12/2026)

A revisão da versão `main` `fb0ceb0364059157511c5eda569fe8f87671a059` identificou que o caminho de lease encaminhava o nome da ação como se fosse ferramenta e recurso. O gate de autorização rejeitava o pedido, mas a fronteira ação→ferramenta→recurso não estava modelada explicitamente. A correção introduz `wlf-ai-os/executor-action-bindings.mjs`, validado contra rotas, allowlists e recursos dos contratos.

Somente ações compatíveis com ferramentas locais/sintéticas receberam mapeamento candidato. Coleta HTTP, comparação sem ferramenta correspondente, publicação, envio, documentos fiscais, alterações cadastrais, pagamentos, deploy e permissões continuam sem mapeamento e são bloqueados antes do gate. Cada binding declara `candidate_local_only`, `handlerStatus: not_registered`, zero requisições externas, zero chamadas de modelo e custo pago zero.

O módulo de mapeamento não cria handlers de tarefas e não contorna o gate. A autorização explícita recebida cobre somente ciclos internos determinísticos; o gate de tarefas continua exigindo hash SHA-256 do payload, ledger de quotas server-side, dependências disponíveis e autorização específica; os nove contratos de tarefa permanecem desativados. O detalhe dos mapeamentos e critérios está em `docs/wlf-ai-os-phase-action-bindings.md`.

A interface privada recebeu navegação para pular ao conteúdo, foco de teclado visível, respeito a `prefers-reduced-motion` e botão do piloto com largura total e altura mínima de 48 px em telas de até 560 px. O estilo existente foi preservado.

A auditoria estática também confirmou que a Central é servida pelo Worker autenticado antes de qualquer rota; o site público não contém rota para a interface administrativa. O CI verifica a fronteira de arquivos, mas Access efetivo e o hostname remoto continuam evidências operacionais fornecidas pelo proprietário/Cloudflare, não inferíveis do repositório.


## Estado atual e fechamento de pendências — 27/12/2026

- A parte manual já concluída pelo proprietário é o plano Free, Access somente Walison (inclusive previews) e binding do D1 existente somente ao Worker administrativo de preview. Não alterar DNS, domínio, rotas ou Workers de produção.
- A migration 0019 foi aplicada pelo workflow GitHub Actions #52023611614. Os logs registram `guard_before_ok`, aplicação de migration e `guard_after_ok`; o guard anterior exigiu 0001–0018 aplicadas e 0019 pendente, e o posterior exigiu 0001–0019 aplicadas.
- A PR #410 atualizou o Worker com os endpoints privados `GET /api/goals` e `GET /api/learning`. O endpoint de aprendizado executa seis evals sintéticas determinísticas sem modelo, ferramenta ou rede. Esses endpoints só estarão visíveis no painel depois que o Worker de preview receber o build da main.
- O GitHub Pages foi publicado em #52030401352 e o smoke público #52030546037 passou. Isso não publica o Worker de preview.
- O preflight local agora retorna `static_checks_passed_remote_state_unverified`; ele não consulta Cloudflare e não afirma que o Worker foi atualizado.
- O estado remoto do Secret `WLF_AI_OS_ROUTINES_KILL_SWITCH` não pode ser lido pela integração GitHub. As flags de ciclo no TOML estão `true`; o Secret ausente ou `true` pausa a execução, e `false` habilita somente os ciclos internos autorizados e as rotinas R0/R1, sem liberar tarefas de negócio ou efeitos externos. Não declarar execução remota até que `/api/agent-cycles` apresente ledger válido e timestamps. A leitura do Secret e do ledger exige sessão autenticada Cloudflare Access do proprietário.
- Após cada Workers Build, compare o SHA/versão publicado com a main atual; não use o SHA histórico `e28a6587b7991e2dbf22dcf5d8b63351b596a704` como referência corrente. O Deploy command permanece `npm run wlf-ai-os:preview:deploy:build`, a variável `WLF_PREVIEW_D1_DATABASE_ID` deve permanecer protegida e o Secret do kill switch não deve ser exposto. Nunca use o TOML base diretamente nem publique o Worker fiscal.
- Após o build mais recente, a verificação visual autenticada de `GET /api/health`, `GET /api/operations`, `GET /api/goals`, `GET /api/learning` e `GET /api/agent-cycles` depende da sessão Access do proprietário. Não execute POST nem altere dados; não habilite MCP, nonce, executor de tarefas ou handlers sensíveis. Os ciclos internos só são considerados executados se houver registros válidos no ledger.
