# WLF AI OS — protocolo WLF-NX inspirado em Neuralese

## Estado operacional corrente — D1 de Preview (27/12/2026)

O binding do D1 `wlf-ai-os-preview` está configurado no Worker administrativo de Preview. O proprietário confirmou smoke autenticado 21/21 antes da migration 0022; o probe `/api/health` exige agora 22 migrations, schema e auditoria, portanto a conexão remota pós-0022 só deve ser afirmada após novo GET autenticado. O painel distingue D1, Cloudflare Queue física e ledger dos ciclos. Ciclos internos determinísticos R0/R1 dos nove agentes foram autorizados; o executor de tarefas de negócio e efeitos externos continuam desativados.


**Histórico de implementação:** o núcleo WLF-NX, catálogo de nove agentes, políticas, painel privado, skills, runtime sintético, rotinas R0/R1 e adaptadores D1 estão versionados. A migration 0019 foi aplicada pelo workflow #52023611614 em 26/12/2026; as migrations 0020 e 0021 foram adicionadas depois. O estado corrente está descrito no bloco acima: smoke autenticado 21/21 confirmado pelo proprietário, sem que isso autorize execução externa. O executor de tarefas de negócio, handlers sensíveis, nonce R2/R3 e MCP permanecem desativados; ciclos internos read-only R0/R1 são escopo separado. O Worker fiscal de produção não foi alterado.

## 1. O que significa “inspirado em Neuralese” aqui

A WLF usará um protocolo simbólico compacto, tipado e orientado a eventos para a comunicação entre módulos. O nome interno é **WLF-NX (WLF Neural Exchange)**.

Na pesquisa “Translating Neuralese” (ACL 2017), Neuralese descreve mensagens internas aprendidas por agentes de políticas profundas descentralizadas, incluindo vetores recorrentes reais e um canal de comunicação diferenciável. O WLF-NX não reproduz esse mecanismo: é um contrato simbólico e determinístico, legível por pessoas. A inspiração prática é reduzir conversas longas e ambíguas a sinais curtos, campos padronizados, referências e estados verificáveis. Referência: https://aclanthology.org/P17-1022/.

## 2. Unidade de comunicação

Cada mensagem tem:

- protocol, messageId e correlationId: versão, identidade e encadeamento;
- idempotencyKey: evita executar a mesma tarefa duas vezes;
- source e destination: emissor e destinatário autorizados;
- kind e code: tipo e evento/ação padronizados;
- priority e risk: urgência e risco;
- approvalRequired e approvalStatus: trava de aprovação;
- payloadRef: referência a conteúdo controlado, nunca o conteúdo sensível dentro da mensagem;
- evidence: fontes, artefatos e horários de verificação.

O envelope não aceita campos adicionais. Dados de clientes, CPF/CNPJ, XML, SPED, senhas, tokens, prompts completos e documentos não podem ser colocados na mensagem nem no GitHub. Futuro payload privado só poderá ser lido por uma referência autenticada e autorizada.

## 3. Agentes previstos

1. Central — recebe e distribui tarefas; não aprova a própria execução.
2. Fiscal — pesquisa fontes e prepara análises documentadas.
3. Radar — coleta, deduplica e prepara rascunhos a partir de fontes públicas.
4. Comercial — qualifica oportunidades e prepara propostas.
5. Atendimento — prepara checklists e organiza etapas de onboarding.
6. Marketing — prepara conteúdo, calendário e sugestões de SEO.
7. Produto — propõe melhorias e executa testes em ambientes isolados.
8. Financeiro — planeja metas, compara a cobertura agregada do funil e projeta MRR; não movimenta dinheiro.
9. Auditoria — verifica evidências, políticas e riscos; pode bloquear, mas não aprovar.

Os oito agentes especializados são módulos, não oito contas ou assinaturas de IA.

## 4. Política de autonomia

| Risco | Exemplos | Comportamento |
|---|---|---|
| R0 — baixo | Monitorar fonte pública, coletar, deduplicar, testar | Automático, com log e idempotência |
| R1 — interno | Preparar rascunho, relatório ou proposta não enviada | Automático dentro do ambiente interno; nunca publicar/enviar |
| R2 — externo | Publicar, enviar proposta ou mensagem a cliente | Fila central e aprovação humana individual |
| R3 — crítico | Acessar documentos de clientes, emitir documento fiscal, alterar dado tributário, pagar, mexer em credencial ou produção | Bloqueado até aprovação humana explícita; evidência obrigatória |

A política está em wlf-ai-os/policy.mjs. Ações desconhecidas, risco rebaixado, evidência insuficiente e aprovações dadas por agentes são bloqueados. A auditoria pode vetar, mas não liberar. A função de política não autentica ninguém: na implantação, a identidade do aprovador deverá ser obtida da sessão autenticada no servidor, nunca de um campo informado pelo navegador.

## 5. Arquitetura-alvo

Fontes públicas, site, Radar e oportunidades
→ WLF-NX Event Envelope
→ Central de Orquestração
→ agentes especializados + política + auditoria
→ fila de aprovação
→ aprovação do responsável
→ executor com idempotência
→ registro de auditoria

O site atual continua público e estático. O painel administrativo deve ser separado e protegido por autenticação. O Worker fiscal atual não será transformado em orquestrador sem revisão de segurança e custo.

## 6. Estratégia de custo

- Fase 1 não chama provedores de IA e não adiciona dependências.
- Fluxos recorrentes começam por regras, scripts e fontes oficiais.
- IA generativa será opcional, limitada por orçamento e ativada por tarefa somente depois de reconciliar a política atual e a configuração real do Worker.
- Não serão introduzidos planos pagos, APIs pagas ou créditos sem autorização explícita.
- A fila D1 já tem adaptadores e testes no runtime local real; o provisionamento remoto continua condicionado à validação da conta, quotas Free, retenção, exportação, localização de dados e aprovação explícita.

## 7. Pendência de governança encontrada

Há uma divergência concreta entre a política escrita e o código versionado:

- wrangler.toml define AI_ENABLED = "true" e declara o binding AI;
- ia-proxy/handler.mjs usa AI_ENABLED como chave da rota /responder-ia. A rota exige consentimento explícito por consulta, bloqueio de dados pessoais, trechos públicos validados e limitador durável; também exige um binding AI funcional ou a chave opcional GROQ_API_KEY;
- os workflows de verificação e implantação do site injetam PUBLIC_IA_ENDPOINT, e a página do Assistente Fiscal mostra a seção opcional quando esse endpoint está presente;
- docs/politica-uso-ia.md afirma que a rota pública está bloqueada por AI_PUBLIC_ENABLED=false, mas wrangler.toml documenta que AI_PUBLIC_ENABLED é um nome antigo e não controla este Worker.

Portanto, a política escrita está desatualizada: o código/configuração versionados permitem a rota generativa pública sob consentimento e controles. Isso não comprova que a rota esteja operacional no ambiente publicado, nem revela o plano, os segredos ou os limites efetivos da conta Cloudflare. Como a regra do projeto é usar somente recursos gratuitos, nenhum agente WLF-NX será conectado a essa rota até conferir o plano e uso real da conta, remover qualquer possibilidade de fallback pago e alinhar a política com a configuração. Não alterar a configuração de produção como parte desta fase.

## 8. Fase 2 — planejador central determinístico

O módulo wlf-ai-os/orchestrator.mjs implementa o primeiro roteador da Central:

- recebe somente os campos permitidos para uma tarefa;
- associa ações conhecidas ao agente responsável;
- consulta a política antes de criar o envelope WLF-NX;
- mantém ações R2/R3 em estado WAITING_APPROVAL;
- aplica chave de idempotência para impedir planejamento repetido;
- rejeita ações desconhecidas, campos extras e tentativas de rebaixar o risco.

**Limite deliberado:** planTask apenas planeja. Mesmo quando retorna READY_AUTOMATIC, executionStarted permanece false: não chama APIs, não publica conteúdo, não envia mensagens, não acessa documentos e não executa comandos. A aprovação não pode ser declarada pelo agente nesta fase.

O Set passado ao planejador isolado é apenas um controle local de planejamento. O caminho de fila enqueueTask usa o adaptador D1 para reservar a chave idempotente com restrição UNIQUE e gravar tarefa + primeiro evento de auditoria atomicamente. Essa persistência foi exercitada no runtime D1 local real; o D1 remoto de Preview foi provisionado posteriormente e o Worker atual possui probe read-only do binding; o teste local continua sendo uma validação complementar.

## 9. Fase 3 — trilha de auditoria encadeada e persistência

O módulo wlf-ai-os/audit.mjs cria e verifica registros com protocolo, evento, tarefa, ator, decisão, código de motivo, data, hash anterior e hash SHA-256 do próprio registro.

- Somente eventos, atores, decisões e códigos de motivo previamente permitidos são aceitos.
- Não há texto livre, payload, CPF/CNPJ, XML, SPED ou documento de cliente nos registros.
- verifyAuditChain detecta alteração posterior, repetição de identificador, quebra na cadeia e divergência do hash.
- O adaptador d1-queue-storage.mjs grava metadados da tarefa e APPROVAL.REQUESTED no mesmo db.batch; triggers SQLite protegem e avançam a cabeça da cadeia.
- O adaptador d1-approval-storage.mjs valida a identidade Access do proprietário antes da leitura da tarefa, grava decisão única, transiciona o estado e acrescenta o evento de aprovação/rejeição no mesmo batch.
- O adaptador confirma a persistência relendo a tarefa, a decisão e o evento exato de auditoria; não depende somente de meta.changes. A gravação do evento é condicionada à existência da aprovação correspondente e ao estado final esperado.
- npm run wlf-ai-os:d1:local:smoke valida migrações, constraints, triggers e imutabilidade. npm run wlf-ai-os:d1:runtime:smoke exercita os adaptadores JavaScript num Worker com D1 local real, incluindo concorrência, idempotência, aprovação/rejeição, bloqueio de não proprietário e verificação de toda a cadeia.

**Limite:** hash encadeado dá evidência de integridade, mas não torna o armazenamento inviolável por si só. A proteção real depende de identidade, controle de acesso, permissões de escrita restritas, backups e recuperação. O D1 `wlf-ai-os-preview` foi provisionado e validado posteriormente; nenhum dado comercial fictício ou payload de cliente deve ser gravado.

## 10. Estado atual e próximas etapas

### Implementado e validado no PR #315

- Protocolo WLF-NX, catálogo determinístico e política R0–R3 fail-closed.
- Central + oito especialistas formam nove módulos lógicos; os ciclos internos determinísticos são reportados separadamente pelo estado do ledger, enquanto tarefas de negócio permanecem sem executor.
- Fila independente de fornecedor, adaptadores D1, idempotência e auditoria encadeada.
- Aprovação do proprietário com identidade de Access obtida no servidor; agentes não aprovam.
- Worker administrativo separado do Assistente Fiscal, autenticado antes de servir interface, com endpoints somente leitura.
- WLF-Learn com gate de qualidade de dados; ainda sem treinamento de modelo.
- CI integral aprovado, incluindo testes, D1 local real, Radar, tabelas, build, dry-runs, Access simulado, links e SEO.

### Não ativado

- PR #315 foi mesclado na `main` em 25/12/2026; o núcleo WLF-NX não está mais pendente de merge.
- O Worker administrativo de Preview foi publicado/configurado posteriormente e protegido por Access conforme confirmação do proprietário.
- O D1 `wlf-ai-os-preview` foi conectado e o proprietário confirmou smoke autenticado 21/21 antes da migration 0022; isso é histórico, não prova o estado atual 22/22.
- Nenhum executor, envio de mensagens, publicação, pagamento, ação fiscal ou alteração de DNS está conectado.
- O Worker do Assistente Fiscal permanece separado; o Admin Worker de Preview é isolado e não altera esse Worker de produção.

### Gates operacionais restantes — sem ativação automática

1. Confirmar que a revisão e a CI do PR #315 foram concluídas (concluído); mudanças futuras devem seguir PR e CI próprios.
2. A configuração Access owner-only e o D1 de Preview já foram confirmados pelo proprietário; não recriar nem ampliar políticas.
3. A manutenção futura deve validar a versão pós-build na sessão autenticada, sem alterar secrets, D1 ou Access por inferência.
4. Manter a fila Cloudflare Queue física desconectada; a persistência operacional existente usa D1 Preview.
5. Não habilitar execução de tarefas de negócio, R2/R3, MCP, nonce, handlers sensíveis ou efeitos externos. Manter somente os ciclos internos determinísticos read-only já autorizados.
6. Manter WLF-Learn em modo de prontidão até reunir ao menos 60 exemplos revisados, três categorias e dez exemplos por categoria; qualquer modelo futuro será offline e em modo sombra.

**Critério corrente:** código integrado; Preview e D1 foram provisionados/validados segundo confirmação do proprietário; a última confirmação visual autenticada após o build atual ainda requer sessão Access humana. O merge não autoriza execução de tarefas, DNS ou efeitos externos.


### Roteamento comercial-financeiro adicional

A ação WLF-NX `compare_sales_funnel_coverage` é classificada como R0 e encaminhada ao agente Financeiro. Ela compara somente quantidades agregadas informadas pelo responsável com as quantidades exigidas pelo plano de receita. A ação prepara um plano determinístico (`READY_AUTOMATIC`), mas `executionStarted` permanece `false`; não há executor nem efeito externo. A triagem individual do Comercial continua separada e não define probabilidade de fechamento.


## 11. Engenharia assistida — referência ECC

A WLF adotou seletivamente práticas do repositório MIT [affaan-m/ECC](https://github.com/affaan-m/ECC): descoberta antes da edição, planejamento com critérios de aceite, TDD RED/GREEN/REFACTOR, revisão independente, revisão de segurança e verificação vinculada ao SHA exato. A decisão formal está no [ADR 0003 — Adoção seletiva de práticas ECC](adr/0003-adocao-seletiva-ecc.md); a análise técnica complementar está em [docs/wlf-ai-os-ecc-adoption.md](wlf-ai-os-ecc-adoption.md).

ECC é uma referência para o ciclo de engenharia, não um runtime conectado ao WLF-NX. Nenhum catálogo ECC foi instalado, nenhum hook de shell ou observador foi ativado e nenhum serviço pago foi adicionado. Os nove agentes WLF possuem ciclos internos determinísticos autorizados separadamente; os papéis ECC não são agentes WLF e o executor de tarefas externas continua desativado.


## Observabilidade inicial do painel privado

A camada inicial de observabilidade é somente leitura e usa os endpoints autenticados `GET /api/health` e `GET /api/agents`. A interface apresenta a configuração declarada do Worker, fila, D1, Radar, modelo, ações externas e os estados do catálogo de agentes. Falhas de consulta e valores desconhecidos são exibidos como não verificados; nunca são convertidos em indicadores saudáveis.

O catálogo mostra capacidades e permissões declaradas, mas não executa tarefas nem altera a política R0–R3. A interface usa somente requisições same-origin, `cache: no-store` e inserção de texto por `textContent`; não persiste, transmite ou enriquece dados operacionais. O escopo, as limitações e os critérios de aceite estão em [docs/wlf-ai-os-observability.md](wlf-ai-os-observability.md) e no [ADR 0004](adr/0004-observabilidade-read-only.md).


## Atualização de estado — 25/12/2026

Os registros históricos das seções anteriores descrevem o estado no momento em que foram escritos. O estado posterior foi atualizado:

- PR #315 foi mesclada à `main`; ADR 0003 está aceita.
- PR #318 foi mesclada à `main`; ADR 0004 está aceita.
- O painel de observabilidade read-only está integrado ao repositório e ao GitHub Pages; isso não equivale a publicar o Worker administrativo na Cloudflare.
- A fila e os adaptadores D1 continuam validados em ambiente local; nenhum D1 remoto foi provisionado ou conectado.
- Nenhuma tarefa de negócio está em execução; ciclos internos determinísticos só são considerados executados quando observados no ledger D1 íntegro. Nenhum executor externo foi habilitado.
- A PR #319 incorpora o diagnóstico puro de snapshots WLF-AUDIT. O ADR 0005 está aceito com efeito condicionado ao merge.
- Não houve deploy do Worker administrativo, alteração de Access, DNS ou Worker fiscal nesta etapa.

O próximo gate técnico é validar o diagnóstico de snapshot na CI e revisar a implementação antes de considerar qualquer leitura persistida em D1.


## Atualização de estado — leitura local da auditoria (25/12/2026)

- PR #319 foi mesclada à `main`; ADR 0005 está aceita.
- A PR #320 adiciona leitor limitado de snapshots WLF-AUDIT por `SELECT` em batch e teste no runtime D1 local real.
- A leitura local não foi conectada ao Worker administrativo e não utiliza banco remoto.
- Snapshots acima do limite ou incompletos retornam indisponibilidade; nenhuma cadeia parcial é declarada íntegra.
- Não houve deploy do Worker, provisionamento D1 remoto, alteração de Access/DNS, ativação de agentes ou executor.



## Atualização de estado — diagnóstico de governança dos agentes (25/12/2026)

- A PR #321 adiciona diagnóstico determinístico e somente leitura para os nove agentes lógicos.
- A identidade humana `owner` passa a ser explicitamente separada dos IDs dos agentes no protocolo.
- O diagnóstico verifica integridade do catálogo, permissões de aprovação, cobertura das políticas/rotas e exigência de aprovação humana nas rotas do proprietário.
- O diagnóstico estático `inspectAgentGovernance` continua retornando `not_observed`; a execução dos ciclos internos é observada separadamente por `runtimeExecution` e pelo ledger D1 hash-verificado.
- Nenhum executor, D1 remoto, Worker Cloudflare, Access, DNS ou integração externa foi ativado.


## Atualização de estado — snapshot unificado de saúde (25/12/2026)

- A PR #324 adiciona o contrato versionado `WLF-HEALTH/1.0` ao endpoint autenticado `GET /api/health`.
- O snapshot distingue a resposta da requisição atual, integrações declaradas e estados de execução/auditoria que não são observados.
- O estado global não usa `healthy`; permanece parcial quando as dependências remotas e os processos não são monitorados.
- Nenhum D1 remoto, executor, agente, provedor de IA, Access, DNS ou integração externa foi provisionado ou ativado.

## Atualização de estado — NEURALESE/1 e interpretador de histórico (25/12/2026)

- A PR #334 integrou à `main` a linguagem declarativa `NEURALESE/1`, com parser estrito, AST imutável e compilação para o planejador WLF-NX. O compilador não executa tarefas.
- A PR #335 integrou `interpretNeuraleseHistory(records)`, interpretador read-only que valida a cadeia SHA-256 WLF-AUDIT, aplica transições determinísticas, verifica atores autorizados e monotonicidade temporal por tarefa e retorna snapshots imutáveis.
- Aprovação e rejeição exigem evento do ator humano `owner`; eventos `EXECUTION.*` são apenas observações de registros existentes, e não comandos que iniciam execução.
- Alertas de auditoria movem a tarefa para `REVIEW_REQUIRED`; histórico adulterado, transição inválida, ator não autorizado ou regressão temporal invalida a interpretação inteira, sem snapshots parciais.
- A CI da PR #334 passou no run [#51854509672](https://github.com/walisonlf/walisonlf.github.io/actions/runs/51854509672); a CI da PR #335 passou no run [#51855345107](https://github.com/walisonlf/walisonlf.github.io/actions/runs/51855345107).
- Nenhum executor, agente, D1 remoto, Worker administrativo, Access, DNS, secret ou integração externa foi ativado. Os testes D1 continuam locais e isolados.

**Próximo gate:** estudar uma leitura autenticada e estritamente read-only dos snapshots persistidos, apenas após revisão separada de Access e D1 remoto. Isso não autoriza provisionamento, publicação de Worker ou execução de ações.


## Atualização de estado — MCP oficial integrado (25/12/2026)

- A PR #340 foi mesclada à `main` no commit `c71c69a7e842d82b04116f12b3c08642194c04ee`.
- O WLF AI OS agora publica no código o endpoint MCP oficial v2 e três ferramentas tipadas: `wlf_neuralese_validate`, `wlf_neuralese_submit` e `wlf_neuralese_list_tasks`. MCP é apenas uma interface; o núcleo NEURALESE/1, as políticas WLF-NX, a fila D1 e a trilha WLF-AUDIT continuam sendo a fonte de verdade.
- A aprovação não está disponível como ferramenta MCP. Continua exclusiva do painel privado, autenticada pelo Cloudflare Access. O executor externo permanece desativado.
- A CI #51860083292 passou com 737 testes, smokes D1/MCP, build, validação do Worker e dry-runs. O site estático foi publicado pelo workflow #51860426159 e o monitor pós-publicação #51860610250 passou.
- Nenhum Admin Worker foi publicado; não há Access, `WLF_OWNER_EMAIL`, allowlist MCP ou D1 remoto configurados. O preview está documentado como validação NEURALESE sem persistência: submissão/listagem continuam indisponíveis sem D1.
- LangGraph, NATS, Docker e exportação OpenTelemetry continuam adiados. Nenhum serviço pago foi adicionado.

## Etapa concluída — guardas de ciclo de vida no D1 (26/12/2026)

A PR #341 foi mesclada à `main` no commit `b7e88591898bbd7ac06d15595ba97f32a8ac2644`. A migração `0004_wlf_ai_os_task_lifecycle_guard.sql` agora valida atores e pré-condições e faz o próprio D1 projetar o estado após eventos auditados. Aprovação/rejeição e transições simuladas de execução passam por triggers na mesma transação da cadeia WLF-AUDIT. A CI #51867519533 passou com testes, smoke D1 local real, integração de adaptadores, dry-runs e `npm run verify`.

Essa etapa não implementa execução de tarefas de negócio nem efeitos externos. Os ciclos internos determinísticos são separados do executor NEURALESE. Não há política de retry de tarefas de negócio após `RUNNING` ou `FAILED`; recuperação de tarefas interrompidas, leases, idempotência de efeitos e observabilidade ainda exigem desenho próprio. Nenhum executor de tarefas deve ser liberado antes desses controles.

## Próxima etapa — preflight e ativação isolada do preview

A branch `feat/wlf-preview-preflight` prepara um preflight local sem dependências que verifica a configuração `workers.dev`, autenticação Access antes das rotas, allowlist MCP, catálogo restrito de ferramentas, indisponibilidade fail-closed sem D1 e ausência de executor. O preflight não consulta a Cloudflare nem lê secrets remotos: seu resultado significa apenas que o código está pronto para a etapa manual.

**Gate operacional:** configurar manualmente o Worker-level Cloudflare Access exclusivamente no Worker de preview, com allowlist individual do proprietário. Essa operação depende de acesso à conta e autorização explícita; não altera DNS, Worker fiscal ou infraestrutura pública. O D1 remoto continua fora do escopo até uma decisão separada.
