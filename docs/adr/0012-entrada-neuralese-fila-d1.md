# ADR 0012 — Entrada declarativa NEURALESE/1 na fila persistente

- **Status:** Aceita.
- **Data:** 2026-12-25
- **Escopo:** interpretar instruções NEURALESE/1 e persistir tarefas tipadas na fila WLF-NX.

## Contexto

A gramática NEURALESE/1 e o compilador determinístico já convertem texto declarativo em uma AST limitada. A fila WLF-NX já aplica políticas de risco, evidências, idempotência e aprovação, além de persistir metadados e eventos de auditoria em D1. Faltava conectar diretamente a linguagem à fila.

## Decisão

Adicionar `enqueueNeuraleseTask(source, storage, options)`:

1. valida a fonte com o parser NEURALESE/1;
2. rejeita qualquer instrução fora da gramática sem chamar o storage;
3. envia somente a AST tipada ao fluxo de fila existente;
4. reaplica a política WLF-NX e as regras de evidência/aprovação;
5. persiste metadados e auditoria transacional pelo adaptador existente.

O texto bruto da instrução não é persistido. Apenas os campos tipados e referências opacas aceitos pela fila são armazenados.

## Limites de segurança

- Uma instrução sintaticamente válida não recebe autorização para executar. A fila apenas registra o estado READY ou WAITING_APPROVAL.
- Ações não cadastradas ou com evidência/risco incompatível falham fechadas.
- Idempotência é garantida pelo armazenamento transacional, não por memória do processo.
- Nenhum executor, shell, ferramenta externa, chamada de modelo ou publicação é invocado.
- A rota de teste existe somente no Worker local efêmero. Nenhuma rota pública/produção é adicionada.

## Validação

Testes cobrem instrução válida, gramática inválida, ação não autorizada, repetição idempotente e falha transacional. O smoke D1 local passa a executar o primeiro item da fila por NEURALESE/1 e acompanha aprovação e reconstrução dos estados pela trilha de auditoria.

## Consequências

NEURALESE passa a ser a interface declarativa de entrada para o fluxo WLF-NX, sem duplicar regras de política ou persistência. A próxima etapa é conectar esta fila ao painel administrativo protegido e, em uma etapa separada, construir executores allowlisted com limites de risco, leases, retries e idempotência de efeitos.
