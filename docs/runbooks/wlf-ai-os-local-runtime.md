# Runbook — runtime local WLF AI OS

## Pré-requisitos

- Node.js 22.12 ou superior.
- Checkout local do repositório e dependências instaladas.
- Nenhuma credencial, Cloudflare login, D1 remoto, fila ou rede externa é necessária para as rotinas sintéticas.

## Rodar uma única rodada sintética

Linux/macOS:

```sh
WLF_AI_OS_SKILLS_RUNTIME_ENABLED=true \
WLF_AI_OS_R0_EXECUTOR_ENABLED=true \
WLF_AI_OS_ROUTINES_ENABLED=true \
npm run wlf-ai-os:routines:local
```

PowerShell:

```powershell
$env:WLF_AI_OS_SKILLS_RUNTIME_ENABLED = "true"
$env:WLF_AI_OS_R0_EXECUTOR_ENABLED = "true"
$env:WLF_AI_OS_ROUTINES_ENABLED = "true"
npm run wlf-ai-os:routines:local
```

A saída é um relatório JSON com rotinas, reservas, cadeia de auditoria e garantias negativas. O processo encerra após um tick; nada fica rodando em background.

## Pausar / desligar

- Defina `WLF_AI_OS_ROUTINES_KILL_SWITCH=true` para parar o scheduler.
- Defina `WLF_AI_OS_R0_EXECUTOR_KILL_SWITCH=true` para parar o executor.
- Defina `WLF_AI_OS_SKILLS_RUNTIME_KILL_SWITCH=true` para parar a preparação de skills.
- Remova `*_ENABLED=true` para manter tudo desligado por padrão.

## Testes

```sh
npm test
npm run verify
```

Os testes incluem injeção de prompt sintética, versão/escopo inválido, concorrência, quotas, pausa, kill switch, integridade da cadeia de auditoria, nonce Access-bound e rollback transacional de lease+reserva+auditoria.

## Cloudflare / D1 / Queue

Nenhuma etapa remota é necessária ou autorizada nesta fase. Não criar banco, fila, binding, cron, secret ou rota pública. A etapa futura de preview depende de configuração manual no Cloudflare Dashboard e revisão do proprietário; não aplicar migration remota nem fazer deploy do Worker fiscal de produção.
