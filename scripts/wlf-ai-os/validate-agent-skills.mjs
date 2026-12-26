import { validateAgentSkills } from '../../wlf-ai-os/skills/registry.mjs';
const result = validateAgentSkills();
if (!result.valid) { console.error('Agent skills INVALID:', result.errors.join(', ')); process.exitCode = 1; }
else console.log('Agent skills VALID: ' + result.agentCount + '/9 agents, ' + result.evalCount + ' synthetic evals, zero paid/model/network permissions; catalog only.');
