export const WLF_PROTOCOL = 'WLF-NX/1.0';

// Logical agents are distinct from human identities accepted by the protocol.
export const LOGICAL_AGENT_IDS = Object.freeze([
  'central', 'fiscal', 'radar', 'sales', 'service',
  'marketing', 'product', 'finance', 'audit',
]);

export const HUMAN_ACTOR_IDS = Object.freeze(['owner']);

export const AGENT_IDS = Object.freeze([
  ...LOGICAL_AGENT_IDS,
  ...HUMAN_ACTOR_IDS,
]);

export const MESSAGE_KINDS = Object.freeze(['cmd', 'evt', 'res', 'approval', 'alert']);
export const EVENT_CODES = Object.freeze([
  'TASK.CREATE', 'TASK.ASSIGNED', 'TASK.RESULT', 'TASK.FAILED',
  'APPROVAL.REQUESTED', 'APPROVAL.GRANTED', 'APPROVAL.REJECTED',
  'AUDIT.BLOCKED', 'AUDIT.ALERT',
]);

const PRIORITIES = new Set(['P0', 'P1', 'P2', 'P3']);
const RISKS = new Set(['R0', 'R1', 'R2', 'R3']);
const APPROVAL_STATES = new Set(['not_required', 'pending', 'approved', 'rejected']);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const IDEMPOTENCY_PATTERN = /^[a-zA-Z0-9:._/-]{8,128}$/;
const SHA256_PATTERN = /^[a-f0-9]{64}$/i;
const PAYLOAD_REF_PATTERN = /^wlf:\/\/[a-z0-9._~/-]{1,240}$/i;
const EVIDENCE_REF_PATTERN = /^(?:wlf:\/\/[a-z0-9._~/-]{1,240}|https:\/\/[^\s]{1,500})$/i;
const MESSAGE_KEYS = new Set([
  'protocol', 'messageId', 'correlationId', 'idempotencyKey', 'createdAt', 'expiresAt',
  'source', 'destination', 'kind', 'code', 'priority', 'risk', 'approvalRequired',
  'approvalStatus', 'payloadRef', 'evidence',
]);

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isDateTime(value) {
  return typeof value === 'string'
    && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)
    && Number.isFinite(Date.parse(value));
}

export function validateMessage(message, { now = Date.now() } = {}) {
  const errors = [];
  if (!isRecord(message)) return { valid: false, errors: ['message_not_object'] };

  for (const key of Object.keys(message)) {
    if (!MESSAGE_KEYS.has(key)) errors.push('unexpected_field:' + key);
  }
  for (const key of MESSAGE_KEYS) {
    if (!(key in message)) errors.push('missing_field:' + key);
  }

  if (message.protocol !== WLF_PROTOCOL) errors.push('invalid_protocol');
  if (!UUID_PATTERN.test(String(message.messageId ?? ''))) errors.push('invalid_message_id');
  if (!UUID_PATTERN.test(String(message.correlationId ?? ''))) errors.push('invalid_correlation_id');
  if (!IDEMPOTENCY_PATTERN.test(String(message.idempotencyKey ?? ''))) errors.push('invalid_idempotency_key');
  if (!isDateTime(message.createdAt)) errors.push('invalid_created_at');
  if (!isDateTime(message.expiresAt)) errors.push('invalid_expires_at');
  if (isDateTime(message.createdAt) && isDateTime(message.expiresAt)) {
    if (Date.parse(message.expiresAt) <= Date.parse(message.createdAt)) errors.push('expiration_must_follow_creation');
    if (Date.parse(message.expiresAt) <= now) errors.push('message_expired');
  }
  if (!AGENT_IDS.includes(message.source)) errors.push('invalid_source');
  if (!AGENT_IDS.includes(message.destination)) errors.push('invalid_destination');
  if (!MESSAGE_KINDS.includes(message.kind)) errors.push('invalid_kind');
  if (!EVENT_CODES.includes(message.code)) errors.push('invalid_event_code');
  if (!PRIORITIES.has(message.priority)) errors.push('invalid_priority');
  if (!RISKS.has(message.risk)) errors.push('invalid_risk');
  if (typeof message.approvalRequired !== 'boolean') errors.push('invalid_approval_required');
  if (!APPROVAL_STATES.has(message.approvalStatus)) errors.push('invalid_approval_status');
  if (typeof message.payloadRef !== 'string' || !PAYLOAD_REF_PATTERN.test(message.payloadRef)) {
    errors.push('invalid_payload_reference');
  }

  if (message.approvalRequired === false && message.approvalStatus !== 'not_required') {
    errors.push('approval_state_mismatch');
  }
  if (message.approvalRequired === true && !['pending', 'approved', 'rejected'].includes(message.approvalStatus)) {
    errors.push('approval_state_mismatch');
  }
  if (['R2', 'R3'].includes(message.risk) && message.approvalRequired !== true) {
    errors.push('high_risk_requires_approval');
  }

  if (!Array.isArray(message.evidence) || message.evidence.length > 10) {
    errors.push('invalid_evidence_list');
  } else {
    message.evidence.forEach((item, index) => {
      if (!isRecord(item)) {
        errors.push('invalid_evidence_item:' + index);
        return;
      }
      const allowed = new Set(['type', 'ref', 'observedAt', 'sha256']);
      if (Object.keys(item).some((key) => !allowed.has(key))) errors.push('unexpected_evidence_field:' + index);
      if (!['url', 'record', 'artifact'].includes(item.type)) errors.push('invalid_evidence_type:' + index);
      if (typeof item.ref !== 'string' || !EVIDENCE_REF_PATTERN.test(item.ref)) errors.push('invalid_evidence_ref:' + index);
      if (!isDateTime(item.observedAt)) errors.push('invalid_evidence_date:' + index);
      if (item.sha256 !== undefined && !SHA256_PATTERN.test(String(item.sha256))) errors.push('invalid_evidence_hash:' + index);
    });
  }

  return { valid: errors.length === 0, errors };
}

export function createMessage(input) {
  if (!isRecord(input)) throw new TypeError('message_input_must_be_object');
  const createdAt = input.createdAt ?? new Date().toISOString();
  const creationTime = Date.parse(createdAt);
  const messageId = input.messageId ?? globalThis.crypto.randomUUID();
  const message = {
    protocol: WLF_PROTOCOL,
    messageId,
    correlationId: input.correlationId ?? messageId,
    idempotencyKey: input.idempotencyKey,
    createdAt,
    expiresAt: input.expiresAt ?? (Number.isFinite(creationTime) ? new Date(creationTime + 60 * 60 * 1000).toISOString() : ''),
    source: input.source,
    destination: input.destination,
    kind: input.kind,
    code: input.code,
    priority: input.priority ?? 'P2',
    risk: input.risk,
    approvalRequired: input.approvalRequired,
    approvalStatus: input.approvalStatus ?? (input.approvalRequired ? 'pending' : 'not_required'),
    payloadRef: input.payloadRef,
    evidence: input.evidence ?? [],
  };
  const result = validateMessage(message);
  if (!result.valid) throw new TypeError('invalid_wlf_message:' + result.errors.join(','));
  return Object.freeze(message);
}