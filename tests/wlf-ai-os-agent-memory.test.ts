// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectAgentMemory, AGENT_MEMORY_PROTOCOL } from '../wlf-ai-os/agent-memory.mjs';

function record(sequence, agentId, status, reason, evidence = {}) {
  return {
    sequence, agentId, cycleKey: String(1_798_000_000_000 + sequence),
    status, startedAt: 1_798_000_000_000 + sequence,
    completedAt: 1_798_000_000_001 + sequence,
    summary: { reason, evidence, modelCalls: 0, externalRequests: 0, externalEffects: false, paidSpendUsd: 0 },
    recordHash: 'a'.repeat(64),
  };
}

function ledger(records) {
  return { state: 'VALID', valid: true, totalRecords: records.length, records };
}

test('agent memory exposes only a bounded read-only projection of verified cycle history', () => {
  const result = inspectAgentMemory(ledger([
    record(3, 'radar', 'COMPLETED', 'collector_snapshot_analyzed', {
      health: 'HEALTHY', activeSources: 4, source: 'catálogo público', privatePrompt: 'never expose',
    }),
    record(2, 'fiscal', 'WAITING_FOR_EVIDENCE', 'no_approved_tax_reference_input', {
      approvedTaxReferenceCount: 0,
    }),
  ]));
  assert.equal(result.protocol, AGENT_MEMORY_PROTOCOL);
  assert.equal(result.state, 'VALID');
  assert.equal(result.valid, true);
  assert.equal(result.readOnly, true);
  assert.equal(result.writePerformed, false);
  assert.equal(result.semanticSearch, false);
  assert.equal(result.searchMode, 'recent_history');
  assert.equal(result.resultCount, 2);
  assert.equal(result.results[0].summary.evidence.health, 'HEALTHY');
  assert.equal(Object.hasOwn(result.results[0].summary.evidence, 'privatePrompt'), false);
  assert.equal(Object.isFrozen(result.results), true);
});

test('agent memory supports accent-insensitive AND search over safe metadata', () => {
  const result = inspectAgentMemory(ledger([
    record(3, 'radar', 'COMPLETED', 'collector_snapshot_analyzed', {
      health: 'HEALTHY', source: 'catálogo público',
    }),
    record(2, 'fiscal', 'WAITING_FOR_EVIDENCE', 'no_approved_tax_reference_input', {
      source: 'referência fiscal',
    }),
  ]), { query: 'CATÁLOGO publico', limit: 10 });
  assert.equal(result.valid, true);
  assert.equal(result.searchMode, 'bounded_lexical');
  assert.equal(result.resultCount, 1);
  assert.equal(result.results[0].agentId, 'radar');
});

test('agent memory applies agent and result limits without modifying the ledger', () => {
  const records = [
    record(3, 'radar', 'COMPLETED', 'collector_snapshot_analyzed'),
    record(2, 'fiscal', 'WAITING_FOR_EVIDENCE', 'no_approved_tax_reference_input'),
    record(1, 'radar', 'FAILED', 'internal_handler_failed'),
  ];
  const original = JSON.stringify(records);
  const result = inspectAgentMemory(ledger(records), { agentId: 'radar', limit: 1 });
  assert.equal(result.valid, true);
  assert.equal(result.agentFilter, 'radar');
  assert.equal(result.resultCount, 1);
  assert.equal(result.results[0].sequence, 3);
  assert.equal(JSON.stringify(records), original);
});

test('agent memory rejects unverified or malformed ledgers closed', () => {
  const missing = inspectAgentMemory({ state: 'UNAVAILABLE', valid: false, records: [] });
  assert.equal(missing.valid, false);
  assert.equal(missing.state, 'UNAVAILABLE');
  assert.deepEqual(missing.errors, ['verified_agent_cycle_ledger_unavailable']);

  const malformed = inspectAgentMemory(ledger([record(1, 'unknown-agent', 'COMPLETED', 'ok')]));
  assert.equal(malformed.valid, false);
  assert.equal(malformed.state, 'UNAVAILABLE');
  assert.deepEqual(malformed.errors, ['agent_memory_record_invalid']);
});

test('agent memory validates query, agent filter and bounded result count', () => {
  const empty = ledger([]);
  assert.deepEqual(inspectAgentMemory(empty, { query: 'x' }).errors, ['invalid_query_tokens']);
  assert.deepEqual(inspectAgentMemory(empty, { query: 'x'.repeat(81) }).errors, ['invalid_query']);
  assert.deepEqual(inspectAgentMemory(empty, { query: 'valid', agentId: 'owner' }).errors, ['invalid_agent_filter']);
  assert.deepEqual(inspectAgentMemory(empty, { limit: 51 }).errors, ['invalid_result_limit']);
  assert.deepEqual(inspectAgentMemory(empty, { query: Array(9).fill('term').join(' ') }).errors, ['invalid_query_tokens']);
});
