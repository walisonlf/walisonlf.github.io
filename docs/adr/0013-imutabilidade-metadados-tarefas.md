# ADR 0013 — Imutabilidade dos metadados de tarefas

- **Status:** Aceita.
- **Data:** 2026-12-25
- **Escopo:** proteção do significado de uma tarefa persistida no D1.

## Contexto

A auditoria WLF-AUDIT protege eventos históricos por cadeia hash e triggers de imutabilidade. O estado e a decisão de aprovação de uma tarefa precisam mudar por transições legítimas, mas ação, risco, agente, destino, evidências, chave idempotente e timestamps não devem ser reescritos após a criação.

## Decisão

Adicionar triggers D1 que:

- bloqueiam UPDATE de qualquer campo semântico ou de proveniência da tarefa;
- permitem apenas as alterações controladas de `state` e `approval_status` realizadas pelo adaptador de aprovação;
- bloqueiam DELETE de tarefas.

O leitor read-only compara os estados da tabela com os estados reconstruídos da auditoria antes de expor tarefas, e recusa qualquer divergência.

## Limites

- O banco é consultado apenas por rotas autenticadas do proprietário.
- Evidências URL são validadas como HTTPS e seus parâmetros de consulta/fragmentos são removidos antes de exibição.
- O painel exibe referências e exige confirmação explícita de revisão humana; não interpreta a presença de uma referência como validação automática do conteúdo.
- A proteção por trigger é uma barreira de integridade da aplicação, não substitui controle de acesso e backups do banco.

## Validação

O smoke D1 local verifica que os metadados não podem ser alterados depois da criação e que as transições de aprovação continuam atualizando os campos de estado permitidos.
