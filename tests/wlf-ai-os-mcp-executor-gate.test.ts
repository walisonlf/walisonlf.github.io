import test from 'node:test';
import assert from 'node:assert/strict';
import { handleWlfMcpRequest } from '../wlf-ai-os/mcp-server.mjs';

const env = {
  WLF_AI_OS_MCP_ALLOWED_HOSTS: 'admin.example.test',
  WLF_OWNER_EMAIL: 'owner@example.com',
};
const principal = Object.freeze({ actor: 'owner' });
const source = [
  'NEURALESE/1',
  'TASK collect_public_sources',
  'IDEMPOTENCY synthetic:mcp:submit:0001',
  'PAYLOAD wlf://radar/jobs/synthetic',
  'RISK R0',
  'PRIORITY P2',
  'END',
].join('\n');

async function call(method: string, id: number | undefined, params: Record<string, unknown> | undefined, initialized = false) {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
    host: 'admin.example.test',
  };
  if (initialized) headers['mcp-protocol-version'] = '2025-11-25';
  return handleWlfMcpRequest(new Request('https://admin.example.test/mcp', {
    method: 'POST',
    headers,
    body: JSON.stringify({ jsonrpc: '2.0', id, method, ...(params ? { params } : {}) }),
  }), env, principal);
}

test('Worker MCP submit passes through the single executor gate before any D1/queue access', async () => {
  const initialize = await call('initialize', 1, {
    protocolVersion: '2025-11-25',
    capabilities: {},
    clientInfo: { name: 'wlf-executor-gate-test', version: '1.0.0' },
  });
  assert.equal(initialize.status, 200);

  const initialized = await call('notifications/initialized', undefined, undefined, true);
  assert.equal(initialized.status, 202);

  const response = await call('tools/call', 2, {
    name: 'wlf_neuralese_submit',
    arguments: { source },
  }, true);
  assert.equal(response.status, 200);

  const dataLine = (await response.text()).split(/\r?\n/).find((line) => line.startsWith('data:'));
  assert.ok(dataLine);
  const envelope = JSON.parse(dataLine.slice(5).trim());
  const result = JSON.parse(envelope.result.content[0].text);
  assert.equal(result.state, 'BLOCKED');
  assert.equal(result.reason, 'tool_not_allowlisted');
  assert.equal(result.executionStarted, false);
  assert.equal(result.queueWriteStarted, false);
});
