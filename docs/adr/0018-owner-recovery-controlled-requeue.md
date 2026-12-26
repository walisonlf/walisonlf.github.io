# ADR 0018 — Owner Recovery & Controlled Requeue

- Status: proposta implementada em PR empilhada; não integrada
- Data: 2026-12-26
- Depende de: ADR 0016 e ADR 0017

## Contexto

A recuperação de uma lease expirada termina em `BLOCKED`. Uma tentativa sem efeitos é classificada como `RECOVERABLE_NO_EFFECTS`; uma tentativa com efeitos ou incerteza permanece `REVIEW_REQUIRED`. A fase anterior deliberadamente não permitia retornar tarefas à fila.

É necessário oferecer uma saída estritamente humana para o caso demonstravelmente sem efeitos, sem habilitar execução, retry ou replay automático.

## Decisão

1. A identidade do proprietário é validada pela assinatura RS256 de um JWT do Cloudflare Access, com chave obtida de JWKS confiável e parâmetros de servidor: issuer, audience e e-mail do proprietário permitido. O chamador não fornece actor, e-mail, principal hash, issuer, audience, chave ou horário.
2. A identidade auditada é um hash SHA-256 de issuer + subject. JWT e e-mail não são persistidos. O hash não substitui a validação criptográfica; ele é produzido somente após a validação do Access.
3. O comando exige decisão explícita `APPROVE_REQUEUE`. Sem essa decisão não há escrita.
4. O único estado aceito é `BLOCKED/RECOVERABLE_NO_EFFECTS`, com a tentativa mais recente `ABANDONED/recoverable_no_effects`, tarefa ainda válida e elegível para claim.
5. A contagem de todos os efeitos históricos da tarefa precisa ser zero. Qualquer linha no ledger de efeitos impede o requeue, inclusive efeito `COMMITTED` conhecido. `REVIEW_REQUIRED`, `UNKNOWN`, efeito reservado ou qualquer histórico ambíguo nunca é reaberto por este fluxo.
6. A autorização é registrada como `WLF-AUDIT/1.2` — `EXECUTION.OWNER_REQUEUE_APPROVED` — contendo task, tentativa antiga, fencing token antigo, próximo token, hash opaco do proprietário e contagem zero de efeitos. O novo evento continua a mesma cadeia global SHA-256 que os protocolos 1.0/1.1; os registros históricos não são reescritos.
7. Inserção da auditoria e projeção `BLOCKED -> READY` ocorrem na mesma operação D1, controladas por triggers. A migration exige tentativa mais recente, classificação recuperável, ausência de efeitos, expiração futura, fence esperado e cabeça de cadeia atual.
8. O fencing token seguinte é `MAX(fencing_token) + 1`; nunca reutiliza ou reseta um token antigo. Um claim posterior cria nova tentativa somente quando alguém o requisitar explicitamente pelo adaptador de lease. A autorização não faz claim nem inicia execução.
9. Nenhum endpoint, cron, executor ou Worker de produção é ligado. O teste usa apenas JWT/JWKS sintéticos, migration local e harness Wrangler local.

## Consequências

- Um proprietário autenticado pode reabrir somente uma tarefa sem qualquer efeito histórico, com evento de auditoria append-only.
- A PR não implementa reconciliação de efeitos ambíguos. O bloqueio é intencional e fail-closed.
- A verificação de identidade ocorre na camada de aplicação. O schema valida o formato e as condições transacionais do evento; a chave JWKS e a allowlist devem permanecer configuração confiável no futuro ponto de integração.
- Não se promete exactly-once para efeitos distribuídos.
- Esta decisão não autoriza merge, deploy, D1 remoto, Access app real, secrets, DNS ou operação de produção.

## Validação exigida

- Testes de assinatura Access simulada, allowlist, issuer/audience, expiração e assinatura adulterada.
- Testes SQLite de transição, auditoria mista, fencing monotônico e negação de requeue para `REVIEW_REQUIRED` e qualquer efeito prévio.
- Smoke de Wrangler com D1 local real, executando o caminho positivo e as negações.
- CI completa sem publicação.
