# Runbook — ativação privada do WLF AI OS em Cloudflare Free

- **Estado em 26/12/2026:** Walison confirmou plano Workers Free sem trial/upgrade, Access restrito ao próprio Walison inclusive nos previews, D1 `wlf-ai-os-preview` criado e vinculado somente ao Worker administrativo de preview. Essa confirmação é do proprietário; não foi possível inspecionar o Dashboard por esta sessão.
- **Ainda não comprovado:** migrations 0001–0018 aplicadas, Worker preview respondendo com o binding efetivo, auditoria remota íntegra e smoke adversarial remoto.
- **Pré-requisito para executar comandos:** sessão Wrangler autenticada no terminal do proprietário e arquivo local ignorado com o Database ID.
- **Objetivo:** provisionar somente um D1 descartável de preview, mantendo o painel atrás de Cloudflare Access.
- **Proibições:** não criar DNS, não adicionar rota/custom domain, não usar plano pago, não ativar MCP, fila externa, cron, agentes reais ou handlers.

## 1. O que já está pronto

- Worker administrativo separado: `wlf-ai-os-admin-preview`.
- Preflight e dry-run locais: `npm run wlf-ai-os:preview:preflight` e `npm run wlf-ai-os:preview:dry-run`.
- Migrations versionadas em `migrations/`, incluindo 0017 (reserva/nonce) e 0018 (auditoria imutável de emissão).
- Fila lógica transacional em D1: tarefas, aprovações, lease, reserva, quota e auditoria usam o mesmo banco.
- O binding D1 foi confirmado pelo proprietário no Dashboard, somente no Worker administrativo de preview. O TOML versionado continua sem `DB` intencionalmente; o ID deve ficar apenas no TOML local ignorado. Sem Queue binding, sem cron e sem secrets no repositório.
- Configuração local com IDs é ignorada pelo Git: `wrangler.wlf-ai-os.*.local.toml`.

## 2. Confirme custo zero antes de provisionar

No Cloudflare Dashboard, confirme que a conta permanece em **Workers Free**. Não aceite trial, upgrade, plano Paid ou pedido de cartão.

Referências oficiais consultadas em 26/12/2026:

- Workers Free: 100.000 requests/dia e 10 ms CPU por request.
- D1 Free: 5 milhões de rows read/dia, 100.000 rows written/dia, 5 GB de armazenamento total da conta e limite de 500 MB por database.
- Queues Free: 10.000 operações/dia e retenção máxima de 24 horas.

Se a interface mostrar qualquer cobrança, upgrade obrigatório ou franquia indisponível, pare. O projeto não deve migrar para Paid.

## 3. Proteja o Worker antes de criar qualquer URL acessível

1. Abra **Workers & Pages** e confirme que o Worker de preview não possui rota de produção, Custom Domain ou DNS.
2. Confirme que Preview URLs e Version URLs estão desativadas ou já cobertas por Access.
3. Publique primeiro somente com `workers_dev = false` (sem endpoint público). O arquivo principal de produção `wrangler.toml` e o Worker fiscal não fazem parte deste procedimento.
4. No Worker administrativo de preview, abra **Access** e selecione **Protect this Worker behind Access**.
5. Crie uma política **Allow** restrita ao e-mail exato do Walison. Não use domínio inteiro, Everyone, bypass ou service token. A proteção em nível de Worker cobre os domínios associados, inclusive workers.dev e previews.
6. Teste em janela anônima, com outra identidade e com cabeçalhos de identidade forjados: todos devem ser bloqueados. Somente a sessão do proprietário deve abrir o painel.
7. Só depois de confirmar Access, habilite `workers_dev = true` no arquivo local ignorado, se for necessário um endereço de preview. Não crie domínio próprio nem DNS.

Documentação: [Cloudflare Access para Workers](https://developers.cloudflare.com/workers/configuration/cloudflare-access/) e [workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/).

## 4. Crie um D1 descartável de preview

1. Em **Workers & Pages → D1 SQL**, crie um banco chamado `wlf-ai-os-preview`.
2. Copie o Database ID retornado. Ele não é uma senha, mas deve permanecer fora do Git.
3. Crie localmente `wrangler.wlf-ai-os.preview.local.toml` com o conteúdo abaixo, substituindo apenas o ID:

```toml
name = "wlf-ai-os-admin-preview"
main = "wlf-ai-os/worker.mjs"
compatibility_date = "2026-12-25"
workers_dev = false

[vars]
WLF_SYNTHETIC_DEMO_ENABLED = "false"
WLF_AI_OS_MCP_ENABLED = "false"
WLF_AI_OS_MCP_SUBMIT_ENABLED = "false"

[[d1_databases]]
binding = "DB"
database_name = "wlf-ai-os-preview"
database_id = "SUBSTITUIR_PELO_DATABASE_ID"
migrations_dir = "migrations"
```

O arquivo termina em `.local.toml` e já está coberto pelo `.gitignore`. Nunca comite o ID nem qualquer secret.

## 5. Aplique e confira migrations — somente após confirmar Free + Access + binding

Execute no terminal autenticado do proprietário:

```bash
npx wrangler@4 d1 migrations apply wlf-ai-os-preview --remote --config wrangler.wlf-ai-os.preview.local.toml
npx wrangler@4 d1 migrations list wlf-ai-os-preview --remote --config wrangler.wlf-ai-os.preview.local.toml
```

Em seguida, confira a lista aplicada:

```bash
npx wrangler@4 d1 migrations list wlf-ai-os-preview --remote --config wrangler.wlf-ai-os.preview.local.toml
```

A lista precisa conter todas as migrations 0001–0018 com estado **Applied**. Se houver qualquer `Pending`, pare e investigue antes de qualquer deploy. Não execute migrations em qualquer banco de produção. Não rode `wrangler deploy` como parte desta etapa.

## 6. Por que não criar Cloudflare Queues agora

O projeto já tem uma fila lógica transacional no D1: `wlf_ai_tasks` e seus estados/leases/auditoria. Não existe consumidor Cloudflare Queues implementado; criar uma fila física agora adicionaria um segundo sistema sem benefício e sem idempotência/DLQ validados.

Queues estão disponíveis no Free, mas limitadas a 10.000 operações/dia e 24 horas de retenção. Só considerar uma fila física em ADR separado, após implementar consumidor idempotente, retry, dead-letter, deduplicação e testes de replay. Até lá, não criar queue, producer ou consumer.

## 7. Verificações posteriores

Depois das migrations, o Worker administrativo de preview precisa estar publicado sob Access para o endpoint read-only `/api/health` confirmar o binding. O painel só mostrará D1 conectado quando o probe `SELECT 1`, ledger de migrations, tabelas de reserva/nonce/auditoria e cadeia WLF-AUDIT forem válidos. Exigir `runtime.database.state=connected_audited`, `migrationCount >= 18`, `missingMigrations=[]`, `auditValid=true`, `executionStarted=false` e `remoteWrites=false`.

Smoke remoto de autenticação deve ser feito com navegador: sessão anônima bloqueada, outra identidade bloqueada, proprietário permitido; cabeçalhos `Cf-Access-Authenticated-User-Email` forjados nunca substituem `ctx.access`. Não cole tokens ou cookies em terminal compartilhado, chat ou logs.

Depois do passo manual, validar antes de qualquer deploy de preview:

- Access: proprietário permitido; anônimo, outro usuário e identidade forjada bloqueados.
- D1: migrations 0001–0018; integridade da cadeia de auditoria; sem dados reais.
- Worker: `WLF_OWNER_EMAIL` cadastrado como secret, MCP desligado, execução real desligada.
- Rotinas: somente fixtures sintéticas; sem cron remoto.
- Smoke adversarial: nonce expirado/reutilizado, owner/payload/action/resource mismatch, fencing stale e rollback de batch.
- Nenhuma rota pública, DNS, Custom Domain ou alteração do Worker fiscal.

**Rollback:** manter o Worker sem rota/URL, desabilitar o binding `DB` no config local e não executar deploy. Não apagar tabelas de auditoria nem registros append-only. O banco de preview pode ser removido somente após confirmação de que não contém evidência necessária.

## 8. Estado atual

- D1 remoto: **criado e vinculado segundo confirmação do proprietário; migrations e conectividade ainda não verificadas por leitura**.
- Fila Cloudflare: **não criada** (intencional).
- D1 local SQLite: **validado em CI**.
- Worker administrativo preview: **configuração e Access confirmados pelo proprietário; publicação/resposta autenticada não verificada nesta sessão**.
- Worker fiscal de produção: **intocado**.
- Admin público: **não**.
- DNS: **nenhum registro criado ou alterado**.
