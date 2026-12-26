const ROUTINES = Object.freeze([
  Object.freeze({
    id: 'routine.r0.skill-catalog-health', agentId: 'central',
    action: 'synthetic_skill_prepare', risk: 'R0', skillScenario: 'validate_internal_skill_catalog',
    fixtureId: 'routine-fixture-catalog-001',
  }),
  Object.freeze({
    id: 'routine.r1.audit-fixture-review', agentId: 'audit',
    action: 'synthetic_quality_review', risk: 'R1', skillScenario: 'review_synthetic_audit_fixture',
    fixtureId: 'routine-fixture-audit-001',
  }),
]);

/**
 * Deterministic internal scheduler. No timers, remote cron, queue or network:
 * an explicitly invoked tick runs only fixed synthetic fixtures.
 */
/** @param {any} options @returns {any} */
export function createInternalRoutineScheduler({
  env = {},
  executor,
  clock = () => Date.now(),
  audit = () => {},
  maxRunsPerTick = 2,
  maxRunsPerHour = 6,
  cooldownMs = 60_000,
} = {}) {
  if (!executor || typeof executor.run !== 'function' || typeof clock !== 'function'
    || typeof audit !== 'function' || !Number.isSafeInteger(maxRunsPerTick)
    || maxRunsPerTick < 1 || maxRunsPerTick > 2
    || !Number.isSafeInteger(maxRunsPerHour) || maxRunsPerHour < 1 || maxRunsPerHour > 12
    || !Number.isSafeInteger(cooldownMs) || cooldownMs < 10_000 || cooldownMs > 3_600_000) {
    throw new TypeError('invalid_internal_routine_scheduler');
  }
  const lastRun = new Map();
  const hourlyRuns = [];
  let tickSequence = 0;
  let paused = false;

  const enabled = () => env.WLF_AI_OS_ROUTINES_ENABLED === 'true'
    && env.WLF_AI_OS_ROUTINES_KILL_SWITCH !== 'true' && !paused;

  function emit(event, routineId, decision) {
    try { audit(Object.freeze({ event, routineId, decision, occurredAt: new Date(clock()).toISOString(), externalEffects: false })); } catch {}
  }

  return Object.freeze({
    inspect() {
      return Object.freeze({
        enabled: enabled(), paused, routineCount: ROUTINES.length,
        maxRunsPerTick, maxRunsPerHour, cooldownMs,
        recentRunsLastHour: hourlyRuns.filter((at) => at > clock() - 3_600_000).length,
        classes: Object.freeze(['R0','R1']),
        syntheticOnly: true, network: false, persistentWrites: false,
        publication: false, messaging: false, externalActions: false,
      });
    },
    pause() { paused = true; return Object.freeze({ paused: true }); },
    resume() {
      if (env.WLF_AI_OS_ROUTINES_ENABLED !== 'true' || env.WLF_AI_OS_ROUTINES_KILL_SWITCH === 'true') {
        return Object.freeze({ resumed: false, reason: 'environment_kill_switch_active' });
      }
      paused = false;
      return Object.freeze({ resumed: true });
    },
    async tick() {
      const now = clock();
      if (!enabled()) return Object.freeze({ state: 'PAUSED', reason: 'routine_scheduler_disabled', runCount: 0, runs: [] });
      for (let i = hourlyRuns.length - 1; i >= 0; i -= 1) if (hourlyRuns[i] <= now - 3_600_000) hourlyRuns.splice(i, 1);
      if (hourlyRuns.length >= maxRunsPerHour) {
        emit('ROUTINE.TICK.DENIED', 'scheduler', 'hourly_quota_exceeded');
        return Object.freeze({ state: 'THROTTLED', reason: 'hourly_quota_exceeded', runCount: 0, runs: [] });
      }
      const runs = [];
      for (const routine of ROUTINES.slice(0, maxRunsPerTick)) {
        if (!enabled()) break;
        const last = lastRun.get(routine.id) ?? 0;
        if (last && now - last < cooldownMs) {
          emit('ROUTINE.SKIPPED', routine.id, 'cooldown');
          continue;
        }
        if (hourlyRuns.length >= maxRunsPerHour) break;
        tickSequence += 1;
        const taskId = routine.id + ':' + now + ':' + tickSequence;
        const result = await executor.run({
          taskId,
          agentId: routine.agentId,
          action: routine.action,
          risk: routine.risk,
          fixture: {
            synthetic: true,
            fixtureId: routine.fixtureId,
            scenario: routine.skillScenario,
          },
        });
        lastRun.set(routine.id, now);
        hourlyRuns.push(now);
        runs.push(Object.freeze({ routineId: routine.id, risk: routine.risk, state: result.state, reason: result.reason ?? null, auditHash: result.auditHash ?? null }));
        emit('ROUTINE.RUN', routine.id, result.state);
      }
      return Object.freeze({
        state: enabled() ? 'COMPLETED' : 'INTERRUPTED',
        runCount: runs.length, runs: Object.freeze(runs),
        externalEffects: false, executionStarted: false,
      });
    },
  });
}

export const INTERNAL_ROUTINE_CATALOG = ROUTINES;
