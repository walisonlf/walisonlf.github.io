# WLF AI OS — autorização central do executor

## Estado atual

O módulo `wlf-ai-os/executor-authorization.mjs` é o único gate de autorização para qualquer executor futuro. O Worker administrativo alcança esse gate pelo handler MCP, antes de qualquer leitura/gravação D1 ou enfileiramento. O envio MCP é negado porque o contrato não contém uma permissão de ferramenta/recurso de despacho de tarefas e todos os agentes permanecem desativados.

**Não existe executor de agentes ativo neste estágio.** O gate autoriza ou nega; ele nunca executa código, grava dados, abre conexões ou dispara efeitos externos. `executionStarted` permanece sempre falso.

## Ordem de decisão fail-closed

1. Rejeitar request malformado ou campos extras.
2. Exigir agente cadastrado e ferramenta exatamente presente na allowlist, sem correspondência com denylist.
3. Exigir operação `read` ou `write` e recurso presente no escopo correspondente.
4. Exigir ação, risco, tarefa, ambiente e hash SHA-256 válidos.
5. Interromper se sinal abortado ou dependência indisponível.
6. Exigir ledger de quotas server-side; ausência significa negação.
7. Aplicar chamadas/minuto, chamadas/tarefa, concorrência, duração, entrada/saída e orçamentos.
8. Para R2/R3, exigir verificador server-side de aprovação, aprovador humano `owner`, vínculo exato com agente/ação/recurso/ambiente/hash, validade e nonce ainda não utilizado.
9. Mesmo após todas as verificações, negar enquanto o contrato ou registro de ativação não autorizar explicitamente o agente.
10. Só após uma futura autorização válida reservar quotas e consumir nonce. O gate atual não invoca executor.

A aprovação nunca é lida de um campo livre enviado pelo cliente. `verifyApproval` é uma dependência interna do servidor que deve recuperar e validar o registro persistido. Sem essa dependência, R2/R3 são negados.

## Quotas e interrupções

O gate exige ledger de quotas local ao servidor. Os limites vêm de `AGENT_CAPABILITY_CONTRACTS[agentId].limits`: chamadas por minuto/tarefa, concorrência, timeout, bytes de entrada/saída. Gasto pago, chamadas de modelo e requisições externas devem permanecer em zero. São condições de interrupção: sinal abortado, dependência indisponível, ledger ausente, escopo desconhecido, identidade inválida, aprovação inválida, limite excedido e configuração insegura.

O ledger exportado por `createExecutorQuotaLedger` é somente um fixture em memória para testes locais; não é armazenamento distribuído nem substitui uma reserva transacional antes de qualquer ativação futura.

## Aprovação humana

Para R2/R3, o verificador precisa retornar registro server-side com:
- `actor: "owner"`;
- `agentId`, `action`, `resource`, `environment` e `payloadHash` idênticos ao pedido;
- `expiresAt` futuro;
- `nonce` único.

Registro de agente, nonce reutilizado, aprovação expirada ou divergência em qualquer vínculo resulta em bloqueio. A autorização não aceita autoaprovação nem reutilização.

## Cobertura local sintética

`tests/wlf-ai-os-executor-authorization.test.ts` verifica agente/ferramenta/recurso/operação desconhecidos, campos extras, denylist, ledger/dependências ausentes, interrupção, quotas, timeout, bytes, custos, aprovação ausente/falsa/expirada/reutilizada, divergência de agente/ação/recurso/ambiente/hash, autoaprovação e aprovação válida. A aprovação válida ainda termina em `agent_disabled`, sem consumir quota ou nonce.

`tests/wlf-ai-os-mcp-executor-gate.test.ts` verifica o caminho Worker → MCP → gate: a submissão é bloqueada antes de D1/fila e informa `queueWriteStarted: false`.

## Não habilitado

- Ativação de agentes ou executor.
- D1 remoto, fila, credenciais, provedor de modelo ou conectores.
- Ferramentas de publicação, envio, deploy, pagamento, transferência ou alteração de dados.
- Qualquer gasto pago ou chamada externa.

Uma futura fase deverá implementar um armazenamento de aprovação e ledger transacional server-side, com chave de idempotência e reserva atômica de concorrência. Isso não autoriza ativar agentes: exige testes adicionais, revisão separada e autorização explícita do proprietário.
