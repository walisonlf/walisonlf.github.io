import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectPreviewD1 } from '../wlf-ai-os/preview-d1-diagnostics.mjs';
const MIGRATIONS=["0001_wlf_ai_os_queue","0002_wlf_ai_os_approvals","0003_wlf_ai_task_metadata_immutable","0004_wlf_ai_os_task_lifecycle_guard","0005_wlf_ai_os_execution_leases","0006_wlf_ai_lease_queue_audit_integration","0007_wlf_ai_os_owner_recovery_controlled_requeue","0008_wlf_ai_os_owner_effect_reconciliation","0009_wlf_ai_os_independent_effect_review","0010_wlf_ai_os_provider_trust_registry","0011_wlf_ai_os_cross_isolate_trust_guards","0012_wlf_ai_os_human_authorization_ledger","0013_wlf_ai_os_owner_authorization_receipts","0014_wlf_ai_os_owner_authorization_revocations","0015_wlf_ai_os_registry_mutation_idempotency","0016_wlf_ai_os_owner_principal_attestations","0017_wlf_ai_os_durable_executor_reservations","0018_wlf_ai_os_executor_approval_events","0019_wlf_ai_os_internal_routine_ledger","0020_wlf_ai_os_owner_goals_learning","0021_wlf_ai_os_goal_evidence_source_enum","0022_wlf_ai_os_agent_cycle_ledger","0023_wlf_ai_os_model_usage_budget"];
function fakeDb({migrations=MIGRATIONS,tableCount=9,probe=1,fail=false}={}) {
 return { prepare(sql: string) { return { bind(){return this;},
  async first(){if(fail)throw Error('private database error');if(sql.includes('SELECT 1'))return {ok:probe};if(sql.includes('sqlite_master'))return {count:tableCount};return null;},
  async all(){if(fail)throw Error('private database error');return {success:true,results:migrations.map(name=>({name}))};} }; } };
}
const valid=async()=>({valid:true,status:'valid',taskCount:0,audit:{valid:true,recordCount:0}});
test('no binding fails closed',async()=>{const r=await inspectPreviewD1(undefined);assert.equal(r.state,'not_bound');assert.equal(r.remoteWrites,false);});
test('all 23 migrations, required tables and audit are verified read-only',async()=>{const r=await inspectPreviewD1(fakeDb(),{inspectRuntime:valid});assert.equal(r.state,'connected_audited');assert.equal(r.migrationCount,23);assert.equal(r.auditValid,true);assert.equal(r.executionStarted,false);});
test('pending migration is reported exactly',async()=>{const r=await inspectPreviewD1(fakeDb({migrations:MIGRATIONS.slice(0,22)}),{inspectRuntime:valid});assert.equal(r.state,'migrations_incomplete');assert.deepEqual(r.missingMigrations,[MIGRATIONS[22]+'.sql']);});
test('missing executor tables fail closed',async()=>{const r=await inspectPreviewD1(fakeDb({tableCount:2}),{inspectRuntime:valid});assert.equal(r.state,'executor_schema_incomplete');});
test('invalid audit fails closed',async()=>{const r=await inspectPreviewD1(fakeDb(),{inspectRuntime:async()=>({valid:false,status:'invalid',errors:['synthetic_mismatch']})});assert.equal(r.state,'audit_invalid');});
test('failed database probe does not claim connectivity',async()=>{const r=await inspectPreviewD1(fakeDb({probe:0}),{inspectRuntime:valid});assert.equal(r.state,'probe_failed');});
test('database errors are not leaked',async()=>{const r=await inspectPreviewD1(fakeDb({fail:true}));assert.equal(r.state,'probe_or_schema_query_failed');assert.equal(JSON.stringify(r).includes('private database error'),false);});
