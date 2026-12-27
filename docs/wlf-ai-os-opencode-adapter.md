# Adaptador OpenCode SDK — estado e limites

- **Status:** adaptador de integração isolado; execução de produção desativada.
- **Protocolo:** `WLF-OPENCODE-ADAPTER/1`.
- **Base:** `b5763f41ccbf15c1989ab060809595add02a2e2f`.
- **Escopo:** capacidade opcional de engenharia, sem substituir WLF-NX/NEURALESE/1.

## Arquitetura

`wlf-ai-os/opencode-adapter.mjs` encapsula a fronteira do SDK. A fábrica do host é injetada; o adaptador exige ativação explícita, provedor e workspace. Antes de abrir uma sessão de execução, cria um worktree separado e recusa `main` como branch de trabalho. O checkout principal não é usado como diretório de trabalho.

O Worker administrativo publica somente `GET /api/opencode`, chamando `inspectOpenCodeAdapter()` sem host, provedor ou workspace. O painel consulta esse endpoint autenticado e mostra configuração, disponibilidade, isolamento e execução. Não existe rota de execução do OpenCode nem botão de execução no navegador.

## Estado real desta entrega

| Indicador | Estado |
|---|---|
| Código do adaptador | Implementado |
| Endpoint autenticado somente leitura | Implementado no código; requer Worker administrativo publicado para leitura remota |
| `@opencode/sdk` instalado/empacotado | **Não** |
| Provedor/modelo configurado | **Não** |
| Credencial nova | **Nenhuma criada** |
| Workspace de produção | **Não configurado** |
| Branch/worktree OpenCode real | **Não executado** |
| Execução real do SDK | **Não executada** |
| Provedor simulado | Somente testes locais/CI |
| Efeitos externos | Bloqueados |

O endpoint retorna `state: "unavailable"`, `reason: "sdk_runtime_not_installed"`, `configured: false`, `available: false`, `executed: false`. Não é demonstração de produção.

## Pendências exatas para execução real

1. Instalar e fixar uma versão 2.x compatível de `@opencode/sdk` e validar o bundle Worker.
2. Escolher provedor com cota gratuita comprovada, sem API paga, e kill switch independente. Nenhum provedor foi selecionado ou habilitado nesta entrega.
3. Provisionar runtime isolado com armazenamento e workspace compatíveis. O Worker atual não fornece shell, checkout Git ou filesystem de repositório; a implementação Cloudflare do SDK usa Durable Object/SQLite e integração de workspace.
4. Definir ferramentas GitHub allowlisted para branches/PRs, com proteção de `main`, revisão e CI antes de integração.
5. Publicar o Worker administrativo pelo workflow manual após validar conta, bindings, D1 e Cloudflare Access. Esta PR não cria credenciais, provisiona recursos ou dispara deploy.

## Segurança e custo

- Worker de produção não recebe SDK host, provedor, modelo ou workspace.
- Execução só pode ocorrer com todos os pré-requisitos explicitamente configurados.
- Prompt limitado a 4.000 caracteres; nomes de branch validados; `main` e `main/*` recusados.
- O host é fechado em `finally`; efeitos externos não são executados pelo adaptador.
- Testes usam host fake determinístico e não representam disponibilidade/execução de produção.
- Nenhuma dependência, chave, API paga ou serviço foi adicionado.

## Referências oficiais

- [OpenCode SDK](https://opencode.ai/docs/build/sdk) — host em processo, sessões, eventos e worktrees.
- [OpenCode no Cloudflare Agents SDK](https://developers.cloudflare.com/workers/framework-guides/agent-harnesses/opencode/) — Durable Object e SQLite.
- [Cloudflare OpenCode Harness](https://developers.cloudflare.com/changelog/post/2026-10-12-opencode-harness/) — suporte experimental e integração Workers AI.

## Validação e publicação

A PR deve passar `npm run verify`, `npm run wlf-ai-os:check-ui` e testes do adaptador. O painel de produção só pode ser confirmado após publicar o Worker administrativo; GitHub Pages não publica este painel privado.
