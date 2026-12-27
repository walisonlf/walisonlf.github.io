import { LOGICAL_AGENT_IDS } from './protocol.mjs';

export const AGENT_MEMORY_PROTOCOL = 'WLF-AGENT-MEMORY/1';
export const MAX_AGENT_MEMORY_SCAN = 100;
export const MAX_AGENT_MEMORY_RESULTS = 50;
export const MAX_AGENT_MEMORY_QUERY_LENGTH = 80;
const DEFAULT_LIMIT = 20;
const SAFE_EVIDENCE_KEYS = new Set([
  'capability', 'contractCount', 'skillCount', 'skillValidation',
  'approvedTaxReferenceCount', 'collector', 'health', 'activeSources',
  'successfulSources', 'failedSources', 'uniqueItemsInIndex',
  'lastCompleteCollectionAt', 'freshness', 'sourceAvailable',
  'approvedTopicCount', 'agentCount', 'evalCount', 'catalogValid',
  'measuredGoals', 'totalGoals', 'unmeasuredGoals', 'source', 'state',
  'migrationCount', 'requiredMigrationCount', 'auditValid',
]);

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function normalizeText(value) {
  return String(value).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
}

function queryTokens(value) {
  return [...new Set(normalizeText(value).match(/[\p{L}\p{N}]{2,40}/gu) ?? [])];
}

function invalid(errors) {
  return Object.freeze({
    protocol: AGENT_MEMORY_PROTOCOL,
    state: 'INVALID',
    valid: false,
    source: 'verified_agent_cycle_ledger',
    readOnly: true,
    writePerformed: false,
    semanticSearch: false,
    searchMode: 'bounded_lexical',
    recordsScanned: 0,
    resultCount: 0,
    results: Object.freeze([]),
    errors: Object.freeze(errors),
  });
}

function unavailable(reason) {
  return Object.freeze({
    protocol: AGENT_MEMORY_PROTOCOL,
    state: 'UNAVAILABLE',
    valid: false,
    source: 'verified_agent_cycle_ledger',
    readOnly: true,
    writePerformed: false,
    semanticSearch: false,
    searchMode: 'bounded_lexical',
    recordsScanned: 0,
    resultCount: 0,
    results: Object.freeze([]),
    errors: Object.freeze([reason]),
  });
}

function safeRecord(record) {
  if (!isRecord(record) || !LOGICAL_AGENT_IDS.includes(record.agentId)
    || !['COMPLETED', 'WAITING_FOR_EVIDENCE', 'FAILED'].includes(record.status)
    || !Number.isSafeInteger(record.sequence) || record.sequence < 1
    || !Number.isSafeInteger(record.startedAt) || record.startedAt < 0
    || !Number.isSafeInteger(record.completedAt) || record.completedAt < record.startedAt
    || typeof record.cycleKey !== 'string' || !/^[0-9]+$/.test(record.cycleKey)
    || !isRecord(record.summary) || typeof record.summary.reason !== 'string'
    || !isRecord(record.summary.evidence)) return null;

  const evidence = {};
  for (const key of Object.keys(record.summary.evidence).sort()) {
    if (!SAFE_EVIDENCE_KEYS.has(key)) continue;
    const value = record.summary.evidence[key];
    if (value === null || typeof value === 'boolean'
      || (typeof value === 'number' && Number.isFinite(value))) evidence[key] = value;
    else if (typeof value === 'string') evidence[key] = value.slice(0, 120);
  }

  return Object.freeze({
    sequence: record.sequence,
    agentId: record.agentId,
    cycleKey: record.cycleKey,
    status: record.status,
    startedAt: record.startedAt,
    completedAt: record.completedAt,
    summary: Object.freeze({
      reason: record.summary.reason.slice(0, 120),
      evidence: Object.freeze(evidence),
    }),
    recordHash: /^[a-f0-9]{64}$/i.test(String(record.recordHash ?? '')) ? record.recordHash : null,
  });
}

/**
 * Builds a bounded, read-only search projection over the already hash-verified
 * D1 agent-cycle ledger. This is lexical retrieval, not semantic/vector search.
 *
 * The caller must obtain the ledger through inspectAgentCycleLedger() after
 * the Worker has verified the current Preview D1 schema and audit snapshot.
 *
 * @param {object} ledger Verified result from inspectAgentCycleLedger().
 * @param {{query?: string, agentId?: string, limit?: number}} [options]
 */
export function inspectAgentMemory(ledger, options = {}) {
  if (!isRecord(options)) return invalid(['invalid_options']);
  const query = options.query ?? '';
  const agentId = options.agentId ?? null;
  const limit = options.limit ?? DEFAULT_LIMIT;

  if (typeof query !== 'string' || query.length > MAX_AGENT_MEMORY_QUERY_LENGTH) {
    return invalid(['invalid_query']);
  }
  if (agentId !== null && (typeof agentId !== 'string' || !LOGICAL_AGENT_IDS.includes(agentId))) {
    return invalid(['invalid_agent_filter']);
  }
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_AGENT_MEMORY_RESULTS) {
    return invalid(['invalid_result_limit']);
  }

  const normalizedQuery = query.trim();
  const tokens = normalizedQuery ? queryTokens(normalizedQuery) : [];
  if ((normalizedQuery && tokens.length === 0) || tokens.length > 8) {
    return invalid(['invalid_query_tokens']);
  }

  if (!isRecord(ledger) || ledger.valid !== true || ledger.state !== 'VALID'
    || !Array.isArray(ledger.records) || ledger.records.length > MAX_AGENT_MEMORY_SCAN) {
    return unavailable('verified_agent_cycle_ledger_unavailable');
  }

  const results = [];
  let candidateCount = 0;
  let recordsScanned = 0;
  for (const sourceRecord of ledger.records) {
    recordsScanned += 1;
    const record = safeRecord(sourceRecord);
    if (!record) return unavailable('agent_memory_record_invalid');
    if (agentId && record.agentId !== agentId) continue;
    candidateCount += 1;

    const searchText = normalizeText([
      record.agentId,
      record.status,
      record.cycleKey,
      record.summary.reason,
      ...Object.entries(record.summary.evidence).flatMap(([key, value]) => [key, value]),
    ].join(' '));
    if (tokens.length && !tokens.every((token) => searchText.includes(token))) continue;
    results.push(record);
    if (results.length >= limit) break;
  }

  return Object.freeze({
    protocol: AGENT_MEMORY_PROTOCOL,
    state: 'VALID',
    valid: true,
    source: 'verified_agent_cycle_ledger',
    readOnly: true,
    writePerformed: false,
    semanticSearch: false,
    searchMode: tokens.length ? 'bounded_lexical' : 'recent_history',
    agentFilter: agentId,
    recordsScanned,
    candidateCount,
    loadedRecordCount: ledger.records.length,
    resultCount: results.length,
    results: Object.freeze(results),
    errors: Object.freeze([]),
  });
}
