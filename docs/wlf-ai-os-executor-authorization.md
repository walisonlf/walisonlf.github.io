# WLF AI OS — autorização central do executor

## Estado atual

O módulo `wlf-ai-os/executor-authorization.mjs` é o gate único de autorização de execução. O ponto efetivo de entrada é `createD1LeaseStorage(...).claimTask()`, que inicia a transição para RUNNING ao criar a lease. O gate é chamado antes de qualquer inserção de tentativa, evento de auditoria ou espelho operacional.

O Worker administrativo ainda não possui rota de execução de agentes. O MCP continua sendo uma camada de validação/entrada de tarefas; a submissão não é confundida com execução e não é bloqueada pelo gate de executor. Sem D1, a fila continua indisponível. Se um executor futuro usar o armazenamento de leases, o gate padrão será aplicado automaticamente.

**Nenhum executor de agentes está ativo.** O gate autoriza ou nega; ele nunca invoca um handler, grava efeitos externos, cria conexões ou chama provedores.

## Ordem de decisão fail-closed

1. Rejeitar request malformado ou campos extras.
2. Exigir agente cadastrado e ferramenta exatamente presente na allowlist, sem correspondência com denylist.
3. Exigir operação `read` ou `write` e recurso presente no escopo correspondente.
4. Exigir ação conhecida, rota agente-ação coerente, risco não rebaixado, tarefa, ambiente e hash SHA-256 válidos.
5. Rejeitar classes de dados que não estejam em `data.mayReceive`.
6. Interromper se sinal abortado ou dependência indisponível.
7. Exigir ledger de quotas server-side; ausência significa negação.
8. Aplicar chamadas/minuto, chamadas/tarefa, concorrência, duração, entrada/saída e orçamentos.
9. Exigir evidência mínima conforme a política.
10. Para R2/R3, exigir verificador server-side de aprovação, aprovador humano `owner`, vínculo exato com agente/ação/recurso/ambiente/hash, validade e nonce ainda não utilizado.
11. Mesmo após todas as verificações, negar enquanto contrato e registro de ativação não autorizarem explicitamente o agente.
12. Só após uma futura autorização válida reservar quotas e consumir nonce. O gate atual não invoca executor.

A aprovação nunca é lida de um campo livre enviado pelo cliente. `verifyApproval` é uma dependência interna do servidor que deve recuperar e validar o registro persistido. Sem essa dependência, R2/R3 são negados.

## Integração na lease

`d1-lease-storage.mjs` consulta a tarefa READY e constrói o pedido de autorização a partir dos metadados persistidos. A ação declarada não é tratada automaticamente como ferramenta permitida: atualmente não existe mapeamento aprovado de ação para ferramenta/recurso executor. Assim, a tentativa é negada antes da criação de tentativa, lease, evento WLF-AUDIT ou transição para RUNNING.

O contrato padrão não recebe ledger de quotas, verificador de aprovação ou ativação. Além disso, os nove contratos permanecem `disabled_until_explicit_owner_authorization`. O resultado normal é bloqueio; uma tarefa READY continua READY e sem efeitos.

Os testes de ciclo de vida de lease usam uma função `authorizeExecution` sintética explicitamente injetada nos fixtures para testar persistência, fencing e recuperação isoladamente. Esse bypass existe somente nos testes e no Worker de smoke local; não é configurado pelo Worker administrativo/deploy.

## Quotas e interrupções

O gate exige ledger de quotas local ao servidor. Os limites vêm de `AGENT_CAPABILITY_CONTRACTS[agentId].limits`: chamadas por minuto/tarefa, concorrência, timeout, bytes de entrada/saída. Gasto pago, chamadas de modelo e requisições externas devem permanecer em zero. São condições de interrupção: sinal abortado, dependência indisponível, ledger ausente, escopo desconhecido, identidade inválida, aprovação inválida, limite excedido e configuração insegura.

O ledger exportado por `createExecutorQuotaLedger` é somente um fixture em memória para testes locais; não é armazenamento distribuído nem substitui uma reserva transacional antes de qualquer ativação futura.

## Aprovação humana

Para R2/R3, o verificador precisa retornar registro server-side com:
- `actor: "owner"`;
- `agentId`, `action`, `resource`, `environment` e `payloadHash` idênticos ao pedido;
- `expiresAt` futuro;
- `nonce` único;
- evidência mínima da política.

Registro de agente, nonce reutilizado, aprovação expirada ou divergência em qualquer vínculo resulta em bloqueio. A autorização não aceita autoaprovação nem reutilização.

## Cobertura local sintética

`tests/wlf-ai-os-executor-authorization.test.ts` verifica agente/ferramenta/recurso/operação desconhecidos, denylist, ação/rota incoerente, dados proibidos, ledger/dependências ausentes, interrupção, quotas, timeout, bytes, custos, aprovação ausente/falsa/expirada/reutilizada, divergência de agente/ação/recurso/ambiente/hash, autoaprovação e aprovação válida. A aprovação válida ainda termina em `agent_disabled`, sem consumir quota ou nonce.

`tests/wlf-ai-os-execution-lease.test.ts` confirma que o caminho padrão de `claimTask` bloqueia antes de criar tentativa, evento ou lease. Os testes restantes de persistência usam apenas o bypass sintético explicitamente injetado.

`tests/wlf-ai-os-mcp-executor-gate.test.ts` confirma que o envio MCP permanece indisponível quando D1/fila estão desconectados; intake e execução são fronteiras distintas.

## Não habilitado

- Ativação de agentes ou executor.
- D1 remoto, fila, credenciais, provedores de modelo ou conectores.
- Ferramentas de publicação, envio, deploy, pagamento, transferência ou alteração de dados.
- Qualquer gasto pago ou chamada externa.

Uma futura fase deverá implementar mapeamento explícito ação→ferramenta→recurso, ledger de quotas transacional, armazenamento/verificador de aprovação server-side, hash de payload persistido e reserva atômica de concorrência. Isso não autoriza ativar agentes: exige testes adicionais, revisão separada e autorização explícita do proprietário.


## Atualização de mapeamento explícito (26/12/2026)

O caminho de `claimTask()` agora resolve a ação por `resolveExecutorActionBinding()` antes de chamar o gate. O gate recebe o agente, ferramenta, recurso e operação declarados pelo contrato, em vez de reutilizar incorretamente o identificador da ação nos campos `tool` e `resource`.

Os bindings são candidatos locais/sintéticos, com `handlerStatus: not_registered`. Ações sem correspondência segura retornam `action_tool_resource_mapping_missing` antes de qualquer lease, tentativa ou evento de auditoria. Isso é uma correção de rastreabilidade e de integração do gate, não uma autorização: contratos continuam desativados e a ausência de hash/ledger/dependências continua bloqueando claims.

O mapa completo, incluindo ações deliberadamente não mapeadas, está em `docs/wlf-ai-os-phase-action-bindings.md`.
