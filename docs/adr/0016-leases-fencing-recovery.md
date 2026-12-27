# ADR 0016 — Leases, fencing e recuperação segura de tarefas

- **Status:** Primitivas de lease implementadas na migration `0005` e no adaptador `wlf-ai-os/d1-lease-storage.mjs`; integração com estado canônico da fila e WLF-AUDIT/1.1 implementada posteriormente pela migration `0006` e pelo ADR 0017, tudo presente na `main` por meio da integração empilhada das PRs #345/#344. A validação da PR #381 (HEAD `d32e1cec553d8bca3485a64e254a512b8db82b6a`, [execução bem-sucedida](https://github.com/walisonlf/walisonlf.github.io/actions/runs/51972572992/job/160690605744)) é evidência daquela PR, não de CI no HEAD atual da `main`. Não implica D1 remoto migrado, deploy de executor, endpoint de execução ou ativação de tarefas de negócio.
- **Data:** 2026-12-26
- **Escopo:** definir a reserva temporária de tarefas e a recuperação após falha antes de introduzir qualquer executor.
- **Dependências:** NEURALESE/1, fila D1, WLF-AUDIT e guardas da migração 0004.

## Contexto

O D1 já impede transições de estado sem os eventos WLF-AUDIT correspondentes. Entretanto, a máquina atual não distingue uma tarefa legitimamente em execução de uma tarefa cujo processo desapareceu depois de EXECUTION.STARTED. Reexecutar uma tarefa abandonada sem um protocolo de posse pode causar concorrência, sobrescrita de resultado ou repetição de efeitos externos.

Uma lease isolada não resolve esse problema: um worker antigo pode continuar vivo depois de perder a lease. A recuperação precisa de fencing token monotônico, validação no limite de persistência e idempotência durável por efeito.

## Decisão (proposta original; implementação descrita no ADR 0017)

### 1. Separar tarefa, tentativa e posse

- Manter wlf_ai_tasks como registro canônico do pedido e de seu estado.
- Introduzir uma tabela de tentativas/leases vinculada à tarefa, sem reescrever metadados imutáveis da tarefa.
- Cada claim cria uma tentativa identificada e recebe um fencing token monotônico por tarefa. Tokens nunca são reutilizados, inclusive após expiração.
- A lease contém apenas metadados operacionais: task_id, attempt_id, fencing_token, claimed_at, lease_expires_at, heartbeat_at e estado da tentativa. Não armazenar payload, documento, credencial ou conteúdo fiscal.

### 2. Claim atômico e fencing

- Claim só pode ocorrer para tarefa READY, não expirada, elegível pela política e sem outra lease válida.
- A reserva e a transição auditada para RUNNING devem ocorrer atomicamente; o D1 continua sendo a autoridade final.
- Toda renovação, conclusão, falha ou gravação de resultado deve apresentar o par attempt_id + fencing_token atual.
- Uma tentativa antiga ou com token inferior ao atual é rejeitada no banco, mesmo que seu processo ainda esteja ativo.
- A lease usa relógio do servidor/ambiente confiável e limites de duração definidos no código; relógio enviado pelo cliente não é aceito.

### 3. Heartbeat e expiração

- Heartbeat apenas renova a lease da tentativa que ainda possui o fencing token atual e cuja lease não expirou.
- Expiração não autoriza repetição automática de efeitos externos.
- A recuperação primeiro marca a tentativa anterior como abandonada e registra evento auditável; só então pode criar uma nova tentativa, sob política explícita.
- Se não for possível provar que a tentativa anterior não produziu efeito, a tarefa fica em revisão manual. Não inferir falha a partir de timeout.

### 4. Idempotência de efeitos

- Separar a idempotência de submissão da idempotência de cada efeito.
- Cada efeito permitido recebe uma chave estável derivada da tarefa e da identidade lógica do efeito; a chave é persistida antes da chamada por meio de um registro/outbox transacional.
- O handler deve aceitar a chave e oferecer deduplicação verificável. Se o destino não suportar idempotência nem consulta/reconciliação confiável, o efeito permanece bloqueado.
- Uma gravação local de sucesso após uma chamada remota não prova execução exactly-once. A semântica declarada será at-least-once com deduplicação/reconciliação quando o destino permitir; caso contrário, nenhuma repetição automática.
- Nunca prometer exactly-once para efeitos distribuídos sem cooperação transacional do destino.

### 5. Resultado e trilha de auditoria

- Persistir resultado mínimo e sanitizado em registro separado, associado a task_id, attempt_id e fencing token.
- A gravação de resultado e o evento terminal WLF-AUDIT devem ser atômicos no D1.
- Resultado é dado operacional; não pode conter payload de cliente, CPF/CNPJ, XML, SPED, tokens ou documentos.
- A leitura do resultado será estritamente read-only, autenticada e com DTO allowlisted.
- Novos eventos e estados exigem atualização coordenada de parser, interpretador, constraints, triggers, adaptadores, smokes e documentação.

### 6. Registro de handlers

- Não aceitar nome de módulo, URL, código, shell ou handler fornecido pela tarefa.
- Resolver a ação exclusivamente por registry estático allowlisted no servidor.
- A primeira versão, se aprovada futuramente, aceitará somente handlers internos determinísticos R0/R1, sem rede, sem IA generativa e sem efeitos externos.
- R2/R3, publicação, envio, pagamento, emissão fiscal, alteração de dados e acesso a documentos continuam fora do executor automático.

## Modelo de falhas e comportamento fail-closed

| Situação | Comportamento obrigatório |
|---|---|
| Duas claims concorrentes | Uma única lease/token válido; demais retornam conflito |
| Heartbeat atrasado ou lease expirada | Renovação recusada |
| Worker antigo após novo claim | Fencing token antigo rejeitado |
| Timeout após chamada externa | Não repetir sem idempotência/reconciliação do destino |
| Resultado duplicado | Restrição única por efeito/tentativa; sem sobrescrever resultado |
| Cadeia de auditoria inválida | Bloquear claim, recuperação e conclusão |
| Estado incompatível ou tentativa desconhecida | Bloquear e exigir revisão |
| Falha parcial sem evidência suficiente | Manter estado não terminal e encaminhar para revisão, sem retry cego |

## Plano de implementação em etapas

1. Revisar o modelo de dados e os eventos permitidos; definir constraints e triggers sem alterar a migração 0004 já aplicada.
2. Criar migration aditiva para tentativas, leases, fencing e ledger de idempotência; testar rollback/transações em D1 local real.
3. Implementar adaptador de claim/heartbeat/recovery sem expor endpoint e sem chamar handlers.
4. Adicionar testes concorrentes, stale-worker, expiração, fencing, duplicidade, falha de auditoria e recuperação ambígua.
5. Implementar persistência de resultado sanitizado e leitor read-only; validar retenção e limites.
6. Só depois de revisão independente, propor registry de handlers internos R0/R1 e executor desativado por padrão. Nenhuma ativação ou deploy é autorizada por este ADR.

## Segurança, privacidade e operação

- D1 remoto, Worker administrativo, Cloudflare Access, secrets e DNS permanecem fora do escopo desta decisão.
- Não usar dados reais de clientes nos testes; somente fixtures sintéticas.
- Não introduzir serviços pagos, filas externas ou dependências sem autorização explícita.
- A migração deve ser aditiva e compatível com a integridade da cadeia existente; não editar ou apagar eventos históricos.
- Nenhum cron, Durable Object, trigger remoto ou endpoint de execução deve ser ativado nesta etapa.

## Consequências

A recuperação deixa de ser uma decisão baseada apenas em timeout. A posse da tarefa passa a ser verificável e tentativas antigas deixam de conseguir gravar depois de perderem o fencing token. Mesmo assim, leases não garantem exactly-once para efeitos externos; a execução só poderá avançar quando o destino oferecer idempotência ou reconciliação suficiente. Até lá, o WLF AI OS continua sendo planejador, fila e sistema de aprovação, sem executor ativo.