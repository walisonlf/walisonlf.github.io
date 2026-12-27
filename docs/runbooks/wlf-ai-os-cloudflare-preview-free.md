# Runbook — ativação privada do WLF AI OS em Cloudflare Free

## Estado corrente — 27/12/2026 (substitui os estados históricos abaixo)

O proprietário confirmou plano Cloudflare Free, Access owner-only, binding D1 `wlf-ai-os-preview` exclusivo do Worker administrativo de Preview e smoke remoto autenticado histórico com 21/21 migrations, health, operations e painel OK. A migration 0023 foi incluída depois; o código `inspectPreviewD1` exige 23 migrations, schema obrigatório e auditoria em cada `/api/health`, mas o estado remoto pós-0023 depende de novo GET autenticado. Após a PR #431, Workers Builds reportou sucesso (build `748440d3-d07e-4391-9e7b-6c0474d16bf6`, versão `20d7e80e-c2b1-4bb1-91b2-20db8fa7b96c`). A confirmação visual autenticada posterior a esse build e a leitura independente do Access/Secrets não foram realizadas nesta sessão; não contornar Access.

O procedimento de provisionamento/migration inicial abaixo é histórico e **não deve ser repetido** para o D1 existente. Não recriar banco, não reaplicar migrations manualmente, não alterar Access/DNS e não publicar Worker fiscal. A fila Cloudflare Queue permanece intencionalmente ausente; a fila lógica usa D1.

- **Pré-requisito para qualquer manutenção futura:** sessão Wrangler/Cloudflare autenticada pelo proprietário e configuração local ignorada; usar somente o D1 existente `wlf-ai-os-preview`.
- **Pré-requisito para executar comandos:** sessão Wrangler autenticada no terminal do proprietário e arquivo local ignorado com o Database ID.
- **Objetivo:** provisionar somente um D1 descartável de preview, mantendo o painel atrás de Cloudflare Access.
- **Proibições:** não criar DNS, rota ou custom domain; não usar plano pago; não criar Cloudflare Queue nem cron de produção; não ativar MCP, agentes reais ou handlers sensíveis. O preview já declara um cron horário, mas as rotinas permanecem pausadas enquanto o Secret `WLF_AI_OS_ROUTINES_KILL_SWITCH` estiver ausente ou `true`.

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

O preflight não imprime nem devolve o Database ID. Além de validar o TOML local, confere que existe exatamente um bloco D1, com um único binding `DB` para `wlf-ai-os-preview`; que os TOMLs do Worker administrativo de produção e do Worker fiscal não contêm D1 nem referência ao banco de preview; que o template versionado contém apenas placeholder; e que `git check-ignore` confirma que `wrangler.wlf-ai-os.preview.local.toml` está ignorado. Também falha se encontrar outro Worker, rota, domínio, binding extra, flag diferente de `false` ou conjunto de migrations diferente de 0001–0021. Se falhar, não aplique migrations nem publique o Worker.

## 5. Aplique e confira migrations no D1 remoto — somente depois do preflight verde

Antes de qualquer gravação remota, confirme no Dashboard que o Worker administrativo de preview continua protegido por Access e que o binding `DB` aponta para `wlf-ai-os-preview`. Confirme também que o secret `WLF_OWNER_EMAIL` está configurado no Worker de preview, sem revelar ou copiar seu valor. Se qualquer confirmação falhar, pare.

No terminal autenticado do proprietário:

```bash
npm run wlf-ai-os:preview:local-preflight
npx --yes wrangler@4 d1 migrations list wlf-ai-os-preview --remote --config wrangler.wlf-ai-os.preview.local.toml
npx --yes wrangler@4 d1 migrations apply wlf-ai-os-preview --remote --config wrangler.wlf-ai-os.preview.local.toml
npx --yes wrangler@4 d1 migrations list wlf-ai-os-preview --remote --config wrangler.wlf-ai-os.preview.local.toml
```

A primeira listagem é obrigatória. Se mostrar todas as migrations 0001–0021 como **Applied**, pule o comando `apply` e execute somente a listagem final de conferência. Se houver migrations **Pending**, execute `apply` uma única vez e confira novamente. Se a listagem mostrar qualquer versão inesperada, erro, banco diferente ou migration já aplicada com falha, pare; não tente corrigir manualmente. Não use qualquer outro nome de banco. Não execute migrations em produção.

**Rollback seguro:** migrations D1 não têm rollback automático confiável. Se uma migration falhar, interrompa o procedimento, não publique o Worker e preserve os registros append-only. Para corrigir schema já aplicado, use uma migration nova, aditiva e revisada; nunca apague a cadeia de auditoria nem tente desfazer manualmente nonce/lease. Se for necessário abandonar o preview, primeiro mantenha o Worker sem publicação/rota e só remova o banco depois de confirmação humana de que nenhuma evidência precisa ser preservada.

## 6. Por que não criar Cloudflare Queues agora

O projeto já tem uma fila lógica transacional no D1: `wlf_ai_tasks` e seus estados/leases/auditoria. Não existe consumidor Cloudflare Queues implementado; criar uma fila física agora adicionaria um segundo sistema sem benefício e sem idempotência/DLQ validados.

Queues estão disponíveis no Free, mas limitadas a 10.000 operações/dia e 24 horas de retenção. Só considerar uma fila física em ADR separado, após implementar consumidor idempotente, retry, dead-letter, deduplicação e testes de replay. Até lá, não criar queue, producer ou consumer.

## 7. Smoke adversarial remoto e validação do painel

Com a URL workers.dev do preview já protegida por Access, execute somente os casos sem credenciais:

```bash
WLF_PREVIEW_URL="https://wlf-ai-os-admin-preview.SEU-SUBDOMINIO.workers.dev" npm run wlf-ai-os:preview:remote-smoke
```

O script aceita somente a origem HTTPS exata no padrão `wlf-ai-os-admin-preview.SUBDOMINIO.workers.dev` (sem porta não padrão, caminho, query ou fragmento) e executa GET sem cookies para os casos anônimo, header de proprietário forjado e header de outra identidade. O guard compara o hostname inteiro, não uma substring. Todos devem receber redirect de Access (3xx) ou bloqueio (401/403); qualquer 2xx reprova o smoke. O script não usa token, não envia dados e não grava nada. Ele não prova que uma pessoa real com outra conta foi autenticada; faça esse teste em janela privada usando outra identidade, sem compartilhar cookies.

Depois de migrations e publicação do Worker administrativo de preview (somente se Access e `WLF_OWNER_EMAIL` estiverem confirmados), entre como Walison e abra o painel. O endpoint read-only `/api/health` deve confirmar `runtime.database.state=connected_audited`, `migrationCount >= 21`, `missingMigrations=[]`, `auditValid=true`, `executionStarted=false` e `remoteWrites=false`. O painel deve mostrar as migrations e auditoria como válidas. A fronteira R2/R3 deve mostrar nonce/handlers OFF, autoaprovação de agente bloqueada e atomicidade D1 preparada, porém runtime OFF.

Não existe endpoint de emissão/consumo de nonce nem handler sensível habilitado nesta fase. O endpoint de revisão de tarefa exige identidade Cloudflare Access validada no servidor e registra a decisão humana, mas não cria lease, não inicia execução e não substitui a aprovação R2/R3 vinculada ao nonce. Por isso, replay, concorrência, payload/owner mismatch e rollback remoto não devem ser simulados por chamadas inventadas. A suíte SQLite/D1 local em CI cobre emissão Access-bound, replay, expiração, owner/payload/action/resource mismatch, fencing stale, concorrência, rollback e integração de claimTask: lease + reserva + consumo de nonce + quota + WLF-AUDIT no mesmo D1 batch. O que ainda falta é rotear o endpoint privado de emissão/entrega de nonce e ativar o runtime no Worker; esses caminhos permanecem OFF. A validação remota só será permitida após publicação protegida e revisão humana.

Não cole tokens ou cookies em terminal compartilhado, chat ou logs. Depois do passo manual, validar antes de qualquer deploy de preview:

- Access: proprietário permitido; anônimo, outro usuário e identidade forjada bloqueados.
- D1: migrations 0001–0021; integridade da cadeia de auditoria; sem dados reais.
- Worker: `WLF_OWNER_EMAIL` cadastrado como secret, MCP desligado, execução real desligada.
- Rotinas: somente fixtures sintéticas R0/R1, sem rede, modelo, fila ou efeitos externos. O cron horário existe no preview, mas a execução fica `PAUSED` quando o Secret `WLF_AI_OS_ROUTINES_KILL_SWITCH` está ausente ou `true`; só roda com as duas flags `WLF_AI_OS_ROUTINES_ENABLED` e `WLF_AI_OS_ROUTINES_EXECUTOR_ENABLED` ativas e Secret `false`.
- Smoke adversarial: nonce expirado/reutilizado, owner/payload/action/resource mismatch, fencing stale e rollback de batch.
- Nenhuma rota pública, DNS, Custom Domain ou alteração do Worker fiscal.

**Rollback:** manter o Worker sem rota/URL, desabilitar o binding `DB` no config local e não executar deploy. Não apagar tabelas de auditoria nem registros append-only. O banco de preview pode ser removido somente após confirmação de que não contém evidência necessária.

## 8. Estado atual

- D1 remoto: **binding e smoke autenticado 21/21 confirmados pelo proprietário antes da migration 0022; probe atual exige 23/23, aguardando confirmação autenticada pós-migration**.
- Fila Cloudflare: **não criada** (intencional).
- D1 local SQLite: **validado em CI**.
- Worker administrativo Preview: **Workers Builds concluiu build/version após PR #431; a confirmação visual autenticada após esse build permanece pendente do proprietário**.
- Preflight local: **valida isolamento Preview × produção, `git check-ignore`, kill switches e conjunto local completo 0001–0023; não prova conectividade remota**.
- Smoke remoto autenticado: **o proprietário confirmou 21/21 antes da migration 0022; health/operations/painel pós-0023 precisam de nova leitura autenticada. Smoke adversarial anônimo não foi repetido nesta auditoria**.
- Fronteira R2/R3: **estado exibido no painel e `/api/health`; revisão humana de tarefa Access-bound separada da aprovação de execução; primitives de nonce Access-bound, consumo atômico por trigger D1 e lease+reserva+WLF-AUDIT em batch único preparados e testados localmente; endpoint Worker de nonce e runtime executor não roteados; handlers, nonce e executor OFF**.
- Worker fiscal de produção: **intocado**.
- Admin público: **não**.
- DNS: **nenhum registro criado ou alterado**.


## 9. Checklist de configuração do Cloudflare Preview (sem segredos)

Este checklist é executado no painel Cloudflare pelo proprietário. Não copie valores de Secrets, tokens, cookies, IDs de banco ou conteúdo de variáveis secretas para Git, issues, PRs, logs ou ChatGPT.

### A. Workers Builds

- [ ] Confirmar que Workers Builds está conectado ao repositório `walisonlf/walisonlf.github.io`.
- [ ] Confirmar que o build usa a branch `main` e o workflow/script de Preview já existente; não selecionar o Worker fiscal de produção.
- [ ] Confirmar que o diretório/configuração de Wrangler selecionado é exclusivamente `wrangler.wlf-ai-os.preview.local.toml` (configuração local ignorada) ou o mecanismo de configuração Preview já documentado para o build.
- [ ] Confirmar que o comando de build/teste termina antes do deploy e que falhas bloqueiam publicação.
- [ ] Confirmar que o destino é somente o Worker administrativo de Preview; não adicionar rota, domínio customizado ou DNS.
- [ ] Não criar novo workflow de deploy se o existente já atender a estes critérios.

### B. Variáveis e Secrets (nomes apenas)

- [ ] Definir `WLF_PREVIEW_D1_DATABASE_ID` no escopo protegido de Workers Builds/ambiente Preview, com o ID real obtido diretamente no Cloudflare. Não colocar o valor em arquivo versionado, variável pública, argumento de linha de comando, output ou log.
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

- [ ] `/api/health`: HTTP esperado, `WLF-ADMIN-WORKER/2026.12.27.1`, estado D1, migrations e auditoria.
- [ ] `/api/operations`: snapshot autenticado atualizado, sem declarar agentes em execução sem evento real observado.
- [ ] Radar: confirmar `GET /radar-status.json` com status completo, fontes e timestamp recente; o Worker privado deve consultar esse endpoint sem cache e sem fallback antigo.
- [ ] Agentes: comparar quantidade cadastrada com execuções efetivamente observadas; execução real deve permanecer OFF.
- [ ] Registro D1: leitura/diagnóstico somente; usar dados sintéticos e confirmar auditoria válida; não criar tarefas que acionem consumidores/handlers.
- [ ] Confirmar que Cloudflare Queue permanece não criada/não conectada e que D1 ledger não é descrito como Queue.
- [ ] Executar o smoke remoto sem credenciais para confirmar bloqueio anônimo/identidade forjada; depois, validar os endpoints acima somente na sessão Access autenticada do proprietário.

**Estado desta checklist:** a configuração inicial e o smoke autenticado 21/21 foram confirmados pelo proprietário antes do build pós-PR #431. A nova verificação visual após o build permanece dependente da sessão Access do proprietário; o build do Worker e o deploy Pages são evidências distintas.



## Estado remoto verificado pelo proprietário

A Central administrativa permanece privada: o Worker autentica `ctx.access` via `resolveOwnerPrincipal` antes de responder qualquer rota, inclusive `/api/health` e `/api/operations`. Não publique esses endpoints nem crie bypass de autenticação para smoke. Em 27/12/2026, o proprietário confirmou no navegador autenticado que `wlf-ai-os-admin-preview` estava ativo, conectado ao Git e que `/api/health`, `/api/operations` e painel responderam OK com D1 conectado/auditado, migrations 21/21 e ledger íntegro antes da migration 0022. Essa confirmação é evidência do proprietário, não leitura independente nesta sessão. O probe pós-0023 exige 23/23; não inferir execução de cron a partir do smoke histórico. Essa confirmação é evidência do proprietário, não substitui a verificação independente de cada novo deploy. A fila Cloudflare Queue continua desativada; o modo é D1 outbox only.


## Medições de metas e propostas de aprendizado no D1 (migration 0020)

A migration `0020_wlf_ai_os_owner_goals_learning.sql` cria três registros no D1 exclusivo `wlf-ai-os-preview`: medições agregadas do proprietário, propostas de aprendizado e trilha de auditoria. É idempotente (`IF NOT EXISTS`), mantém medições e auditoria imutáveis e não armazena nomes, CPF/CNPJ, documentos fiscais, contatos, feedback livre ou payloads de clientes.

O fluxo de Workers Builds gera a configuração temporária exclusivamente para `wlf-ai-os-admin-preview` e `wlf-ai-os-preview`, aplica migrations D1 pendentes nesse banco de preview e só então publica o Worker. O identificador do banco e as credenciais continuam somente em variáveis/secrets do ambiente de build. Não há configuração de produção neste caminho.

No painel privado, o proprietário pode registrar uma medição agregada por meta e mês, informando também a etapa M1/M2/M3 usada para comparar com a rampa versionada. O endpoint exige `resolveOwnerPrincipal`, POST same-origin, schema fechado, números não negativos, consistência do funil e fonte de evidência selecionada em enumeração controlada (sem campo de texto livre). A gravação e o evento de auditoria são feitos em lote D1; duplicidade para a mesma meta/mês é recusada. Progresso é calculado somente quando existe medição e alvo versionado comparável. Metas técnicas usam apenas evidências do código e das seis fixtures sintéticas; zero chamadas configuradas não é apresentado como prova de fatura real.

A rotina horária e o botão manual podem criar propostas deduplicadas somente a partir de metas ainda sem medição e de execuções reais presentes no ledger D1. Todas entram como `pending_human_approval`. Aprovar altera apenas o estado para `approved_manual_followup`, registra o proprietário na auditoria e cria uma tarefa manual futura; não altera skill, meta, permissão, runtime ou Worker. Rejeitar também é auditado. Não há autoaprovação, autoaplicação, modelo, chamada externa, fila ou gasto pago. O smoke autenticado e a revisão das propostas continuam sendo responsabilidade do proprietário.


A migration `0021_wlf_ai_os_goal_evidence_source_enum.sql` reforça a privacidade: a fonte da medição é selecionada em uma lista fechada por tipo de meta (controle financeiro agregado, contratos assinados sem identificação, CRM agregado, agenda de entregas ou apontamento agregado). A API não aceita texto livre para evidência e o próprio D1 rejeita qualquer código fora da enumeração permitida para aquela meta.


## Radar Tributário: coletor real, endpoint público e agente

O painel administrativo, o diagnóstico de saúde e a visão executiva usam `GET /api/operations` e `GET /api/health`. Em cada requisição autenticada, o Worker consulta `https://wlfsolucoesfiscais.online/radar-status.json` com `cache: no-store` e parâmetro de atualização, sem fallback para JSON embutido no bundle. O endpoint estático é gerado no mesmo build do site a partir de `src/data/radar-status.json`; portanto o painel acompanha a última versão publicada no Pages sem precisar reconstruir o Worker.

O snapshot informa o horário em que o site foi consultado (`retrievedAt`), a última tentativa e coleta integral, o status completa/parcial/falha, cada fonte, itens lidos, erros e a próxima janela horária. A consulta do endpoint é ao vivo; a coleta das fontes oficiais é horária no minuto 17 UTC e pode sofrer atraso do agendador GitHub. Se o endpoint falhar, o painel mostra indisponível e não usa dados antigos. O cronograma previsto nunca é tratado como prova de execução.

Três estados não devem ser confundidos:

1. **Coletor real somente leitura:** endpoint público do site consultado ao vivo pelo Worker, timestamp de consulta, última coleta efetiva e estado individual das fontes.
2. **Demonstração sintética R0:** fixture isolada, com dados fictícios, sem coleta, sem persistência e sem efeitos.
3. **Agente Radar:** o ciclo interno determinístico está autorizado e pode analisar o snapshot real; só é considerado executado quando o ledger D1 registrar hash válido. Coletor e agente são separados; sem efeitos externos.

A disponibilidade do snapshot não ativa o agente, não cria tarefas e não concede permissões de publicação ou execução. A Cloudflare Queue/consumer permanece desativada.
