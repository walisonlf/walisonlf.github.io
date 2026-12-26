# ADR 0015 — Guardas de ciclo de vida no D1

- **Status:** Implementada e validada na PR #341 (merge `b7e88591898bbd7ac06d15595ba97f32a8ac2644`).
- **Data:** 2026-12-25
- **Escopo:** proteger transições de estado de tarefas no limite do banco antes da introdução de qualquer executor.

## Contexto

O WLF AI OS já persiste tarefas, decisões do proprietário e eventos WLF-AUDIT em batches D1. A aprovação verifica a identidade no servidor e o interpretador Neuralese reconstrói estados a partir da trilha. Antes desta decisão, a integridade dos metadados era protegida no banco, mas as transições de estado dependiam principalmente dos adaptadores JavaScript. Um caminho de escrita diferente poderia tentar alterar `state` ou `approval_status` sem comprovar a decisão ou o evento correspondente.

## Decisão

A migração `0004_wlf_ai_os_task_lifecycle_guard.sql` aplica três guardas no D1:

1. **Ator por tipo de evento:** criação/planejamento e solicitação de aprovação pertencem à Central; aprovação/rejeição pertence ao proprietário; eventos de execução pertencem ao sistema; alertas pertencem à Auditoria ou ao sistema.
2. **Pré-condições do evento:** `TASK.PLANNED`, `APPROVAL.REQUESTED`, decisões de aprovação e eventos de execução só podem ser anexados quando a tarefa e os registros persistidos estiverem no estado correspondente.
3. **Projeção e transições de tarefa:** o evento válido é anexado primeiro; um trigger `AFTER INSERT` projeta o novo estado na mesma transação. O trigger de atualização só aceita:
   - `WAITING_APPROVAL/pending → READY/approved`, com decisão imutável do proprietário e evento `APPROVAL.GRANTED`;
   - `WAITING_APPROVAL/pending → BLOCKED/rejected`, com decisão imutável do proprietário e evento `APPROVAL.REJECTED`;
   - `READY → RUNNING`, com evento `EXECUTION.STARTED`, sem aprovação apenas para risco R0/R1 e com aprovação persistida para tarefas que a exigem;
   - `RUNNING → SUCCEEDED` ou `RUNNING → FAILED`, com o evento terminal correspondente.

O adaptador de aprovação grava a linha imutável da decisão e anexa o evento no mesmo `D1.batch`. O trigger `AFTER INSERT` projeta automaticamente o estado; a guarda de atualização exige que a decisão e o evento já estejam persistidos. Se a projeção falhar, a inserção do evento e a decisão são revertidas junto com o batch.

## Limites deliberados

- Esta decisão **não cria nem ativa executor**. Os eventos `EXECUTION.*` nos smokes D1 demonstram apenas que o banco aceita transições coerentes e auditadas; a aplicação ainda não inicia tarefas.
- Não há política de retry/reentrada após `RUNNING`, `FAILED` ou `SUCCEEDED`. Tarefas abandonadas em `RUNNING` devem permanecer visíveis para diagnóstico, não ser reexecutadas automaticamente.
- A emissão persistida de `AUDIT.ALERT` fica bloqueada enquanto o esquema de tarefas não representar `REVIEW_REQUIRED`. O interpretador puro continua reconhecendo o evento para históricos compatíveis, mas o D1 não pode produzir um snapshot divergente.
- Não há binding D1 remoto, deploy do Worker administrativo, ferramenta MCP de execução, chamada a IA paga ou efeito externo.

## Consequências

O estado de uma tarefa passa a ser protegido em duas camadas: o adaptador valida intenção e autorização; o D1 impede que outra via de escrita burle a máquina de estados. Um futuro executor terá de usar as transações auditadas existentes e apresentar os eventos exigidos, além de implementar idempotência de efeitos, recuperação e observabilidade antes de receber permissão para operar.
