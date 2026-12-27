# WLF AI OS — observabilidade inicial

**Estado:** implementada no código do Worker administrativo de preview. A camada é somente leitura; representa probes pontuais autenticados, não monitoramento contínuo nem saúde certificada da infraestrutura.

## Atualização operacional — D1 de preview (27/12/2026)

O D1 `wlf-ai-os-preview` está conectado e validado no Worker administrativo de preview. O proprietário confirmou smoke remoto autenticado com 21/21 migrations e health/operations/painel OK. A fonte de verdade técnica é `runtime.database` em `GET /api/health`, derivada de `inspectPreviewD1` no binding atual; a UI só mostra conectado quando o probe confirma migrations, schema obrigatório e auditoria. Se o probe falhar, a interface mantém o estado indisponível/não verificado e bloqueia as ações dependentes. A fila Cloudflare Queue segue desconectada e é uma dependência separada.

As seções históricas abaixo que afirmam que D1 remoto não existia descrevem o estágio anterior e estão superadas por esta atualização.

## Fontes consultadas

A interface usa exclusivamente endpoints same-origin do Worker administrativo:

| Endpoint | Informação |
|---|---|
| `GET /api/health` | estado declarado da casca do Worker, fila, D1, Radar, modelo, ações externas e capacidades agregadas dos agentes |
| `GET /api/agents` | catálogo determinístico, finalidade, permissão declarada e estado dos agentes |

O Worker continua exigindo identidade do Cloudflare Access e correspondência com o secret server-side do proprietário antes de responder ao painel ou às APIs.

## Semântica dos estados

- **Pronto/estrutura:** significa apenas que o Worker respondeu com o estado `shell_ready`.
- **Não conectado/não provisionado/desativado:** reflete os valores declarados pela configuração atual. Não garante que uma dependência externa esteja saudável.
- **Registrado, execução não observada:** o agente existe no catálogo, mas esta camada não observa o estado real do processo. Não significa que o agente esteja ativo nem comprova que esteja parado.
- **Permissão de aprovação:** é uma capacidade declarada pelo registro. Nenhum agente pode aprovar uma decisão no desenho atual.
- **Desconhecido/não verificado:** usado quando a consulta falha, o schema é inválido ou aparece um valor que a interface não reconhece.

Falha de consulta nunca é apresentada como sucesso. O painel evita transformar ausência de resposta em estado saudável.

## Segurança de renderização

A interface consulta com `GET`, `credentials: same-origin` e `cache: no-store`. Valores recebidos são validados quanto ao tipo e renderizados por `textContent` e elementos DOM criados explicitamente. Não há `innerHTML`, gravação em `localStorage`/`sessionStorage`, cookies manipulados pelo JavaScript ou chamada a serviços externos.

Os dados continuam limitados a metadados operacionais. Não inclua CPF/CNPJ, XML, SPED, documentos fiscais, dados pessoais de clientes, segredos ou credenciais.

## O que não existe nesta etapa

- Histórico de saúde ou séries temporais.
- Uptime monitorado externamente, alertas proativos ou telemetria persistente.
- Monitoramento contínuo/externo, serviço de logs ou painel de métricas externo.
- Execução de agentes, mutações, tarefas, mensagens, publicações ou operações fiscais.
- Qualquer mudança no Worker do Assistente Fiscal, DNS, Cloudflare Access ou produção.

## Validação

- `npm run wlf-ai-os:check-ui`: confirma que o bundle servido pelo Worker é exatamente o resultado dos arquivos em `wlf-ai-os/admin/`.
- `npm run test`: verifica APIs protegidas e regressões da interface de diagnóstico.
- `npm run verify`: verificação canônica do site.
- A CI de PR executa também smokes D1/Worker/Access e dry-runs aplicáveis; nenhum deles publica ou provisiona recursos remotos.

## Limitações

O endpoint `/api/health` executa um probe read-only do binding D1 de preview e valida migrations, tabelas obrigatórias e cadeia de auditoria no instante da requisição. Ele não fornece uptime nem monitoramento contínuo. Radar usa snapshot versionado; provedor de IA permanece desativado. O endpoint `/api/agents` combina o catálogo compilado com o último ciclo determinístico persistido no ledger D1; `WAITING_FOR_EVIDENCE` indica ausência de insumo validado, não execução comercial. O painel não é uma auditoria externa nem garantia de segurança operacional.


## Integridade da cadeia WLF-AUDIT — diagnóstico de snapshot

O módulo `wlf-ai-os/audit-integrity.mjs` adiciona `inspectAuditSnapshot(records, head)`, uma verificação pura e somente leitura. Ele reutiliza `verifyAuditChain`, compara o último hash com `head_hash` e compara `version` com a quantidade de eventos. A cadeia vazia válida exige cabeça nula e versão zero.

O resultado distingue `valid`, `invalid` e `unavailable`, informa erros determinísticos, o primeiro índice de registro com falha e se a cabeça corresponde ao último evento. A função não lê D1: recebe um snapshot já carregado por um chamador confiável e não deve ser exposta diretamente como rota pública.

**Limite importante:** `inspectAuditSnapshot(records, head)` continua sendo helper puro que valida um snapshot já carregado e não consulta D1 por conta própria. Separadamente, `inspectPreviewD1` no Worker administrativo executa probe read-only do binding atual, valida as 22 migrations, schema obrigatório e cadeia WLF-AUDIT via runtime D1. Nenhuma dessas leituras repara registros nem torna a cadeia inviolável contra administrador privilegiado.

A decisão está registrada no [ADR 0005 — Diagnóstico de integridade da auditoria sem efeitos colaterais](adr/0005-integridade-auditoria-read-only.md).


### Contrato do diagnóstico

`inspectAuditSnapshot(records, head)` retorna:

- `status`: `valid`, `invalid` ou `unavailable`;
- `recordCount` e `headVersion`: contagem observada e versão declarada;
- `headHashMatches`: comparação da cabeça com o hash do último evento;
- `lastRecordHash`: hash do último evento válido em formato;
- `firstFailureIndex` e `failureLocation`: posição inicial da divergência, quando identificável;
- `errors`: códigos determinísticos, sem conteúdo livre.

A função não tenta reparar a cadeia, repetir leituras, fazer retry, nem interpretar ausência de dados como cadeia íntegra.


## Diagnóstico de snapshot D1 em ambiente local

A verificação `inspectD1AuditSnapshot` também é exercitada no smoke local, lendo eventos e cabeça WLF-AUDIT por consultas `SELECT` em batch e recusando snapshots truncados. Esse teste local complementa, mas não substitui, o probe remoto read-only do Worker Preview (`inspectPreviewD1`), que consulta o binding efetivo e valida a cadeia no runtime atual.



## Diagnóstico de governança dos agentes

O módulo `wlf-ai-os/agent-diagnostics.mjs` confere o catálogo estático dos nove agentes lógicos, distingue a identidade humana `owner`, valida a negação explícita de permissões de aprovação e compara as políticas de ação com as rotas. Rotas destinadas ao proprietário humano e ações R2/R3 precisam manter aprovação obrigatória e não podem ser classificadas como automáticas.

O endpoint autenticado `GET /api/agents` apresenta o diagnóstico estático de governança separado de `runtimeExecution` e `cycleLedger`. O diagnóstico puro `inspectAgentGovernance()` continua declarando `executionState: not_observed` porque valida somente definições e regras estáticas; o estado efetivo dos ciclos vem do ledger D1 validado por hash. `GET /api/health` agrega `agentCycleLedger`, `routineLedger`, configuração efetiva e probe `connected_audited`; não inicia ciclos nem escreve. O painel usa `textContent` e estados desconhecidos em caso de falha.


## Snapshot unificado WLF-HEALTH

O módulo `wlf-ai-os/system-health.mjs` compõe um snapshot versionado `WLF-HEALTH/1.0` para o endpoint autenticado `GET /api/health`. O resultado é somente leitura e diferencia explicitamente:

- `responding_for_this_request`: a requisição administrativa autenticada atual chegou ao Worker e recebeu resposta; não mede uptime.
- `declared_configuration`: fila, D1, Radar, modelo e ações externas são descrições da configuração compilada, não probes de disponibilidade.
- `not_observed`: execução real dos agentes e auditoria persistida em produção não são observadas nesta etapa. O smoke D1 local não é apresentado como auditoria remota.

O estado geral permanece `partial` quando o contrato está consistente, pois dependências e processos não são monitorados. Torna-se `degraded` diante de declarações desconhecidas, falha de observação ou governança inválida. Não existe estado `healthy` neste contrato. O snapshot não consulta serviços externos, não usa D1 remoto e não inicia execução.

O painel privado exibe cada dimensão separadamente; falha de consulta, versão desconhecida ou schema inválido resulta em indicadores não verificados. O estado da governança refere-se apenas ao catálogo e às políticas estáticas.


## Estado corrente dos ciclos internos — 27/12/2026

A autorização do proprietário habilita somente ciclos determinísticos read-only R0/R1. O contrato de execução de tarefas permanece `disabled_until_explicit_owner_authorization`, `agentActivationAllowed=false`, e os handlers de negócio continuam sem binding executável. O runtime de ciclos verifica uma allowlist própria e exige ferramenta/recurso de leitura definidos por agente; desconhecidos, escrita, D1 direto, Queue, secrets, modelos e efeitos externos continuam negados.

A evidência remota de execução é o ledger `wlf_ai_agent_cycles` no D1 de Preview, com hash SHA-256 recalculado durante a leitura. O health expõe `internal_cycles_observed` apenas quando encontra registros válidos; sem registros válidos, mantém `not_observed`. O probe D1 é read-only e identifica o escopo `preview_worker`; não usa o rótulo histórico `production_worker`.
