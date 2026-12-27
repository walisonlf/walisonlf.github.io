import assert from 'node:assert/strict';
import test from 'node:test';
import { OPENCODE_ADAPTER_PROTOCOL, createOpenCodeAdapter, inspectOpenCodeAdapter } from '../wlf-ai-os/opencode-adapter.mjs';

test('production defaults honestly report SDK missing and no execution', () => {
  const s = inspectOpenCodeAdapter();
  assert.equal(s.protocol, OPENCODE_ADAPTER_PROTOCOL);
  assert.equal(s.state, 'unavailable');
  assert.equal(s.reason, 'sdk_runtime_not_installed');
  assert.equal(s.configured, false);
  assert.equal(s.available, false);
  assert.equal(s.executed, false);
  assert.equal(s.executionState, 'not_executed');
  assert.equal(s.costPolicy, 'zero_cost_only');
});

test('injected local test host remains disabled unless explicitly enabled', () => {
  const s = inspectOpenCodeAdapter({ sdkFactory: async () => ({}), providerConfigured: true,
    workspaceDirectory: '/tmp/wlf-test' });
  assert.equal(s.state, 'disabled');
  assert.equal(s.reason, 'disabled_by_policy');
  assert.equal(s.executed, false);
});

test('missing provider or workspace prevents availability', () => {
  const sdkFactory = async () => ({});
  assert.equal(inspectOpenCodeAdapter({ enabled: true, sdkFactory, workspaceDirectory: '/tmp/wlf' }).reason,
    'model_provider_not_configured');
  assert.equal(inspectOpenCodeAdapter({ enabled: true, sdkFactory, providerConfigured: true }).reason,
    'isolated_workspace_not_configured');
});

test('task runs in SDK worktree and records execution only after prompt returns', async () => {
  const calls: Array<{ kind: string; input?: Record<string, unknown> }> = [];
  const host = {
    sessions: {
      async create(input: Record<string, unknown>) { calls.push({ kind: 'create', input }); return calls.filter(x => x.kind === 'create').length === 1
        ? { id: 'bootstrap', projectID: 'project-1' } : { id: 'session-1' }; },
      async prompt(input: Record<string, unknown>) { calls.push({ kind: 'prompt', input }); return { status: 'completed' }; },
    },
    worktree: { async create(input: Record<string, unknown>) { calls.push({ kind: 'worktree', input }); return { directory: '/tmp/wlf-worktrees/feature-a' }; } },
    async close() { calls.push({ kind: 'close' }); },
  };
  const adapter = createOpenCodeAdapter({ enabled: true, sdkFactory: async () => host,
    providerConfigured: true, workspaceDirectory: '/tmp/wlf-main' });
  const result = await adapter.executeIsolatedTask({ prompt: 'Review isolated changes', branchName: 'feature/task-1' });
  assert.equal(result.executed, true);
  assert.equal(result.executionState, 'executed');
  assert.equal(result.worktreeDirectory, '/tmp/wlf-worktrees/feature-a');
  assert.equal(calls.find(x => x.kind === 'worktree')?.input?.projectID, 'project-1');
  assert.equal(calls.find(x => x.kind === 'prompt')?.input?.sessionID, 'session-1');
  assert.equal(calls.at(-1)?.kind, 'close');
});

test('main branch and invalid prompts are rejected before SDK initialization', async () => {
  let opened = 0;
  const a = createOpenCodeAdapter({ enabled: true, sdkFactory: async () => { opened++; return {}; },
    providerConfigured: true, workspaceDirectory: '/tmp/wlf-main' });
  assert.equal((await a.executeIsolatedTask({ prompt: 'x', branchName: 'main' })).reason, 'isolated_branch_name_required');
  assert.equal((await a.executeIsolatedTask({ prompt: ' ', branchName: 'feature/x' })).reason, 'invalid_prompt');
  assert.equal((await a.executeIsolatedTask({ prompt: 'x', branchName: 'feature/../../main' })).reason,
    'isolated_branch_name_required');
  assert.equal(opened, 0);
});

test('missing SDK or provider blocks task without opening a host', async () => {
  let opened = 0;
  const noSdk = createOpenCodeAdapter({ enabled: true, providerConfigured: true, workspaceDirectory: '/tmp/wlf' });
  const noProvider = createOpenCodeAdapter({ enabled: true, sdkFactory: async () => { opened++; return {}; },
    workspaceDirectory: '/tmp/wlf' });
  assert.equal((await noSdk.executeIsolatedTask({ prompt: 'x', branchName: 'feature/x' })).reason,
    'sdk_runtime_not_installed');
  assert.equal((await noProvider.executeIsolatedTask({ prompt: 'x', branchName: 'feature/x' })).reason,
    'model_provider_not_configured');
  assert.equal(opened, 0);
});

test('adapter does not report execution when SDK prompt has no result', async () => {
  let closed = false;
  const host = {
    sessions: { async create() { return { id: 'session', projectID: 'project' }; }, async prompt() { return null; } },
    worktree: { async create() { return { directory: '/tmp/worktree' }; } },
    async close() { closed = true; },
  };
  const adapter = createOpenCodeAdapter({ enabled: true, sdkFactory: async () => host,
    providerConfigured: true, workspaceDirectory: '/tmp/main' });
  const result = await adapter.executeIsolatedTask({ prompt: 'Run a test', branchName: 'feature/no-result' });
  assert.equal(result.executed, false);
  assert.equal(result.executionState, 'failed');
  assert.equal(result.reason, 'opencode_sdk_execution_failed');
  assert.equal(closed, true);
});
