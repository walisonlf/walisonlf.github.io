import { inspectD1NeuraleseRuntime } from './d1-neuralese-runtime.mjs';
const REQUIRED_MIGRATIONS = Object.freeze(["0001_wlf_ai_os_queue.sql","0002_wlf_ai_os_approvals.sql","0003_wlf_ai_task_metadata_immutable.sql","0004_wlf_ai_os_task_lifecycle_guard.sql","0005_wlf_ai_os_execution_leases.sql","0006_wlf_ai_lease_queue_audit_integration.sql","0007_wlf_ai_os_owner_recovery_controlled_requeue.sql","0008_wlf_ai_os_owner_effect_reconciliation.sql","0009_wlf_ai_os_independent_effect_review.sql","0010_wlf_ai_os_provider_trust_registry.sql","0011_wlf_ai_os_cross_isolate_trust_guards.sql","0012_wlf_ai_os_human_authorization_ledger.sql","0013_wlf_ai_os_owner_authorization_receipts.sql","0014_wlf_ai_os_owner_authorization_revocations.sql","0015_wlf_ai_os_registry_mutation_idempotency.sql","0016_wlf_ai_os_owner_principal_attestations.sql","0017_wlf_ai_os_durable_executor_reservations.sql","0018_wlf_ai_os_executor_approval_events.sql","0019_wlf_ai_os_internal_routine_ledger.sql","0020_wlf_ai_os_owner_goals_learning.sql","0021_wlf_ai_os_goal_evidence_source_enum.sql","0022_wlf_ai_os_agent_cycle_ledger.sql","0023_wlf_ai_os_model_usage_budget.sql"]);
const REQUIRED_TABLES = Object.freeze(['wlf_ai_executor_approval_nonces','wlf_ai_executor_reservations','wlf_ai_executor_approval_events','wlf_ai_routine_lock','wlf_ai_routine_runs','wlf_ai_goal_measurements','wlf_ai_learning_proposals','wlf_ai_governance_audit','wlf_ai_model_usage_daily']);
function unavailable(state, extra = {}) {
  return Object.freeze({ state, source:'current_worker_d1_binding', readOnly:true, executionStarted:false,
    remoteWrites:false, migrationCount:null, requiredMigrationCount:REQUIRED_MIGRATIONS.length,
    missingMigrations:Object.freeze([...REQUIRED_MIGRATIONS]), auditValid:false, ...extra });
}
/**
 * Read-only preview probe: never writes, applies migrations, claims tasks or consumes approval.
 * @param {any} db
 * @param {{inspectRuntime?: (db: any, options?: any) => Promise<any>}} [options]
 */
export async function inspectPreviewD1(db, { inspectRuntime = inspectD1NeuraleseRuntime } = {}) {
  if (!db || typeof db.prepare !== 'function') return unavailable('not_bound');
  try {
    const probe = await db.prepare('SELECT 1 AS ok').first();
    if (Number(probe?.ok) !== 1) return unavailable('probe_failed');
    const ledger = await db.prepare('SELECT name FROM d1_migrations ORDER BY name').all();
    if (!ledger?.success || !Array.isArray(ledger.results)) return unavailable('migration_ledger_unavailable');
    const migrationKey = (name) => name.endsWith('.sql') ? name.slice(0, -4) : name;
    const applied = new Set(ledger.results.map((row) => row?.name).filter((name) => typeof name === 'string').map(migrationKey));
    const missing = REQUIRED_MIGRATIONS.filter((name) => !applied.has(migrationKey(name)));
    if (missing.length) return unavailable('migrations_incomplete', { migrationCount:applied.size, missingMigrations:Object.freeze(missing) });
    const schema = await db.prepare("SELECT COUNT(*) AS count FROM sqlite_master WHERE type='table' AND name IN (?,?,?,?,?,?,?,?,?)")
      .bind(...REQUIRED_TABLES).first();
    if (Number(schema?.count) !== REQUIRED_TABLES.length) return unavailable('executor_schema_incomplete', {
      migrationCount:applied.size, missingMigrations:Object.freeze([]),
    });
    const runtime = await inspectRuntime(db, { maxRecords:10_000 });
    if (runtime?.valid !== true || runtime?.audit?.valid !== true) return unavailable(
      runtime?.status === 'invalid' ? 'audit_invalid' : 'audit_unavailable',
      { migrationCount:applied.size, missingMigrations:Object.freeze([]),
        auditErrors:Object.freeze(Array.isArray(runtime?.errors) ? runtime.errors.slice(0,20) : []) });
    return Object.freeze({ state:'connected_audited', source:'current_worker_d1_binding',
      readOnly:true, executionStarted:false, remoteWrites:false, migrationCount:applied.size,
      requiredMigrationCount:REQUIRED_MIGRATIONS.length, missingMigrations:Object.freeze([]),
      auditValid:true, auditRecordCount:runtime.audit.recordCount, taskCount:runtime.taskCount,
      checkedAt:new Date().toISOString() });
  } catch { return unavailable('probe_or_schema_query_failed'); }
}
