# WLF AI OS — ciclos internos determinísticos dos agentes

## Escopo publicado pelo runtime

A autorização do proprietário permite habilitar ciclos internos R0/R1, mas não altera as permissões de aprovação, delegação, credenciais, secrets, modelos ou efeitos externos. O executor `agent-cycle-runtime.mjs` usa dispatch fixo por nove IDs lógicos, sem interpretar texto como código e sem executar ferramentas arbitrárias.

O cron horário do Worker administrativo Preview chama o executor somente quando:
- `WLF_AI_OS_AGENT_CYCLES_ENABLED=true`;
- `WLF_AI_OS_ROUTINES_ENABLED=true`;
- `WLF_AI_OS_ROUTINES_EXECUTOR_ENABLED=true`;
- o Secret `WLF_AI_OS_ROUTINES_KILL_SWITCH` existe e vale exatamente `false`;
- o binding D1 `DB` está disponível.

O kill switch ausente ou igual a `true` interrompe o ciclo antes de qualquer escrita. Concorrência é limitada a um ciclo por invocação; a chave única agente/hora impede duplicidade entre invocações concorrentes. Cada registro contém somente metadados agregados, resumo limitado e hash; triggers impedem UPDATE/DELETE.

## Dispatch e evidência

| Agente | Verificação determinística | Sem evidência suficiente |
|---|---|---|
| central | integridade do catálogo de nove contratos e nove skills | falha se catálogo inválido |
| fiscal | referências tributárias públicas aprovadas fornecidas ao ciclo | aguarda evidência |
| radar | saúde agregada do snapshot versionado do coletor | aguarda snapshot válido |
| sales | agregado comercial aprovado | aguarda agregado real |
| service | catálogo de serviços versionado | aguarda catálogo |
| marketing | tópicos públicos previamente aprovados | aguarda tópicos |
| product | integridade do catálogo de skills e avaliações | falha se catálogo inválido |
| finance | agregação das metas persistidas no D1 | aguarda snapshot de metas |
| audit | estado de integridade do D1 e cadeia de auditoria | aguarda probe válido |

`WAITING_FOR_EVIDENCE` é um resultado legítimo e persistido; não é falha do executor nem sucesso comercial. Nenhum dado de venda, cliente, receita, obrigação fiscal ou conteúdo é inventado.

## API autenticada

- `GET /api/agents`: catálogo, último ciclo de cada agente e configuração do executor.
- `GET /api/agent-cycles`: ledger imutável de ciclos.
- `GET /api/health`: estado do ledger, configuração efetiva, observação de ciclos e último ciclo do Radar, sem declarar execução quando D1 ou kill switch impedirem o ciclo.
- `GET /api/operations`: inclui ledger, estado por agente e execução do Radar separada do snapshot do coletor.

Todas as rotas continuam atrás de Cloudflare Access e `resolveOwnerPrincipal`.

## Persistência e migração

A migration aditiva `0022_wlf_ai_os_agent_cycle_ledger.sql` cria `wlf_ai_agent_cycles`. O deploy de Preview aplica migrations pendentes antes de publicar o Worker. O probe de D1 passa a exigir 22 migrations; antes da aplicação da 0022, deve reportar migrations incompletas em vez de anunciar conexão auditada.

## Limites deliberados

- Zero chamadas de modelo, rede, ferramentas externas ou gastos pagos.
- Nenhum agente aprova, delega, cria credenciais ou lê secrets.
- Não existe consumer de Cloudflare Queue nesta entrega; o fluxo permanece D1-only, sem provisionar uma fila física que não é necessária para os ciclos cron.
- A fila de tarefas NEURALESE existente continua sendo metadados e aprovações no D1; este executor não consome nem executa tarefas fiscais/comerciais.
- Metas e aprendizado continuam com evidência real e aprovação humana; este executor apenas lê o snapshot de metas.
- O snapshot Radar é a fotografia versionada mais recente, não uma nova coleta HTTP. O agente Radar analisa a fotografia e persiste o ciclo separadamente.
- O runtime não afirma cron ativo até que um ciclo seja observado no ledger D1.
