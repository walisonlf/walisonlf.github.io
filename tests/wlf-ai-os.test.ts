import test from 'node:test';
import assert from 'node:assert/strict';
import { createMessage, validateMessage } from '../wlf-ai-os/protocol.mjs';
import { AGENT_REGISTRY, decideExecution } from '../wlf-ai-os/policy.mjs';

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