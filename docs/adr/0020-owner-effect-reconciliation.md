# ADR 0020 — Owner Effect Reconciliation

- Status: proposta implementada em PR empilhada; não integrada
- Data: 2026-12-26
- Depende de: ADR 0016, ADR 0017, ADR 0018 e ADR 0019

## Contexto

Uma lease expirada com efeito reservado, confirmado ou incerto termina em `BLOCKED/REVIEW_REQUIRED`. O dossiê ADR 0019 organiza os fatos técnicos, mas não registra a conclusão da análise humana.

A confirmação humana não deve alterar retroativamente o ledger técnico nem converter um efeito incerto em seguro para repetição. Uma declaração `NOT_APPLIED` não prova sozinha que repetir a operação seja seguro.

## Decisão

1. O proprietário autenticado por JWT Cloudflare Access, validado contra JWKS, issuer, audience e allowlist configurados no servidor, pode registrar uma atestação para um efeito pertencente à tentativa em revisão.
2. A decisão é limitada a `APPLIED`, `NOT_APPLIED` ou `UNRESOLVED`. A evidência é referenciada apenas por SHA-256 e tipo fechado (`PROVIDER_CONFIRMATION`, `INTERNAL_TRACE` ou `MANUAL_REVIEW`); nenhum arquivo, texto livre, PII, JWT ou conteúdo fiscal é armazenado.
3. O evento próprio `EFFECT.OWNER_RECONCILED` usa WLF-AUDIT/1.3, com hash do principal, hash da evidência, chave do efeito, fencing token e número sequencial da reconciliação.
4. Reconciliações são append-only. Uma decisão posterior não apaga nem reescreve a anterior; a sequência por efeito é monotônica. Um efeito `COMMITTED` só pode receber `APPLIED`, nunca `NOT_APPLIED`.
5. A migration valida tarefa `BLOCKED/REVIEW_REQUIRED`, tentativa `REVIEW_REQUIRED`, vínculo task/attempt/fencing/effect e sequência. A cabeça global de auditoria é atualizada na mesma transação.
6. O ledger `wlf_ai_effect_ledger` permanece intacto: o evento é uma atestação do proprietário e não substitui o estado técnico observado (`RESERVED`, `COMMITTED`, `UNKNOWN`).
7. A reconciliação não altera estado de tarefa, lease, attempt ou efeito. Não autoriza requeue, retry, replay ou execução; todas as tarefas continuam bloqueadas e exigem revisão.
8. Nenhum endpoint, cron, executor ou importação pelo Worker administrativo é criado. O teste usa somente JWT sintético e D1/Wrangler local.

## Consequências

- A decisão humana fica verificável na cadeia criptográfica sem confundir atestação com fato técnico do ledger.
- `UNRESOLVED` continua ambíguo. `NOT_APPLIED` também continua bloqueado nesta fase; uma futura política deverá avaliar separadamente quais provas e garantias seriam necessárias antes de qualquer reabertura.
- O evento registra apenas hash e tipo de evidência. A evidência original deve permanecer em repositório autorizado fora deste adaptador.
- Não se promete exactly-once para efeitos distribuídos.
- A PR não autoriza merge, deploy, D1 remoto, Access app real, secrets, DNS ou produção.

## Validação exigida

- Testes de JWT Access simulado, allowlist, decisão, evidência, sequência append-only e rejeição de estado incompatível.
- Testes SQLite para `RESERVED`, `UNKNOWN` e `COMMITTED`, cadeia global 1.0/1.1/1.2/1.3, ausência de mutação do task/effect ledger e bloqueio persistente.
- Smoke Wrangler com D1 local real, incluindo reconciliação de um efeito `UNKNOWN` e confirmação de que a tarefa segue bloqueada.
- CI completa sem publicação.
