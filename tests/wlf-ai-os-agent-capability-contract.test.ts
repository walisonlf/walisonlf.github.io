import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  AGENT_CAPABILITY_CONTRACTS,
  GLOBAL_CAPABILITY_DEFAULTS,
  authorizeAgentCapability, authorizeAgentCycleCapability,
} from '../wlf-ai-os/agent-capability-contract.mjs';
import { LOGICAL_AGENT_IDS } from '../wlf-ai-os/protocol.mjs';

test('capability contract: has exactly nine contracts with task execution disabled and internal cycles separately authorized', () => {
  assert.deepEqual(Object.keys(AGENT_CAPABILITY_CONTRACTS).sort(), [...LOGICAL_AGENT_IDS].sort());
  for (const id of LOGICAL_AGENT_IDS) {
    const contract = AGENT_CAPABILITY_CONTRACTS[id as keyof typeof AGENT_CAPABILITY_CONTRACTS];
    assert.equal(contract.id, id);
    assert.equal(contract.mode, 'disabled_until_explicit_owner_authorization');
    assert.equal(contract.internalCycleMode, 'enabled_by_explicit_owner_authorization');
    assert.equal(contract.internalCycleScope, 'deterministic_internal_cycles_only');
    assert.equal(contract.mayApprove, false);
    assert.equal(contract.mayDelegate, false);
    assert.equal(contract.mayCreateCredentials, false);
    assert.equal(contract.mayUseSecrets, false);
    assert.equal(contract.externalActionsEnabled, false);
  }
});

test('capability contract: every agent has explicit tool allowlist, denylist and resource scopes', () => {
  for (const contract of Object.values(AGENT_CAPABILITY_CONTRACTS)) {
    assert.ok(contract.toolsAllowlist.length > 0);
    assert.ok(contract.toolsAllowlist.every((tool: string) => !tool.includes('*')));
    assert.ok(contract.toolsDenylist.includes('shell'));
    assert.ok(contract.toolsDenylist.includes('exec'));
    assert.ok(contract.toolsDenylist.includes('deploy'));
    assert.ok(contract.resources.read.length > 0);
    assert.ok(contract.resources.write.length > 0);
    assert.ok(contract.data.mayReceive.length > 0);
    assert.ok(contract.data.neverAccess.includes('credentials'));
    assert.ok(contract.data.neverAccess.includes('secrets'));
  }
});

test('capability contract: all per-agent quotas are finite, concurrency is one, paid and external budgets are zero', () => {
  for (const contract of Object.values(AGENT_CAPABILITY_CONTRACTS)) {
    for (const value of Object.values(contract.limits)) {
      assert.ok(typeof value === 'number' && Number.isSafeInteger(value) && value > 0);
    }
    assert.equal(contract.limits.concurrency, 1);
    assert.equal(contract.externalRequestsPerMinute, 0);
    assert.equal(contract.modelCallsPerTask, 0);
    assert.equal(contract.paidSpendUsdPerDay, 0);
    assert.equal(contract.paidSpendUsdPerTask, 0);
    assert.ok(Object.values(contract.dependencies).every((value: unknown) => value === false));
  }
});

test('capability contract: unknown agents, tools, resources and operations are denied', () => {
  assert.deepEqual(authorizeAgentCapability({
    agentId: 'unknown', tool: 'read_agent_registry', resource: 'agent_registry',
  }), { allowed: false, reason: 'unknown_or_disabled_agent' });
  assert.deepEqual(authorizeAgentCapability({
    agentId: 'central', tool: 'unlisted_tool', resource: 'agent_registry',
  }), { allowed: false, reason: 'tool_not_explicitly_allowlisted' });
  assert.deepEqual(authorizeAgentCapability({
    agentId: 'central', tool: 'read_agent_registry', resource: 'production_database',
  }), { allowed: false, reason: 'resource_outside_explicit_scope' });
  assert.deepEqual(authorizeAgentCapability({
    agentId: 'central', tool: 'read_agent_registry', resource: 'agent_registry', operation: 'admin',
  }), { allowed: false, reason: 'unknown_operation' });
});

test('capability contract: task-executor capabilities remain disabled until a separate authorization', () => {
  const result = authorizeAgentCapability({
    agentId: 'central', tool: 'read_agent_registry', resource: 'agent_registry', operation: 'read',
  });
  assert.deepEqual(result, { allowed: false, reason: 'unknown_or_disabled_agent' });
  assert.equal(GLOBAL_CAPABILITY_DEFAULTS.defaultDecision, 'DENY');
  assert.equal(GLOBAL_CAPABILITY_DEFAULTS.agentActivationAllowed, false);
  assert.equal(GLOBAL_CAPABILITY_DEFAULTS.internalCycleActivationAllowed, true);
  assert.equal(GLOBAL_CAPABILITY_DEFAULTS.externalActionsAllowed, false);
  assert.equal(GLOBAL_CAPABILITY_DEFAULTS.d1RemoteAllowed, false);
  assert.equal(GLOBAL_CAPABILITY_DEFAULTS.queueAllowed, false);
  assert.equal(GLOBAL_CAPABILITY_DEFAULTS.credentialsAllowed, false);
  assert.deepEqual(authorizeAgentCapability({ agentId: 'central', tool: 'shell', resource: 'agent_registry' }),
    { allowed: false, reason: 'tool_not_explicitly_allowlisted' });
  assert.deepEqual(authorizeAgentCycleCapability({ agentId: 'central', tool: 'read_agent_registry', resource: 'agent_registry' }),
    { allowed: true, reason: 'owner_authorized_deterministic_internal_read' });
  assert.deepEqual(authorizeAgentCycleCapability({ agentId: 'central', tool: 'read_agent_registry', resource: 'agent_registry', operation: 'write' }),
    { allowed: false, reason: 'internal_cycle_read_allowlist_mismatch' });
  assert.deepEqual(authorizeAgentCycleCapability({ agentId: 'central', tool: 'shell', resource: 'agent_registry' }),
    { allowed: false, reason: 'internal_cycle_read_allowlist_mismatch' });
});

test('capability contract: every agent requires server-verified owner approval and evidence for R2/R3', () => {
  for (const contract of Object.values(AGENT_CAPABILITY_CONTRACTS)) {
    assert.equal(contract.humanApproval.approver, 'owner');
    assert.equal(contract.humanApproval.agentMayApprove, false);
    assert.equal(contract.humanApproval.approvalMustBeServerVerified, true);
    assert.equal(contract.humanApproval.evidenceMinimum, 1);
    assert.deepEqual(contract.humanApproval.requiredForRisk, ['R2', 'R3']);
    assert.equal(contract.humanApproval.reusable, false);
  }
});

test('capability contract: CI validator accepts current complete matrix', () => {
  const result = spawnSync(process.execPath, ['scripts/wlf-ai-os/validate-agent-capability-contract.mjs'], {
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /VALID: 9\/9 contracts/);
});
test('capability documentation distinguishes owner-scoped D1 from agent access and queue activation', async () => {
  const { readFile } = await import('node:fs/promises');
  const docs = await readFile(new URL('../docs/wlf-ai-os-agent-capability-contract.md', import.meta.url), 'utf8');
  assert.match(docs, /nove agentes/);
  assert.match(docs, /D1 `wlf-ai-os-preview` está conectado/);
  assert.match(docs, /agentes não acessam D1 diretamente/);
  assert.match(docs, /runtime do Worker pode persistir somente metadados agregados dos ciclos no ledger D1/);
  assert.match(docs, /Cloudflare Queue física\/consumer permanece desligada/);
  assert.match(docs, /autorização explícita do proprietário recebida/);
  assert.match(docs, /ciclos internos determinísticos R0\/R1/);
  assert.match(docs, /executor de tarefas e ações de negócio continua desabilitado/);
});

