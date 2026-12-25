import { planTask } from './orchestrator.mjs';

export const NEURALESE_VERSION = 'NEURALESE/1';
const MAX_SOURCE_LENGTH = 16_384;
const MAX_EVIDENCE_ITEMS = 10;
const ID_PATTERN = /^[a-zA-Z0-9:._/-]{8,128}$/;
const PAYLOAD_PATTERN = /^wlf:\/\/[a-z0-9._~/-]{1,240}$/i;
const EVIDENCE_PATTERN = /^(?:wlf:\/\/[a-z0-9._~/-]{1,240}|https:\/\/[^\s]{1,500})$/i;
const DATETIME_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;
const RISK_VALUES = new Set(['R0', 'R1', 'R2', 'R3']);
const PRIORITY_VALUES = new Set(['P0', 'P1', 'P2', 'P3']);
/** @type {readonly string[]} */
const NO_ERRORS = Object.freeze([]);

function isDateTime(value) {
  return typeof value === 'string'
    && DATETIME_PATTERN.test(value)
    && Number.isFinite(Date.parse(value));
}

function freezeAst(ast) {
  for (const item of ast.evidence) Object.freeze(item);
  Object.freeze(ast.evidence);
  return Object.freeze(ast);
}

function invalid(errors) {
  return Object.freeze({ valid: false, errors: Object.freeze([...new Set(errors)]), ast: null });
}

/**
 * Lê o subconjunto determinístico NEURALESE/1.
 * A linguagem é declarativa: não aceita código, expressões, instruções livres,
 * conteúdo de payload, aprovações ou comandos de execução.
 */
export function parseNeuralese(source) {
  if (typeof source !== 'string') return invalid(['source_not_text']);
  if (source.length > MAX_SOURCE_LENGTH) return invalid(['source_too_large']);

  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const meaningful = lines
    .map((value) => value.trim())
    .filter((value) => value.length > 0 && !value.startsWith('#'));

  if (meaningful[0] !== NEURALESE_VERSION) return invalid(['invalid_header']);

  const errors = [];
  const ast = { action: undefined, idempotencyKey: undefined, payloadRef: undefined,
    declaredRisk: undefined, priority: undefined, evidence: [] };
  const seen = new Set();
  let ended = false;
  let sawEnd = false;
  let sawTask = false;

  function setOnce(key, value) {
    if (seen.has(key)) {
      errors.push('duplicate_field:' + key);
      return;
    }
    seen.add(key);
    ast[key] = value;
  }

  const headerIndex = lines.findIndex((value) => value.trim() === meaningful[0]);
  for (const rawLine of lines.slice(headerIndex + 1)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    if (ended) {
      errors.push('content_after_end');
      continue;
    }

    if (line === 'END') {
      ended = true;
      sawEnd = true;
      continue;
    }

    if (!sawTask && !line.startsWith('TASK ')) errors.push('task_must_be_first');

    let match;
    if ((match = /^TASK ([a-z][a-z0-9_]{1,63})$/.exec(line))) {
      setOnce('action', match[1]);
      sawTask = true;
      continue;
    }

    if ((match = /^IDEMPOTENCY ([a-zA-Z0-9:._/-]{8,128})$/.exec(line))) {
      setOnce('idempotencyKey', match[1]);
      continue;
    }

    if ((match = /^PAYLOAD (wlf:\/\/[a-z0-9._~/-]{1,240})$/i.exec(line))) {
      setOnce('payloadRef', match[1]);
      continue;
    }

    if ((match = /^RISK (R[0-3])$/.exec(line))) {
      setOnce('declaredRisk', match[1]);
      continue;
    }

    if ((match = /^PRIORITY (P[0-3])$/.exec(line))) {
      setOnce('priority', match[1]);
      continue;
    }

    if ((match = /^EVIDENCE (url|record|artifact) (\S+) AT (\S+)(?: SHA256 ([a-fA-F0-9]{64}))?$/.exec(line))) {
      if (ast.evidence.length >= MAX_EVIDENCE_ITEMS) {
        errors.push('too_many_evidence_items');
        continue;
      }
      const [, type, rawRef, observedAt, sha256] = match;
      let ref = rawRef;
      if (type === 'url') {
        try {
          const url = new URL(rawRef);
          if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) {
            errors.push('invalid_evidence_reference');
          } else {
            // Query strings and fragments may contain tracking data or signed
            // credentials. They are not needed to identify a public source.
            url.search = '';
            url.hash = '';
            ref = url.toString();
          }
        } catch {
          errors.push('invalid_evidence_reference');
        }
      } else if (!EVIDENCE_REFERENCE_PATTERN.test(rawRef)) {
        errors.push('invalid_evidence_reference');
      }
      if (!isDateTime(observedAt)) errors.push('invalid_evidence_timestamp');
      const item = { type, ref, observedAt };
      if (sha256) item.sha256 = sha256.toLowerCase();
      ast.evidence.push(item);
      continue;
    }

    errors.push('unknown_or_malformed_statement');
  }

  if (!sawEnd) errors.push('missing_end');
  if (!sawTask || !ast.action) errors.push('missing_task');
  if (!ast.idempotencyKey) errors.push('missing_idempotency');
  if (!ast.payloadRef) errors.push('missing_payload');

  if (ast.idempotencyKey && !ID_PATTERN.test(ast.idempotencyKey)) errors.push('invalid_idempotency');
  if (ast.payloadRef && !PAYLOAD_PATTERN.test(ast.payloadRef)) errors.push('invalid_payload_reference');
  if (ast.declaredRisk && !RISK_VALUES.has(ast.declaredRisk)) errors.push('invalid_risk');
  if (ast.priority && !PRIORITY_VALUES.has(ast.priority)) errors.push('invalid_priority');

  if (errors.length) return invalid(errors);
  return Object.freeze({ valid: true, errors: NO_ERRORS, ast: freezeAst(ast) });
}

/**
 * Compila a linguagem para o planejador WLF-NX.
 * O resultado é sempre um plano; esta função nunca executa efeitos externos.
 */
export function compileNeuralese(source, { now = Date.now() } = {}) {
  const parsed = parseNeuralese(source);
  if (!parsed.valid) {
    return Object.freeze({
      valid: false,
      errors: parsed.errors,
      ast: null,
      plan: null,
      executionStarted: false,
    });
  }

  const plan = planTask(parsed.ast, { now });
  if (plan.state === 'BLOCKED') {
    return Object.freeze({
      valid: false,
      errors: Object.freeze([plan.reason]),
      ast: parsed.ast,
      plan,
      executionStarted: false,
    });
  }

  return Object.freeze({
    valid: true,
    errors: NO_ERRORS,
    ast: parsed.ast,
    plan,
    executionStarted: false,
  });
}
