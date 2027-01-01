# WLF AI OS — fila transacional e adaptadores D1

## Estado remoto atual — D1 de preview (27/12/2026)

O binding do D1 `wlf-ai-os-preview` está configurado exclusivamente no Worker administrativo de Preview. O proprietário confirmou smoke remoto autenticado histórico com 21/21 migrations e health/operations/painel OK antes da migration 0022. O probe atual exige 23 migrations; somente novo GET autenticado que retorne `connected_audited` e auditoria válida confirma o estado remoto atualizado. A Cloudflare Queue física continua desconectada. A arquitetura atual mantém a fila de tarefas NEURALESE no D1; os novos ciclos dos agentes também usam ledger D1 append-only, sem criar uma Queue física desnecessária para cron horário. A afirmação histórica abaixo de que nenhum D1 remoto existia refere-se à fase anterior e está superada. Nenhuma execução de tarefa ou efeito externo é habilitado por essa conexão.


**Histórico de implementação:** fila, aprovação, adaptadores D1 e guardas de ciclo de vida foram inicialmente validados em D1 local. O smoke remoto 21/21 confirmado pelo proprietário ocorreu antes da migration 0022; o probe atual exige 23/23, schema e auditoria íntegra, e a confirmação remota pós-migration depende de novo GET autenticado.

## Fila de tarefas

`wlf-ai-os/queue.mjs` exporta `enqueueTask`; `wlf-ai-os/d1-queue-storage.mjs` implementa o contrato no D1.

A inclusão da tarefa e o primeiro evento de auditoria ocorrem em um único `db.batch([...])`. A chave idempotente tem restrição única. Triggers SQLite validam o hash anterior e avançam a cabeça da auditoria na mesma transação. Conflitos de concorrência são reintentados; falhas permanecem fail-closed.

## Aprovação transacional

`wlf-ai-os/d1-approval-storage.mjs` exporta `createD1ApprovalStorage(db)`. Seu método `decideTask`:

1. valida a entrada e confirma a identidade pelo `ctx.access` e pelo e-mail do proprietário configurado no servidor, antes de consultar a tarefa;
2. carrega somente metadados mínimos da tarefa, sem payload ou documentos;
3. permite apenas tarefa R2/R3 pendente e não expirada, com ação conhecida e política válida; a aprovação é exigida tanto quando a política-base determina isso quanto quando o risco declarado é elevado para R2/R3; reconta as evidências persistidas e exige o mínimo da política (máximo de 10 referências);
4. insere uma única decisão imutável em `wlf_ai_approvals`;
5. acrescenta `APPROVAL.GRANTED` ou `APPROVAL.REJECTED` na cadeia SHA-256 antes da mudança de estado;
6. o trigger `AFTER INSERT` projeta `READY/approved` ou `BLOCKED/rejected` automaticamente, e a guarda de transição exige a decisão e o evento persistidos;
7. executa as duas gravações no mesmo `db.batch([...])`; a projeção de estado ocorre na mesma transação, com triggers de cadeia, autorização e transição.

A restrição `UNIQUE(task_id)` em aprovações e o `ON CONFLICT DO NOTHING` garantem que apenas uma decisão concorrente vença. O adaptador relê `json_array_length(evidence_json)` e não aprova uma tarefa cujo registro persistido tenha menos evidências que o mínimo declarado para aquela ação. Uma decisão repetida retorna `NOT_APPLIED` sem gerar nova auditoria. Aprovar não executa a tarefa: `executionStarted:false` permanece obrigatório.

## Migrações

- `0001_wlf_ai_os_queue.sql`: metadados da fila, cabeça e eventos append-only de auditoria.
- `0002_wlf_ai_os_approvals.sql`: registro único de aprovação por tarefa, com chave estrangeira e triggers de imutabilidade.
- `0003_wlf_ai_task_metadata_immutable.sql`: congela ação, risco, agente, payloadRef, evidências e demais metadados após a inclusão.
- `0004_wlf_ai_os_task_lifecycle_guard.sql`: valida ator por evento, pré-condições de aprovação/execução e transições `WAITING_APPROVAL → READY/BLOCKED`, `READY → RUNNING` e `RUNNING → SUCCEEDED/FAILED`. O evento imutável precisa ser anexado antes da mudança de estado, dentro do mesmo batch.

As migrações são verificadas primeiro pelo comando `npm run wlf-ai-os:d1:local:smoke`, que usa Wrangler D1 local com diretório temporário isolado e testa criação de tabelas, fluxo de aprovação audit-first, transições, cadeia e imutabilidade. O smoke não usa autenticação Cloudflare nem toca em banco remoto. O deploy protegido do Worker Preview aplica somente migrations pendentes no D1 Preview; não executar migrations manualmente nem tocar no banco fiscal/produção.

A integração dos adaptadores JavaScript com o runtime D1 é verificada por `npm run wlf-ai-os:d1:runtime:smoke`. O teste inicia um Worker isolado pelo Wrangler, aplica as migrações em um D1 local temporário e exercita `enqueueTask`, idempotência sequencial e concorrente, gravações simultâneas com chaves distintas, aprovação pelo proprietário, rejeição e bloqueio de identidade não proprietária. Ao final, verifica o estado persistido, a cabeça da cadeia e todos os campos dos eventos com `verifyAuditChain`. O teste não usa credenciais reais, `workers.dev` ou banco remoto.

## Leitura controlada de snapshots da auditoria

O módulo wlf-ai-os/d1-audit-reader.mjs fornece readD1AuditSnapshot(db) e inspectD1AuditSnapshot(db). Para WLF-AUDIT/1.0, a tabela legada permanece append-only. Na integração 1.1, o leitor combina a tabela 1.0 e a tabela 1.1 em uma única consulta read-only e reconstrói a ordem global seguindo os ponteiros previousHash → recordHash; rowid de tabelas distintas não é usado como ordenação global. Cabeça, eventos combinados e contagem são lidos em uma única chamada D1.batch([...]).

O limite padrão é de 5.000 eventos, configurável até 10.000. A leitura busca um registro adicional para detectar truncamento. Quando o total excede o limite, ou a contagem não corresponde às linhas devolvidas, o snapshot não é validado: o resultado fica indisponível, sem devolver uma cadeia parcial para verificação. Falhas do binding são convertidas em código genérico e não propagam detalhes internos.

`inspectD1AuditSnapshot` transforma as linhas SQL no contrato WLF-AUDIT e entrega o snapshot completo a `inspectAuditSnapshot`. A validação continua pura e separada do acesso ao banco. O smoke de runtime exercita essa leitura contra D1 local real e compara o estado antes/depois para provar ausência de mutação.

**Limites:** os endpoints autenticados de tarefas consultam o binding D1 do Preview quando disponível; o probe read-only confirma a conectividade e a cadeia atual. Não há armazenamento remoto de payload de cliente nem execução de tarefas de negócio; ciclos internos determinísticos dos agentes usam ledger agregado separado. Um snapshot válido comprova apenas a consistência dos dados consultados naquele instante; não prova resistência a administrador privilegiado nem integridade histórica fora da janela carregada.

## Limites e privacidade

- Os testes unitários simulam o binding D1 para cobrir falhas e concorrência; o smoke de integração complementa esses testes executando os adaptadores JavaScript contra o runtime D1 local real.
- Adaptadores não expõem endpoints, não criam autenticação, não armazenam conteúdo de payload e não chamam executores.
- Não guardar documentos fiscais, CPF/CNPJ, XML, SPED, senhas, tokens ou dados de clientes nessas tabelas.
- D1 não deve ser tratado como residência de dados no Brasil; o piloto deve permanecer restrito a metadados operacionais não sensíveis e sujeito à avaliação de privacidade/LGPD.
- Sem novos provisionamentos, bindings adicionais, secrets, alterações de Access, deploy de produção ou publicação de efeitos externos; o D1 existente permanece exclusivo do Preview.


## Lease-to-Queue & WLF-AUDIT/1.1 — implementado na main

A integração foi desenvolvida em PRs empilhadas: a PR #345 foi mesclada à branch `feat/wlf-execution-lease-recovery` e a PR #344 levou essa linha de desenvolvimento à `main`. As migrations `0005` e `0006`, o adaptador `wlf-ai-os/d1-lease-storage.mjs` e os testes correspondentes estão integrados ao código principal e validados localmente/CI.

### Compatibilidade de auditoria

- WLF-AUDIT/1.0 permanece imutável em wlf_ai_audit_events; nenhum registro nem hash histórico é reescrito.
- Novos eventos de lease são gravados como WLF-AUDIT/1.1 em wlf_ai_audit_events_v11, usando a mesma wlf_ai_audit_chain_head global.
- O hash 1.1 incorpora attemptId, fencingToken e effectKey quando o evento se refere a um efeito.
- O leitor D1 combina os dois formatos e reconstrói a ordem pelo encadeamento previousHash → recordHash.
- A verificação valida registros mistos 1.0/1.1, identificadores únicos, ponteiros de hash, conteúdo canônico e cabeça/versão global.

### Projeção canônica

A migration aditiva 0006_wlf_ai_lease_queue_audit_integration.sql adiciona recovery_status à tarefa e os triggers que fazem cada evento de lease projetar o estado de wlf_ai_tasks:

| Evento WLF-AUDIT/1.1 | Estado projetado | recovery_status |
|---|---|---|
| EXECUTION.STARTED | RUNNING | NONE |
| EXECUTION.HEARTBEAT | RUNNING | NONE |
| EFFECT.RESERVED / COMMITTED / UNKNOWN | RUNNING | NONE |
| EXECUTION.SUCCEEDED | SUCCEEDED | NONE |
| EXECUTION.FAILED | FAILED | NONE |
| EXECUTION.ABANDONED | BLOCKED | RECOVERABLE_NO_EFFECTS |
| EXECUTION.REVIEW_REQUIRED | BLOCKED | REVIEW_REQUIRED |

A gravação da tentativa/efeito/resultado, o evento 1.1, a projeção da tarefa, o avanço da cabeça criptográfica e o espelho operacional wlf_ai_lease_events são feitos em um único D1 batch. O espelho contém audit_event_id e audit_record_hash, e trigger exige vínculo exato com o evento 1.1 correspondente. Uma falha ou conflito de cadeia reverte a transação.

Recuperação é terminal nesta fase: a tarefa permanece BLOCKED mesmo quando a tentativa foi abandonada sem efeitos. O claim guard exige recovery_status='NONE'; não existe requeue automático nem reabertura manual nesta PR. Um fluxo autenticado e autorizado de reanálise/reabertura será desenhado separadamente.

### Limites atuais

- O adaptador de leases permanece biblioteca e é usado pelo harness de runtime D1 local/testes; não é importado por `wlf-ai-os/worker.mjs`, o Worker administrativo publicado. Não há endpoint de execução, handler de negócio, executor ou cron que consuma leases.
- A migration 0006 e os smokes de integração foram validados localmente/CI. Isso não comprova aplicação das migrations no D1 remoto nem altera o banco remoto.
- WLF-AUDIT/1.1 adiciona eventos operacionais; não introduz retry automático nem promete exactly-once para efeitos distribuídos.
- Dados persistidos continuam limitados a metadados operacionais e referências opacas; nenhum dado fiscal ou pessoal real deve ser usado.
- Integração no Git: PR #345 mesclada à branch-base da PR #344; PR #344 mesclada à `main`. A integração documental e de código está concluída, sem implicar deploy/ativação remota.

## Ativação do preview

O passo a passo, a sequência fail-closed, os critérios de aceite e a reversão do primeiro deploy estão em `docs/wlf-ai-os-preview-runbook.md`. O preview exige Access, `WLF_OWNER_EMAIL` e `WLF_AI_OS_MCP_ALLOWED_HOSTS`; usa D1 de Preview e não executa tarefas de negócio; os ciclos internos determinísticos têm autorização e ledger separados. Não executar o deploy inicial antes de confirmar que o Worker é novo ou que não existem secrets ativos; aplicar Access com `All traffic` antes de cadastrar os secrets.

## Próximas etapas

1. Confirmar a conta Cloudflare, o plano gratuito disponível e o e-mail exato retornado pelo Access; não salvar identidade nem credenciais em código.
2. Configurar Worker-level Access exclusivamente no Worker administrativo de preview, com política Allow para o proprietário; nunca ativar Protect all Workers.
3. Após aprovação explícita, publicar o Worker de preview ainda sem o secret, confirmar bloqueio anônimo, habilitar Access e só então cadastrar WLF_OWNER_EMAIL como secret.
4. Validar login do proprietário e bloqueio anônimo. No preview, habilitar apenas a validação NEURALESE/1; submissão, listagem persistida e aprovação permanecem indisponíveis sem D1.
5. Somente após aprovação separada, avaliar provisionamento de D1 remoto, cotas, região/localização, retenção e exportação; manter apenas metadados não sensíveis.
6. Integrar o binding remoto e endpoints de fila depois de Access e D1 serem validados. Repetir migrações, idempotência, concorrência e auditoria em ambiente isolado antes de qualquer dado operacional.
7. Qualquer executor futuro deve revalidar política, evidência, validade, aprovação e idempotência imediatamente antes do efeito externo; R2/R3 continuam sem execução automática nesta fase.


## Guardas de ciclo de vida no D1

A migração `0004_wlf_ai_os_task_lifecycle_guard.sql` adiciona uma segunda camada de proteção além dos adaptadores:

- eventos de aprovação só são aceitos com a decisão imutável do proprietário já persistida e a tarefa ainda pendente;
- `EXECUTION.STARTED` só é aceito para tarefa `READY`, com R0/R1 sem aprovação ou com aprovação humana persistida quando exigida;
- `EXECUTION.SUCCEEDED` e `EXECUTION.FAILED` só são aceitos depois de `EXECUTION.STARTED`, enquanto a tarefa está `RUNNING`, e apenas um evento terminal é aceito;
- a tabela não permite pular estados, reabrir tarefas terminais nem alterar `approval_status` isoladamente;
- cada mudança de estado exige o evento imutável correspondente na cadeia WLF-AUDIT.

O adaptador de aprovação insere a decisão e anexa o evento dentro do mesmo `D1.batch`. Um trigger `AFTER INSERT` projeta automaticamente `READY/approved` ou `BLOCKED/rejected`; o trigger de transição só permite essa mudança se a decisão do proprietário e o evento correspondente estiverem persistidos. Se a projeção falhar, SQLite reverte a inserção do evento, a decisão e a cadeia.

**Limite:** o D1 agora conhece transições de execução, mas isso não é um executor. Nenhum agente chama handlers e nenhum efeito externo é iniciado. Não há retry após `RUNNING` ou `FAILED`; recuperação e idempotência de efeitos precisam de desenho e revisão próprios. Eventos `AUDIT.ALERT` persistidos ficam bloqueados até que o esquema modele `REVIEW_REQUIRED`, evitando snapshots inconsistentes.


## Histórico do desenho da próxima etapa — leases e recuperação

O texto original abaixo registrava a proposta do ADR 0016 antes da implementação. Ele foi supersedido pelas migrations aditivas `0005` e `0006`, pelo adaptador e pelos testes descritos nas seções seguintes e no ADR 0017. Permanecem válidos os limites de segurança: timeout não autoriza retry automático, efeitos ambíguos exigem revisão, e exactly-once não é prometido para efeitos distribuídos.

## Execution Lease & Recovery — implementado localmente

A migration aditiva `0005_wlf_ai_os_execution_leases.sql` e o adaptador
`wlf-ai-os/d1-lease-storage.mjs` implementam o ADR 0016 sem executor,
endpoint, cron, handler, D1 remoto ou deploy:

- tentativas com lease e fencing token monotônico por tarefa, nunca
  reutilizado; índice parcial garante no máximo uma tentativa `ACTIVE`;
- claim somente para tarefa `READY`, elegível e não expirada; heartbeat,
  conclusão, falha, reserva/resolução de efeito e gravação de resultado
  somente pelo detentor do token atual antes da expiração — worker antigo
  não grava depois de perder a lease;
- ledger de idempotência por efeito com chave estável única, reservada
  antes de qualquer chamada futura;
- resultado sanitizado único por tarefa, sem payload ou conteúdo fiscal;
- recuperação de tentativa expirada classifica sem retry automático:
  sem nenhum efeito reservado, `ABANDONED/recoverable_no_effects` (novo
  claim é sempre decisão explícita); com qualquer efeito presente,
  `REVIEW_REQUIRED/review_effects_present`, pois timeout não prova que a
  tentativa anterior não produziu efeito;
- transições registradas em `wlf_ai_lease_events` (append-only).

Limite explícito desta fase: o adaptador não é importado pelo Worker
administrativo e não projeta estado em `wlf_ai_tasks` nem anexa eventos à
cadeia WLF-AUDIT; essa integração exige atualização coordenada de parser,
interpretador, constraints e triggers em fase própria revisada. Exactly-once
continua não prometido para efeitos distribuídos.
