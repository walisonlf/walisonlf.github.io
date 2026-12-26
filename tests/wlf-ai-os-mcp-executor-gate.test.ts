import test from 'node:test';
import assert from 'node:assert/strict';
import { handleWlfMcpRequest } from '../wlf-ai-os/mcp-server.mjs';

const env = {
  WLF_AI_OS_MCP_ALLOWED_HOSTS: 'admin.example.test',
  WLF_OWNER_EMAIL: 'owner@example.com',
  WLF_AI_OS_MCP_ENABLED: 'true',
  WLF_AI_OS_MCP_SUBMIT_ENABLED: 'true',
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

test('Worker MCP submit remains unavailable while D1 and the queue are disconnected', async () => {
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
  assert.equal(result.state, 'UNAVAILABLE');
  assert.equal(result.reason, 'database_not_provisioned');
  assert.equal(result.executionStarted, false);
});

test('MCP endpoint is disabled by default even for an authenticated owner', async () => {
  const disabledEnv = { WLF_AI_OS_MCP_ALLOWED_HOSTS: 'admin.example.test' };
  const response = await handleWlfMcpRequest(new Request('https://admin.example.test/mcp', {
    method: 'POST', headers: { host: 'admin.example.test', 'content-type': 'application/json' }, body: '{}',
  }), disabledEnv, principal);
  assert.equal(response.status, 503);
  assert.equal((await response.json()).error, 'mcp_kill_switch_off');
});

test('MCP submit requires its separate kill switch', async () => {
  const initialize = await call('initialize', 11, {
    protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'synthetic-test', version: '1' },
  });
  assert.equal(initialize.status, 200);
  await call('notifications/initialized', undefined, undefined, true);
  const envWithoutSubmit = { ...env, WLF_AI_OS_MCP_SUBMIT_ENABLED: 'false' };
  const headers = { 'content-type': 'application/json', accept: 'application/json, text/event-stream', host: 'admin.example.test', 'mcp-protocol-version': '2025-11-25' };
  const response = await handleWlfMcpRequest(new Request('https://admin.example.test/mcp', {
    method: 'POST', headers, body: JSON.stringify({ jsonrpc: '2.0', id: 12, method: 'tools/call', params: { name: 'wlf_neuralese_submit', arguments: { source } } }),
  }), envWithoutSubmit, principal);
  assert.equal(response.status, 200);
  const dataLine = (await response.text()).split(/\\r?\\n/).find((line) => line.startsWith('data:'));
  const envelope = JSON.parse(dataLine!.slice(5).trim());
  const result = JSON.parse(envelope.result.content[0].text);
  assert.equal(result.state, 'BLOCKED');
  assert.equal(result.reason, 'mcp_submit_switch_off');
  assert.equal(result.executionStarted, false);
});

test('MCP rejects requests larger than the fixed transport budget', async () => {
  const oversized = 'x'.repeat(32769);
  const response = await handleWlfMcpRequest(new Request('https://admin.example.test/mcp', {
    method: 'POST', headers: { host: 'admin.example.test', 'content-type': 'application/json', 'content-length': String(oversized.length) }, body: oversized,
  }), env, principal);
  assert.equal(response.status, 413);
  assert.equal((await response.json()).error, 'mcp_request_too_large');
});
