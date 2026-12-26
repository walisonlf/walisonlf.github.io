// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import { AGENT_SKILLS, AGENT_SKILLS_VERSION, validateAgentSkills, authorizeAgentSkillTool } from '../wlf-ai-os/skills/registry.mjs';
import { AGENT_CAPABILITY_CONTRACTS } from '../wlf-ai-os/agent-capability-contract.mjs';
import { INTERNAL_MCP_DEFAULTS, INTERNAL_MCP_TOOL_CATALOG, authorizeInternalMcpTool } from '../wlf-ai-os/mcp-tool-contract.mjs';

test('agent skill registry covers all nine logical agents with versioned catalog-only playbooks', () => {
  const result = validateAgentSkills();
  assert.equal(result.valid, true, result.errors.join(','));
  assert.equal(result.agentCount, 9);
  assert.equal(result.evalCount, 18);
  assert.equal(AGENT_SKILLS_VERSION, '1.0.0');
  for (const [agentId, skill] of Object.entries(AGENT_SKILLS)) {
    assert.equal(skill.agentId, agentId);
    assert.equal(skill.version, '1.0.0');
    assert.equal(skill.status, 'catalog_only_not_runtime_attached');
    assert.equal(skill.riskCeiling, 'R1');
    assert.ok(skill.procedure.length >= 3);
    assert.ok(skill.qualityCriteria.length >= 3);
    assert.ok(skill.examples.every((example) => example.synthetic));
    assert.ok(skill.evals.every((evaluation) => evaluation.synthetic));
    assert.ok(skill.allowedTools.every((tool) => AGENT_CAPABILITY_CONTRACTS[agentId].toolsAllowlist.includes(tool)));
  }
});

test('skill validator rejects unknown tools, non-synthetic examples and attempted runtime activation', () => {
  const badTool = { ...AGENT_SKILLS, central: { ...AGENT_SKILLS.central, allowedTools: ['shell'] } };
  assert.equal(validateAgentSkills(badTool).valid, false);
  const realData = { ...AGENT_SKILLS, central: { ...AGENT_SKILLS.central, examples: [{ input: 'customer record', expected: 'x', synthetic: false }] } };
  assert.equal(validateAgentSkills(realData).valid, false);
  const activated = { ...AGENT_SKILLS, central: { ...AGENT_SKILLS.central, status: 'active' } };
  assert.equal(validateAgentSkills(activated).valid, false);
});

test('all skill permission manifests prohibit network, persistence, secrets, credentials, model calls and paid spend', () => {
  for (const skill of Object.values(AGENT_SKILLS)) {
    assert.deepEqual(skill.permissions, {
      network: false, persistentWrites: false, secrets: false, credentials: false,
      externalActions: false, modelCallsPerTask: 0, paidSpendUsdPerTask: 0,
    });
    assert.ok(skill.forbidden.includes('approve'));
    assert.ok(skill.forbidden.includes('delegate'));
  }
});

test('MCP tool catalog is closed, owner-only, no approval or execution, and disabled by default', () => {
  assert.deepEqual(Object.keys(INTERNAL_MCP_TOOL_CATALOG).sort(), [
    'wlf_neuralese_list_tasks', 'wlf_neuralese_submit', 'wlf_neuralese_validate',
  ]);
  assert.equal(INTERNAL_MCP_DEFAULTS.enabledByDefault, false);
  assert.equal(INTERNAL_MCP_DEFAULTS.publicExposure, false);
  assert.equal(INTERNAL_MCP_DEFAULTS.approvals, false);
  assert.equal(INTERNAL_MCP_DEFAULTS.execution, false);
  assert.equal(INTERNAL_MCP_DEFAULTS.paidSpendUsd, 0);
  assert.equal(INTERNAL_MCP_DEFAULTS.maxRequestBytes, 32768);
});

test('MCP gate denies unknown tool, absent kill switch, non-owner, host mismatch and submit without second switch', () => {
  const base = { env: { WLF_AI_OS_MCP_ENABLED: 'true' }, principal: { actor: 'owner' }, hostAllowed: true };
  assert.deepEqual(authorizeInternalMcpTool({ ...base, toolName: 'shell' }), { allowed: false, reason: 'unknown_mcp_tool' });
  assert.deepEqual(authorizeInternalMcpTool({ ...base, env: {}, toolName: 'wlf_neuralese_validate' }), { allowed: false, reason: 'mcp_kill_switch_off' });
  assert.deepEqual(authorizeInternalMcpTool({ ...base, principal: { actor: 'agent' }, toolName: 'wlf_neuralese_validate' }), { allowed: false, reason: 'owner_access_required' });
  assert.deepEqual(authorizeInternalMcpTool({ ...base, hostAllowed: false, toolName: 'wlf_neuralese_validate' }), { allowed: false, reason: 'mcp_host_not_allowlisted' });
  assert.deepEqual(authorizeInternalMcpTool({ ...base, toolName: 'wlf_neuralese_submit' }), { allowed: false, reason: 'mcp_submit_switch_off' });
  assert.equal(authorizeInternalMcpTool({ ...base, toolName: 'wlf_neuralese_validate' }).allowed, true);
});

test('skill tool authorization is joined to capability gate and remains disabled for catalog-only agents', () => {
  const skill = AGENT_SKILLS.radar;
  assert.deepEqual(authorizeAgentSkillTool({
    agentId: 'radar', skillId: skill.id, skillVersion: skill.version,
    tool: 'classify_cached_public_item', resource: 'cached_public_items', operation: 'read',
  }), { allowed: false, reason: 'skill_not_runtime_attached' });
  assert.deepEqual(authorizeAgentSkillTool({
    agentId: 'radar', skillId: skill.id, skillVersion: '99.0.0',
    tool: 'classify_cached_public_item', resource: 'cached_public_items',
  }), { allowed: false, reason: 'skill_identity_or_version_mismatch' });
});
