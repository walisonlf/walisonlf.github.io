# ADR 0018 — Owner Recovery & Controlled Requeue

- Status: implementada no repositório e integrada à `main` pela PR #381; adaptador não integrado ao Worker de produção; aplicação no D1 remoto não verificada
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

- A biblioteca/harness implementa uma operação pela qual o proprietário, após validação de identidade e aprovação explícita, pode autorizar o retorno de uma tarefa sem efeitos históricos; não há endpoint ativo nem integração ao Worker de produção.
- Esta ADR não implementa reconciliação de efeitos ambíguos. Tarefas com efeitos ou incerteza permanecem bloqueadas; o bloqueio é intencional e fail-closed.
- A verificação de identidade ocorre na camada de aplicação. O schema valida o formato e as condições transacionais do evento; a chave JWKS e a allowlist devem permanecer configuração confiável no futuro ponto de integração.
- Não se promete exactly-once para efeitos distribuídos.
- Esta decisão não autoriza merge, deploy, D1 remoto, Access app real, secrets, DNS ou operação de produção.

## Validação registrada

- A verificação da PR #381, “Validar site antes da publicação”, concluiu com sucesso na execução [51972572992](https://github.com/walisonlf/walisonlf.github.io/actions/runs/51972572992/job/160690605744), em 2026-12-26 às 16:07 UTC. O workflow executou a suíte de testes, smokes com D1 local e validações sem publicação.
- Esse resultado não comprova aplicação da migration no D1 remoto, configuração de Cloudflare Access real nem integração do adaptador ao Worker de produção.
