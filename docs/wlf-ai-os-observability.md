# WLF AI OS — observabilidade inicial

**Estado:** implementada no código do Worker administrativo de preview. A camada é somente leitura; representa probes pontuais autenticados, não monitoramento contínuo nem saúde certificada da infraestrutura.

## Atualização operacional — D1 de preview (27/12/2026)

O proprietário confirmou smoke remoto autenticado histórico com 21/21 migrations e health/operations/painel OK antes da migration 0022. O probe atual de `GET /api/health` exige 22 migrations; a conexão pós-0022 só deve ser afirmada quando o GET autenticado retornar `runtime.database.state=connected_audited` e auditoria válida. A fila Cloudflare Queue segue desconectada e é uma dependência separada.

As seções históricas abaixo que afirmam que D1 remoto não existia descrevem o estágio anterior e estão superadas por esta atualização.

## Fontes consultadas

A interface usa exclusivamente endpoints same-origin do Worker administrativo, todos protegidos pelo Cloudflare Access:

| Endpoint | Informação |
|---|---|
| `GET /api/health` | probe pontual do Worker, D1, auditoria, Radar, ciclos e rotinas |
| `GET /api/agents` | catálogo, finalidade, permissões e último ciclo por agente |
| `GET /api/agent-cycles` | ledger append-only e hash-verificado dos ciclos |
| `GET /api/agent-memory` | Projeção lexical limitada e filtrada do histórico verificado de ciclos |
| `GET /api/operations` | metas, workplan, task store D1, Cloudflare Queue física, Radar, rotinas e aprendizado |
| `GET /api/goals` e `GET /api/learning` | medições e propostas persistidas, quando o probe D1 está íntegro |

O Worker continua exigindo identidade do Cloudflare Access e correspondência com o secret server-side do proprietário antes de responder ao painel ou às APIs.

## Semântica dos estados

- **Pronto/estrutura:** significa apenas que o Worker respondeu com o estado `shell_ready`.
- **Não conectado/não provisionado/desativado:** reflete os valores declarados pela configuração atual. Não garante que uma dependência externa esteja saudável.
- **Catálogo e ciclos são dimensões separadas:** `inspectAgentGovernance()` valida somente catálogo/políticas. O estado `internal_cycles_observed` só aparece quando o ledger D1 é válido e contém registros; `not_observed` significa ausência de evidência válida, não prova de que o cron esteja ativo ou parado. Ciclos internos não equivalem à execução de tarefas de negócio.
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
- Execução de tarefas de negócio, mutações automáticas, mensagens, publicações ou operações fiscais. Ciclos internos determinísticos read-only são um escopo separado e podem ser observados pelo ledger D1.
- Qualquer mudança no Worker do Assistente Fiscal, DNS, Cloudflare Access ou produção.

## Validação

- `npm run wlf-ai-os:check-ui`: confirma que o bundle servido pelo Worker é exatamente o resultado dos arquivos em `wlf-ai-os/admin/`.
- `npm run test`: verifica APIs protegidas e regressões da interface de diagnóstico.
- `npm run verify`: verificação canônica do site.
- A CI de PR executa também smokes D1/Worker/Access e dry-runs aplicáveis; nenhum deles publica ou provisiona recursos remotos.

## Limitações

O endpoint `/api/health` executa um probe read-only do binding D1 de preview e valida migrations, tabelas obrigatórias e cadeia de auditoria no instante da requisição. Ele não fornece uptime nem monitoramento contínuo. Radar consulta ao vivo o endpoint público `/radar-status.json` com `cache: no-store`; se a origem falhar, mostra indisponível sem usar bundle antigo. A coleta oficial é horária; provedor de IA permanece desativado. O endpoint `/api/agents` combina o catálogo compilado com o último ciclo determinístico persistido no ledger D1; `WAITING_FOR_EVIDENCE` indica ausência de insumo validado, não execução comercial. O painel não é uma auditoria externa nem garantia de segurança operacional.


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


## Snapshot unificado WLF-HEALTH/1.1 — estado corrente

O endpoint autenticado `GET /api/health` produz um snapshot somente leitura e diferencia a resposta da requisição atual, o probe do binding D1 de Preview, a integridade da auditoria, a observação dos ciclos internos, a configuração das rotinas e o snapshot do Radar.

- **Requisição respondida:** comprova somente que esta consulta autenticada chegou ao Worker; não mede uptime.
- **D1 de Preview:** só pode ser descrito como `connected_audited` quando o binding efetivo, as 22 migrations, o schema obrigatório e a cadeia WLF-AUDIT passam no probe atual.
- **Ciclos dos agentes:** `internal_cycles_observed` exige registros válidos no ledger D1, com hash SHA-256 recalculado. Catálogo, configuração, CI e smoke local não comprovam execução remota.
- **Rotinas:** a configuração efetiva e o ledger são dimensões separadas; cron configurado não prova que um ciclo ocorreu.
- **Radar:** coleta horária, consulta ao vivo do endpoint público e ciclo do agente são dimensões distintas. Consulta ao endpoint não prova uma nova coleta nem substitui revisão editorial.
- **Fila:** a task store/outbox lógica em D1 não é a Cloudflare Queue física, que permanece desconectada.

O probe é pontual, autenticado e read-only. Falha, ausência de binding, migrations incompletas ou integridade inválida não podem ser apresentados como conexão auditada. Este contrato não fornece monitoramento contínuo, uptime, telemetria externa nem autorização para tarefas comerciais ou efeitos externos.

A confirmação remota pós-migration 0022, o ledger atual de ciclos e a configuração efetiva do kill switch dependem de leitura autenticada do proprietário no Preview. A CI e a publicação do site não substituem essa verificação.

## Estado corrente dos ciclos internos — 27/12/2026

A autorização do proprietário habilita somente ciclos determinísticos read-only R0/R1. O contrato de execução de tarefas permanece `disabled_until_explicit_owner_authorization`, `agentActivationAllowed=false`, e os handlers de negócio continuam sem binding executável. O runtime de ciclos verifica uma allowlist própria e exige ferramenta/recurso de leitura definidos por agente; desconhecidos, escrita, D1 direto, Queue, secrets, modelos e efeitos externos continuam negados.

A evidência remota de execução é o ledger `wlf_ai_agent_cycles` no D1 de Preview, com hash SHA-256 recalculado durante a leitura. O health expõe `internal_cycles_observed` apenas quando encontra registros válidos; sem registros válidos, mantém `not_observed`. O probe D1 é read-only e identifica o escopo `preview_worker`; não usa o rótulo histórico `production_worker`.


## Memória operacional compartilhada — primeira etapa (27/12/2026)

O endpoint privado `GET /api/agent-memory` oferece uma projeção pesquisável do ledger de ciclos já existente, sem duplicar dados nem alterar o schema D1. A rota exige a mesma autenticação Cloudflare Access e identidade do proprietário usadas pelas demais APIs privadas.

- `q`: pesquisa lexical opcional, até 80 caracteres e oito termos; todos os termos devem corresponder. Maiúsculas e acentos são normalizados.
- `agent`: filtro opcional por agente lógico.
- `limit`: de 1 a 50 resultados; padrão 20.
- O Worker verifica o D1 e o ledger antes da consulta e limita a leitura aos 100 ciclos mais recentes.
- A resposta retorna somente códigos de motivo, estado, horários e evidências agregadas allowlisted.

Esta etapa não é busca semântica/vetorial, não usa embeddings ou modelos, não grava memória, não inicia ciclos e não disponibiliza conteúdo livre aos agentes. Qualquer acesso futuro dos agentes a essa memória exige capability explícita e revisão independente. Sem D1 íntegro ou ledger verificável, a rota falha fechada.

Decisão técnica: [ADR 0040 — Memória operacional compartilhada, somente leitura](adr/0040-memoria-compartilhada-read-only.md).

Custo adicional: zero. Sem migration, dependência npm, API externa, serviço novo ou recurso pago.
