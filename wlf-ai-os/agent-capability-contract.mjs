const common = {
  mode: 'disabled_until_explicit_owner_authorization',
  internalCycleMode: 'enabled_by_explicit_owner_authorization',
  internalCycleScope: 'deterministic_internal_cycles_only',
  mayApprove: false,
  mayDelegate: false,
  mayCreateCredentials: false,
  mayUseSecrets: false,
  externalActionsEnabled: false,
  externalRequestsPerMinute: 0,
  modelCallsPerTask: 0,
  paidSpendUsdPerDay: 0,
  paidSpendUsdPerTask: 0,
  concurrency: 1,
  maxCallsPerMinute: 20,
  maxCallsPerTask: 10,
  maxTaskDurationMs: 30000,
  maxInputBytes: 16384,
  maxOutputBytes: 32768,
  dataNever: [
    'credentials', 'secrets', 'access_tokens', 'private_keys', 'session_cookies',
    'payment_instruments', 'bank_account_credentials', 'unrelated_customer_records',
    'special_category_personal_data', 'production_environment_variables',
  ],
  dependencies: {
    d1Remote: false, queue: false, agentCredentials: false,
    externalConnectors: false, modelProvider: false,
  },
  stopOn: [
    'unknown_tool_or_resource', 'identity_missing_or_invalid', 'scope_mismatch',
    'approval_missing_or_invalid', 'evidence_missing_or_invalid', 'budget_or_quota_exceeded',
    'timeout', 'unexpected_data_classification', 'dependency_unavailable',
    'integrity_check_failed', 'audit_write_failed',
  ],
  humanApproval: {
    requiredForRisk: ['R2', 'R3'],
    approver: 'owner',
    agentMayApprove: false,
    approvalMustBeServerVerified: true,
    evidenceMinimum: 1,
    approvalBoundTo: ['action', 'agent', 'resource', 'payload_hash', 'environment', 'expires_at'],
    reusable: false,
  },
};

const define = (id, purpose, tools, read, write, data, limits, dependencies) => Object.freeze({
  ...common,
  id, purpose,
  toolsAllowlist: Object.freeze(tools),
  toolsDenylist: Object.freeze([
    '*_unknown', '*_unlisted', 'shell', 'eval', 'exec', 'browser_write',
    'email_send', 'message_send', 'publish', 'deploy', 'payment', 'bank_transfer',
    'credential_write', 'permission_write', 'customer_document_download',
    'production_database_write', 'queue_enqueue', 'd1_remote_write',
  ]),
  resources: Object.freeze({ read: Object.freeze(read), write: Object.freeze(write) }),
  data: Object.freeze({ mayReceive: Object.freeze(data), neverAccess: common.dataNever }),
  limits: Object.freeze({ concurrency: common.concurrency, ...limits }),
  dependencyRequirements: Object.freeze(dependencies),
});

export const AGENT_CAPABILITY_CONTRACTS = Object.freeze({
  central: define('central', 'Orquestração determinística de planos internos; não executa nem delega efeitos externos.',
    ['read_agent_registry', 'read_action_policy', 'validate_task_envelope', 'create_internal_plan'],
    ['agent_registry', 'action_policy_catalog', 'synthetic_task_envelopes'],
    ['ephemeral_plan_buffer'],
    ['synthetic_task_metadata', 'approved_public_reference_ids'],
    { maxCallsPerMinute: 30, maxCallsPerTask: 20, maxTaskDurationMs: 15000, maxInputBytes: 8192, maxOutputBytes: 16384 },
    ['versioned_registry', 'versioned_policy_catalog']),
  fiscal: define('fiscal', 'Análise tributária com referências públicas previamente aprovadas; sem emitir documentos ou alterar cadastros.',
    ['read_approved_tax_reference', 'calculate_from_synthetic_inputs', 'create_internal_analysis'],
    ['approved_public_tax_reference_cache', 'synthetic_tax_scenarios'],
    ['ephemeral_analysis_buffer'],
    ['public_tax_legislation', 'public_tax_tables', 'synthetic_tax_scenarios'],
    { maxCallsPerMinute: 12, maxCallsPerTask: 8, maxTaskDurationMs: 30000, maxInputBytes: 12000, maxOutputBytes: 24000 },
    ['approved_public_tax_reference_cache']),
  radar: define('radar', 'Classificação e diagnóstico local de fontes públicas já armazenadas; sem coleta HTTP nesta fase.',
    ['read_registered_source_metadata', 'classify_cached_public_item', 'check_cached_source_freshness'],
    ['approved_source_registry', 'cached_public_items', 'source_health_metadata'],
    ['ephemeral_classification_buffer'],
    ['public_source_metadata', 'cached_public_tax_items'],
    { maxCallsPerMinute: 20, maxCallsPerTask: 10, maxTaskDurationMs: 20000, maxInputBytes: 12000, maxOutputBytes: 20000 },
    ['approved_source_registry', 'local_public_cache']),
  sales: define('sales', 'Qualificação e preparação de propostas internas com dados sintéticos ou minimizados explicitamente autorizados.',
    ['score_synthetic_opportunity', 'create_internal_proposal_draft'],
    ['synthetic_opportunity_records', 'approved_minimal_business_profile'],
    ['ephemeral_proposal_draft'],
    ['synthetic_opportunity_data', 'minimal_business_contact_context_without_direct_identifiers'],
    { maxCallsPerMinute: 10, maxCallsPerTask: 6, maxTaskDurationMs: 20000, maxInputBytes: 8192, maxOutputBytes: 16000 },
    ['synthetic_sales_fixture']),
  service: define('service', 'Preparação local de checklists genéricos; sem acessar documentos ou enviar mensagens a clientes.',
    ['create_generic_service_checklist', 'read_public_service_catalog'],
    ['public_service_catalog', 'synthetic_service_scenarios'],
    ['ephemeral_checklist_buffer'],
    ['synthetic_service_scenarios', 'generic_non_identifying_service_metadata'],
    { maxCallsPerMinute: 8, maxCallsPerTask: 5, maxTaskDurationMs: 15000, maxInputBytes: 8192, maxOutputBytes: 12000 },
    ['public_service_catalog']),
  marketing: define('marketing', 'Criação de rascunhos não publicados em memória temporária; sem publicar ou acessar contas sociais.',
    ['generate_internal_content_draft', 'read_public_brand_guidelines'],
    ['public_brand_guidelines', 'approved_public_tax_topics'],
    ['ephemeral_content_draft'],
    ['public_tax_topics', 'public_brand_guidelines', 'non_confidential_campaign_brief'],
    { maxCallsPerMinute: 10, maxCallsPerTask: 6, maxTaskDurationMs: 20000, maxInputBytes: 10000, maxOutputBytes: 20000 },
    ['public_brand_guidelines']),
  product: define('product', 'Análise estática e execução de testes locais isolados; sem escrever no repositório, criar PR ou publicar.',
    ['read_allowlisted_source_file', 'run_allowlisted_local_test', 'create_internal_change_proposal'],
    ['allowlisted_source_files', 'test_reports_without_secrets', 'public_build_metadata'],
    ['ephemeral_change_proposal'],
    ['source_code_without_secrets', 'sanitized_test_reports', 'public_build_metadata'],
    { maxCallsPerMinute: 8, maxCallsPerTask: 5, maxTaskDurationMs: 30000, maxInputBytes: 12000, maxOutputBytes: 20000 },
    ['local_read_only_checkout', 'offline_test_runner']),
  finance: define('finance', 'Simulações financeiras com dados sintéticos; sem contas bancárias, pagamentos ou movimentação de recursos.',
    ['calculate_synthetic_revenue_plan', 'forecast_synthetic_recurring_revenue', 'simulate_synthetic_cash_flow'],
    ['synthetic_financial_scenarios', 'public_pricing_assumptions'],
    ['ephemeral_financial_simulation'],
    ['synthetic_financial_scenarios', 'public_pricing_assumptions'],
    { maxCallsPerMinute: 12, maxCallsPerTask: 8, maxTaskDurationMs: 15000, maxInputBytes: 8192, maxOutputBytes: 16000 },
    ['synthetic_financial_fixture']),
  audit: define('audit', 'Auditoria somente leitura de contratos, evidências sanitizadas e resultados de testes; pode bloquear, nunca aprovar.',
    ['read_versioned_policy', 'read_sanitized_audit_evidence', 'validate_capability_contract', 'emit_internal_block_finding'],
    ['versioned_policy_catalog', 'capability_contracts', 'sanitized_audit_evidence', 'test_reports_without_secrets'],
    ['ephemeral_audit_finding'],
    ['versioned_policy_metadata', 'sanitized_audit_evidence', 'non_sensitive_test_results'],
    { maxCallsPerMinute: 15, maxCallsPerTask: 10, maxTaskDurationMs: 25000, maxInputBytes: 12000, maxOutputBytes: 20000 },
    ['versioned_policy_catalog', 'sanitized_audit_evidence']),
});

export const GLOBAL_CAPABILITY_DEFAULTS = Object.freeze({
  defaultDecision: 'DENY',
  unknownAgent: 'DENY',
  unknownTool: 'DENY',
  unknownResource: 'DENY',
  missingContract: 'DENY',
  malformedContract: 'DENY',
  agentActivationAllowed: false,
  internalCycleActivationAllowed: true,
  externalActionsAllowed: false,
  d1RemoteAllowed: false,
  queueAllowed: false,
  credentialsAllowed: false,
  paidSpendUsdPerDay: 0,
  paidSpendUsdPerTask: 0,
});

/**
 * Evaluates an explicit allowlist match for task-executor capabilities. Task execution
 * remains disabled; internal cycle checks use authorizeAgentCycleCapability instead.
 * @param {{agentId?: string, tool?: string, resource?: string, operation?: string}} [request]
 * @returns {{allowed: boolean, reason: string}}
 */
export function authorizeAgentCapability({ agentId, tool, resource, operation = 'read' } = {}) {
  const contract = AGENT_CAPABILITY_CONTRACTS[agentId];
  if (!contract) {
    return Object.freeze({ allowed: false, reason: 'unknown_or_disabled_agent' });
  }
  if (typeof tool !== 'string' || !contract.toolsAllowlist.includes(tool)
    || contract.toolsDenylist.some((pattern) => pattern === tool || pattern === '*_unknown' && tool.endsWith('_unknown')
      || pattern === '*_unlisted' && tool.endsWith('_unlisted'))) {
    return Object.freeze({ allowed: false, reason: 'tool_not_explicitly_allowlisted' });
  }
  if (!['read', 'write'].includes(operation)) {
    return Object.freeze({ allowed: false, reason: 'unknown_operation' });
  }
  const scope = contract.resources[operation];
  if (!Array.isArray(scope) || typeof resource !== 'string' || !scope.includes(resource)) {
    return Object.freeze({ allowed: false, reason: 'resource_outside_explicit_scope' });
  }
  if (contract.externalActionsEnabled || contract.mayApprove || contract.mayDelegate
    || contract.mayUseSecrets || contract.mayCreateCredentials) {
    return Object.freeze({ allowed: false, reason: 'unsafe_contract_state' });
  }
  if (GLOBAL_CAPABILITY_DEFAULTS.agentActivationAllowed !== true
    || contract.mode !== 'enabled_by_explicit_owner_authorization') {
    return Object.freeze({ allowed: false, reason: 'unknown_or_disabled_agent' });
  }
  return Object.freeze({ allowed: true, reason: 'explicit_contract_allowlist_match' });
}

/**
 * Authorizes only the deterministic, read-only internal cycle handler.
 * This is deliberately separate from task execution and cannot grant D1, Queue,
 * model, credential, approval or external-action capabilities.
 * @param {{agentId?: string, tool?: string, resource?: string, operation?: string}} [request]
 * @returns {{allowed: boolean, reason: string}}
 */
export function authorizeAgentCycleCapability({ agentId, tool, resource, operation = 'read' } = {}) {
  const contract = AGENT_CAPABILITY_CONTRACTS[agentId];
  if (!contract || GLOBAL_CAPABILITY_DEFAULTS.internalCycleActivationAllowed !== true
    || contract.internalCycleMode !== 'enabled_by_explicit_owner_authorization'
    || contract.internalCycleScope !== 'deterministic_internal_cycles_only') {
    return Object.freeze({ allowed: false, reason: 'internal_cycle_not_authorized' });
  }
  if (operation !== 'read' || typeof tool !== 'string' || !contract.toolsAllowlist.includes(tool)
    || typeof resource !== 'string' || !contract.resources.read.includes(resource)) {
    return Object.freeze({ allowed: false, reason: 'internal_cycle_read_allowlist_mismatch' });
  }
  if (contract.externalActionsEnabled || contract.mayApprove || contract.mayDelegate
    || contract.mayUseSecrets || contract.mayCreateCredentials
    || contract.dependencies.d1Remote !== false || contract.dependencies.queue !== false
    || contract.dependencies.externalConnectors !== false || contract.dependencies.modelProvider !== false) {
    return Object.freeze({ allowed: false, reason: 'internal_cycle_contract_has_unsafe_dependency' });
  }
  return Object.freeze({ allowed: true, reason: 'owner_authorized_deterministic_internal_read' });
}
