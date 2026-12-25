# WLF AI OS — fila transacional e adaptador D1 (fase 5)

**Estado:** adaptador D1 implementado e testado com binding simulado; não conectado ao Worker, sem banco provisionado e sem dados operacionais.

## Adaptador

`wlf-ai-os/d1-queue-storage.mjs` exporta `createD1QueueStorage(db, options)` e implementa o contrato usado por `enqueueTask`.

O adaptador:
- pré-consulta idempotência para evitar trabalho desnecessário;
- prepara os INSERTs de tarefa e auditoria sem executá-los separadamente;
- calcula o hash da auditoria usando Web Crypto, sem depender de APIs Node no runtime do Worker;
- grava tarefa e auditoria em um único `db.batch([...])`;
- usa triggers SQLite para validar que `previous_hash` corresponde ao cabeçalho atual da cadeia;
- se outra execução avançar a cadeia entre a leitura e o batch, o banco aborta a transação e o adaptador tenta novamente;
- trata colisão concorrente da chave idempotente como duplicidade;
- mantém a resposta fail-closed em falhas do banco.

A atomicidade do batch e a execução ordenada dos comandos são garantidas pelo próprio D1. O trigger é o controle de concorrência otimista para impedir bifurcação da cadeia de auditoria. Referências oficiais: https://developers.cloudflare.com/d1/worker-api/d1-database/ e https://developers.cloudflare.com/d1/sql-api/sql-statements/.

## Migração

`migrations/0001_wlf_ai_os_queue.sql` cria:
- `wlf_ai_tasks`: metadados de tarefa e chave idempotente única;
- `wlf_ai_audit_chain_head`: versão e hash atual;
- `wlf_ai_audit_events`: trilha append-only por aplicação, com triggers de validação e avanço da cadeia.

A migração não cria usuário, autenticação, endpoint ou binding. Ela ainda precisa ser aplicada em ambiente local isolado e revisada com Wrangler antes de qualquer conexão a uma conta real.

## Limitações

- Testes atuais usam um binding D1 falso; não substituem teste de integração com SQLite/D1 local.
- A fila aceita somente uma tarefa e um evento inicial por transação.
- O adaptador não autentica nem autoriza; o chamador deve estar atrás de sessão autenticada validada no servidor.
- Não executa tarefas ou efeitos externos.
- Não guarda conteúdo do payload, documentos fiscais, CPF/CNPJ, XML, SPED ou credenciais.
- O adaptador não deve ser importado por código de navegador.
- Ainda não há painel administrativo, fluxo de aprovação nem executor.

## Região e dados

As localizações D1 publicadas não incluem América do Sul (`sam`) e as jurisdições disponíveis são `eu`, `fedramp` e `us`. Portanto, esta arquitetura não deve ser tratada como residência de dados no Brasil. O piloto futuro deve permanecer restrito a metadados operacionais não sensíveis, sujeito à análise de privacidade/LGPD e contrato. Não armazenar documentos ou dados pessoais/de clientes em D1 nesta fase.

## Próximo passo

Executar `wrangler d1 migrations apply --local` em ambiente local depois de confirmar a sintaxe com `wrangler d1 --help`; testar migração e rollback em SQLite local; só depois revisar autenticação administrativa, plano de dados, backups/exportação e privacidade. Não adicionar binding no Worker de produção, não criar banco na conta real e não publicar.
