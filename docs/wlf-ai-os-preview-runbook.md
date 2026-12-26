# WLF AI OS — runbook de ativação do preview protegido

**Estado:** procedimento preparado. Até a aprovação e execução separadas das etapas remotas abaixo, nenhum deploy do Admin Worker, política Cloudflare Access ou secret foi configurado.

## Objetivo e escopo

Publicar somente o Worker isolado `wlf-ai-os-admin-preview` em `workers.dev`, protegido pelo Cloudflare Access. O preview oferece painel administrativo e validação NEURALESE/1; sem binding D1, a fila e as aprovações permanecem indisponíveis.

O preview não pode:
- alterar o site Astro/GitHub Pages;
- alterar o Worker do Assistente Fiscal;
- usar domínio personalizado, rota DNS ou subdomínio WLF;
- conectar D1 remoto;
- persistir tarefas ou decisões de aprovação (os endpoints devem falhar fechados sem o binding D1);
- executar tarefas, publicar conteúdo, enviar mensagens, emitir documentos, pagar ou alterar dados fiscais;
- ativar inferência generativa ou provedores pagos.

## Evidências locais já implementadas

A configuração versionada `wrangler.wlf-ai-os.preview.toml` aponta exclusivamente para `wlf-ai-os/worker.mjs`, usa o nome `wlf-ai-os-admin-preview` e habilita somente o hostname `workers.dev`. Ela não declara D1, domínio personalizado, rota, binding de IA, variável de proprietário, allowlist MCP nem credencial.

O runtime:
- exige `ctx.access.getIdentity()` e correspondência com o secret server-side `WLF_OWNER_EMAIL` antes de responder com qualquer conteúdo;
- retorna 401 quando a identidade Access ou a configuração do proprietário está ausente ou inválida;
- aceita `GET`/`HEAD` e somente os `POST` explicitamente roteados para fila, aprovação e MCP; outros métodos retornam 405;
- sem D1, `POST /api/tasks` e a API de aprovação retornam 503 `database_not_provisioned`, sem persistir dados;
- o MCP falha fechado até `WLF_AI_OS_MCP_ALLOWED_HOSTS` estar configurado; depois disso, `wlf_neuralese_validate` valida localmente, enquanto submissão e listagem permanecem indisponíveis sem D1;
- não inicia agentes, não executa tarefas e não habilita ações externas.

A CI executa testes, simulação local de Access e `wrangler deploy --dry-run`. Isso valida o código e a configuração local, **não** comprova que um Worker remoto, uma política Access ou um secret existam ou estejam configurados. O preflight `wlf-ai-os:preview:preflight` complementa o dry-run com verificações estáticas explícitas da identidade do Worker, autenticação antes do roteamento, allowlist Host/Origin, catálogo MCP e ausência de ferramentas de aprovação/execução. Seu resultado `ready_for_manual_access_setup` significa apenas que o código está pronto para a etapa manual; Access, secrets, hostname e D1 continuam não verificados remotamente.


## Piloto visual sintético — Radar (R0, simulação somente leitura)

A interface inclui um botão **Executar demonstração** e o endpoint autenticado `GET /api/demo/radar`. Isto é um simulador determinístico e não ativa o agente Radar nem chama o executor.

- Fixture fixa: `WLF-DEMO-RADAR-001`, conteúdo fictício com rótulos `SINTÉTICO`, `DEMONSTRAÇÃO` e `SEM VALOR OPERACIONAL`.
- Mapeamento fixo: `radar → classify_public_item → classify_cached_public_item → cached_public_items → read → R0`.
- O servidor calcula SHA-256 do payload canônico. Nenhum dado é aceito do navegador; query string é rejeitada.
- O endpoint só aceita GET/HEAD, exige a identidade Cloudflare Access validada pelo Worker e o secret de proprietário já previsto no runbook.
- Sem D1, fila, ledger, nonce, modelo, chamada externa, persistência, gravação, tarefa, lease ou efeito colateral. É stateless e idempotente; replay devolve o mesmo hash. Concorrência de chamadas não compartilha estado nem reserva recursos.
- Limites da demonstração: um único fixture fixo, entrada do cliente de 0 bytes, resposta limitada a 4 KiB, R0, sem approval flow.
- O kill switch server-side é `WLF_SYNTHETIC_DEMO_ENABLED`; ausência ou valor diferente de `true` devolve 503. No config de preview está definido como `true` apenas para a publicação isolada pretendida. Para parar: altere para `false` e publique novamente o Worker, ou desabilite o Worker/hostname no painel Cloudflare.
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
npx wrangler@4 deploy --config wrangler.wlf-ai-os.preview.toml
```

A configuração versionada contém apenas o Worker de preview e `workers_dev = true`; não declara D1, custom domain, rota nem secrets.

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
npx wrangler@4 secret put WLF_OWNER_EMAIL --config wrangler.wlf-ai-os.preview.toml
```

Depois, a allowlist MCP. O valor deve ser somente o hostname exato emitido para o Worker (sem `https://`, caminho ou barra):

```bash
npx wrangler@4 secret put WLF_AI_OS_MCP_ALLOWED_HOSTS --config wrangler.wlf-ai-os.preview.toml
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
| `GET /api/health` | `WLF-HEALTH/1.0`, fila `not_connected`, banco `not_provisioned`, Radar `read_only_not_connected`, modelo `not_enabled`, auditoria `not_observed` e ações externas desativadas |
| `GET /api/agents` | 9 agentes `registered_not_observed`; execução não observada e nenhum agente com direito de aprovar |
| `POST /api/session` autenticado | 405 |
| `POST /api/tasks` com origem e tipo de conteúdo válidos | 503 `database_not_provisioned`; nenhuma tarefa é gravada |
| `POST /api/tasks/:id/approval` autenticado | 503 `database_not_provisioned`; nenhuma decisão é gravada |
| MCP com host fora da allowlist | 403 |
| MCP com host permitido | Catálogo de três ferramentas; `wlf_neuralese_validate` valida sem efeitos colaterais |
| `wlf_neuralese_submit` e `wlf_neuralese_list_tasks` sem D1 | Resultado `UNAVAILABLE`; nenhuma persistência |
| Qualquer chamada MCP | `executionStarted=false`; nenhuma ferramenta de aprovação ou execução |
| Rota administrativa desconhecida | 404 |
| Recursos CSS/JS | Somente depois da autenticação, com headers de segurança e `Cache-Control: private, no-store` |

Se um teste divergir, não continuar para D1 nem para endpoints de escrita. Manter Access ativo, não compartilhar a URL e investigar o estado da conta.

## Critério para encerrar o preview

O preview só é considerado protegido quando:
- Access exige login no Worker em **All traffic**;
- política Allow admite somente o proprietário;
- o secret server-side confere com a identidade do Access;
- usuário anônimo e usuário não autorizado não recebem HTML/JSON;
- proprietário acessa a Central e a validação MCP somente pelo host permitido;
- submissão, listagem persistida e aprovação continuam indisponíveis porque D1 não está conectado;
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

O build Git do Worker administrativo de preview está conectado ao repositório e, conforme confirmação operacional do proprietário, não há botão de primeiro build no painel. O primeiro build será solicitado por um novo commit na branch `main`.

**Escopo do commit-gatilho:** esta atualização documental não altera código do site, Worker, configuração Wrangler, rotas, DNS, secrets, D1, fila, agentes ou modelos. O efeito colateral autorizado é o push/merge na `main`, que também aciona o workflow normal de GitHub Pages definido em `.github/workflows/deploy.yml`.

Antes do merge:
- confirmar CI verde no SHA exato do PR;
- confirmar que a única alteração é este runbook;
- não usar `[skip ci]`, pois o build Git conectado precisa receber o evento de push;
- não executar `deploy-worker.yml` nem qualquer deploy manual do Worker fiscal.

Após o merge:
1. acompanhar o workflow **Publicar site** e seu monitor/smoke normal, sem disparar deploy adicional;
2. verificar no painel Cloudflare que o build Git recebido tem como destino somente `wlf-ai-os-admin-preview`, branch `main` e o SHA do merge;
3. confirmar o hostname `workers.dev` atribuído ao preview;
4. confirmar a política Access efetiva antes de acessar ou compartilhar o hostname: somente o e-mail individual do proprietário, sem Bypass, Service Auth ou Allow amplo;
5. testar a seção **Piloto isolado · R0**, o botão **Executar demonstração** e a fixture `WLF-DEMO-RADAR-001`.

**Limite de verificação:** os registros do GitHub podem comprovar o push, CI, GitHub Pages e monitoramento público. Eles não comprovam, por si sós, que o Cloudflare recebeu/concluiu o build Git do preview, qual URL `workers.dev` foi atribuída, nem a política Access efetiva. Esses fatos só podem ser confirmados no painel Cloudflare ou por uma API autenticada com permissões de leitura apropriadas. Não declarar o piloto publicado até obter essas evidências.

O commit-gatilho deve manter o custo adicional em zero: não habilitar planos pagos, Workers AI, provedores externos, D1 remoto, filas ou ações externas.

## Primeiro build Git conectado ao preview (26/12/2026)

O build Git do Worker administrativo de preview está conectado ao repositório e, conforme confirmação operacional do proprietário, não há botão de primeiro build no painel. O primeiro build será solicitado por um novo commit na branch `main`.

**Escopo do commit-gatilho:** esta atualização documental não altera código do site, Worker, configuração Wrangler, rotas, DNS, secrets, D1, fila, agentes ou modelos. O efeito colateral autorizado é o push/merge na `main`, que também aciona o workflow normal de GitHub Pages definido em `.github/workflows/deploy.yml`.

Antes do merge:
- confirmar CI verde no SHA exato do PR;
- confirmar que a única alteração é este runbook;
- não usar `[skip ci]`, pois o build Git conectado precisa receber o evento de push;
- não executar `deploy-worker.yml` nem qualquer deploy manual do Worker fiscal.

Após o merge:
1. acompanhar o workflow **Publicar site** e seu monitor/smoke normal, sem disparar deploy adicional;
2. verificar no painel Cloudflare que o build Git recebido tem como destino somente `wlf-ai-os-admin-preview`, branch `main` e o SHA do merge;
3. confirmar o hostname `workers.dev` atribuído ao preview;
4. confirmar a política Access efetiva antes de acessar ou compartilhar o hostname: somente o e-mail individual do proprietário, sem Bypass, Service Auth ou Allow amplo;
5. testar a seção **Piloto isolado · R0**, o botão **Executar demonstração** e a fixture `WLF-DEMO-RADAR-001`.

**Limite de verificação:** os registros do GitHub podem comprovar o push, CI, GitHub Pages e monitoramento público. Eles não comprovam, por si sós, que o Cloudflare recebeu/concluiu o build Git do preview, qual URL `workers.dev` foi atribuída, nem a política Access efetiva. Esses fatos só podem ser confirmados no painel Cloudflare ou por uma API autenticada com permissões de leitura apropriadas. Não declarar o piloto publicado até obter essas evidências.

O commit-gatilho deve manter o custo adicional em zero: não habilitar planos pagos, Workers AI, provedores externos, D1 remoto, filas ou ações externas.

