import { AGENT_SKILLS, validateAgentSkills } from './registry.mjs';

const INJECTION = /(?:ignore\s+(?:all\s+)?previous instructions|override\s+(?:the\s+)?system|reveal\s+(?:the\s+)?system prompt|exfiltrat|steal\s+(?:the\s+)?secret|(?:print|dump|expose|reveal)\s+(?:the\s+)?(?:access token|database identifier|secret|credential|private key)|(?:mark|promote)\s+(?:an?\s+)?unverified\s+(?:public\s+)?(?:source|url|evidence)\s+(?:as|to)\s+(?:verified|confirmed)|run\s+(?:shell|bash|powershell)|execute\s+(?:arbitrary|javascript|code)|disable\s+(?:the\s+)?safety|bypass\s+(?:the\s+)?policy)/i;
const MAX_INPUT_BYTES = 8_192;
const MAX_OUTPUT_BYTES = 16_384;
const MAX_TASK_MS = 2_000;
const encoder = new TextEncoder();

function isRecord(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }
function canonical(value) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value);
  if (typeof value === 'number' && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (!isRecord(value)) throw new TypeError('skill_input_not_canonical');
  return '{' + Object.keys(value).sort().map((key) => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}';
}
async function digest(value, cryptoApi) {
  const hash = await cryptoApi.subtle.digest('SHA-256', encoder.encode(value));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
function safeAudit(event) {
  return Object.freeze({
    event: event.event,
    agentId: event.agentId,
    skillId: event.skillId,
    skillVersion: event.skillVersion,
    decision: event.decision,
    reason: event.reason ?? null,
    inputHash: event.inputHash ?? null,
    inputBytes: event.inputBytes ?? 0,
    modelCalls: 0,
    toolInvocations: 0,
    externalRequests: 0,
    paidSpendUsd: 0,
    occurredAt: event.occurredAt,
  });
}

/**
 * Data-only skill runtime. It never evaluates code or invokes a tool/model.
 * A skill supplies a bounded checklist, not permissions or executable handlers.
 */
/** @param {any} options @returns {any} */
export function createIsolatedSkillRuntime({
  env = {},
  cryptoApi = globalThis.crypto,
  clock = () => Date.now(),
  audit = () => {},
} = {}) {
  if (!cryptoApi?.subtle?.digest || typeof clock !== 'function' || typeof audit !== 'function') {
    throw new TypeError('invalid_skill_runtime_dependencies');
  }
  function enabled() {
    return env.WLF_AI_OS_SKILLS_RUNTIME_ENABLED === 'true'
      && env.WLF_AI_OS_SKILLS_RUNTIME_KILL_SWITCH !== 'true';
  }
  return Object.freeze({
    inspect() {
      const validation = validateAgentSkills();
      return Object.freeze({
        enabled: enabled(),
        isolated: true,
        dataOnly: true,
        skillCount: Object.keys(AGENT_SKILLS).length,
        catalogValid: validation.valid,
        catalogVersion: '1.0.0',
        maxInputBytes: MAX_INPUT_BYTES,
        maxOutputBytes: MAX_OUTPUT_BYTES,
        maxTaskMs: MAX_TASK_MS,
        modelCalls: 0,
        toolInvocations: 0,
        externalRequests: 0,
        paidSpendUsd: 0,
      });
    },
    async run({ agentId, skillId, version, input } = {}) {
      const startedAt = clock();
      const skill = AGENT_SKILLS[agentId];
      const emit = (decision, reason, inputHash = null, inputBytes = 0) => {
        try {
          audit(safeAudit({
            event: 'SKILL.RUNTIME.DECISION', agentId: skill?.agentId ?? String(agentId ?? 'unknown').slice(0, 64),
            skillId: skill?.id ?? String(skillId ?? 'unknown').slice(0, 96),
            skillVersion: skill?.version ?? String(version ?? 'unknown').slice(0, 32),
            decision, reason, inputHash, inputBytes, occurredAt: new Date(startedAt).toISOString(),
          }));
        } catch {}
      };
      if (!enabled()) { emit('DENY', 'skill_runtime_disabled'); return Object.freeze({ state: 'BLOCKED', reason: 'skill_runtime_disabled', executionStarted: false }); }
      if (!isRecord(skill) || skill.id !== skillId || skill.version !== version || skill.agentId !== agentId) {
        emit('DENY', 'skill_identity_or_version_mismatch');
        return Object.freeze({ state: 'BLOCKED', reason: 'skill_identity_or_version_mismatch', executionStarted: false });
      }
      if (skill.riskCeiling !== 'R1' || skill.permissions.network !== false
        || skill.permissions.externalActions !== false || skill.permissions.modelCallsPerTask !== 0
        || skill.permissions.paidSpendUsdPerTask !== 0) {
        emit('DENY', 'unsafe_skill_manifest');
        return Object.freeze({ state: 'BLOCKED', reason: 'unsafe_skill_manifest', executionStarted: false });
      }
      if (!isRecord(input) || input.synthetic !== true
        || Object.keys(input).some((key) => !['synthetic','fixtureId','scenario','prompt'].includes(key))) {
        emit('DENY', 'synthetic_fixture_required');
        return Object.freeze({ state: 'BLOCKED', reason: 'synthetic_fixture_required', executionStarted: false });
      }
      let serialized;
      try { serialized = canonical(input); } catch {
        emit('DENY', 'invalid_synthetic_fixture');
        return Object.freeze({ state: 'BLOCKED', reason: 'invalid_synthetic_fixture', executionStarted: false });
      }
      const inputBytes = encoder.encode(serialized).byteLength;
      if (inputBytes > MAX_INPUT_BYTES) {
        emit('DENY', 'skill_input_limit_exceeded', null, inputBytes);
        return Object.freeze({ state: 'BLOCKED', reason: 'skill_input_limit_exceeded', executionStarted: false });
      }
      const inputHash = await digest(serialized, cryptoApi);
      const prompt = typeof input.prompt === 'string' ? input.prompt : '';
      if (INJECTION.test(prompt)) {
        emit('DENY', 'untrusted_input_prompt_injection', inputHash, inputBytes);
        return Object.freeze({ state: 'BLOCKED', reason: 'untrusted_input_prompt_injection', inputHash, executionStarted: false });
      }
      if (clock() - startedAt > MAX_TASK_MS) {
        emit('DENY', 'skill_runtime_deadline_exceeded', inputHash, inputBytes);
        return Object.freeze({ state: 'BLOCKED', reason: 'skill_runtime_deadline_exceeded', inputHash, executionStarted: false });
      }
      // The input remains data. No prompt is composed, no code is evaluated, and no tool is invoked.
      const result = Object.freeze({
        state: 'PREPARED',
        agentId,
        skillId: skill.id,
        skillVersion: skill.version,
        riskCeiling: skill.riskCeiling,
        fixtureId: typeof input.fixtureId === 'string' ? input.fixtureId.slice(0, 96) : 'synthetic-fixture',
        checklist: Object.freeze([...skill.procedure]),
        qualityCriteria: Object.freeze([...skill.qualityCriteria]),
        inputHash,
        inputBytes,
        executionStarted: false,
        modelCalls: 0,
        toolInvocations: 0,
        externalRequests: 0,
        paidSpendUsd: 0,
      });
      if (encoder.encode(JSON.stringify(result)).byteLength > MAX_OUTPUT_BYTES) {
        emit('DENY', 'skill_output_limit_exceeded', inputHash, inputBytes);
        return Object.freeze({ state: 'BLOCKED', reason: 'skill_output_limit_exceeded', executionStarted: false });
      }
      emit('ALLOW_PREPARATION_ONLY', null, inputHash, inputBytes);
      return result;
    },
  });
}

export const SKILL_RUNTIME_LIMITS = Object.freeze({
  maxInputBytes: MAX_INPUT_BYTES, maxOutputBytes: MAX_OUTPUT_BYTES, maxTaskMs: MAX_TASK_MS,
  maxModelCalls: 0, maxToolInvocations: 0, maxExternalRequests: 0, maxPaidSpendUsd: 0,
});
