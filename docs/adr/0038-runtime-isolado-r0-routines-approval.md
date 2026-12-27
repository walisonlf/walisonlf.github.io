# ADR 0038 — Runtime isolado, simulação R0 e rotinas internas

- **Status:** Implementado para simulação local; nenhum agente real ativado.
- **Data:** 2026-12-26

## Atualização operacional — 27/12/2026

O registro abaixo documenta a decisão de arquitetura e o estado da implementação na data original; suas afirmações de que o provisionamento remoto não havia ocorrido são históricas. O estado corrente confirmado pelo proprietário é D1 `wlf-ai-os-preview` conectado ao Worker administrativo de Preview, com smoke 21/21 migrations e health/operations/painel OK. A fila Cloudflare Queue física permanece ausente. O valor atual do Secret kill switch e a execução cron não foram verificados nesta auditoria; não inferir execução nem habilitar rotinas por esta ADR.

## Decisão

Adotar um runtime de skills puramente declarativo e um executor sintético em memória, com escopo local/sandbox. Nenhuma skill é código executável, nenhuma ferramenta é chamada e nenhum modelo é invocado.

### Runtime de skills

- Catálogo versionado por agente, versão exata e teto de risco R1.
- Runtime carrega apenas checklist/critério de qualidade; rejeita agente/skill/versão divergentes.
- Entrada deve ser fixture marcada explicitamente como sintética e limitada a 8 KiB.
- Limite de saída 16 KiB e deadline de 2 s.
- Detecta padrões adversariais conhecidos e bloqueia prompt injection; entrada permanece dado não confiável.
- Sem shell, eval, Function, rede, segredo, credencial, persistência, MCP, ferramenta, modelo ou gasto.
- Kill switch: `WLF_AI_OS_SKILLS_RUNTIME_ENABLED=true` e `WLF_AI_OS_SKILLS_RUNTIME_KILL_SWITCH!=true`.

### Executor sintético

- Somente ações internas fixas `synthetic_skill_prepare` (R0) e `synthetic_quality_review` (R1).
- Allowlist de agente por ação; fixture sintética obrigatória.
- Lease de 5 s, concorrência 1 por agente, quotas por minuto e por tarefa, fencing monotônico por task ID.
- Reserva, conclusão e interrupção registradas em cadeia SHA-256 em memória.
- Kill switch e pausa reavaliados antes da simulação.
- Não há handler real: o único resultado é `SIMULATED`, sempre com `executionStarted=false` e `handlerInvoked=false`.
- Estado e auditoria existem apenas no processo; reinício descarta os dados. Não são ledger distribuído nem prova de isolamento entre Workers.

### Rotinas R0/R1

- Duas rotinas fixas, sintéticas: saúde do catálogo e revisão de fixture de auditoria.
- `tick()` explícito; o comando local executa e valida as duas fixtures no processo, sem timer, Cron Trigger, fila, D1 remoto ou agendamento externo. A CI executa esse smoke com flags temporárias; isso não é um agendamento de produção.
- No máximo 2 rotinas por tick, 6 por hora por padrão, cooldown de 60 s.
- Pausa e kill switch independentes.
- Sem publicação, mensagem, coleta, escrita persistente ou dados reais.

### Aprovação R2/R3

- `issuePrivateExecutorApproval` é módulo server-only; não existe rota HTTP pública para emitir nonce.
- Exige tarefa já aprovada pelo fluxo de aprovação do proprietário, ação mapeada, risco R2/R3, ambiente preview, JWT Access verificado e carregador de payload exclusivamente server-side.
- Hash vincula task, agente, ação, risco, referência, evidências e payload canônico.
- Nonce é gerado no servidor, persistido somente como hash, TTL limitado e consumo único no trigger D1. A migration 0018 registra a emissão em tabela append-only, no mesmo batch da criação do nonce.
- O `createD1LeaseStorage.claimTask` existente aceita a reserva no mesmo batch D1 da tentativa/lease, audit event e lease event. Se nonce, fencing, quota ou auditoria falhar, a transação inteira reverte.
- A emissão de nonce ainda não é chamada pelo Worker publicado; não há rota de nonce nem executor real. O endpoint deve ser adicionado somente após revisão de UI/Access e auditoria de emissão.

## Flags locais

```sh
WLF_AI_OS_SKILLS_RUNTIME_ENABLED=true
WLF_AI_OS_R0_EXECUTOR_ENABLED=true
WLF_AI_OS_ROUTINES_ENABLED=true
npm run wlf-ai-os:routines:local
```

Para parar, definir qualquer uma das flags `*_KILL_SWITCH=true` ou remover a respectiva flag `*_ENABLED`. O comando executa uma única rodada local e encerra.

## Limites e não objetivos

- Não criar Cloudflare Queue, cron de produção, MCP, conectores ou agentes reais. O Worker preview possui um cron horário declarado; o handler só chama as rotinas quando `WLF_AI_OS_ROUTINES_ENABLED=true`, `WLF_AI_OS_ROUTINES_EXECUTOR_ENABLED=true` e o Secret `WLF_AI_OS_ROUTINES_KILL_SWITCH=false`. Secret ausente/UNCONFIGURED ou `true` mantém `PAUSED`; não habilitar `false` sem decisão explícita do proprietário e validação do preview.
- Não executar R2/R3; nonce é preparação privada e não constitui autorização genérica.
- O executor em memória não substitui D1 nem fornece concorrência distribuída. A integração local SQLite agora prova também o caminho R0: gate sandbox estrito, claim D1, reserva, fencing, preparação da skill, finish e liberação atômica da reserva; isso é teste local, não ativação do Worker.
- Skills não concedem capabilities e não treinam pesos do modelo.
- Não publicar o Worker nem alterar DNS, Access, site público ou produção.

## Provisionamento Cloudflare

O runbook `docs/runbooks/wlf-ai-os-cloudflare-preview-free.md` registra os passos exatos para o proprietário: confirmar Workers Free, proteger o Worker administrativo de preview com Access antes de expor qualquer URL, criar um D1 descartável, aplicar migrations 0001–0018 e validar. Nenhuma dessas ações remotas foi executada. O projeto mantém a fila lógica no D1; Cloudflare Queues não é necessário enquanto não houver consumidor idempotente e DLQ validados.

## Próximos gates

1. Revisar a UI privada/rota interna para exibição única do nonce; a emissão e o evento append-only já são atômicos no D1.
2. Ligar apenas em preview isolado, com D1 descartável e smoke adversarial, após passo manual no Cloudflare.
3. Validar o fluxo completo com owner Access real em Cloudflare preview, sem handler sensível.
4. Revisão independente antes de qualquer ativação R0/R1 persistente; R2/R3 continuam exigindo aprovação humana e ação separada.
