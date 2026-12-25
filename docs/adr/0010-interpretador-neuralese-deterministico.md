# ADR 0010 — Interpretador determinístico de eventos Neuralese

- **Status:** Aceita; implementada e integrada à `main` pela PR #335 (merge squash `67809952179644a51dbae9add86aec10ea3b1d5a`).
- **Data:** 2026-12-25
- **Escopo:** interpretação read-only de eventos WLF-AUDIT em snapshots por tarefa.

## Contexto

NEURALESE/1 já converte uma declaração de tarefa em um plano WLF-NX. O runtime ainda não pode executar tarefas nem deve inferir sucesso a partir de um plano ou aprovação. A próxima capacidade útil é interpretar a sequência auditável de eventos que representa o ciclo de vida de uma tarefa.

## Decisão

Criar `interpretNeuraleseHistory(records)`, função pura que:

1. recebe a cadeia global WLF-AUDIT já carregada, na ordem original;
2. valida a integridade SHA-256 com `verifyAuditChain`;
3. aplica uma máquina de estados determinística por tarefa;
4. valida ator permitido e ordem temporal por tarefa;
5. retorna snapshots imutáveis ou falha integral, sem snapshots parciais.

Estados iniciais:
- `TASK.PLANNED` → `READY`
- `TASK.BLOCKED` → `BLOCKED`
- `TASK.DUPLICATE` → `DUPLICATE`
- `APPROVAL.REQUESTED` → `WAITING_APPROVAL`

Transições:
- `APPROVAL.GRANTED`: `WAITING_APPROVAL` → `READY`, exclusivamente pelo ator `owner`.
- `APPROVAL.REJECTED`: `WAITING_APPROVAL` → `BLOCKED`, exclusivamente pelo ator `owner`.
- `EXECUTION.STARTED`: `READY` → `RUNNING`, exclusivamente pelo ator `system`.
- `EXECUTION.SUCCEEDED`: `RUNNING` → `SUCCEEDED`, exclusivamente pelo ator `system`.
- `EXECUTION.FAILED`: `RUNNING` → `FAILED`, exclusivamente pelo ator `system`.
- `AUDIT.ALERT`: qualquer estado existente → `REVIEW_REQUIRED`; somente `audit` ou `system`.

## Fronteiras e limites

- O interpretador não lê nem grava D1, não consulta APIs e não aciona ferramentas.
- `EXECUTION.*` é interpretado como evento já registrado; não dispara execução. Sem eventos desse tipo, `execution.status` permanece `not_observed`.
- A função sempre retorna `executionStarted: false`, indicando que ela própria não inicia tarefas.
- Eventos com cadeia inválida, ator incorreto, transição impossível, regressão temporal, duplicação de evento inicial ou excesso de registros invalidam o histórico inteiro. Não há interpretação parcial.
- Limite de histórico: 10.000 eventos por chamada.

## Validação

A suíte cobre estados iniciais, aprovação e rejeição do proprietário, transições de execução como registros observados, alertas de auditoria, atores não autorizados, ordem inválida, tarefas múltiplas, regressão temporal, cadeia adulterada e limites.

## Consequências

O WLF AI OS passa a conseguir reconstruir snapshots determinísticos de tarefas a partir da auditoria, sem misturar planejamento, aprovação e execução. Isso prepara a observabilidade e a futura integração com fila persistente, mantendo o runtime sem efeitos colaterais.

## Próximas etapas

Avaliar uma camada de leitura autenticada que conecte o snapshot a dados persistidos somente depois da configuração real de Access e de D1 remoto, mediante gates separados. Nenhum provisionamento ou conexão remota é aprovado por esta decisão.
