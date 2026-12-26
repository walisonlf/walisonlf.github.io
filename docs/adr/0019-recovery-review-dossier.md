# ADR 0019 — Recovery Review Dossier (Read-only Evidence & Effect Classification)

- Status: proposta implementada em PR empilhada; não integrada
- Data: 2026-12-26
- Depende de: ADR 0016, ADR 0017 e ADR 0018

## Contexto

Tarefas com `recovery_status = REVIEW_REQUIRED` permanecem `BLOCKED`. O Owner Recovery & Controlled Requeue não as libera. A revisão humana precisa de um resumo confiável da tentativa, ledger de efeitos e auditoria, sem expor payloads, segredos ou chaves operacionais.

## Decisão

1. Criar um leitor de biblioteca sem endpoint, route, cron, executor ou ligação com Worker de produção.
2. Fazer leitura do task row, tentativas, ledger de efeitos, trilha mista WLF-AUDIT/1.0/1.1/1.2, contagem e cabeça de cadeia em uma única operação D1 batch para obter um snapshot consistente.
3. Validar a cadeia criptográfica global e sua cabeça; qualquer cadeia truncada, incompleta ou inválida falha fechada.
4. Exigir que a tarefa permaneça `BLOCKED/REVIEW_REQUIRED`, que a tentativa mais recente permaneça `REVIEW_REQUIRED`, e que classificação/fencing sejam coerentes.
5. Correlacionar cada linha do ledger por task, attempt, fencing token e effect key com exatamente um evento `EFFECT.RESERVED` e, conforme estado, exatamente um `EFFECT.COMMITTED` ou `EFFECT.UNKNOWN`. Detectar evento órfão, linha sem auditoria, divergência de timestamp, estado, classificação ou fence.
6. Resumir os estados `RESERVED`, `COMMITTED` e `UNKNOWN`; o effect key é retornado apenas como SHA-256, nunca em texto claro.
7. Retornar IDs de evento, protocolo, tipo, decisão, timestamps e hashes de auditoria, sem payload, e-mail, JWT, texto livre, conteúdo fiscal ou referência privada.
8. Sempre declarar `blocked=true`, `manualReviewRequired=true`, `readOnly=true`, `executionStarted=false` e `sideEffects=false`. Relatório não aprova, não reconcilia, não altera estados e não autoriza retry.
9. O teste Wrangler usa somente D1 local e valida que a cabeça de auditoria antes/depois é idêntica.

## Consequências

- O responsável humano recebe um dossiê limitado aos fatos operacionais e à consistência do histórico.
- Eventos/ledger incompatíveis não são “corrigidos” pelo leitor: o resultado é inconsistente e a tarefa continua bloqueada.
- A reconciliação de efeitos externos, decisão humana e eventual resolução continuam fora do escopo.
- Não se promete exactly-once para efeitos distribuídos e nenhuma operação externa é iniciada.

## Validação exigida

- Testes SQLite com migration 0001–0007, incluindo RESERVE e UNKNOWN, redaction de effect key, cadeia íntegra e ausência de mutação.
- Smoke Wrangler com D1 local real, relatório válido para REVIEW_REQUIRED e cabeça de auditoria inalterada.
- CI completa; nenhum deploy ou D1 remoto.
