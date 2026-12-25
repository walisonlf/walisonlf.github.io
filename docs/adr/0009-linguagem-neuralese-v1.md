# ADR 0009 — Linguagem declarativa NEURALESE/1

- **Status:** Aceita; implementada e integrada à `main` pela PR #334 (merge squash `18ea3431b94b0dc722c3b880bf05f471f33cd88a`).
- **Data:** 2026-12-25
- **Escopo:** parser, AST imutável e compilação para o planejador WLF-NX.

## Contexto

O WLF-NX já possui envelope simbólico, catálogo de agentes, políticas determinísticas, roteamento e fila. Faltava uma sintaxe compacta que permitisse descrever uma tarefa de forma legível e validável sem depender de texto livre ou de um modelo generativo.

## Decisão

Introduzir NEURALESE/1 como uma linguagem declarativa e limitada. Ela não é uma linguagem de programação geral e não executa comandos. O parser gera uma AST imutável; o compilador entrega essa estrutura ao planejador WLF-NX existente.

Exemplo:

```text
NEURALESE/1
TASK collect_public_sources
IDEMPOTENCY radar:daily:20261225
PAYLOAD wlf://radar/jobs/daily
RISK R0
PRIORITY P2
EVIDENCE url https://www.gov.br/receitafederal/ AT 2026-12-25T18:00:00Z
END
```

## Gramática v1

- A primeira linha significativa deve ser `NEURALESE/1`.
- `TASK` é obrigatório e deve ser a primeira declaração.
- `IDEMPOTENCY` e `PAYLOAD` são obrigatórios e únicos.
- `RISK` (`R0` a `R3`) e `PRIORITY` (`P0` a `P3`) são opcionais e únicos.
- `EVIDENCE` pode aparecer até dez vezes e aceita somente `url`, `record` ou `artifact`, referência sem espaços, instante UTC terminado em `Z` e hash SHA-256 opcional.
- `END` encerra o programa; conteúdo posterior é rejeitado.
- Linhas vazias e comentários iniciados por `#` são ignorados.
- Tamanho máximo do programa: 16 KiB.

## Fronteiras de segurança

- Não há interpolação, variáveis, macros, includes, expressões, execução de shell, código embutido nem texto livre.
- Não é possível declarar aprovador, destino, permissões, prompt, estado da aprovação ou execução.
- Ação, risco, evidências, autorização e roteamento continuam sujeitos ao protocolo e à política WLF-NX; a linguagem não pode reduzir risco nem inventar ações.
- A compilação retorna `executionStarted: false`. Tarefas externas e de alto risco permanecem aguardando aprovação.
- `payloadRef` é uma referência opaca `wlf://`; o parser não carrega nem interpreta payloads.

## Validação

A suíte cobre sintaxe válida, comentários, AST imutável, duplicidade, campos desconhecidos, ordem, encerramento, tamanho, limite de evidências, referências inválidas, ações desconhecidas, risco rebaixado e tentativa de declarar aprovação ou execução.

## Consequências

A WLF passa a ter uma primeira linguagem legível e determinística para especificar tarefas. O compilador ainda é apenas uma ponte para planejamento: não existe runtime executor, LLM conectado, processo de agente, integração externa ou custo novo.

## Próxima etapa

A próxima evolução é o interpretador read-only de histórico WLF-AUDIT proposto no ADR 0010. Ele deve reconstruir estados, nunca executar tarefas. Só depois de aprovar contratos adicionais de segurança, idempotência, recuperação e observabilidade será discutido qualquer executor.
