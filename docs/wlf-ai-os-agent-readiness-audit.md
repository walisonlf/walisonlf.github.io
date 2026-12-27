# WLF AI OS — auditoria de prontidão operacional dos nove agentes

## Atualização de dependências — 27/12/2026

Esta auditoria estática foi originalmente executada em 26/12/2026. Sua matriz permanece histórica. A autorização explícita do proprietário em 27/12/2026 habilitou somente ciclos internos determinísticos R0/R1 read-only dos nove agentes; não habilita execução de tarefas de negócio. O D1 de Preview teve smoke autenticado 21/21 antes da migration 0022; o probe atual exige 22/22, schema e auditoria íntegra. A fonte atual para ciclos é o runtime e o ledger D1 hash-verificado; CI local não prova execução remota.


**Data:** 26/12/2026  
**Base auditada:** `main` em `fe4dee4c380d881bb92bac41f1e945180143c7fc`  
**Método:** inspeção estática do registro, políticas, rotas, protocolo, Worker e configurações versionadas; leitura somente. Nenhum agente foi executado ou ativado.

## 1. Conclusão executiva

O catálogo contém exatamente nove agentes lógicos. Todos declaram `mayApprove: false`; o ator humano `owner` é separado do catálogo. As 20 ações conhecidas têm políticas e rotas correspondentes: 18 são endereçadas a agentes e duas ao proprietário humano. As ações R2/R3 exigem aprovação e não são marcadas como automáticas.

**Resultado histórico de prontidão:** contrato estático consistente, sem executor de tarefas. Estado atual: ciclos internos determinísticos dos nove agentes autorizados em escopo read-only; execução remota não deve ser presumida até que `/api/agent-cycles` e o ledger D1 mostrem registros com hash válido. A execução de tarefas de negócio, ferramentas externas, dados de clientes e ações R2/R3 continua bloqueada.

A palavra `automatic` nas políticas R0/R1 significa que o planejador pode produzir um envelope `READY_AUTOMATIC`. Não significa que exista executor habilitado ou que uma ação externa tenha ocorrido. `planTask` informa `executionStarted: false`. Esta distinção deve ser preservada em qualquer fase futura.

## 2. Escopo e qualidade da evidência

Fontes versionadas consultadas:

- `wlf-ai-os/protocol.mjs`: nove IDs lógicos e identidade humana `owner`.
- `wlf-ai-os/policy.mjs`: registro e política por ação.
- `wlf-ai-os/orchestrator.mjs`: roteamento das ações.
- `wlf-ai-os/agent-diagnostics.mjs`: diagnóstico puro, read-only, sem I/O.
- `wlf-ai-os/worker.mjs`: autenticação do proprietário, endpoint de agentes, saúde e gates D1/fila.
- `wrangler.wlf-ai-os.toml` e `wrangler.wlf-ai-os.preview.toml`: configuração versionada dos Workers.
- `tests/wlf-ai-os-agent-diagnostics.test.ts` e `tests/wlf-ai-os-worker.test.ts`: testes existentes.

Limite da auditoria: a inspeção do repositório demonstra contratos e configurações versionadas, não substitui inspeção ao vivo da Cloudflare, nem comprova permissões efetivas de contas externas. O estado operacional de Access informado pelo proprietário continua sendo uma confirmação do proprietário, não uma nova verificação remota nesta auditoria.

## 3. Matriz individual

Legenda: R0 = baixo; R1 = moderado; R2 = alto; R3 = crítico. “Atribuição” significa destino no mapa de roteamento, não credencial nem permissão efetiva em um executor. Todas as entradas têm `mayApprove=false`.

| Agente | Função declarada | Ações atribuídas e risco | Permissões declaradas | Dependências / limites observados | Prontidão e bloqueios |
|---|---|---|---|---|---|
| **central** | Orquestrar tarefas, encaminhar eventos e aplicar políticas. | Nenhuma ação tem `central` como destino; origina envelopes de tarefa. | Não aprova; não possui concessão de ferramenta individual documentada. | Protocolo WLF-NX, políticas e mapa de rotas. O ledger de idempotência do planejador é em memória; envelope expira em 1 hora. | **Bloqueado para ativação.** Não há executor persistente/observado, lease operacional nem quota de concorrência. |
| **fiscal** | Pesquisar fontes públicas e apoiar análises tributárias rastreáveis. | `issue_fiscal_document` (R3); `alter_customer_tax_data` (R3). Ambas exigem aprovação, evidência mínima 1 e `automatic=false`. | Sem aprovação própria; nenhuma permissão efetiva a sistemas fiscais foi demonstrada. | Depende de fontes fiscais/integrações que não estão habilitadas nesta fase; D1 owner-scoped conectado ao Worker Preview; fila Cloudflare física desconectada e sem acesso direto pelos agentes. | **Bloqueado.** Emissão e alteração cadastral exigem desenho de escopo mínimo, segregação de funções, trilha de auditoria, validação fiscal e autorização humana específica. |
| **radar** | Coletar, classificar e preparar conteúdo fiscal público. | `collect_public_sources` (R0); `monitor_source_health` (R0); `classify_public_item` (R0; evidência mínima 1). | Sem aprovação própria; políticas permitem apenas planejamento R0, não provam acesso a fontes. | Saúde declara Radar `read_only_not_connected`; não há fonte/conector operacional habilitado no Worker admin. | **Bloqueado.** Exige allowlist de fontes, limites de requisição, frescor, tratamento de indisponibilidade e orçamento gratuito comprovado. |
| **sales** | Qualificar oportunidades e preparar propostas sem enviá-las. | `prepare_proposal` (R1); `prioritize_sales_opportunity` (R1); `send_proposal` (R2, aprovação obrigatória, evidência mínima 1). | Sem aprovação própria; não há CRM ou canal de envio autorizado demonstrado. | Planejamento depende de dados de oportunidade; envio depende de integração externa, atualmente não habilitada. | **Bloqueado.** Preparação pode ser avaliada em sandbox com dados sintéticos; envio requer consentimento, revisão humana e integração com escopo limitado. |
| **service** | Preparar checklists e organizar atendimento com dados mínimos. | `prepare_customer_checklist` (R1); `send_customer_message` (R2, aprovação); `access_customer_documents` (R3, aprovação). | Sem aprovação própria; nenhum acesso efetivo a documentos ou mensageria demonstrado. | Dados de clientes/documentos e canal de mensagens não estão habilitados; D1 owner-scoped conectado ao Worker Preview; fila Cloudflare física desconectada e sem acesso direto pelos agentes. | **Bloqueado.** Documentos exigem autorização por cliente/objeto, minimização, retenção e auditoria; mensagens exigem revisão humana e prevenção de envio duplicado. |
| **marketing** | Preparar conteúdo, calendário e recomendações de SEO. | `generate_internal_draft` (R1); `publish_content` (R2, aprovação obrigatória, evidência mínima 1). | Sem aprovação própria; não há permissão de publicação efetiva demonstrada. | Rascunho é planejamento; publicação depende de canal externo, não habilitado. | **Bloqueado.** Rascunhos sintéticos podem ser avaliados isoladamente; publicar exige aprovação explícita por peça/canal e mecanismo de cancelamento. |
| **product** | Avaliar melhorias, executar testes e abrir propostas técnicas. | `deploy_production` (R3, aprovação obrigatória, evidência mínima 1). | Sem aprovação própria; não há token ou permissão de deploy concedida ao agente. | CI e GitHub são usados no fluxo humano de engenharia; nenhum executor de deploy por agente foi habilitado. | **Bloqueado.** Deploy automatizado não permitido; exige revisão, CI verde no SHA exato, autorização humana e rollback testado. |
| **finance** | Planejar crescimento, consolidar indicadores, projetar receita e rentabilidade sem movimentar recursos. | `build_revenue_plan` (R0); `forecast_recurring_revenue` (R0); `simulate_operating_cash` (R0); `compare_sales_funnel_coverage` (R0). | Sem aprovação própria; nenhuma permissão bancária ou de movimentação financeira está atribuída. | Funções de simulação local; não há conexão bancária nem D1/fila. | **Bloqueado.** Simulações com premissas explícitas podem ser avaliadas localmente; dados reais exigem fonte autorizada e validação. Proibida movimentação de recursos. |
| **audit** | Verificar evidências, políticas e riscos; pode bloquear, mas não aprovar. | Nenhuma ação tem `audit` como destino no mapa atual. | Sem aprovação; papel de bloqueio consta na descrição, mas não existe permissão operacional independente comprovada. | Diagnóstico estático puro e testes; não observa processos reais nem runtime remoto. | **Bloqueado.** Primeiro definir eventos/evidências e escopo somente leitura; não conceder poder de aprovação nem acesso amplo a dados. |

### Rotas humanas separadas

As ações `transfer_or_pay_money` e `change_credentials_or_permissions` são endereçadas a `owner`, não a um agente. Ambas são R3, exigem aprovação e `automatic=false`. O proprietário humano não faz parte dos nove agentes lógicos.

## 4. Políticas e limites transversais encontrados

| Controle | Evidência no código | Avaliação |
|---|---|---|
| Aprovação de agentes | Nove registros com `mayApprove: false`; diagnóstico rejeita valor diferente de `false`. | Adequado como contrato estático; não equivale a ACL de runtime. |
| Ações de alto risco | R2/R3 requerem aprovação, evidência mínima 1 e `automatic=false`. | Adequado no catálogo; ativação continua bloqueada. |
| Rebaixamento de risco | `decideExecution` bloqueia risco declarado abaixo do mínimo. | Fail-closed no planejador. |
| Evidências | Protocolo aceita no máximo 10 itens; tipos e referências são validados. | Limite global, não individual. |
| Tamanho de entrada | Worker limita fonte Neuralese a 16.384 bytes e corpo de aprovação a 1.024 bytes. | Limite global; não há quota por agente. |
| Expiração | Envelope de tarefa é criado com expiração de 1 hora. | Limite global de validade, não timeout de execução. |
| Idempotência | `planTask` usa Set em memória, explicitamente não persistente. | Insuficiente para produção/concorrência; D1/ledger persistente não conectado. |
| Identidade e painel | Worker resolve principal via contexto Cloudflare Access e valida proprietário antes de responder. | Testes cobrem ausência, identidade não proprietária e headers forjados. |
| Dependências | Saúde declara DB `not_provisioned`, fila `not_connected`, Radar `read_only_not_connected`, modelo `not_enabled`; ações externas `false`. | Nenhuma dependência operacional de agentes está pronta. |

**Lacunas históricas de limites:** a matriz original não inspecionou o runtime adicionado posteriormente. O ciclo interno atual aplica concorrência 1, timeout global de 15 s, resumo de até 4 KiB, idempotência por agente/hora, kill switch fail-closed, zero chamadas de modelo/rede e persistência agregada no ledger D1. Esses limites não habilitam o executor de tarefas nem equivalem a quotas de ferramentas externas.

## 5. Critérios mínimos para futura ativação — nenhum foi autorizado aqui

Cada agente só poderá passar de “registrado” para “aprovado para piloto” após:

1. identidade técnica própria e autenticação de serviço, sem compartilhar a sessão do proprietário;
2. allowlist de ferramentas e recursos, com permissões somente leitura por padrão;
3. lista de ações permitidas e negadas; nenhuma permissão implícita por pertencer ao catálogo;
4. limites medidos de tempo, concorrência, chamadas, dados e custo, dentro de plano gratuito comprovado;
5. dependências documentadas, teste de indisponibilidade e comportamento fail-closed;
6. dados sintéticos/sandbox, sem dados reais de clientes na validação inicial;
7. trilha de auditoria íntegra, correlação/idempotência persistente e mecanismo de interrupção;
8. threat model, revisão independente dos riscos e plano de rollback;
9. aprovação explícita do proprietário para aquele agente, escopo e ambiente.

Aprovação de código, merge ou deploy não representa autorização operacional para ativar agentes.

## 6. Decisão por agente

- **Ativação autorizada nesta fase:** nenhuma.
- **Prontidão do contrato estático:** válida, 9/9 agentes registrados, 0/9 com permissão de aprovação, 20/20 ações com política e rota.
- **Prontidão operacional:** 0/9 demonstrados como prontos; todos bloqueados até fechamento das lacunas de identidade, limites, dependências e execução observável.
- **Intervenção manual agora:** nenhuma. Uma futura fase de Access, secrets, D1, fila ou integrações exigirá instruções específicas ao proprietário/Muse e autorização separada.

## 7. Reversão e não efeitos

Esta auditoria e seus testes são somente leitura. Não alteram Workers remotos, DNS, Access, secrets, D1, filas, credenciais, integrações, permissões ou dados de clientes. Reverter a documentação/teste remove integralmente esta fase, sem migração ou limpeza de infraestrutura.

## 8. Referências

- `docs/wlf-ai-os-operational-baseline.md`
- `docs/adr/0007-diagnostico-governanca-agentes.md`
- `wlf-ai-os/agent-diagnostics.mjs`
- `tests/wlf-ai-os-agent-diagnostics.test.ts`
- `tests/wlf-ai-os-worker.test.ts`


## Aditivo de runtime — 27/12/2026

O runtime posterior à auditoria estática implementa ciclos internos determinísticos para os nove agentes, com allowlist individual de leituras, concorrência 1, timeout limitado, chave idempotente por agente/hora, kill switch fail-closed e ledger D1 append-only. O agente Radar lê o snapshot versionado do coletor e registra seu próprio ciclo; não executa coleta HTTP. `WAITING_FOR_EVIDENCE` significa que a verificação ocorreu sem evidência de negócio aprovada, não que um resultado comercial tenha sido criado. O executor de tarefas de negócio, ações R2/R3, ferramentas externas, modelos e efeitos externos continuam bloqueados. O estado remoto atual só pode ser confirmado por `/api/health` e `/api/agent-cycles` autenticados após a migration 0022 (22/22); CI e build não substituem esse smoke.
