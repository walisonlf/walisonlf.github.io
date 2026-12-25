import test from 'node:test';
import assert from 'node:assert/strict';
import { createMessage, validateMessage } from '../wlf-ai-os/protocol.mjs';
import { AGENT_REGISTRY, decideExecution } from '../wlf-ai-os/policy.mjs';
import { planTask } from '../wlf-ai-os/orchestrator.mjs';
import { createAuditRecord, verifyAuditChain } from '../wlf-ai-os/audit.mjs';

function validDraft(overrides = {}) {
  const createdAt = '2026-12-24T12:00:00.000Z';
  return {
    protocol: 'WLF-NX/1.0',
    messageId: 'e8c2d61c-b392-4db8-84d3-5f3fc1bc9a44',
    correlationId: 'd3a37d13-e5e2-4b2b-9b7e-3ab28ef2a3d8',
    idempotencyKey: 'radar:notice:20261224:001',
    createdAt,
    expiresAt: '2026-12-24T13:00:00.000Z',
    source: 'radar',
    destination: 'central',
    kind: 'evt',
    code: 'TASK.RESULT',
    priority: 'P2',
    risk: 'R1',
    approvalRequired: false,
    approvalStatus: 'not_required',
    payloadRef: 'wlf://radar/items/notice-001',
    evidence: [{ type: 'url', ref: 'https://www.gov.br/receitafederal/pt-br', observedAt: createdAt }],
    ...overrides,
  };
}

test('WLF-NX: cria envelope válido sem carregar payload em texto', () => {
  const createdAt = new Date(Date.now() - 1000).toISOString();
  const message = createMessage({
    source: 'radar', destination: 'central', kind: 'evt', code: 'TASK.RESULT',
    idempotencyKey: 'radar:notice:20261224:001', risk: 'R1', approvalRequired: false,
    payloadRef: 'wlf://radar/items/notice-001',
    evidence: [{ type: 'url', ref: 'https://www.gov.br/receitafederal/pt-br', observedAt: createdAt }],
    createdAt,
  });
  assert.equal(validateMessage(message, { now: Date.now() }).valid, true);
  assert.equal('payload' in message, false);
  assert.equal('customerData' in message, false);
});

test('WLF-NX: rejeita campos extras que poderiam carregar dados ou instruções', () => {
  const result = validateMessage(validDraft({ customerDocument: '123.456.789-00' }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.includes('unexpected_field:customerDocument'));
});

test('WLF-NX: rejeita mensagem expirada', () => {
  const result = validateMessage(validDraft(), { now: Date.parse('2026-12-24T14:00:00.000Z') });
  assert.ok(result.errors.includes('message_expired'));
});

test('WLF-NX: risco R2/R3 não pode dispensar aprovação', () => {
  const result = validateMessage(validDraft({ risk: 'R3', approvalRequired: false, approvalStatus: 'not_required' }));
  assert.ok(result.errors.includes('high_risk_requires_approval'));
});

test('WLF-NX: catálogo contém uma central e oito agentes especializados', () => {
  assert.equal(AGENT_REGISTRY.length, 9);
  assert.equal(AGENT_REGISTRY.filter((agent) => agent.id !== 'central').length, 8);
  assert.equal(AGENT_REGISTRY.some((agent) => agent.mayApprove), false);
});

test('política: tarefas públicas de baixo risco podem executar automaticamente', () => {
  assert.deepEqual(decideExecution({ action: 'collect_public_sources' }), {
    decision: 'EXECUTE', mode: 'automatic', reason: 'within_autonomy_policy',
  });
});

test('política: rascunhos internos podem ser preparados sem publicação externa', () => {
  assert.equal(decideExecution({ action: 'generate_internal_draft', evidenceCount: 1 }).decision, 'EXECUTE');
});

test('política: publicar conteúdo aguarda aprovação humana', () => {
  assert.equal(decideExecution({ action: 'publish_content', evidenceCount: 1 }).decision, 'WAIT_APPROVAL');
});

test('política: agente não pode aprovar a própria ação crítica', () => {
  const result = decideExecution({ action: 'publish_content', approvalStatus: 'approved', approvedBy: 'marketing', evidenceCount: 1 });
  assert.equal(result.decision, 'BLOCK');
  assert.equal(result.reason, 'approval_must_come_from_human_owner');
});

test('política: aprovação do responsável e evidência permitem ação crítica', () => {
  const result = decideExecution({ action: 'publish_content', approvalStatus: 'approved', approvedBy: 'owner', evidenceCount: 1 });
  assert.equal(result.decision, 'EXECUTE');
  assert.equal(result.mode, 'approved');
});

test('política: ação desconhecida é bloqueada por padrão', () => {
  assert.equal(decideExecution({ action: 'invented_action', approvalStatus: 'approved', approvedBy: 'owner' }).decision, 'BLOCK');
});

test('política: risco não pode ser rebaixado pelo agente', () => {
  const result = decideExecution({ action: 'transfer_or_pay_money', declaredRisk: 'R0' });
  assert.equal(result.decision, 'BLOCK');
  assert.equal(result.reason, 'risk_cannot_be_downgraded');
});

test('política: ausência de evidência bloqueia classificação fiscal automática', () => {
  const result = decideExecution({ action: 'classify_public_item', evidenceCount: 0 });
  assert.equal(result.decision, 'BLOCK');
  assert.equal(result.reason, 'insufficient_evidence');
});

function orchestrationEvidence(now: number) {
  return [{
    type: 'url',
    ref: 'https://www.gov.br/receitafederal/pt-br',
    observedAt: new Date(now).toISOString(),
  }];
}

test('orquestrador: roteia coleta pública para Radar sem executar efeitos externos', () => {
  const now = Date.now();
  const plan = planTask({
    action: 'collect_public_sources',
    idempotencyKey: 'radar:collect:daily:20261224',
    payloadRef: 'wlf://radar/jobs/collect-daily',
  }, { now, idempotencyKeys: new Set() });

  assert.equal(plan.state, 'READY_AUTOMATIC');
  assert.equal(plan.agent, 'radar');
  assert.equal(plan.message.destination, 'radar');
  assert.equal(plan.executionStarted, false);
});

test('orquestrador: encaminha proposta ao Comercial como preparação interna', () => {
  const now = Date.now();
  const plan = planTask({
    action: 'prepare_proposal',
    idempotencyKey: 'sales:proposal:lead:0001',
    payloadRef: 'wlf://sales/proposals/0001',
  }, { now, idempotencyKeys: new Set() });

  assert.equal(plan.state, 'READY_AUTOMATIC');
  assert.equal(plan.agent, 'sales');
  assert.equal(plan.requiresApproval, false);
});

test('orquestrador: conteúdo externo fica aguardando aprovação humana', () => {
  const now = Date.now();
  const plan = planTask({
    action: 'publish_content',
    idempotencyKey: 'marketing:publish:post:0001',
    payloadRef: 'wlf://marketing/posts/0001',
    evidence: orchestrationEvidence(now),
  }, { now, idempotencyKeys: new Set() });

  assert.equal(plan.state, 'WAITING_APPROVAL');
  assert.equal(plan.agent, 'marketing');
  assert.equal(plan.message.approvalRequired, true);
  assert.equal(plan.message.approvalStatus, 'pending');
  assert.equal(plan.executionStarted, false);
});

test('orquestrador: bloqueia tentativa de rebaixar risco de deploy', () => {
  const now = Date.now();
  const plan = planTask({
    action: 'deploy_production',
    idempotencyKey: 'product:deploy:release:0001',
    payloadRef: 'wlf://product/releases/0001',
    declaredRisk: 'R0',
    evidence: orchestrationEvidence(now),
  }, { now, idempotencyKeys: new Set() });

  assert.equal(plan.state, 'BLOCKED');
  assert.equal(plan.reason, 'risk_cannot_be_downgraded');
});

test('orquestrador: chave de idempotência impede planejamento duplicado', () => {
  const now = Date.now();
  const ledger = new Set<string>();
  const task = {
    action: 'collect_public_sources',
    idempotencyKey: 'radar:collect:daily:20261225',
    payloadRef: 'wlf://radar/jobs/collect-daily',
  };

  assert.equal(planTask(task, { now, idempotencyKeys: ledger }).state, 'READY_AUTOMATIC');
  assert.equal(planTask(task, { now, idempotencyKeys: ledger }).state, 'DUPLICATE');
  assert.equal(ledger.size, 1);
});

test('orquestrador: ação desconhecida e campos extras são bloqueados', () => {
  const now = Date.now();
  const ledger = new Set<string>();
  const unknown = planTask({
    action: 'invented_action',
    idempotencyKey: 'central:unknown:task:0001',
    payloadRef: 'wlf://central/tasks/unknown',
  }, { now, idempotencyKeys: ledger });
  const extraTask = {
    action: 'collect_public_sources',
    idempotencyKey: 'radar:collect:extra:0001',
    payloadRef: 'wlf://radar/jobs/extra',
    customerDocument: '12345678900',
  };
  const extra = planTask(extraTask, { now, idempotencyKeys: ledger });

  assert.equal(unknown.state, 'BLOCKED');
  assert.equal(extra.state, 'BLOCKED');
  assert.equal(ledger.size, 0);
});


test('auditoria: cria cadeia encadeada e valida registros íntegros', () => {
  const taskId = 'e8c2d61c-b392-4db8-84d3-5f3fc1bc9a44';
  const first = createAuditRecord({
    taskId,
    event: 'TASK.PLANNED',
    actor: 'central',
    decision: 'READY',
    reasonCode: 'within_autonomy_policy',
    occurredAt: '2026-12-24T12:00:00.000Z',
  });
  const second = createAuditRecord({
    taskId,
    event: 'APPROVAL.REQUESTED',
    actor: 'central',
    decision: 'WAITING_APPROVAL',
    reasonCode: 'human_approval_required',
    occurredAt: '2026-12-24T12:01:00.000Z',
    previousHash: first.recordHash,
  });

  assert.equal(verifyAuditChain([first, second]).valid, true);
  assert.equal(first.previousHash, null);
  assert.equal(second.previousHash, first.recordHash);
});

test('auditoria: detecta alteração de conteúdo após a gravação', () => {
  const record = createAuditRecord({
    taskId: 'e8c2d61c-b392-4db8-84d3-5f3fc1bc9a44',
    event: 'TASK.BLOCKED',
    actor: 'audit',
    decision: 'BLOCK',
    reasonCode: 'unknown_action_fail_closed',
    occurredAt: '2026-12-24T12:00:00.000Z',
  });
  const tampered = { ...record, reasonCode: 'manual_audit_alert' };

  assert.equal(verifyAuditChain([tampered]).valid, false);
  assert.ok(verifyAuditChain([tampered]).errors.includes('record_hash_mismatch:0'));
});

test('auditoria: detecta quebra de encadeamento e identificador duplicado', () => {
  const taskId = 'e8c2d61c-b392-4db8-84d3-5f3fc1bc9a44';
  const first = createAuditRecord({
    taskId, event: 'TASK.PLANNED', actor: 'central', decision: 'READY',
    reasonCode: 'within_autonomy_policy', occurredAt: '2026-12-24T12:00:00.000Z',
  });
  const second = createAuditRecord({
    eventId: first.eventId,
    taskId, event: 'TASK.BLOCKED', actor: 'audit', decision: 'BLOCK',
    reasonCode: 'unknown_action_fail_closed', occurredAt: '2026-12-24T12:01:00.000Z',
    previousHash: 'a'.repeat(64),
  });

  const result = verifyAuditChain([first, second]);
  assert.equal(result.valid, false);
  assert.ok(result.errors.includes('duplicate_event_id:1'));
  assert.ok(result.errors.includes('broken_previous_hash:1'));
});

test('auditoria: rejeita texto livre e campos que poderiam conter dados de cliente', () => {
  const unsafeInput = {
    taskId: 'e8c2d61c-b392-4db8-84d3-5f3fc1bc9a44',
    event: 'TASK.PLANNED',
    actor: 'central',
    decision: 'READY',
    reasonCode: 'within_autonomy_policy',
    occurredAt: '2026-12-24T12:00:00.000Z',
    customerDocument: '12345678900',
  };
  assert.throws(() => createAuditRecord(unsafeInput), /audit_input_contains_unexpected_field/);
});
