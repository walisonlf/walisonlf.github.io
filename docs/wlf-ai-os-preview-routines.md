# WLF AI OS — rotinas R0/R1 no preview

## Estado atual — 27/12/2026

O binding do D1 `wlf-ai-os-preview` está configurado no Worker administrativo de Preview; o proprietário confirmou smoke autenticado histórico com 21/21 migrations e health/operations/painel OK antes das migrations posteriores. O probe atual exige 23 migrations após a migration 0023; a conectividade e a integridade remotas pós-0023 dependem de novo GET autenticado. As rotinas R0/R1 usam o D1 para diagnóstico e agregados operacionais. Separadamente, a migration 0022 habilita ciclos internos determinísticos dos nove agentes, com ledger próprio; isso não cria consumer Cloudflare Queue. A execução efetiva só pode ser afirmada quando o ledger D1 autenticado mostrar registros válidos. O valor atual do Secret kill switch não foi inspecionado nesta auditoria; não inferir execução cron a partir do cron configurado.

O procedimento de migration 0019 abaixo é histórico. As migrations 0020 e 0021 já fazem parte do schema corrente; o Workers Build de Preview aplica somente migrations pendentes no D1 de Preview.

## Escopo

O Worker isolado `wlf-ai-os-admin-preview` contém duas rotinas internas determinísticas:

- **R0 — integridade do preview:** confere o ledger de migrations, as tabelas obrigatórias e a integridade da cadeia WLF-AUDIT do D1.
- **R1 — revisão do ciclo de vida:** depois do R0 validar a cadeia WLF-AUDIT, consulta somente agregados SQL da tabela de tarefas e grava contagens por risco/estado, aprovações pendentes e itens com recuperação em revisão. Nenhuma linha individual é retornada ou armazenada no resumo.

As rotinas não leem prompts nem payloads de clientes, não coletam dados externos, não chamam modelos, não usam Queue, não publicam, não enviam mensagens, não movimentam dinheiro, não alteram cadastros, não emitem documentos e não alteram credenciais. R2/R3 não possuem handler nesse executor. Agentes não aprovam ações.

## Agendamento e limites

- Cloudflare Cron Trigger nativo, uma execução por hora: `0 * * * *`.
- Concorrência global máxima: 1 lease D1.
- Máximo de 2 rotinas por tick e 6 registros por hora.
- Cooldown de 60 minutos por rotina.
- Lease de 10 minutos; o lease é liberado ao final.
- Ledger append-only em `wlf_ai_routine_runs`; lock transitório em `wlf_ai_routine_lock`.
- O ledger guarda hashes encadeados e resumos agregados; triggers impedem UPDATE/DELETE dos registros.
- O cron usa a cota do Workers da conta; não cria Queue, serviço ou assinatura. Respeitar os limites do plano Cloudflare existente.

## Portões obrigatórios

O TOML de preview prepara o cron e as duas flags de capacidade, mas mantém:

```toml
WLF_AI_OS_ROUTINES_ENABLED = "true"
WLF_AI_OS_ROUTINES_EXECUTOR_ENABLED = "true"
# WLF_AI_OS_ROUTINES_KILL_SWITCH não é versionado; ausente = bloqueado (ON)
```

O executor só inicia quando as duas flags de capacidade estão `true` e o Secret `WLF_AI_OS_ROUTINES_KILL_SWITCH` existe com valor `false`. Secret ausente ou valor `true` mantém o kill switch ativo; binding D1 ou schema ausente também falha fechado. O segredo fica fora do TOML para que o próximo build não sobrescreva a decisão manual. Não existe endpoint HTTP para disparar rotinas manualmente; apenas o evento Cron horário as inicia.

## Ativação autenticada — depois do deploy e da migration 0019

1. Entre no painel Cloudflare com uma conta autorizada.
2. Abra **Workers & Pages** → **wlf-ai-os-admin-preview** → **Settings** → **Variables and Secrets**.
3. Confirme que o D1 binding `DB` aponta para `wlf-ai-os-preview` e que Cloudflare Access continua protegendo o Worker.
4. **Não execute novamente** o workflow legado **WLF AI OS preview migration 0019**: ele foi criado para a transição histórica 0018→0019. O schema corrente passa a ter 23 migrations após a aplicação da migration 0023; o Workers Build usa a configuração temporária protegida e aplica apenas migrations pendentes no banco de Preview.
5. **Não configure o kill switch para OFF nesta fase.** O secret `WLF_AI_OS_ROUTINES_KILL_SWITCH` ausente ou `true` mantém a rotina pausada. A ativação exige decisão explícita do proprietário após revisar custo/quota Free, D1 remoto, dados agregados acessíveis e resultados do smoke. Não grave esse segredo no repositório.
6. Enquanto o kill switch permanecer ON/não configurado, não espere execução cron; isso é o estado seguro intencional.
7. Com a sessão Cloudflare Access do proprietário, abra o endpoint `/api/health` do preview e confirme `runtime.internalRoutines.enabled=false` e `killSwitch` como `ON` ou `UNCONFIGURED`.
8. Consulte `/api/routines` apenas para leitura da configuração/ledger. Não declare execução R0/R1 real sem registros persistidos com hash e horário verificados.

**Desligamento imediato:** no mesmo painel, edite o Secret `WLF_AI_OS_ROUTINES_KILL_SWITCH` para `true` e salve/publica a nova versão. Não altere as flags de nonce, MCP, handlers sensíveis ou executor R2/R3.

## Verificações

A CI de PR deve validar `npm run verify`, preflight do preview, migrations D1 locais, runtime D1 local, o teste de kill switch e a imutabilidade do ledger. CI local não comprova migration remota nem execução cron real; isso só é confirmado no D1 e no Worker autenticado.


## Estado seguro atual — 27/12/2026

O código e o cron estão configurados no Preview, mas esta auditoria não leu o Secret `WLF_AI_OS_ROUTINES_KILL_SWITCH` nem consultou `/api/routines` com sessão Access. Portanto, a execução remota atual permanece **não verificada nesta sessão**. O painel/ledger autenticado é a fonte para afirmar execução. Não altere o Secret nem habilite rotinas por inferência; agentes, MCP, nonce/handlers sensíveis e efeitos externos permanecem OFF.
