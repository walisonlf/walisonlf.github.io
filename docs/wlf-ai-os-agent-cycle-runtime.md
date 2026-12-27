# WLF AI OS — ciclos internos determinísticos dos agentes

## Escopo publicado pelo runtime

A autorização do proprietário permite habilitar ciclos internos R0/R1, mas não altera as permissões de aprovação, delegação, credenciais, secrets, modelos ou efeitos externos. O executor `agent-cycle-runtime.mjs` usa dispatch fixo por nove IDs lógicos, sem interpretar texto como código e sem executar ferramentas arbitrárias.

O cron horário do Worker administrativo Preview chama o executor somente quando:
- `WLF_AI_OS_AGENT_CYCLES_ENABLED=true`;
- `WLF_AI_OS_ROUTINES_ENABLED=true`;
- `WLF_AI_OS_ROUTINES_EXECUTOR_ENABLED=true`;
- o Secret `WLF_AI_OS_ROUTINES_KILL_SWITCH` existe e vale exatamente `false`;
- o binding D1 `DB` está disponível.

O contrato separa explicitamente internalCycleMode=enabled_by_explicit_owner_authorization de mode=disabled_until_explicit_owner_authorization para tarefas de negócio. O primeiro autoriza somente leituras allowlisted do ciclo determinístico; o segundo continua bloqueando todos os handlers de tarefa. O kill switch ausente ou igual a `true` interrompe o ciclo antes de qualquer escrita. Concorrência é limitada a um ciclo por invocação; a chave única agente/hora impede duplicidade entre invocações concorrentes. Cada registro contém somente metadados agregados, resumo limitado e hash; triggers impedem UPDATE/DELETE.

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
- `GET /api/agent-memory`: projeção privada, lexical e somente leitura sobre até 100 ciclos verificados.
- `GET /api/health`: probe D1 real (`connected_audited`), integridade da auditoria, configuração efetiva, estado e contagem do ledger de ciclos e último ciclo do Radar. O endpoint não inicia ciclos.
- `GET /api/operations`: distingue `queue.d1` (task store lógico D1) de `queue.cloudflarePhysical` (Cloudflare Queue física), além de mostrar persistência e estado do Radar/learning.
- `GET /api/operations`: inclui ledger, estado por agente e execução do Radar separada do snapshot do coletor.

Todas as rotas continuam atrás de Cloudflare Access e `resolveOwnerPrincipal`.

## Persistência e migração

A migration aditiva `0022_wlf_ai_os_agent_cycle_ledger.sql` cria `wlf_ai_agent_cycles`. A migration `0023_wlf_ai_os_model_usage_budget.sql` cria somente o orçamento diário agregado de inferência; não persiste prompts, respostas ou dados fiscais. O deploy de Preview aplica migrations pendentes antes de publicar o Worker. O probe de D1 passa a exigir 23 migrations; antes da aplicação da 0023, deve reportar migrations incompletas em vez de anunciar conexão auditada.

## Limites deliberados

- Os ciclos internos agendados continuam com zero chamadas de modelo e não invocam ferramentas externas. O único caminho de inferência desta entrega é POST /api/model/diagnostic, manual, sintético e bloqueado por padrão; não executa tarefa de negócio nem usa ferramentas.
- O adaptador Workers AI exige flags explícitas, confirmação do plano Free, kill switch OFF, binding AI e D1 íntegro. O deploy versionado mantém provedor=false, kill switch=ON e confirmação Free=false.
- Nenhum agente aprova, delega, cria credenciais ou lê secrets.
- Não existe consumer de Cloudflare Queue nesta entrega; o fluxo permanece D1-only, sem provisionar uma fila física que não é necessária para os ciclos cron.
- A fila de tarefas NEURALESE existente continua sendo metadados e aprovações no D1; este executor não consome nem executa tarefas fiscais/comerciais.
- Metas e aprendizado continuam com evidência real e aprovação humana; este executor apenas lê o snapshot de metas.
- O snapshot Radar é a fotografia versionada mais recente, não uma nova coleta HTTP. O agente Radar analisa a fotografia e persiste o ciclo separadamente.
- O runtime não afirma cron ativo até que um ciclo seja observado no ledger D1.


## Evidência e semântica do estado

O ledger é validado recalculando SHA-256 de cada resumo persistido; formato do hash sem correspondência com o conteúdo não é aceito. `GET /api/agents` e o painel exibem último ciclo, timestamp e estado individual. `WAITING_FOR_EVIDENCE` significa que o handler executou sua verificação e não encontrou insumo de negócio aprovado; não significa falha nem resultado comercial. `COMPLETED` representa somente a verificação interna descrita no resumo.

A configuração versionada habilita o cron e os ciclos, mas o Secret Cloudflare `WLF_AI_OS_ROUTINES_KILL_SWITCH` é independente e fail-closed. Não declarar ciclo remoto ativo até existir registro válido no ledger D1.


## Adaptador de modelo real (diagnóstico manual)

O adaptador Cloudflare Workers AI implementa o contrato universal WLF-MODEL/1.0 sem duplicar o Model Router. A rota POST /api/model/diagnostic aceita somente um agentId do registro; o prompt didático é fixo e não recebe conteúdo livre. O ledger diário 0023 registra reserva de Neurons e sucesso por agente/modelo, nunca prompt ou resposta. O painel distingue cadastro estático, inferência real confirmada, capacidade de ferramentas e eventos de execução de tarefas validados no D1. O protocolo universal atual não tem function calling; portanto, ferramenta usada pelo modelo permanece não suportada/não observada.
