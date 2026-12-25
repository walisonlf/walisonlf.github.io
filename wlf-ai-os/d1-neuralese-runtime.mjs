import { inspectAuditSnapshot } from './audit-integrity.mjs';
import { readD1AuditSnapshot } from './d1-audit-reader.mjs';
import { interpretNeuraleseHistory } from './neuralese-runtime.mjs';

const NO_TASKS = Object.freeze([]);

function unavailable(snapshot, errors = snapshot.errors) {
  return Object.freeze({
    status: 'unavailable',
    valid: false,
    source: 'd1_read_only_snapshot',
    readOnly: true,
    executionStarted: false,
    taskCount: null,
    tasks: NO_TASKS,
    audit: null,
    runtime: null,
    totalRecords: snapshot.totalRecords ?? null,
    maxRecords: snapshot.maxRecords ?? null,
    errors: Object.freeze([...errors]),
  });
}

/**
 * Reconstructs Neuralese task states from a complete, integrity-verified
 * WLF-AUDIT snapshot. Reads only; never writes, approves, or executes tasks.
 *
 * Call only from a trusted server-side context after authenticating the caller.
 *
 * @param {object} db Cloudflare D1Database binding.
 * @param {{maxRecords?: number}} [options]
 */
export async function inspectD1NeuraleseRuntime(db, options = {}) {
  let snapshot;
  try {
    snapshot = await readD1AuditSnapshot(db, options);
  } catch {
    return unavailable({
      status: 'unavailable',
      totalRecords: null,
      maxRecords: options?.maxRecords ?? null,
      errors: ['audit_snapshot_read_failed'],
    });
  }

  if (snapshot.status !== 'complete') {
    return unavailable(snapshot);
  }

  const audit = inspectAuditSnapshot(snapshot.records, snapshot.head);
  if (!audit.valid) {
    return Object.freeze({
      status: audit.status === 'unavailable' ? 'unavailable' : 'invalid',
      valid: false,
      source: 'd1_read_only_snapshot',
      readOnly: true,
      executionStarted: false,
      taskCount: null,
      tasks: NO_TASKS,
      audit,
      runtime: null,
      totalRecords: snapshot.totalRecords,
      maxRecords: snapshot.maxRecords,
      errors: audit.errors,
    });
  }

  const runtime = interpretNeuraleseHistory(snapshot.records);
  if (!runtime.valid) {
    return Object.freeze({
      status: 'invalid',
      valid: false,
      source: 'd1_read_only_snapshot',
      readOnly: true,
      executionStarted: false,
      taskCount: null,
      tasks: NO_TASKS,
      audit,
      runtime,
      totalRecords: snapshot.totalRecords,
      maxRecords: snapshot.maxRecords,
      errors: runtime.errors,
    });
  }

  return Object.freeze({
    status: 'valid',
    valid: true,
    source: 'd1_read_only_snapshot',
    readOnly: true,
    executionStarted: false,
    taskCount: runtime.taskCount,
    tasks: runtime.tasks,
    audit,
    runtime,
    totalRecords: snapshot.totalRecords,
    maxRecords: snapshot.maxRecords,
    errors: Object.freeze([]),
  });
}
