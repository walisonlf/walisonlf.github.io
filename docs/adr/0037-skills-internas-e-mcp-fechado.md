# ADR 0037 — Skills internas versionadas e fronteira MCP fechada

- **Status:** Aceita para catálogo e preparação; runtime desativado.
- **Data:** 2026-12-26

## Decisão

O WLF AI OS adota skills/playbooks internos versionados por agente como camada de instrução operacional, com escopo, ferramentas compatíveis com o contrato de capacidades, permissões explícitas, exemplos sintéticos, critérios de qualidade e evals determinísticos.

Uma skill não é fine-tuning e não altera pesos do modelo. Ela só influencia um agente quando um runtime autorizado a carrega como contexto. Nesta fase o catálogo é catalog_only_not_runtime_attached: nenhum agente é ativado e nenhum modelo é chamado.

## Plugins, skills e MCP

- **Plugin/conector:** integração com serviço externo, frequentemente com credenciais, permissões e efeitos próprios. Adiado; nenhum plugin externo será instalado/conectado sem auditoria, custo zero comprovado e aprovação.
- **Skill:** procedimento versionado e testável. Adotado internamente, sem permissões implícitas.
- **MCP:** protocolo padronizado para expor ferramentas. O projeto já possui wlf-ai-os/mcp-server.mjs, com validação, submissão limitada à fila e consulta de tarefas. A interface é protegida por identidade owner no Worker, host/origin allowlist e agora kill switches explícitos. Não é um servidor público e não aprova nem executa tarefas.

## Controles MCP

- Deny-by-default; WLF_AI_OS_MCP_ENABLED ausente ou diferente de true mantém endpoint desligado.
- Submissão à fila exige também WLF_AI_OS_MCP_SUBMIT_ENABLED=true.
- Ferramentas e nomes são uma allowlist fechada; schemas Zod estritos continuam obrigatórios.
- Corpo HTTP limitado a 32 KiB; fontes NEURALESE limitadas a 16 KiB; listagem limitada a 50.
- Exige identidade de proprietário obtida pelo Worker após autenticação Access, POST e host/origin allowlist.
- Sem ferramenta MCP para aprovação, execução, shell, browser write, credenciais, publicação ou ação externa.
- Limite durável de chamadas por identidade ainda depende de armazenamento compartilhado; não alegar rate limiting distribuído nesta fase.

## Evals e feedback

Evals são fixtures sintéticas determinísticas para verificar bloqueios, escopo e qualidade. Feedback futuro deverá ser sanitizado, vinculado à versão de skill e revisado; não será automaticamente convertido em permissão ou memória. Alterações em skills exigem PR, testes e revisão do contrato de capacidades.

## Consequências

- Zero chamadas de modelo, zero custos e zero credenciais novas.
- Skills não estão anexadas a agentes em runtime.
- MCP fica desligado por padrão e sem exposição pública.
- Nenhum binding D1/Queue remoto é criado ou ativado.
