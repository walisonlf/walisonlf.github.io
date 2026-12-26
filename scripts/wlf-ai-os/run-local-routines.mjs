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
const audit = await executor.verifyAudit();
const expectedRoutineIds = ['routine.r0.skill-catalog-health', 'routine.r1.audit-fixture-review'];
const safeRun = result.state === 'COMPLETED'
  && result.runCount === expectedRoutineIds.length
  && expectedRoutineIds.every((id) => result.runs.some((run) => run.routineId === id && run.state === 'SIMULATED'))
  && result.runs.every((run) => run.risk === 'R0' || run.risk === 'R1')
  && result.externalEffects === false
  && result.executionStarted === false
  && audit.valid === true
  && audit.records >= expectedRoutineIds.length * 2;
const report = {
  mode: 'local_synthetic_only',
  result,
  runtime: executor.inspect(),
  audit,
  remotePersistence: false,
  network: false,
  externalEffects: false,
  modelCalls: 0,
  paidSpendUsd: 0,
  validation: { passed: safeRun, expectedRoutineIds, actualRunCount: result.runCount },
};
process.stdout.write(JSON.stringify(report, null, 2) + '\n');
if (!safeRun) process.exitCode = 1;
