# WLF AI OS — fila transacional e adaptadores D1

**Estado:** fila de tarefas e adaptadores D1 implementados; contratos de aplicação cobertos por bindings simulados e migrações/constraints executados no SQLite local via Wrangler. Nenhuma infraestrutura remota foi provisionada, nenhum Worker conectado e nenhum dado operacional real foi armazenado.

## Fila de tarefas

`wlf-ai-os/queue.mjs` exporta `enqueueTask`; `wlf-ai-os/d1-queue-storage.mjs` implementa o contrato no D1.

A inclusão da tarefa e o primeiro evento de auditoria ocorrem em um único `db.batch([...])`. A chave idempotente tem restrição única. Triggers SQLite validam o hash anterior e avançam a cabeça da auditoria na mesma transação. Conflitos de concorrência são reintentados; falhas permanecem fail-closed.

## Aprovação transacional

`wlf-ai-os/d1-approval-storage.mjs` exporta `createD1ApprovalStorage(db)`. Seu método `decideTask`:

1. valida a entrada e confirma a identidade pelo `ctx.access` e pelo e-mail do proprietário configurado no servidor, antes de consultar a tarefa;
2. carrega somente metadados mínimos da tarefa, sem payload ou documentos;
3. permite apenas tarefa R2/R3 pendente, não expirada e com política explícita de aprovação;
4. insere uma única decisão imutável em `wlf_ai_approvals`;
5. aplica compare-and-set no estado da tarefa;
6. acrescenta `APPROVAL.GRANTED` ou `APPROVAL.REJECTED` na cadeia SHA-256 somente quando a transição da tarefa ocorreu;
7. executa as três operações no mesmo `db.batch([...])`, com triggers para bloquear uma cabeça de auditoria desatualizada e retry limitado.

A restrição `UNIQUE(task_id)` em aprovações e a atualização condicional garantem que apenas uma decisão concorrente vença. Uma decisão repetida retorna `NOT_APPLIED` sem gerar nova auditoria. Aprovar não executa a tarefa: `executionStarted:false` permanece obrigatório.

## Migrações

- `0001_wlf_ai_os_queue.sql`: metadados da fila, cabeça e eventos append-only de auditoria.
- `0002_wlf_ai_os_approvals.sql`: registro único de aprovação por tarefa, com chave estrangeira e triggers de imutabilidade.

As migrações são verificadas pelo comando `npm run wlf-ai-os:d1:local:smoke`, que usa Wrangler D1 local com diretório temporário isolado e testa criação de tabelas, fluxo de aprovação, avanço da cadeia, rejeição de cabeça desatualizada e imutabilidade. O smoke não usa autenticação Cloudflare nem toca em banco remoto. As migrações devem ser testadas localmente, nunca diretamente na conta real durante esta fase.

## Limites e privacidade

- Os testes do adaptador simulam o binding D1 e a transação; não substituem o teste local do Wrangler/D1.
- Adaptadores não expõem endpoints, não criam autenticação, não armazenam conteúdo de payload e não chamam executores.
- Não guardar documentos fiscais, CPF/CNPJ, XML, SPED, senhas, tokens ou dados de clientes nessas tabelas.
- D1 não deve ser tratado como residência de dados no Brasil; o piloto deve permanecer restrito a metadados operacionais não sensíveis e sujeito à avaliação de privacidade/LGPD.
- Sem provisionamento de banco, bindings, secrets, configuração Access, deploy ou publicação.

## Próximas etapas

1. Executar as duas migrações com Wrangler em ambiente local e validar restrições, triggers e concorrência usando SQLite.
2. Integrar o adapter exclusivamente no Worker protegido por Cloudflare Access, com configuração de proprietário no servidor.
3. Criar painel privado de aprovação sem expor credenciais ou capacidade administrativa ao browser.
4. Integrar Radar em modo somente leitura e rascunhos internos.
5. Revisar governança do Worker/IA antes de conectar qualquer modelo ou executor externo.
