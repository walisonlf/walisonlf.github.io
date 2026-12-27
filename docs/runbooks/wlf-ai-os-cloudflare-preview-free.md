# Runbook — ativação privada do WLF AI OS em Cloudflare Free

## Estado corrente — 27/12/2026 (atualizado após PR #451)

O Worker administrativo de Preview é wlf-ai-os-admin-preview e permanece protegido por Cloudflare Access. O hostname é https://wlf-ai-os-admin-preview.walisonl-ferreira.workers.dev. A PR #451 foi integrada no commit 76d12e63b1f9da135170092405073a82c0747c95 e ampliou o monitor para aguardar o build Cloudflare e a publicação Pages do mesmo commit, testar /api/agent-memory anonimamente e consultar D1 por SELECT somente.

O Cloudflare Workers Builds confirmou sucesso para o commit 76d12e63b1f9da135170092405073a82c0747c95:
- Build ID: 06a3a076-e039-45cc-b74a-79054a9e1eca.
- Version ID: f0db5c1c-1ddf-4f32-9c13-bd7e08aff305.
- Worker: wlf-ai-os-admin-preview.
A publicação Pages e o smoke público pós-publicação também passaram no run #52138039520. O Radar público foi verificado às 13:33:15 (Brasília): coleta completa, 9/9 fontes, 144 itens únicos, zero itens novos; a coleta original era das 11:09:26.412, com idade de aproximadamente 2h24m no momento do smoke.

O monitor #52138039463 confirmou 3/3 bloqueios de Access em /api/agent-memory: request anônimo, header de identidade forjado e limite inválido, todos HTTP 302. O relatório registra ownerSessionVerified=false; isso comprova Access para tráfego não autenticado, mas não prova uma sessão real do proprietário nem o payload autenticado de /api/health, /api/operations ou /api/agent-memory.

O subteste D1 remoto não chegou a executar SQL: o log mostra CLOUDFLARE_ACCOUNT_ID presente e CLOUDFLARE_API_TOKEN vazio, proveniente do secret GitHub TMP_CF_D1_TOKEN ausente/vazio. A execução foi interrompida antes de consultar migrations, tabelas ou ledger. Não é falha de integridade do banco. Não reutilizar o secret CLOUDFLARE_API_TOKEN do workflow manual do Worker fiscal de produção; esse escopo não deve ser ampliado. Para liberar a leitura D1, é necessário adicionar um token Cloudflare dedicado, com permissão mínima para consulta D1, como secret TMP_CF_D1_TOKEN e então executar o workflow_dispatch “Monitorar site e Assistente Fiscal em produção”. A variável CLOUDFLARE_ACCOUNT_ID já está configurada.

A PR #449 foi integrada no commit e2e72f2fbffeb3f7aeb3db5e9403988e0149be38. Ela separa disponibilidade do snapshot, resultado da coleta, saúde nominal das fontes e atualidade/relógio; limpa valores executivos anteriores em falha de leitura; adiciona testes para coleta falhada com fontes OK, coleta parcial, indisponibilidade sem fallback, dados desatualizados e relógio inconsistente. O Worker publica generatedAt, runtime.radarSnapshot, diagnostics.radarCollector e versão Cloudflare. O release lógico é WLF-ADMIN-WORKER/2026.12.27.3; o deploy injeta o SHA por WORKERS_CI_COMMIT_SHA e o binding CF_VERSION_METADATA fornece ID/timestamp. O código define runtime.release.id como SHA de origem, mas esse valor ainda não foi lido por uma sessão autenticada.

O CI da PR #449 (run #52136441267) aprovou 1.077 testes, zero falhas e zero vulnerabilidades. O CI da PR #451 (run #52137464890) aprovou 1.082 testes, zero falhas e zero vulnerabilidades. Ambos validaram D1 local com 22 migrations, testes de Worker, Access simulado, dry-run e build. Nenhuma migration remota, secret, credencial, rota, DNS ou política Access foi alterada.

O histórico anterior registrou um Workers Build após a PR #442: build 099dfb8f-9d0c-439e-b4dd-78654256e9bf, versão f884a882-a61b-426e-9ebe-b8f77f068ef2. É evidência histórica, não substitui a implantação atual nem a leitura autenticada.

A migration 0022 elevou a expectativa do D1 de 21 para 22 migrations. O smoke 21/21 anterior é histórico; CI valida 22 migrations localmente, mas o estado remoto 22/22 e a integridade do ledger ainda não foram verificados porque o secret TMP_CF_D1_TOKEN está vazio. A API GET/HEAD /api/agent-memory da PR #442 é read-only e owner-only; o monitor confirmou a barreira Access, mas não leu seu conteúdo.

Não repetir provisionamento inicial nem criar outro banco. Não alterar Access, secrets, DNS ou Worker fiscal sem a ação específica descrita acima. A fila Cloudflare Queue continua intencionalmente ausente; a fila lógica usa D1. Não usar plano pago, trial ou serviço externo pago.

## 1. O que já está pronto

- Worker administrativo separado: `wlf-ai-os-admin-preview`.
- Preflight e dry-run locais: `npm run wlf-ai-os:preview:local-preflight` e `npm run wlf-ai-os:preview:dry-run:local`. Os aliases sem `:local` usam o TOML versionado sem D1 e não substituem a validação do binding privado.
- Migrations versionadas em `migrations/`, incluindo 0017 (reserva/nonce) e 0018 (auditoria imutável de emissão).
- Fila lógica transacional em D1: tarefas, aprovações, lease, reserva, quota e auditoria usam o mesmo banco.
- O binding D1 foi confirmado pelo proprietário no Dashboard, somente no Worker administrativo de preview. O TOML versionado continua sem `DB` intencionalmente; o ID deve ficar apenas no TOML local ignorado. Não há Cloudflare Queue. O TOML de preview declara um cron horário, mas o handler não executa rotinas sem as duas flags `WLF_AI_OS_ROUTINES_*_ENABLED=true` e o Secret `WLF_AI_OS_ROUTINES_KILL_SWITCH=false`.
- Configuração local com IDs é ignorada pelo Git: `wrangler.wlf-ai-os.*.local.toml`.

## 2. Confirme custo zero antes de provisionar

No Cloudflare Dashboard, confirme que a conta permanece em **Workers Free**. Não aceite trial, upgrade, plano Paid ou pedido de cartão.

Referências oficiais consultadas em 26/12/2026:

- Workers Free: 100.000 requests/dia e 10 ms CPU por request.
- D1 Free: 5 milhões de rows read/dia, 100.000 rows written/dia, 5 GB de armazenamento total da conta e limite de 500 MB por database.
- Queues Free: 10.000 operações/dia e retenção máxima de 24 horas.

Se a interface mostrar qualquer cobrança, upgrade obrigatório ou franquia indisponível, pare. O projeto não deve migrar para Paid.

## 3. Estado de proteção confirmado pelo proprietário

Walison confirmou que o Worker administrativo de preview já está protegido por Cloudflare Access, com política somente para o próprio Walison, inclusive nos previews. Também confirmou que não há trial/upgrade e que o D1 `wlf-ai-os-preview` está vinculado somente ao Worker administrativo de preview.

Esta é uma confirmação do proprietário, não uma inspeção independente da configuração Cloudflare nesta sessão. Antes de qualquer migration remota ou deploy de preview, confira no Dashboard:

1. Access permanece restrito ao e-mail exato do Walison; sem Everyone, bypass ou service token.
2. O Worker de preview não tem rota de produção, Custom Domain ou DNS novo.
3. O binding `DB` aponta somente para `wlf-ai-os-preview`.
4. O secret `WLF_OWNER_EMAIL` existe no Worker de preview. Não revele nem copie seu valor.
5. Preview URLs e Version URLs também estão protegidas por Access.

Não altere nameservers, DNS, rotas ou domínio. Não publique o Worker fiscal de produção.

Documentação: [Cloudflare Access para Workers](https://developers.cloudflare.com/workers/configuration/cloudflare-access/) e [workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/).

## 4. Use o template local — não versiona o Database ID

O proprietário já confirmou que o plano é Workers Free sem trial/upgrade, Access permite somente Walison inclusive nos previews, e o D1 `wlf-ai-os-preview` foi criado e vinculado somente ao Worker administrativo de preview. Essa confirmação não equivale a uma leitura autenticada do binding.

No terminal local do proprietário, na raiz do repositório:

```bash
cp wrangler.wlf-ai-os.preview.local.toml.example wrangler.wlf-ai-os.preview.local.toml
```

Abra somente o arquivo `wrangler.wlf-ai-os.preview.local.toml` e substitua `SUBSTITUIR_PELO_DATABASE_ID` pelo Database ID do D1 já criado. Não copie o ID para o chat, issue, log ou qualquer arquivo versionado. O `.gitignore` já ignora `wrangler.wlf-ai-os.*.local.toml`.

O template local configura exatamente um binding `DB` para `wlf-ai-os-preview`, `workers_dev=true` (protegido por Access conforme confirmação do proprietário), sem rotas/domínio/Queue; nele, flags de execução permanecem desligadas. Atenção: o TOML versionado não habilita fixture nem endpoint sintético do Radar; a demonstração foi retirada. Ele declara um cron horário e permite somente ciclos internos determinísticos autorizados. As rotinas permanecem pausadas até as duas flags estarem `true` e o Secret Cloudflare `WLF_AI_OS_ROUTINES_KILL_SWITCH` ser explicitamente `false`; ausente ou `true` significa pausa. O secret não deve ser copiado para o repositório.

Valide localmente sem acessar o Cloudflare remoto nem publicar o Worker (os comandos Wrangler podem baixar a CLI gratuita via npm):

```bash
npm run wlf-ai-os:preview:local-preflight
npm run wlf-ai-os:d1:local:smoke
npm run wlf-ai-os:d1:runtime:smoke
npm run wlf-ai-os:preview:dry-run:local
npm run wlf-ai-os:check-ui
```

O preflight não imprime nem devolve o Database ID. Além de validar o TOML local, confere que existe exatamente um bloco D1, com um único binding `DB` para `wlf-ai-os-preview`; que os TOMLs do Worker administrativo de produção e do Worker fiscal não contêm D1 nem referência ao banco de preview; que o template versionado contém apenas placeholder; e que `git check-ignore` confirma que `wrangler.wlf-ai-os.preview.local.toml` está ignorado. Também falha se encontrar outro Worker, rota, domínio, binding extra, flag diferente de `false` ou conjunto de migrations diferente de 0001–0022. Se falhar, não aplique migrations nem publique o Worker.

## 5. Aplique e confira migrations no D1 remoto — somente depois do preflight verde

Antes de qualquer gravação remota, confirme no Dashboard que o Worker administrativo de preview continua protegido por Access e que o binding `DB` aponta para `wlf-ai-os-preview`. Confirme também que o secret `WLF_OWNER_EMAIL` está configurado no Worker de preview, sem revelar ou copiar seu valor. Se qualquer confirmação falhar, pare.

No terminal autenticado do proprietário:

```bash
npm run wlf-ai-os:preview:local-preflight
npx --yes wrangler@4 d1 migrations list wlf-ai-os-preview --remote --config wrangler.wlf-ai-os.preview.local.toml
npx --yes wrangler@4 d1 migrations apply wlf-ai-os-preview --remote --config wrangler.wlf-ai-os.preview.local.toml
npx --yes wrangler@4 d1 migrations list wlf-ai-os-preview --remote --config wrangler.wlf-ai-os.preview.local.toml
```

A primeira listagem é obrigatória. Se mostrar todas as migrations 0001–0022 como **Applied**, pule o comando `apply` e execute somente a listagem final de conferência. Se houver migrations **Pending**, execute `apply` uma única vez e confira novamente. Se a listagem mostrar qualquer versão inesperada, erro, banco diferente ou migration já aplicada com falha, pare; não tente corrigir manualmente. Não use qualquer outro nome de banco. Não execute migrations em produção.

**Rollback seguro:** migrations D1 não têm rollback automático confiável. Se uma migration falhar, interrompa o procedimento, não publique o Worker e preserve os registros append-only. Para corrigir schema já aplicado, use uma migration nova, aditiva e revisada; nunca apague a cadeia de auditoria nem tente desfazer manualmente nonce/lease. Se for necessário abandonar o preview, primeiro mantenha o Worker sem publicação/rota e só remova o banco depois de confirmação humana de que nenhuma evidência precisa ser preservada.

## 6. Por que não criar Cloudflare Queues agora

O projeto já tem uma fila lógica transacional no D1: `wlf_ai_tasks` e seus estados/leases/auditoria. Não existe consumidor Cloudflare Queues implementado; criar uma fila física agora adicionaria um segundo sistema sem benefício e sem idempotência/DLQ validados.

Queues estão disponíveis no Free, mas limitadas a 10.000 operações/dia e 24 horas de retenção. Só considerar uma fila física em ADR separado, após implementar consumidor idempotente, retry, dead-letter, deduplicação e testes de replay. Até lá, não criar queue, producer ou consumer.

## 7. Smoke adversarial remoto e validação do painel

Com a URL workers.dev do preview já protegida por Access, execute somente os casos sem credenciais:

```bash
WLF_PREVIEW_URL="https://wlf-ai-os-admin-preview.walisonl-ferreira.workers.dev" npm run wlf-ai-os:preview:remote-smoke
```

O script aceita somente a origem HTTPS exata no padrão `wlf-ai-os-admin-preview.SUBDOMINIO.workers.dev` (sem porta não padrão, caminho, query ou fragmento) e executa GET sem cookies em /api/agent-memory para os casos anônimo, header de proprietário forjado e parâmetro de limite inválido. O guard compara o hostname inteiro, não uma substring. Todos devem receber redirect de Access (3xx) ou bloqueio (401/403); qualquer 2xx reprova o smoke. O smoke de Access não usa token, não envia credenciais ao Worker e não grava nada. Ele não prova que uma sessão real do proprietário foi autenticada. O monitor #52138039463 passou 3/3 casos, todos HTTP 302.

O smoke D1 separado (scripts/wlf-ai-os/preview-d1-readonly-smoke.mjs) consulta migrations, tabelas e até 100 registros reais do ledger usando exclusivamente SELECT, com o secret GitHub TMP_CF_D1_TOKEN e a variável CLOUDFLARE_ACCOUNT_ID. Na execução de 27/12, a variável estava presente, mas o secret chegou vazio; o script parou antes de SQL. Para repetir, adicione um token Cloudflare dedicado com permissão mínima de consulta D1 como TMP_CF_D1_TOKEN e execute workflow_dispatch do monitor público. Não reutilize CLOUDFLARE_API_TOKEN do Worker fiscal de produção e não cole tokens no chat.

Depois de migrations e publicação do Worker administrativo de preview (somente se Access e `WLF_OWNER_EMAIL` estiverem confirmados), entre como Walison e abra o painel. O endpoint read-only `/api/health` deve confirmar `runtime.database.state=connected_audited`, `migrationCount === 22`, `missingMigrations=[]`, `auditValid=true`, `executionStarted=false` e `remoteWrites=false`. O painel deve mostrar as migrations e auditoria como válidas. A fronteira R2/R3 deve mostrar nonce/handlers OFF, autoaprovação de agente bloqueada e atomicidade D1 preparada, porém runtime OFF.

Não existe endpoint de emissão/consumo de nonce nem handler sensível habilitado nesta fase. O endpoint de revisão de tarefa exige identidade Cloudflare Access validada no servidor e registra a decisão humana, mas não cria lease, não inicia execução e não substitui a aprovação R2/R3 vinculada ao nonce. Por isso, replay, concorrência, payload/owner mismatch e rollback remoto não devem ser simulados por chamadas inventadas. A suíte SQLite/D1 local em CI cobre emissão Access-bound, replay, expiração, owner/payload/action/resource mismatch, fencing stale, concorrência, rollback e integração de claimTask: lease + reserva + consumo de nonce + quota + WLF-AUDIT no mesmo D1 batch. O que ainda falta é rotear o endpoint privado de emissão/entrega de nonce e ativar o runtime no Worker; esses caminhos permanecem OFF. A validação remota só será permitida após publicação protegida e revisão humana.

Não cole tokens ou cookies em terminal compartilhado, chat ou logs. Depois do passo manual, validar antes de qualquer deploy de preview:

- Access: proprietário permitido; anônimo, outro usuário e identidade forjada bloqueados.
- D1: migrations 0001–0022; integridade da cadeia de auditoria; sem criação de dados artificiais.
- Worker: `WLF_OWNER_EMAIL` cadastrado como secret, MCP desligado, execução real desligada.
- Rotinas: fixtures sintéticas R0/R1 apenas em testes; não são executadas no runtime. Sem rede, modelo, fila ou efeitos externos. O cron horário existe no preview, mas a execução fica `PAUSED` quando o Secret `WLF_AI_OS_ROUTINES_KILL_SWITCH` está ausente ou `true`; só roda com as duas flags `WLF_AI_OS_ROUTINES_ENABLED` e `WLF_AI_OS_ROUTINES_EXECUTOR_ENABLED` ativas e Secret `false`.
- Testes locais adversariais: nonce expirado/reutilizado, owner/payload/action/resource mismatch, fencing stale e rollback de batch; não simular gravações remotas.
- Nenhuma rota pública, DNS, Custom Domain ou alteração do Worker fiscal.

**Rollback:** manter o Worker sem rota/URL, desabilitar o binding `DB` no config local e não executar deploy. Não apagar tabelas de auditoria nem registros append-only. O banco de preview pode ser removido somente após confirmação de que não contém evidência necessária.

## 8. Estado atual

- D1 local: **22 migrations, smoke e constraints aprovados no CI**.
- D1 remoto: **não verificado após a migration 0022**; o monitor parou antes de SQL porque TMP_CF_D1_TOKEN está vazio.
- Fila Cloudflare: **não criada** (intencional).
- Worker administrativo Preview: **build Cloudflare aprovado** para commit 76d12e63b1f9da135170092405073a82c0747c95, Build ID 06a3a076-e039-45cc-b74a-79054a9e1eca, Version ID f0db5c1c-1ddf-4f32-9c13-bd7e08aff305.
- Access: **3/3 bloqueios remotos aprovados** no run #52138039463; ownerSessionVerified=false.
- D1 remoto: **bloqueado antes de executar SELECT**; CLOUDFLARE_ACCOUNT_ID presente, secret TMP_CF_D1_TOKEN vazio.
- Runtime autenticado: **pendente** — runtime.release.id, runtime.radarSnapshot, diagnostics.radarCollector, generatedAt, snapshot executivo e GET/HEAD /api/agent-memory ainda não foram lidos em sessão do proprietário.
- Endpoint /api/agent-memory: **GET/HEAD read-only e owner-only no código/testes da PR #442; Access bloqueia anônimos; payload interno não verificado**.
- Fronteira R2/R3: **handlers, nonce e executor OFF**.
- Worker fiscal de produção: **intocado**; o secret CLOUDFLARE_API_TOKEN dele não foi reutilizado.
- Admin público: **não**.
- DNS: **nenhum registro criado ou alterado**.
- Custos: **zero** — sem plano pago, novas dependências, serviços pagos, chamadas de modelo ou gravações remotas.

## 9. Checklist de configuração do Cloudflare Preview (sem segredos)

Este checklist é executado no painel Cloudflare pelo proprietário. Não copie valores de Secrets, tokens, cookies, IDs de banco ou conteúdo de variáveis secretas para Git, issues, PRs, logs ou ChatGPT.

### A. Workers Builds

- [ ] Confirmar que Workers Builds está conectado ao repositório `walisonlf/walisonlf.github.io`.
- [ ] Confirmar que o build usa a branch `main` e o workflow/script de Preview já existente; não selecionar o Worker fiscal de produção.
- [ ] Confirmar que o ambiente Workers Builds fornece `WORKERS_CI_COMMIT_SHA`; o script de deploy falha fechado se a variável não for um SHA de 40 caracteres e injeta o valor em `WLF_ADMIN_WORKER_COMMIT` no TOML temporário, sem segredo adicional.
- [ ] Confirmar que o diretório/configuração de Wrangler selecionado é exclusivamente `wrangler.wlf-ai-os.preview.local.toml` (configuração local ignorada) ou o mecanismo de configuração Preview já documentado para o build.
- [ ] Confirmar que o comando de build/teste termina antes do deploy e que falhas bloqueiam publicação.
- [ ] Confirmar que o destino é somente o Worker administrativo de Preview; não adicionar rota, domínio customizado ou DNS.
- [ ] Não criar novo workflow de deploy se o existente já atender a estes critérios.

### B. Variáveis e Secrets (nomes apenas)

- [ ] Definir `WLF_PREVIEW_D1_DATABASE_ID` no escopo protegido de Workers Builds/ambiente Preview, com o ID real obtido diretamente no Cloudflare. Não colocar o valor em arquivo versionado, variável pública, argumento de linha de comando, output ou log.
- [ ] Para o smoke remoto D1 read-only, adicionar um token Cloudflare dedicado e mínimo como GitHub Actions secret `TMP_CF_D1_TOKEN`. O log de 27/12 confirmou que `CLOUDFLARE_ACCOUNT_ID` já existe, mas `TMP_CF_D1_TOKEN` está ausente/vazio. Não reutilizar `CLOUDFLARE_API_TOKEN` do Worker fiscal de produção; não colar o token no chat.
- [ ] Configurar `WLF_OWNER_EMAIL` como **Secret** do Worker administrativo Preview (não como variável pública). O valor deve ser o e-mail do proprietário autorizado. Não registrar seu valor em logs ou documentação.
- [ ] Confirmar que nenhum desses valores está configurado no Worker fiscal de produção por causa desta tarefa.
- [ ] Confirmar que os kill switches de execução, MCP, rotinas e efeitos externos continuam OFF. Não ativar cron/rotinas para concluir o deploy.

### C. Cloudflare Access

- [ ] Manter a aplicação Access existente protegendo o hostname `workers.dev` do Preview.
- [ ] Permitir somente a identidade do proprietário.
- [ ] Confirmar que não há bypass, política pública, regra temporária permissiva ou exceção para paths da API.
- [ ] Confirmar que requests anônimos e identidade forjada são bloqueados/redirecionados.
- [ ] Não desativar Access para facilitar healthcheck ou smoke.

### D. Pré-publicação

No ambiente autenticado do proprietário, executar o preflight local já existente e verificar o resultado sem compartilhar os valores:

```bash
npm run wlf-ai-os:preview:local-preflight
npm run wlf-ai-os:d1:local:smoke
npm run wlf-ai-os:d1:runtime:smoke
npm run wlf-ai-os:preview:dry-run:local
npm run wlf-ai-os:check-ui
```

- [ ] Confirmar que o preflight valida o binding D1 apenas no Preview e ausência dele em produção.
- [ ] Confirmar que migrations locais esperadas estão na faixa 0001–0022.
- [ ] Consultar migrations remotas antes de aplicar qualquer alteração. Aplicar somente migrations pendentes no banco `wlf-ai-os-preview`, nunca no banco/Worker de produção.
- [ ] Se houver divergência, migration desconhecida, binding adicional, rota pública ou kill switch ligado, interromper e não publicar.

### E. Smoke autenticado pós-build — ação do proprietário

Somente depois de A–D estarem comprovados, executar o comando de publicação existente no ambiente Workers Builds autorizado. Não usar deploy manual alternativo nem publicar o Worker fiscal.

Após a publicação, entrar no painel usando a sessão normal do proprietário e registrar apenas status/resultado, sem cookies ou tokens:

- [ ] `/api/health`: HTTP esperado, `runtime.release.id igual ao SHA do commit implantado e runtime.release.version = WLF-ADMIN-WORKER/2026.12.27.3`, estado D1, migrations e auditoria.
- [ ] `/api/operations`: snapshot autenticado atualizado, sem declarar agentes em execução sem evento real observado.
- [ ] Radar: confirmar `GET /radar-status.json` com status completo, fontes e timestamp recente; o Worker privado deve consultar esse endpoint sem cache e sem fallback antigo.
- [ ] Agentes: comparar quantidade cadastrada com execuções efetivamente observadas; execução real deve permanecer OFF.
- [ ] Registro D1: leitura/diagnóstico somente; usar dados sintéticos e confirmar auditoria válida; não criar tarefas que acionem consumidores/handlers.
- [ ] Confirmar que Cloudflare Queue permanece não criada/não conectada e que D1 ledger não é descrito como Queue.
- [ ] Executar o smoke remoto sem credenciais para confirmar bloqueio anônimo/identidade forjada; depois, validar os endpoints acima somente na sessão Access autenticada do proprietário.

**Estado desta checklist:** o monitor #52138039463 comprovou 3/3 bloqueios Access em /api/agent-memory, mas D1 não foi consultado porque TMP_CF_D1_TOKEN está vazio. A sessão autenticada do proprietário também não foi verificada. Adicionar o secret D1 dedicado e executar workflow_dispatch; depois, conferir runtime.release e os GETs protegidos na sessão Access do proprietário.



## Estado remoto verificado pelo proprietário

A Central administrativa permanece privada: o Worker autentica ctx.access via resolveOwnerPrincipal antes de responder qualquer rota, inclusive /api/health, /api/operations e /api/agent-memory. Não publique esses endpoints nem crie bypass de autenticação para smoke. O monitor #52138039463 consultou /api/agent-memory sem cookies em três cenários e obteve HTTP 302 nos três; ownerSessionVerified=false. O mesmo monitor tentou iniciar a auditoria D1 read-only, mas interrompeu antes de SQL porque CLOUDFLARE_API_TOKEN estava vazio (secret TMP_CF_D1_TOKEN ausente/vazio). CLOUDFLARE_ACCOUNT_ID estava presente. Não reutilizar o secret CLOUDFLARE_API_TOKEN do Worker fiscal. A sessão autenticada pós-PR #451 permanece pendente. A fila Cloudflare Queue continua desativada; o modo é D1 outbox only.


## Medições de metas e propostas de aprendizado no D1 (migration 0020)

A migration `0020_wlf_ai_os_owner_goals_learning.sql` cria três registros no D1 exclusivo `wlf-ai-os-preview`: medições agregadas do proprietário, propostas de aprendizado e trilha de auditoria. É idempotente (`IF NOT EXISTS`), mantém medições e auditoria imutáveis e não armazena nomes, CPF/CNPJ, documentos fiscais, contatos, feedback livre ou payloads de clientes.

O fluxo de Workers Builds gera a configuração temporária exclusivamente para `wlf-ai-os-admin-preview` e `wlf-ai-os-preview`, aplica migrations D1 pendentes nesse banco de preview e só então publica o Worker. O identificador do banco e as credenciais continuam somente em variáveis/secrets do ambiente de build. Não há configuração de produção neste caminho.

No painel privado, o proprietário pode registrar uma medição agregada por meta e mês, informando também a etapa M1/M2/M3 usada para comparar com a rampa versionada. O endpoint exige `resolveOwnerPrincipal`, POST same-origin, schema fechado, números não negativos, consistência do funil e fonte de evidência selecionada em enumeração controlada (sem campo de texto livre). A gravação e o evento de auditoria são feitos em lote D1; duplicidade para a mesma meta/mês é recusada. Progresso é calculado somente quando existe medição e alvo versionado comparável. Metas técnicas usam apenas evidências do código e das seis fixtures sintéticas; zero chamadas configuradas não é apresentado como prova de fatura real.

A rotina horária e o botão manual podem criar propostas deduplicadas somente a partir de metas ainda sem medição e de execuções reais presentes no ledger D1. Todas entram como `pending_human_approval`. Aprovar altera apenas o estado para `approved_manual_followup`, registra o proprietário na auditoria e cria uma tarefa manual futura; não altera skill, meta, permissão, runtime ou Worker. Rejeitar também é auditado. Não há autoaprovação, autoaplicação, modelo, chamada externa, fila ou gasto pago. O smoke autenticado e a revisão das propostas continuam sendo responsabilidade do proprietário.


A migration `0021_wlf_ai_os_goal_evidence_source_enum.sql` reforça a privacidade: a fonte da medição é selecionada em uma lista fechada por tipo de meta (controle financeiro agregado, contratos assinados sem identificação, CRM agregado, agenda de entregas ou apontamento agregado). A API não aceita texto livre para evidência e o próprio D1 rejeita qualquer código fora da enumeração permitida para aquela meta.


## Radar Tributário: coletor real, endpoint público e agente

O painel administrativo, o diagnóstico de saúde e a visão executiva usam GET /api/operations e GET /api/health. Em cada requisição autenticada, o Worker consulta https://wlfsolucoesfiscais.online/radar-status.json com cache: no-store e parâmetro de atualização, sem fallback para JSON embutido no bundle. O endpoint estático é gerado a partir de src/data/radar-status.json; novas coletas publicadas pelo pipeline do site aparecem automaticamente no painel e na página pública, sem republicação manual do Worker.

A visão separa: (a) snapshot disponível/indisponível; (b) coleta completa/parcial/falhada; (c) fontes que responderam e falharam, nominalmente; (d) atualidade recente/desatualizada/relógio inconsistente. Coleta falhada nunca é marcada como saudável. Em falha de leitura, a UI limpa valores anteriores e mostra indisponibilidade, sem apresentar snapshot histórico como atual. O último sucesso integral aparece somente como histórico. O payload inclui generatedAt, runtime.release, runtime.radarSnapshot e diagnostics.radarCollector; o release do Worker é ligado ao SHA do commit do Workers Builds via variável não secreta WORKERS_CI_COMMIT_SHA e binding CF_VERSION_METADATA.

O snapshot informa retrievedAt, tentativa atual, última coleta integral, status completa/parcial/falha, cada fonte, itens lidos, erros, atualidade e próxima janela horária. A coleta das fontes oficiais segue o agendamento do GitHub e pode atrasar; horário previsto nunca é prova de execução.

As dimensões do Radar não devem ser confundidas:

1. **Disponibilidade do snapshot:** o Worker consulta o JSON público em cada requisição autenticada, com cache: no-store; disponibilidade não significa que a coleta foi bem-sucedida.
2. **Resultado da coleta:** complete, partial ou failed. Uma coleta falhada nunca é saudável, mesmo quando todas as fontes individuais responderam.
3. **Saúde nominal das fontes:** cada fonte tem nome, estado, itens lidos e erro, quando houver.
4. **Atualidade:** fresh, stale ou clock_skew. Relógio futuro não é mascarado como dado recente. O último sucesso integral é mostrado apenas como histórico.
5. **Demonstração sintética R0:** removida da interface/runtime pela PR #440. Fixtures artificiais permanecem somente em testes; não alimentam o painel nem o estado operacional.
6. **Agente Radar:** o ciclo interno determinístico só é considerado executado quando o ledger D1 registrar hash válido. O coletor e o agente são separados; sem efeitos externos.

A indisponibilidade do snapshot não usa dados antigos como atuais. A disponibilidade do snapshot não ativa o agente, não cria tarefas e não concede permissões de publicação ou execução. A Cloudflare Queue/consumer permanece desativada.

Na leitura pública pós-publicação do run #52138039520, às 13:33:15 (Brasília), o JSON reportou coleta completa, 9/9 fontes respondendo, 144 itens únicos, zero novos e zero fontes com falha. O snapshot coletado às 11:09:26.412 tinha idade aproximada de 2h24m no smoke. Esse é o estado do snapshot público, não evidência de ciclo do agente nem de sessão autenticada do Worker.
