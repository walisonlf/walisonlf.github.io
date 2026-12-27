# WLF AI OS — contrato individual de capacidades e limites

**Estado operacional — 27/12/2026:** autorização explícita do proprietário recebida para ciclos internos determinísticos R0/R1 dos nove agentes. O escopo `internalCycleMode=enabled_by_explicit_owner_authorization` não libera o executor de tarefas: `mode=disabled_until_explicit_owner_authorization` e `agentActivationAllowed=false` continuam bloqueando ações de negócio. O binding do D1 `wlf-ai-os-preview` está configurado no Worker de Preview para metadados owner-scoped e ledger de ciclos; o smoke autenticado 21/21 foi anterior à migration 0022 e o estado atual exige probe 22/22; agentes não acessam D1 diretamente. Cloudflare Queue física/consumer permanece desligada; a fila lógica/outbox usa D1. O coletor Radar e o ciclo do agente Radar são separados. Execução remota só é declarada quando o ledger D1 contém registros íntegros.  
**Política global:** deny-by-default. A autorização do proprietário não remove denylist, isolamento, aprovação server-side nem gates específicos; a ativação de runtime não é inferida de registro ou CI.

## 1. Invariantes não negociáveis

- Agentes não aprovam, não delegam, não criam credenciais e não leem secrets.
- Nenhuma permissão é herdada de outro agente ou do proprietário.
- Ferramenta, recurso, operação, agente ou contrato desconhecido/malformado = **DENY**.
- Os escopos de escrita abaixo são exclusivamente buffers efêmeros em memória; não autorizam persistência, publicação ou envio.
- R2/R3 exigem aprovação humana do `owner`, verificada no servidor, vinculada à ação, agente, recurso, hash do payload, ambiente e expiração, com pelo menos uma evidência. Aprovação não é reutilizável.
- Nenhuma aprovação recebida do corpo do agente/navegador é confiável. O agente nunca pode ser aprovador.
- Concorrência máxima inicial: 1 por agente. Limites são tetos, não metas nem garantia de capacidade.
- Custo pago máximo: US$ 0 por tarefa e por dia. Chamadas a modelo: 0. Requisições externas: 0 por minuto. Não usar créditos, trial ou serviço pago.
- Escritas diretas D1 por agentes, Cloudflare Queue física/consumer, credenciais de agentes, conectores externos e ações externas permanecem desativados. O runtime do Worker pode persistir somente metadados agregados dos ciclos no ledger D1; isso não concede acesso D1 aos agentes.
- O contrato não cria identidade de serviço externa nem executor de tarefas de negócio. O Worker possui dispatch interno determinístico e allowlist read-only por agente; a persistência do ledger é responsabilidade do Worker, não acesso D1 direto do agente. A validação de CI comprova o código e os testes locais, não habilitação operacional remota. O smoke com fixtures sintéticas em CI não é evidência de ciclo remoto.

## 2. Limites individuais

| Agente | Chamadas/min | Chamadas/tarefa | Concorrência | Timeout | Entrada | Saída | Custo pago/dia e/tarefa |
|---|---:|---:|---:|---:|---:|---:|---:|
| Central | 30 | 20 | 1 | 15 s | 8 KiB | 16 KiB | US$ 0 / US$ 0 |
| Fiscal | 12 | 8 | 1 | 30 s | 12 KiB | 24 KiB | US$ 0 / US$ 0 |
| Radar | 20 | 10 | 1 | 20 s | 12 KiB | 20 KiB | US$ 0 / US$ 0 |
| Sales | 10 | 6 | 1 | 20 s | 8 KiB | 16 KiB | US$ 0 / US$ 0 |
| Service | 8 | 5 | 1 | 15 s | 8 KiB | 12 KiB | US$ 0 / US$ 0 |
| Marketing | 10 | 6 | 1 | 20 s | 10 KiB | 20 KiB | US$ 0 / US$ 0 |
| Product | 8 | 5 | 1 | 30 s | 12 KiB | 20 KiB | US$ 0 / US$ 0 |
| Finance | 12 | 8 | 1 | 15 s | 8 KiB | 16 KiB | US$ 0 / US$ 0 |
| Audit | 15 | 10 | 1 | 25 s | 12 KiB | 20 KiB | US$ 0 / US$ 0 |

**Limites globais adicionais por agente:** 0 chamadas de modelo/tarefa; 0 requisições externas/minuto; 0 credenciais; 0 acesso a secrets. As ferramentas listadas são nomes de capacidades futuras, não integrações atualmente conectadas.

## 3. Matriz individual allowlist / denylist

### Central — orquestração determinística

- **Allowlist:** `read_agent_registry`, `read_action_policy`, `validate_task_envelope`, `create_internal_plan`.
- **Denylist:** shell/exec/eval, navegador com escrita, chamadas externas, delegação, fila, D1, execução de tarefas, aprovação e qualquer ferramenta não listada.
- **Leitura:** registro dos agentes, catálogo versionado de políticas e envelopes sintéticos.
- **Escrita:** somente `ephemeral_plan_buffer`; nenhuma persistência.
- **Dados permitidos:** metadados sintéticos de tarefa e IDs de referências públicas aprovadas.
- **Nunca acessar:** credenciais, secrets, cookies, dados de clientes não relacionados, dados especiais, variáveis de produção.
- **Dependências:** registro e catálogo versionados; sem D1/fila/LLM.
- **Bloqueio:** rota desconhecida, contrato inválido, agente ausente, política inconsistente, ciclo de delegação, timeout ou ledger indisponível.

### Fiscal — inteligência tributária

- **Allowlist:** `read_approved_tax_reference`, `calculate_from_synthetic_inputs`, `create_internal_analysis`.
- **Denylist:** emitir NF/documento, transmitir obrigação, alterar cadastro, acessar ERP/SEFAZ autenticado, baixar documento de cliente, consultar bases privadas, enviar mensagens, shell/exec e ferramentas não listadas.
- **Leitura:** cache local de referências tributárias públicas aprovadas e cenários fiscais sintéticos.
- **Escrita:** somente `ephemeral_analysis_buffer`.
- **Dados permitidos:** legislação e tabelas públicas; cenários sintéticos. Não receber CPF/CNPJ, dados fiscais reais ou arquivos de cliente no piloto.
- **Nunca acessar:** certificados, procurações, credenciais fiscais, documentos fiscais de clientes, dados bancários ou secrets.
- **Dependências:** cache local aprovado de fontes públicas; sem chamadas externas nesta fase.
- **Bloqueio:** referência sem fonte/data, divergência de tabela, dado pessoal inesperado, cálculo sem premissas, falta de evidência ou indisponibilidade.

### Radar — monitoramento e classificação

- **Allowlist:** `read_registered_source_metadata`, `classify_cached_public_item`, `check_cached_source_freshness`.
- **Denylist:** coleta HTTP ativa, crawling fora da allowlist, scraping autenticado, publicar alerta, enviar e-mail/mensagem, alterar fonte, shell/exec e ferramentas não listadas.
- **Leitura:** cadastro de fontes aprovadas, itens públicos em cache e metadados de saúde.
- **Escrita:** somente `ephemeral_classification_buffer`.
- **Dados permitidos:** metadados públicos e itens fiscais públicos já armazenados.
- **Nunca acessar:** sessões autenticadas, dados privados, credenciais, conteúdo de clientes, secrets ou endpoints internos.
- **Dependências:** registro de fontes aprovado e cache local; requisições externas limitadas a zero.
- **Bloqueio:** domínio não permitido, conteúdo malformado, origem/data ausente, item duplicado sem identidade, cache vencido ou fonte indisponível.

### Sales — inteligência comercial

- **Allowlist:** `score_synthetic_opportunity`, `create_internal_proposal_draft`.
- **Denylist:** CRM de produção, enriquecimento de contatos, prospecção externa, envio de proposta, e-mail, WhatsApp, cobrança, assinatura e ferramentas não listadas.
- **Leitura:** oportunidades sintéticas e perfil empresarial mínimo aprovado sem identificadores diretos.
- **Escrita:** somente `ephemeral_proposal_draft`.
- **Dados permitidos:** cenários sintéticos e contexto comercial minimizado sem identificadores pessoais.
- **Nunca acessar:** listas de leads privadas, dados pessoais não necessários, contratos, meios de pagamento, credenciais e secrets.
- **Dependências:** fixture comercial sintética; sem CRM/conector.
- **Bloqueio:** origem/consentimento ausente, dado identificável inesperado, premissa não verificável, proposta fora do catálogo ou tentativa de envio.

### Service — operações de atendimento

- **Allowlist:** `create_generic_service_checklist`, `read_public_service_catalog`.
- **Denylist:** abrir/baixar documentos de clientes, ler e-mail/WhatsApp, enviar mensagens, alterar cadastro, consultar sistemas contábeis/fiscais ou ferramentas não listadas.
- **Leitura:** catálogo público de serviços e cenários sintéticos.
- **Escrita:** somente `ephemeral_checklist_buffer`.
- **Dados permitidos:** cenários sintéticos e metadados genéricos não identificáveis.
- **Nunca acessar:** documentos pessoais/fiscais, credenciais, dados de saúde, dados bancários, conversas privadas e secrets.
- **Dependências:** catálogo público de serviços; sem mensageria/CRM.
- **Bloqueio:** presença de documento ou identificador pessoal, cliente não autorizado, canal externo detectado, checklist fora do escopo ou falha de minimização.

### Marketing — conteúdo e SEO

- **Allowlist:** `generate_internal_content_draft`, `read_public_brand_guidelines`.
- **Denylist:** publicar, agendar, impulsionar, acessar contas sociais, responder comentários/DMs, enviar e-mail, comprar mídia ou usar ferramentas não listadas.
- **Leitura:** diretrizes públicas de marca e temas tributários públicos aprovados.
- **Escrita:** somente `ephemeral_content_draft`.
- **Dados permitidos:** temas públicos, diretrizes de marca e briefing não confidencial.
- **Nunca acessar:** credenciais sociais, mensagens privadas, dados de clientes, listas de audiência privadas, dados de pagamento e secrets.
- **Dependências:** diretrizes públicas de marca; sem Buffer, redes sociais ou Ads.
- **Bloqueio:** afirmação tributária sem fonte, dado pessoal, marca/alegação não aprovada, pedido de publicação ou conteúdo que viole diretrizes.

### Product — inteligência de produto

- **Allowlist:** `read_allowlisted_source_file`, `run_allowlisted_local_test`, `create_internal_change_proposal`.
- **Denylist:** commit/push, criar PR, alterar branch, instalar pacote sem revisão, executar shell arbitrário, acessar secrets, deploy, Workers, DNS, Cloudflare, D1 remoto ou ferramentas não listadas.
- **Leitura:** arquivos explicitamente allowlisted, relatórios de teste sanitizados e metadados públicos do build.
- **Escrita:** somente `ephemeral_change_proposal`; testes em checkout local somente leitura.
- **Dados permitidos:** código sem secrets, resultados sanitizados e metadados públicos.
- **Nunca acessar:** arquivos de ambiente, tokens, secrets, credenciais, dados de cliente e produção.
- **Dependências:** checkout local somente leitura e runner offline.
- **Bloqueio:** arquivo fora da allowlist, detecção de segredo, teste com efeito externo, dependência de rede, tentativa de escrita no repositório ou timeout.

### Finance — inteligência financeira

- **Allowlist:** `calculate_synthetic_revenue_plan`, `forecast_synthetic_recurring_revenue`, `simulate_synthetic_cash_flow`.
- **Denylist:** banco, Open Finance, cartão, pagamento, transferência, cobrança, folha real, ERP financeiro, conta bancária ou ferramentas não listadas.
- **Leitura:** cenários financeiros sintéticos e premissas públicas de preço.
- **Escrita:** somente `ephemeral_financial_simulation`.
- **Dados permitidos:** cenários sintéticos e premissas públicas.
- **Nunca acessar:** extratos, saldos reais, credenciais bancárias, cartões, dados pessoais de funcionários, dados de clientes e secrets.
- **Dependências:** fixture financeira sintética; sem banco/conector.
- **Bloqueio:** entrada com dado financeiro real, premissa sem origem, tentativa de movimentação, inconsistência de cálculo ou resultado fora dos limites.

### Audit — auditoria e bloqueio

- **Allowlist:** `read_versioned_policy`, `read_sanitized_audit_evidence`, `validate_capability_contract`, `emit_internal_block_finding`.
- **Denylist:** aprovar ações, alterar políticas, apagar/editar evidências, acessar secrets, abrir dados brutos de clientes, conceder permissões, executar shell ou ferramentas não listadas.
- **Leitura:** catálogo versionado de políticas, contratos de capacidade, evidências sanitizadas e resultados de testes sem secrets.
- **Escrita:** somente `ephemeral_audit_finding`; pode registrar bloqueio interno, nunca aprovar.
- **Dados permitidos:** metadados de política, evidências sanitizadas e resultados não sensíveis.
- **Nunca acessar:** credenciais, secrets, payloads brutos de clientes, dados bancários, sessões e dados especiais.
- **Dependências:** catálogo versionado e evidências sanitizadas.
- **Bloqueio:** cadeia de custódia incompleta, hash inválido, evidência ausente, tentativa de alteração, privilégio excessivo ou conflito de interesse.

## 4. Denylist transversal obrigatória

Além das negações individuais, todos os agentes negam por padrão: ferramenta ou recurso não listado; shell, eval, exec; navegador com escrita; envio de e-mail/mensagem; publicação; deploy; pagamentos/transferências; escrita em banco de produção; enqueue; escrita em D1 remoto; criação/alteração de credenciais ou permissões; download de documentos de clientes; qualquer integração externa não expressamente aprovada.

A denylist não é mecanismo de concessão. A autorização exige correspondência simultânea de agente, ferramenta, operação e recurso no contrato, identidade verificada e limites válidos. O gate do executor de tarefas permanece fechado para todos; o gate separado de ciclos internos permite somente leituras determinísticas allowlisted.

## 5. Condições globais de interrupção

Interromper a tarefa e negar sem fallback se ocorrer qualquer um destes eventos: identidade ausente/ inválida; ferramenta, agente ou recurso desconhecido; escopo incompatível; aprovação/evidência ausente ou inválida; orçamento/limite excedido; timeout; classificação de dados inesperada; dependência indisponível; falha de integridade; falha de auditoria. Não repetir automaticamente ações com efeito externo.

## 6. Aprovação humana e R2/R3

Para R2/R3, exigir aprovação explícita do proprietário autenticado no servidor e pelo menos uma evidência verificável. A aprovação deve ser específica para ação, agente, recurso, hash do payload, ambiente e prazo; uso único. O executor deve validar novamente a aprovação imediatamente antes da operação. O agente não pode solicitar/forjar sua própria aprovação, aprovar, alterar o aprovador ou reutilizar autorização antiga. R0/R1 podem executar apenas os ciclos internos determinísticos explicitamente autorizados; o executor de tarefas e ações de negócio continua desabilitado.

## 7. Testes de isolamento e autorização na CI

A suíte `tests/wlf-ai-os-agent-capability-contract.test.ts` valida:
1. exatamente os nove agentes, sem ator humano no inventário;
2. allowlist explícita e denylist por agente;
3. escopos de leitura e escrita efêmera;
4. limites positivos, concorrência 1, zero chamadas externas/modelo e orçamento pago zero;
5. ausência de dependências D1 remoto, fila, credenciais e conectores;
6. negação de agente, ferramenta, recurso e operação desconhecidos;
7. gate do executor de tarefas fechado mesmo para ferramenta que consta na allowlist, enquanto o gate interno permite apenas leituras mapeadas;
8. aprovação R2/R3 exclusivamente humana, server-verified, com evidência e uso único;
9. execução do validador independente da matriz.

O script `scripts/wlf-ai-os/validate-agent-capability-contract.mjs` falha com exit code diferente de zero se houver agente ausente/extra, wildcard permissivo, limite inválido, custo não zero, dependência habilitada, gate de tarefa aberto indevidamente ou aprovação insegura. O workflow de PR executa esse script e a suíte de testes.

## 8. Critério para sair do estado disabled

Não há ativação automática após merge/deploy. Um futuro piloto de execução de tarefas (distinto dos ciclos internos já autorizados) exige, separadamente: identidade técnica individual, sandbox isolado, implementação real de quotas/timeouts, logs/auditoria resistentes a adulteração, testes negativos e positivos de isolamento, kill switch exercitado, revisão humana independente e autorização expressa do proprietário para um agente, ferramentas, dados e ambiente específicos.

## 9. Não efeitos

Este contrato não cria contas, tokens, secrets, integrações, tabelas, filas, endpoints, DNS, permissões Cloudflare, Workers remotos nem execução. Os executores de tarefas permanecem desativados. Os ciclos internos usam apenas handlers determinísticos e leituras allowlisted; a matriz não declara ferramentas externas conectadas nem comprova ciclos remotos sem evidência no ledger.
