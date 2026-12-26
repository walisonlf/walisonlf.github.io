import { createSyntheticR0Executor } from '../../wlf-ai-os/synthetic-r0-executor.mjs';
import { createInternalRoutineScheduler } from '../../wlf-ai-os/internal-routines.mjs';

const env = {
  WLF_AI_OS_SKILLS_RUNTIME_ENABLED: process.env.WLF_AI_OS_SKILLS_RUNTIME_ENABLED ?? 'false',
  WLF_AI_OS_R0_EXECUTOR_ENABLED: process.env.WLF_AI_OS_R0_EXECUTOR_ENABLED ?? 'false',
  WLF_AI_OS_R0_EXECUTOR_KILL_SWITCH: process.env.WLF_AI_OS_R0_EXECUTOR_KILL_SWITCH ?? 'false',
  WLF_AI_OS_ROUTINES_ENABLED: process.env.WLF_AI_OS_ROUTINES_ENABLED ?? 'false',
  WLF_AI_OS_ROUTINES_KILL_SWITCH: process.env.WLF_AI_OS_ROUTINES_KILL_SWITCH ?? 'false',
};
const executor = createSyntheticR0Executor({ env });
const scheduler = createInternalRoutineScheduler({ env, executor });
const result = await scheduler.tick();
const report = {
  mode: 'local_synthetic_only',
  result,
  runtime: executor.inspect(),
  audit: await executor.verifyAudit(),
  remotePersistence: false,
  network: false,
  externalEffects: false,
  modelCalls: 0,
  paidSpendUsd: 0,
};
process.stdout.write(JSON.stringify(report, null, 2) + '\n');
if (result.state !== 'COMPLETED') process.exitCode = 2;
