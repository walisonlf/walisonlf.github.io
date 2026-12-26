const TASKS_SQL = `
  SELECT
    task_id AS taskId,
    action,
    risk,
    state,
    requires_approval AS requiresApproval,
    approval_status AS approvalStatus,
    recovery_status AS recoveryStatus,
    payload_ref AS payloadRef,
    evidence_json AS evidenceJson,
    created_at AS createdAt,
    expires_at AS expiresAt
  FROM wlf_ai_tasks
  ORDER BY created_at ASC, task_id ASC
  LIMIT 10001
`;

const MAX_TASKS = 10_000;
const TASK_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ACTION_PATTERN = /^[a-z][a-z0-9_]{1,63}$/;
const HASH_PATTERN = /^[a-f0-9]{64}$/i;
const RISKS = new Set(['R0', 'R1', 'R2', 'R3']);
const STATES = new Set(['READY', 'WAITING_APPROVAL', 'RUNNING', 'SUCCEEDED', 'FAILED', 'BLOCKED']);
const APPROVAL_STATES = new Set(['not_required', 'pending', 'approved', 'rejected']);
const RECOVERY_STATES = new Set(['NONE', 'RECOVERABLE_NO_EFFECTS', 'REVIEW_REQUIRED']);
const EVIDENCE_TYPES = new Set(['url', 'record', 'artifact']);

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validDate(value) {
  return typeof value === 'string'
    && value.length <= 64
    && Number.isFinite(Date.parse(value));
}

function unavailable(error) {
  return Object.freeze({
    status: 'unavailable',
    valid: false,
    readOnly: true,
    tasks: Object.freeze([]),
    errors: Object.freeze([error]),
  });
}

function parseEvidence(value) {
  if (typeof value !== 'string' || value.length > 32_768) return null;
  let parsed;
  try { parsed = JSON.parse(value); } catch { return null; }
  if (!Array.isArray(parsed) || parsed.length > 100) return null;

  const evidence = [];
  for (const item of parsed) {
    if (!isRecord(item)
      || !EVIDENCE_TYPES.has(item.type)
      || typeof item.ref !== 'string'
      || item.ref.length < 1
      || item.ref.length > 2_048
      || /[\u0000-\u001f\u007f]/.test(item.ref)
      || !validDate(item.observedAt)
      || (item.sha256 !== undefined && item.sha256 !== null
        && (typeof item.sha256 !== 'string' || !HASH_PATTERN.test(item.sha256)))) {
      return null;
    }

    let reference = item.ref;
    let host = null;
    if (item.type === 'url') {
      let url;
      try { url = new URL(item.ref); } catch { return null; }
      if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) return null;
      host = url.host;
      reference = url.origin + url.pathname;
    } else if (!/^wlf:\/\/[a-z0-9._~/-]{1,240}$/i.test(item.ref)) {
      return null;
    }

    evidence.push(Object.freeze({
      type: item.type,
      reference,
      host,
      observedAt: item.observedAt,
      sha256: item.sha256 ?? null,
    }));
  }
  return Object.freeze(evidence);
}

/**
 * Joins verified event-derived task states to their D1 metadata for the
 * authenticated owner dashboard. Metadata is returned only when task IDs,
 * state and approval status match the audited projection exactly.
 *
 * Query strings and fragments are removed from HTTPS evidence URLs before
 * they leave the server. Raw prompts and idempotency keys are never returned.
 *
 * @param {object} db Cloudflare D1Database binding.
 * @param {{valid: boolean, taskCount: number, tasks: readonly object[]}} runtime
 */
export async function inspectD1TaskMetadata(db, runtime) {
  if (!isRecord(db) || typeof db.prepare !== 'function') {
    return unavailable('task_metadata_storage_unavailable');
  }
  if (!isRecord(runtime) || runtime.valid !== true
    || !Array.isArray(runtime.tasks) || runtime.taskCount !== runtime.tasks.length) {
    return unavailable('task_metadata_runtime_snapshot_invalid');
  }

  let result;
  try {
    result = await db.prepare(TASKS_SQL).all();
  } catch {
    return unavailable('task_metadata_storage_unavailable');
  }
  if (!isRecord(result) || result.success !== true || !Array.isArray(result.results)) {
    return unavailable('task_metadata_storage_unavailable');
  }
  if (result.results.length > MAX_TASKS || result.results.length !== runtime.taskCount) {
    return unavailable('task_metadata_snapshot_mismatch');
  }

  const runtimeById = new Map(runtime.tasks.map((task) => [task.taskId, task]));
  if (runtimeById.size !== runtime.tasks.length) {
    return unavailable('task_metadata_runtime_duplicate_id');
  }

  const metadataById = new Map();
  for (const row of result.results) {
    if (!isRecord(row)
      || typeof row.taskId !== 'string' || !TASK_ID_PATTERN.test(row.taskId)
      || typeof row.action !== 'string' || !ACTION_PATTERN.test(row.action)
      || typeof row.risk !== 'string' || !RISKS.has(row.risk)
      || typeof row.state !== 'string' || !STATES.has(row.state)
      || typeof row.approvalStatus !== 'string' || !APPROVAL_STATES.has(row.approvalStatus)
      || ![0, 1, true, false].includes(row.requiresApproval)
      || typeof row.payloadRef !== 'string'
      || row.payloadRef.length < 7 || row.payloadRef.length > 248
      || !row.payloadRef.startsWith('wlf://')
      || !validDate(row.createdAt) || !validDate(row.expiresAt)
      || metadataById.has(row.taskId)) {
      return unavailable('task_metadata_shape_invalid');
    }

    const requiresApproval = row.requiresApproval === true || row.requiresApproval === 1;
    if ((!requiresApproval && row.approvalStatus !== 'not_required')
      || (requiresApproval && !['pending', 'approved', 'rejected'].includes(row.approvalStatus))) {
      return unavailable('task_metadata_approval_state_invalid');
    }

    const evidence = parseEvidence(row.evidenceJson);
    if (!evidence) return unavailable('task_evidence_invalid');

    const projected = runtimeById.get(row.taskId);
    if (!projected || projected.state !== row.state
      || projected.approvalStatus !== row.approvalStatus
      || (projected.recoveryStatus ?? 'NONE') !== row.recoveryStatus) {
      return unavailable('task_metadata_projection_mismatch');
    }

    metadataById.set(row.taskId, Object.freeze({
      taskId: row.taskId,
      action: row.action,
      risk: row.risk,
      requiresApproval,
      approvalStatus: row.approvalStatus,
      recoveryStatus: row.recoveryStatus,
      payloadRef: row.payloadRef,
      evidence,
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
    }));
  }

  const tasks = Object.freeze(runtime.tasks.map((task) => {
    const metadata = metadataById.get(task.taskId);
    return Object.freeze({ ...task, ...metadata });
  }));

  return Object.freeze({
    status: 'valid',
    valid: true,
    readOnly: true,
    taskCount: tasks.length,
    tasks,
    errors: Object.freeze([]),
  });
}
