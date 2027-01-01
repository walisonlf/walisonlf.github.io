# ADR 0017 — Integração Execution Lease, fila e WLF-AUDIT/1.1

- **Status:** Implementado na `main` por meio da integração empilhada: PR #345 foi mesclada à branch da PR #344, e a PR #344 foi mesclada à `main`. A migration `0006_wlf_ai_lease_queue_audit_integration.sql`, o adaptador de leases e os testes de integração estão versionados. A validação da PR #381 (HEAD `d32e1cec553d8bca3485a64e254a512b8db82b6a`, [execução bem-sucedida](https://github.com/walisonlf/walisonlf.github.io/actions/runs/51972572992/job/160690605744)) é evidência daquela PR, não de CI no HEAD atual da `main`. Não há ativação no Worker administrativo, D1 remoto pós-migrations, endpoint de execução ou executor de tarefas de negócio.
- **Data:** 26/12/2026
- **Escopo:** projetar o ciclo de vida das leases no estado canônico da fila e anexar todos os eventos de execução à cadeia criptográfica WLF-AUDIT.
- **Dependência:** PR #344 / ADR 0016 (leases, fencing e recuperação segura).

## Contexto

A PR #344 introduziu tentativas, fencing tokens, ledger de idempotência por efeito e recuperação sem retry automático. Na fase inicial, o adaptador gravava eventos em `wlf_ai_lease_events`; a integração definida neste ADR foi incorporada na sequência pela migration 0006, que projeta transições em `wlf_ai_tasks` e vincula eventos de lease à cadeia WLF-AUDIT/1.1.

Uma segunda trilha operacional sem vínculo criptográfico com a cadeia oficial não é suficiente para provar o estado histórico da tarefa. A fila, o controle de posse e a auditoria devem convergir em uma única transação, sem alterar os registros 1.0 existentes.

## Decisões

### 1. Manter a tarefa como fonte canônica

- wlf_ai_tasks permanece a fonte canônica de estado e metadados.
- wlf_ai_task_attempts permanece a fonte de posse e fencing.
- wlf_ai_effect_ledger permanece a fonte de idempotência por efeito.
- wlf_ai_audit_events mantém os registros WLF-AUDIT/1.0, sem update, delete, rehash ou backfill.
- wlf_ai_audit_events_v11 recebe somente novos eventos WLF-AUDIT/1.1.
- wlf_ai_lease_events continua como espelho operacional, mas cada nova linha deve referenciar o eventId e hash do evento 1.1 correspondente.

### 2. Evoluir a auditoria sem reescrever o histórico

WLF-AUDIT/1.1 mantém os campos centrais do registro 1.0 e acrescenta attemptId, fencingToken e effectKey, obrigatório somente para eventos de efeito.

A ordem canônica do objeto usado em SHA-256 é fixa e implementada igualmente no criador e no verificador. O campo effectKey é incluído como null para eventos sem efeito. Os eventos de lease são emitidos por system, com decisão e reason code fechados.

Os registros 1.0 preservam exatamente o objeto-base, o JSON serializado e o hash já existentes. Os novos registros 1.1 compartilham a mesma cabeça global (wlf_ai_audit_chain_head), de modo que previousHash conecta as duas versões em uma única cadeia.

### 3. Reconstruir a ordem pelo encadeamento criptográfico

Como os registros 1.0 e 1.1 ficam em tabelas distintas, seus rowids não definem uma ordem global. O leitor D1 combina os registros e segue a relação previousHash = hash anterior e recordHash = hash atual.

Se houver bifurcação, duplicação ou elo ausente, o verificador falha fechado. Snapshot truncado ou incompleto não é entregue como cadeia válida.

### 4. Projeção transacional

A migration aditiva 0006:
- adiciona recovery_status a wlf_ai_tasks;
- cria a tabela 1.1, os índices e os triggers de cadeia, estado e imutabilidade;
- mantém a antiga tabela 1.0 e as migrations anteriores intactas;
- exige que cada novo evento 1.1 corresponda a tentativa, fencing token, estado, timestamp e efeito persistidos;
- faz o evento 1.1 projetar o estado da tarefa via trigger;
- exige que o espelho wlf_ai_lease_events aponte para o evento 1.1 e hash correspondentes.

Cada operação de lease escreve, em um único D1 batch:
1. a mutação condicional de attempt/effect/result;
2. o evento WLF-AUDIT/1.1 (que atualiza a cabeça e projeta o estado);
3. a linha de espelho operacional vinculada ao evento 1.1.

Se qualquer trigger, constraint, projeção ou elo de auditoria falhar, toda a transação deve ser revertida.

### 5. Estados de recuperação na migration 0006 (fase inicial)

recovery_status usa apenas NONE, RECOVERABLE_NO_EFFECTS e REVIEW_REQUIRED.

Projeções:
- claim: READY → RUNNING;
- heartbeat e eventos de efeito: permanece RUNNING;
- sucesso/falha: RUNNING → SUCCEEDED/FAILED;
- tentativa abandonada sem efeitos: RUNNING → BLOCKED, RECOVERABLE_NO_EFFECTS;
- efeito presente ou ambíguo: RUNNING → BLOCKED, REVIEW_REQUIRED.

Na fase da migration 0006, a recuperação não reabria tarefa: o claim guard exigia `recovery_status='NONE'`, impedindo novo claim após abandono/revisão. A migration 0007 e a ADR 0018 acrescentaram depois um requeue controlado e explicitamente aprovado; ele só autoriza retornar a tarefa elegível sem efeitos para `READY` e não faz claim nem inicia execução. Timeout não é aprovação e não autoriza retry automático.

### 6. Executor permanece desativado

O adaptador permanece uma biblioteca. Esta ADR não cria endpoint de execução, registry de handlers, cron, chamadas externas ou retry automático. O adaptador não é importado pelo Worker administrativo.

A aprovação humana continua separada de execução. Nenhum MCP aprova ou executa tarefas.

## Plano de validação

A verificação da PR #381, no HEAD `d32e1cec553d8bca3485a64e254a512b8db82b6a`, concluiu com sucesso na [execução 51972572992](https://github.com/walisonlf/walisonlf.github.io/actions/runs/51972572992/job/160690605744). A cobertura abaixo é daquela PR; ela não comprova CI no HEAD atual da `main`:
- cadeia mista 1.0/1.1 válida e hashes 1.0 preservados;
- cabeça e versão correspondentes ao total de eventos das duas tabelas;
- claim, heartbeat, reserva/resolução de efeitos e conclusão com projeção canônica;
- recuperação sem efeitos e com efeitos;
- na fase da migration 0006, a recuperação mantinha a tarefa em BLOCKED e sem claim direto; a migration 0007 adiciona requeue controlado com aprovação explícita do proprietário, retorno a READY e claim posterior separado com fencing token novo;
- evento forjado, tentativa obsoleta, efeito incompatível, duplicação e conflito de cabeça são rejeitados;
- falha em qualquer parte não deixa escrita parcial;
- runtime de leitura e metadados retornam exatamente o estado auditado;
- migrations e adaptadores executam em D1 local real/SQLite compatível;
- suíte completa, build e dry-runs executados com sucesso no workflow da PR #381 citado acima; o resultado não é CI no HEAD atual da `main`.

## Consequências e limites

A fila, a tentativa, o ledger e a auditoria passam a compartilhar uma transação e uma cadeia criptográfica. O histórico 1.0 não é reescrito.

Leases e fencing não garantem exactly-once para efeitos distribuídos. Efeitos cujo estado seja ambíguo continuam exigindo revisão humana e nunca serão repetidos automaticamente.

## Segurança e operação

- Nenhum D1 remoto será criado ou migrado nesta fase.
- Nenhum Worker será publicado.
- Nenhum secret, Access, DNS ou domínio será alterado.
- O Worker de produção wlf-assistente-fiscal permanece intocado.
- Não usar dados reais de clientes, CPF/CNPJ, XML, SPED, credenciais ou documentos fiscais.
- Utilizar somente ferramentas/serviços gratuitos e ambientes locais.
- Histórico de integração: PR #345 foi mesclada à branch `feat/wlf-execution-lease-recovery`; a PR #344, que levou essa linha de desenvolvimento à `main`, foi mesclada em `main`. O código está integrado, mas permanece sem ativação no Worker administrativo e sem confirmação de migrations no D1 remoto.
