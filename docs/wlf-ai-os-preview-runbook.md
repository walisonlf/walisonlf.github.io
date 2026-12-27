# WLF AI OS — runbook de ativação do preview protegido

**Estado atualizado em 27/12/2026:** Walison confirmou manualmente o plano Cloudflare Free (sem trial/upgrade), Cloudflare Access restrito somente ao Walison inclusive nos previews, e D1 `wlf-ai-os-preview` vinculado somente ao Worker administrativo de preview. O workflow GitHub Actions #52023611614 concluiu com sucesso a conferência de 0001–0018 antes da aplicação e de 0001–0019 depois. Essas evidências não substituem a leitura autenticada do estado do Worker/Access/secret nem provam que o preview já esteja executando o SHA atual da main.

## Objetivo e escopo

Publicar somente o Worker isolado `wlf-ai-os-admin-preview` em `workers.dev`, protegido pelo Cloudflare Access. O binding `DB` foi confirmado pelo proprietário como apontando exclusivamente para o D1 de preview `wlf-ai-os-preview`. O workflow #52023611614 confirmou as migrations 0001–0018 aplicadas antes da operação, aplicou 0019 e validou 0001–0019 depois (`guard_before_ok` e `guard_after_ok`). Isso não autoriza uso de dados reais nem ações externas.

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
- o MCP permanece desligado pelos kill switches do preview; não executar submissão ou listagem persistida nesta etapa, mesmo com D1 conectado;
- não inicia agentes, não executa tarefas e não habilita ações externas.

A CI executa testes, simulação local de Access e `wrangler deploy --dry-run`. Isso valida o código e a configuração local, **não** comprova o SHA atualmente publicado no Worker preview, o valor do secret de kill switch ou a leitura autenticada do Access. O preflight `wlf-ai-os:preview:preflight` verifica somente os contratos estáticos; seu resultado `static_checks_passed_remote_state_unverified` significa que os checks de código passaram, não que a infraestrutura remota foi consultada. O estado de Access/D1 informado pelo proprietário e a execução do workflow de migration são evidências separadas.


## Piloto visual sintético — Radar (R0, simulação somente leitura)

A interface inclui um botão **Executar demonstração** e o endpoint autenticado `GET /api/demo/radar`. Isto é um simulador determinístico e não ativa o agente Radar nem chama o executor.

- Fixture fixa: `WLF-DEMO-RADAR-001`, conteúdo fictício com rótulos `SINTÉTICO`, `DEMONSTRAÇÃO` e `SEM VALOR OPERACIONAL`.
- Mapeamento fixo: `radar → classify_public_item → classify_cached_public_item → cached_public_items → read → R0`.
- O servidor calcula SHA-256 do payload canônico. Nenhum dado é aceito do navegador; query string é rejeitada.
- O endpoint só aceita GET/HEAD, exige a identidade Cloudflare Access validada pelo Worker e o secret de proprietário já previsto no runbook.
- Sem D1, fila, ledger, nonce, modelo, chamada externa, persistência, gravação, tarefa, lease ou efeito colateral. É stateless e idempotente; replay devolve o mesmo hash. Concorrência de chamadas não compartilha estado nem reserva recursos.
- Limites da demonstração: um único fixture fixo, entrada do cliente de 0 bytes, resposta limitada a 4 KiB, R0, sem approval flow.
- O kill switch server-side é `WLF_SYNTHETIC_DEMO_ENABLED`; ausência ou valor diferente de `true` devolve 503. No config de preview está definido como `false`; o piloto sintético permanece desativado nesta etapa.
- O cartão do painel valida a resposta e apresenta o hash e os controles. Se o endpoint estiver desativado, não mostra resultado como sucesso.

**Limite importante:** este piloto prova autenticação do proprietário, roteamento protegido, hashing e apresentação de um resultado sintético. Não prova autorização transacional de execução real, ledger persistente, consumo de nonce em corrida ou execução de um agente. Esses controles continuam obrigatórios antes de qualquer ativação real.

## Condições antes do primeiro deploy

- A CI do PR que contém a versão a publicar deve estar verde no **mesmo SHA** que será usado no deploy. `npm run verify` e os smokes específicos do WLF AI OS são evidências distintas e ambos devem passar.
- Executar `npm run wlf-ai-os:preview:preflight` e exigir `ready_for_manual_access_setup` com todas as verificações aprovadas. O preflight lê somente arquivos versionados; não consulta Cloudflare, não comprova Access/secret remoto e nunca inicia deploy.
- A conta Cloudflare deve ter Zero Trust habilitado e o plano/limite de usuários deve ser confirmado diretamente no painel. Não presumir que a conta esteja configurada em um plano específico.
- Confirmar que o Worker `wlf-ai-os-admin-preview` ainda não existe. Se existir, verificar no painel o estado atual do Worker, do hostname e do secret antes de qualquer alteração.
- Conferir, em leitura, as políticas Access já existentes que possam corresponder ao hostname do preview e a hierarquia de Access da conta. Não presumir que a aplicação esteja sem regras anteriores.
- Conferir que não há intenção de ativar uma política ampla **Protect all Workers**. Não alterar políticas de Access existentes na conta.
- Não copiar e-mails, tokens, audience tags, secrets ou identificadores da conta para arquivos do repositório ou para esta documentação.
- A autorização para publicar o Worker, configurar Access e cadastrar o secret é explícita e separada. Confiança/autonomia para decisões de engenharia não substitui essas aprovações remotas.

## Sequência de publicação fail-closed

### 1. Primeiro deploy sem o secret

Somente após autorização explícita para publicar o preview e preflight aprovado, executar localmente, no diretório do repositório:

```bash
npm run wlf-ai-os:preview:preflight
npm run wlf-ai-os:preview:deploy:build
```

O comando de build deve ser exatamente `npm run wlf-ai-os:preview:deploy:build`. Em **Workers & Pages → wlf-ai-os-admin-preview → Settings → Build**, configurar o Deploy command com esse comando e criar a variável de build não secreta `WLF_PREVIEW_D1_DATABASE_ID` com o UUID do D1 já existente. Não colocar o UUID em arquivo versionado, secret, log ou comando salvo. O script gera um arquivo `wrangler.wlf-ai-os.preview.generated.local.toml` com permissão restrita, executa Wrangler com esse arquivo e o remove no final. Se a variável estiver ausente/inválida, o script encerra sem publicar. Não usar `wrangler.wlf-ai-os.preview.toml` diretamente para deploy depois que o binding DB existir: isso omite o binding e pode removê-lo do Worker.

O Worker exige simultaneamente `ctx.access.getIdentity()` e `WLF_OWNER_EMAIL` no servidor. Sem o secret, a resposta deve ser 401 mesmo para uma identidade que tenha passado pelo Access. Isso é uma barreira adicional, não substitui o Access: a URL `workers.dev` fica publicamente acessível por padrão quando habilitada. Não enviar nem divulgar a URL.

### 2. Proteger somente o Worker administrativo

No painel Cloudflare:

1. Abrir **Workers & Pages**.
2. Selecionar somente `wlf-ai-os-admin-preview`.
3. Abrir a aba **Access**.
4. Selecionar **Protect this Worker behind Access**.
5. Escolher **All traffic** para proteger a URL `workers.dev` do Worker e os previews.
6. Criar uma política **Allow → Include → Emails** e informar somente o endereço individual do proprietário. Não usar **Emails ending in** (domínio inteiro), **Everyone** ou **Login Methods** como regra de inclusão.
7. Antes de aplicar, abrir **Zero Trust → Access → Applications** e verificar se já existe uma aplicação por hostname ou caminho que corresponda ao endereço `workers.dev` do preview. Uma regra por hostname/caminho tem precedência sobre a regra Worker-level. Se existir uma aplicação correspondente, interromper a configuração e revisar suas políticas; não presumir que a nova regra Worker-level irá substituí-la.
8. Conferir também as políticas Worker-level já associadas ao preview e a política de conta **Protect all Workers**, caso exista. Para o mesmo Worker, a regra Worker-level é avaliada antes da regra geral de conta; uma regra por hostname/caminho é avaliada antes de ambas.
9. Na aplicação que efetivamente protegerá o endereço, verificar todas as políticas existentes. O Access avalia políticas **Bypass** e **Service Auth** antes de **Allow**; políticas adicionais ou mais amplas podem conceder acesso além do proprietário. Não deixar regras Bypass, Service Auth ou Allow amplas que atinjam o painel. Se houver qualquer regra que não seja claramente restrita ao proprietário, parar e revisar antes de aplicar.
10. Aplicar e confirmar que a política efetiva protege somente o Worker administrativo e admite apenas o endereço individual do proprietário.

**Não escolher**:
- **Protect all Workers**;
- destino `all_workers`;
- destino `all_preview_workers`;
- **Previews only**, porque essa opção não protege o hostname `workers.dev` do Worker.

A política Worker-level protege o Worker selecionado em seus hostnames, rotas, custom domains e previews. Não cobre outros Workers da conta. A hierarquia documentada é: aplicação por hostname/caminho primeiro, política Worker-level depois e política de conta para Workers por último. Por isso, a inspeção das regras anteriores é um requisito de segurança, não uma etapa opcional.

### 3. Cadastrar os segredos server-side do Worker

Somente depois de confirmar que o Access do Worker está aplicado, cadastrar os segredos no terminal local.

Primeiro, a identidade individual do proprietário:

```bash
npx wrangler@4 secret put WLF_OWNER_EMAIL --config wrangler.wlf-ai-os.preview.local.toml
```

Depois, a allowlist MCP. O valor deve ser somente o hostname exato emitido para o Worker (sem `https://`, caminho ou barra):

```bash
npx wrangler@4 secret put WLF_AI_OS_MCP_ALLOWED_HOSTS --config wrangler.wlf-ai-os.preview.local.toml
```

Digitar os valores nos prompts seguros do Wrangler. Nunca colocar valores:
- no chat;
- no código-fonte ou em arquivos TOML/JSON;
- em GitHub Actions;
- em variáveis `PUBLIC_*`;
- em logs, screenshots ou issues.

O e-mail deve corresponder à identidade devolvida pelo Cloudflare Access (a comparação no Worker normaliza maiúsculas/minúsculas e espaços). A allowlist deve conter somente hosts operados e protegidos por esta aplicação Access. Não usar curingas nem domínio público mais amplo.

## Testes de aceite após configurar Access e secret

Executar os testes em janela anônima e no navegador autenticado:

| Teste | Resultado exigido |
|---|---|
| Abrir `workers.dev` sem sessão | Access solicita autenticação ou bloqueia antes de servir o painel |
| Usuário não autorizado | Bloqueado pelo Access |
| Proprietário autenticado | HTML da Central retornado com status 200 |
| `GET /api/session` do proprietário | `authenticated=true`, `actor=owner`, capacidade somente `dashboard.read` e sem campo de e-mail |
| `GET /api/health` | `WLF-HEALTH/1.0`, binding D1 `binding_present`, diagnóstico de leitura do banco de preview, fila `not_connected`, Radar `read_only_not_connected`, modelo `not_enabled`, auditoria `not_observed` e ações externas desativadas |
| `GET /api/agents` | 9 agentes `registered_not_observed`; execução não observada e nenhum agente com direito de aprovar |
| `POST /api/session` autenticado | 405 |
| `POST /api/tasks` | Não executar neste fechamento: endpoint de escrita, mesmo que o D1 esteja conectado |
| `POST /api/tasks/:id/approval` autenticado | Não executar neste fechamento: endpoint de escrita/decisão |
| MCP com host fora da allowlist | 403 |
| MCP com host permitido | Catálogo de três ferramentas; `wlf_neuralese_validate` valida sem efeitos colaterais |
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
- os indicadores de banco, fila, Radar e modelo continuam declarados como desligados/não conectados;
- nenhum executor ou ação externa foi habilitado.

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

## Primeiro build Git conectado ao preview (26/12/2026)

O build Git do Worker administrativo de preview está conectado ao repositório. Antes de qualquer commit/merge que acione o build, o proprietário deve confirmar no painel que o Deploy command usa `npm run wlf-ai-os:preview:deploy:build` e que `WLF_PREVIEW_D1_DATABASE_ID` está configurada com o UUID do banco já vinculado. O repositório não consegue comprovar essas configurações autenticadas. Não fazer merge enquanto isso não estiver confirmado, pois o comando antigo com o TOML versionado sem D1 poderia remover o binding.

**Escopo do commit-gatilho:** esta PR acrescenta o wrapper de deploy com configuração temporária, testes e documentação. Não altera o runtime do Worker, o conteúdo do D1, Access, secrets, DNS, rotas, fila, agentes ou modelos. O merge na `main` também aciona GitHub Pages e o Workers Builds conectado; por isso, o Deploy command e a variável D1 devem ser conferidos antes do merge.

Antes do merge:
- confirmar CI verde no SHA exato do PR;
- confirmar o Deploy command e a variável de build D1 conforme descrito acima;
- confirmar que o script de deploy temporário está incluído no SHA do PR;
- não usar `[skip ci]`, pois o build Git conectado precisa receber o evento de push;
- não executar `deploy-worker.yml` nem qualquer deploy manual do Worker fiscal.

Após o merge:
1. acompanhar o workflow **Publicar site** e seu monitor/smoke normal, sem disparar deploy adicional;
2. verificar no painel Cloudflare que o build Git recebido tem como destino somente `wlf-ai-os-admin-preview`, branch `main` e o SHA do merge;
3. confirmar o hostname `workers.dev` atribuído ao preview;
4. conferir que o binding `DB` continua apontando para o D1 `wlf-ai-os-preview` e que o painel continua verde;
4. confirmar a política Access efetiva antes de acessar ou compartilhar o hostname: somente o e-mail individual do proprietário, sem Bypass, Service Auth ou Allow amplo;
6. executar somente o smoke remoto GET de saúde/negação, sem POST, sem fixture e sem escrita no banco.

**Limite de verificação:** os registros do GitHub podem comprovar o push, CI, GitHub Pages e monitoramento público. Eles não comprovam, por si sós, que o Cloudflare recebeu/concluiu o build Git do preview, qual URL `workers.dev` foi atribuída, a variável de build D1, a configuração Deploy command, o binding efetivo ou a política Access. Esses fatos só podem ser confirmados no painel Cloudflare ou por uma API autenticada com permissões de leitura apropriadas. Não declarar o piloto publicado até obter essas evidências.

O commit-gatilho deve manter o custo adicional em zero: não habilitar planos pagos, Workers AI, provedores externos, outros bancos, filas ou ações externas.


## Auditoria incremental e fase de mapeamento (26/12/2026)

A revisão da versão `main` `fb0ceb0364059157511c5eda569fe8f87671a059` identificou que o caminho de lease encaminhava o nome da ação como se fosse ferramenta e recurso. O gate de autorização rejeitava o pedido, mas a fronteira ação→ferramenta→recurso não estava modelada explicitamente. A correção introduz `wlf-ai-os/executor-action-bindings.mjs`, validado contra rotas, allowlists e recursos dos contratos.

Somente ações compatíveis com ferramentas locais/sintéticas receberam mapeamento candidato. Coleta HTTP, comparação sem ferramenta correspondente, publicação, envio, documentos fiscais, alterações cadastrais, pagamentos, deploy e permissões continuam sem mapeamento e são bloqueados antes do gate. Cada binding declara `candidate_local_only`, `handlerStatus: not_registered`, zero requisições externas, zero chamadas de modelo e custo pago zero.

O módulo de mapeamento não cria handlers, não ativa agentes e não contorna o gate. O gate continua exigindo hash SHA-256 do payload, ledger de quotas server-side, dependências disponíveis e ativação explícita; os nove contratos permanecem desativados. O detalhe dos mapeamentos e critérios está em `docs/wlf-ai-os-phase-action-bindings.md`.

A interface privada recebeu navegação para pular ao conteúdo, foco de teclado visível, respeito a `prefers-reduced-motion` e botão do piloto com largura total e altura mínima de 48 px em telas de até 560 px. O estilo existente foi preservado.

A auditoria estática também confirmou que a Central é servida pelo Worker autenticado antes de qualquer rota; o site público não contém rota para a interface administrativa. O CI verifica a fronteira de arquivos, mas Access efetivo e o hostname remoto continuam evidências operacionais fornecidas pelo proprietário/Cloudflare, não inferíveis do repositório.


## Estado atual e fechamento de pendências — 27/12/2026

- A parte manual já concluída pelo proprietário é o plano Free, Access somente Walison (inclusive previews) e binding do D1 existente somente ao Worker administrativo de preview. Não alterar DNS, domínio, rotas ou Workers de produção.
- A migration 0019 foi aplicada pelo workflow GitHub Actions #52023611614. Os logs registram `guard_before_ok`, aplicação de migration e `guard_after_ok`; o guard anterior exigiu 0001–0018 aplicadas e 0019 pendente, e o posterior exigiu 0001–0019 aplicadas.
- A PR #410 atualizou o Worker com os endpoints privados `GET /api/goals` e `GET /api/learning`. O endpoint de aprendizado executa seis evals sintéticas determinísticas sem modelo, ferramenta ou rede. Esses endpoints só estarão visíveis no painel depois que o Worker de preview receber o build da main.
- O GitHub Pages foi publicado em #52030401352 e o smoke público #52030546037 passou. Isso não publica o Worker de preview.
- O preflight local agora retorna `static_checks_passed_remote_state_unverified`; ele não consulta Cloudflare e não afirma que o Worker foi atualizado.
- O estado remoto do Secret `WLF_AI_OS_ROUTINES_KILL_SWITCH` não foi verificado nesta sessão. Como as flags de capacidade no TOML estão declaradas `true`, **não publique uma nova versão do Worker até confirmar que esse Secret está ausente ou com valor `true`**. O valor `false` permitiria a execução cron; não o configure.
- Antes de considerar o painel atualizado, em **Workers & Pages → wlf-ai-os-admin-preview → Deployments**, confira se o último deployment corresponde ao SHA `e28a6587b7991e2dbf22dcf5d8b63351b596a704`. Se não corresponder, confira o Deploy command `npm run wlf-ai-os:preview:deploy:build`, a variável de build `WLF_PREVIEW_D1_DATABASE_ID` (sem copiar o valor para Git ou logs) e o Secret do kill switch. Só então faça o deploy do Worker administrativo de preview. Nunca use o TOML base diretamente nem publique o Worker fiscal.
- Após o deploy, entre com a sessão Access do Walison e valide `GET /api/health`, `GET /api/goals` e `GET /api/learning`. O último deve retornar 6/6 evals aprovadas, zero chamadas de modelo, zero ferramentas e zero requisições externas. Não ative rotinas, MCP, nonce, executor ou handlers sensíveis.
