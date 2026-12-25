# WLF AI OS — contrato da fila transacional (fase 4)

**Estado:** núcleo de fila independente de banco implementado em protótipo; sem adaptador D1, autenticação administrativa ou execução externa.

## Objetivo

Conectar o planejador WLF-NX a um armazenamento persistente sem acoplar a regra de negócio a um fornecedor. A fila deve tratar reserva de idempotência, inserção da tarefa e registro inicial de auditoria como uma única operação atômica.

## Módulo

`wlf-ai-os/queue.mjs` exporta `enqueueTask(input, storage, options)`.

O módulo:
- chama o planejador determinístico existente;
- rejeita tarefas bloqueadas ou estados inesperados;
- cria um registro compacto com campos allowlisted e somente referência ao payload;
- usa o contrato transacional do adaptador para gravar tarefa e auditoria;
- usa `TASK.PLANNED/READY` para tarefas automáticas e `APPROVAL.REQUESTED/WAITING_APPROVAL` para ações externas;
- trata chave já existente como duplicidade;
- falha fechado em erro de persistência ou contrato inválido;
- nunca executa tarefas, publica, envia mensagens ou acessa documentos.

## Contrato obrigatório do adaptador

O objeto `storage` deve fornecer `transaction(callback)`. O callback recebe um objeto `tx` com:

- `insertTaskIfAbsent(task)`: deve inserir a tarefa usando restrição única no campo `idempotencyKey`, retornando `true` ao inserir e `false` quando já existir.
- `appendAudit(input)`: deve serializar a gravação da cadeia de auditoria, obter o hash anterior dentro da transação, criar o registro via `createAuditRecord` e retorná-lo.

A transação precisa reverter a tarefa se a auditoria falhar. O adaptador deve garantir ordenação concorrente dos eventos da cadeia de auditoria, por exemplo com uma linha de cabeça/versão atualizada condicionalmente na mesma transação. Não se deve calcular o hash anterior fora da transação.

## Limites de segurança

- O adaptador precisa ficar exclusivamente no servidor e nunca no bundle do navegador.
- A implementação real deverá obter a identidade do aprovador de uma sessão autenticada e validada no servidor, não de campos enviados pelo cliente.
- A fila não considera `approvedBy` fornecido pelo navegador como prova de aprovação.
- Conteúdo fiscal, CPF/CNPJ, XML, SPED, arquivos e credenciais não entram em tarefas, evidências, logs ou mensagens.
- Ausência de banco, auditoria, autorização ou integridade deve bloquear o fluxo.
- `executionStarted` permanece `false` em todos os resultados desta fase.

## Testes

A suíte usa um adaptador em memória exclusivamente para testar o contrato. Não é persistência real e não demonstra concorrência entre instâncias. Foram adicionados casos para tarefa normal, aprovação pendente, duplicidade, rollback de falha na auditoria, adaptador incompleto, campos extras e relógio inválido.

## Próxima etapa

Implementar um adaptador D1 isolado, inicialmente com testes locais e migrações SQL. Antes de usar a conta real: validar quotas Free, região, política de dados, exportação/backup e autorização administrativa. Não publicar Worker ou provisionar banco sem revisão e aprovação explícita.
