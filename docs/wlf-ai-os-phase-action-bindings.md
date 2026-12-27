# WLF AI OS — mapeamento candidato ação → ferramenta → recurso

**Data:** 26/12/2026  
**Base auditada:** `fb0ceb0364059157511c5eda569fe8f87671a059`  
**Estado:** catálogo de candidatos locais para tarefas de negócio; nenhum handler de tarefa registrado. Os ciclos internos determinísticos R0/R1 são uma execução separada e autorizada pelo proprietário.

## Princípios
- Cada binding é validado contra `ACTION_ROUTES`, `toolsAllowlist` e `resources.read/write` do contrato.
- `handlerStatus` permanece `not_registered`; o mapa não executa ferramentas.
- Cada binding declara zero chamadas externas, zero chamadas de modelo e custo pago zero.
- O gate central continua obrigatório e falha fechado sem hash SHA-256 do payload, ledger server-side, dependências prontas e autorização explícita.
- Ação sem binding é bloqueada antes de lease, tentativa ou evento.

## Bindings candidatos

| Ação | Agente | Ferramenta | Recurso | Operação |
|---|---|---|---|---|
| `monitor_source_health` | radar | `check_cached_source_freshness` | `source_health_metadata` | read |
| `classify_public_item` | radar | `classify_cached_public_item` | `ephemeral_classification_buffer` | write |
| `generate_internal_draft` | marketing | `generate_internal_content_draft` | `ephemeral_content_draft` | write |
| `prepare_proposal` | sales | `create_internal_proposal_draft` | `ephemeral_proposal_draft` | write |
| `prepare_customer_checklist` | service | `create_generic_service_checklist` | `ephemeral_checklist_buffer` | write |
| `build_revenue_plan` | finance | `calculate_synthetic_revenue_plan` | `ephemeral_financial_simulation` | write |
| `forecast_recurring_revenue` | finance | `forecast_synthetic_recurring_revenue` | `ephemeral_financial_simulation` | write |
| `simulate_operating_cash` | finance | `simulate_synthetic_cash_flow` | `ephemeral_financial_simulation` | write |
| `prioritize_sales_opportunity` | sales | `score_synthetic_opportunity` | `ephemeral_proposal_draft` | write |

## Ações deliberadamente sem binding
- `collect_public_sources`: coleta externa; Radar permanece leitura/classificação local.
- `compare_sales_funnel_coverage`: não há ferramenta correspondente na allowlist financeira.
- `publish_content`, `send_customer_message`, `send_proposal`: efeitos externos.
- `access_customer_documents`, `issue_fiscal_document`, `alter_customer_tax_data`: dados/efeitos fiscais e de clientes.
- `transfer_or_pay_money`, `change_credentials_or_permissions`, `deploy_production`: operações críticas fora do escopo.

## Estado de autorização
Os nove contratos mantêm `mode=disabled_until_explicit_owner_authorization` para execução de tarefas; o escopo separado `internalCycleMode=enabled_by_explicit_owner_authorization` permite somente leituras determinísticas R0/R1 no ciclo agendado. Estes bindings candidatos continuam `handlerStatus=not_registered` e não executam tarefas. O gate de tarefas exige ação/rota coerentes, hash válido, evidência mínima, ledger e dependências server-side; R2/R3 também exigem aprovação humana server-side e nonce. D1 direto por agentes, Cloudflare Queue física, credenciais, modelo pago e ações externas continuam negados.

## Testes
`tests/wlf-ai-os-action-bindings.test.ts` valida os nove bindings e bloqueios adversariais. `tests/wlf-ai-os-execution-lease.test.ts` verifica que a lease recebe ferramenta/recurso mapeados e que ações não mapeadas são bloqueadas antes de autorização ou escrita.
