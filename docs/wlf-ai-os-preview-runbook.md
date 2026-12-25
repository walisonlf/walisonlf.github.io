# WLF AI OS — runbook de ativação do preview protegido

**Estado:** procedimento preparado. Até a aprovação e execução separadas das etapas remotas abaixo, nenhum deploy do Admin Worker, política Cloudflare Access ou secret foi configurado.

## Objetivo e escopo

Publicar somente o Worker isolado `wlf-ai-os-admin-preview` em `workers.dev`, protegido pelo Cloudflare Access e com o painel estritamente em modo de leitura.

O preview não pode:
- alterar o site Astro/GitHub Pages;
- alterar o Worker do Assistente Fiscal;
- usar domínio personalizado, rota DNS ou subdomínio WLF;
- conectar D1 remoto;
- executar tarefas, publicar conteúdo, enviar mensagens, emitir documentos, pagar ou alterar dados fiscais;
- ativar inferência generativa ou provedores pagos.

## Evidências locais já implementadas

A configuração versionada `wrangler.wlf-ai-os.preview.toml` aponta exclusivamente para `wlf-ai-os/worker.mjs`, usa o nome `wlf-ai-os-admin-preview` e habilita somente o hostname `workers.dev`. Ela não declara D1, domínio personalizado, rota, binding de IA, variável de proprietário nem credencial.

O runtime:
- exige `ctx.access.getIdentity()` e correspondência com o secret server-side `WLF_OWNER_EMAIL` antes de responder com qualquer conteúdo;
- retorna 401 quando a identidade Access ou a configuração do proprietário está ausente ou inválida;
- aceita somente `GET` e `HEAD`; métodos de mutação retornam 405;
- expõe apenas a sessão mínima, o catálogo estático de agentes e o snapshot read-only de saúde;
- não inicia agentes, não persiste dados e não habilita ações externas.

A CI executa testes, simulação local de Access e `wrangler deploy --dry-run`. Isso valida o código e a configuração local, **não** comprova que um Worker remoto, uma política Access ou um secret existam ou estejam configurados.

## Condições antes do primeiro deploy

- A CI do PR que contém a versão a publicar deve estar verde no **mesmo SHA** que será usado no deploy. `npm run verify` e os smokes específicos do WLF AI OS são evidências distintas e ambos devem passar.
- A conta Cloudflare deve ter Zero Trust habilitado e o plano/limite de usuários deve ser confirmado diretamente no painel. Não presumir que a conta esteja configurada em um plano específico.
- Confirmar que o Worker `wlf-ai-os-admin-preview` ainda não existe. Se existir, verificar no painel o estado atual do Worker, do hostname e do secret antes de qualquer alteração.
- Conferir que não há intenção de ativar uma política ampla **Protect all Workers**. Não alterar políticas de Access existentes na conta.
- Não copiar e-mails, tokens, audience tags, secrets ou identificadores da conta para arquivos do repositório ou para esta documentação.
- A autorização para publicar o Worker, configurar Access e cadastrar o secret é explícita e separada. Confiança/autonomia para decisões de engenharia não substitui essas aprovações remotas.

## Sequência de publicação fail-closed

### 1. Primeiro deploy sem o secret

Somente após autorização explícita para publicar o preview, executar localmente, no diretório do repositório:

```bash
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
7. Aplicar e confirmar que a política está vinculada apenas a esse Worker.

**Não escolher**:
- **Protect all Workers**;
- destino `all_workers`;
- destino `all_preview_workers`;
- **Previews only**, porque essa opção não protege o hostname `workers.dev` do Worker.

A política Worker-level protege o Worker selecionado em seus hostnames, rotas, custom domains e previews. Não cobre outros Workers da conta.

### 3. Cadastrar o e-mail do proprietário como secret

Somente depois de confirmar que o Access do Worker está aplicado, cadastrar o secret no terminal local:

```bash
npx wrangler@4 secret put WLF_OWNER_EMAIL --config wrangler.wlf-ai-os.preview.toml
```

Digitar o e-mail no prompt seguro do Wrangler. Nunca colocar o valor:
- no chat;
- no código-fonte;
- em arquivo TOML/JSON;
- em GitHub Actions;
- em variável `PUBLIC_*`;
- em log, screenshot ou issue.

O e-mail cadastrado deve corresponder à identidade devolvida pelo Cloudflare Access (a comparação no Worker normaliza maiúsculas/minúsculas e espaços).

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
| Rota administrativa desconhecida | 404 |
| Recursos CSS/JS | Somente depois da autenticação, com headers de segurança e `Cache-Control: private, no-store` |

Se um teste divergir, não continuar para D1 nem para endpoints de escrita. Manter Access ativo, não compartilhar a URL e investigar o estado da conta.

## Critério para encerrar o preview

O preview só é considerado protegido quando:
- Access exige login no Worker em **All traffic**;
- política Allow admite somente o proprietário;
- o secret server-side confere com a identidade do Access;
- usuário anônimo e usuário não autorizado não recebem HTML/JSON;
- proprietário vê somente a casca administrativa de leitura;
- os indicadores de banco, fila, Radar e modelo continuam declarados como desligados/não conectados;
- nenhum endpoint de mutação, executor ou ação externa foi habilitado.

## Reversão segura

Se houver falha:
1. manter a política Access aplicada;
2. não cadastrar o secret, ou não o disponibilizar enquanto o acesso estiver inconsistente;
3. não alterar outros Workers, DNS ou o site principal;
4. interromper a divulgação do endpoint;
5. quando necessário, desabilitar a rota `workers.dev` do preview pelo painel ou por uma alteração/configuração aprovada com `workers_dev = false`, verificando também as Version/Preview URLs.

Não apagar a zona DNS, não trocar nameservers e não remover políticas de Access de outros Workers como tentativa de correção.

## Referências oficiais verificadas em 25/12/2026

- Cloudflare Access para Workers: https://developers.cloudflare.com/workers/configuration/cloudflare-access/
- URLs e acesso `workers.dev`: https://developers.cloudflare.com/workers/configuration/routing/workers-dev/
- Zero Trust Free: https://www.cloudflare.com/plans/zero-trust-services/
