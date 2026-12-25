import { createD1ApprovalStorage } from '../../wlf-ai-os/d1-approval-storage.mjs';
import { createD1QueueStorage } from '../../wlf-ai-os/d1-queue-storage.mjs';
import { enqueueTask } from '../../wlf-ai-os/queue.mjs';
import { inspectD1AuditSnapshot } from '../../wlf-ai-os/d1-audit-reader.mjs';
import { inspectD1NeuraleseRuntime } from '../../wlf-ai-os/d1-neuralese-runtime.mjs';
import { enqueueNeuraleseTask } from '../../wlf-ai-os/neuralese-queue.mjs';
import { handleWlfMcpRequest } from '../../wlf-ai-os/mcp-server.mjs';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function parseTaskId(url) {
  return url.searchParams.get('taskId') ?? '';
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'POST' && url.pathname === '/__test/mcp') {
      return handleWlfMcpRequest(request, env, { actor: 'owner' });
    }

    if (request.method === 'GET' && url.pathname === '/__test/health') {
      return json({ status: 'ready', database: Boolean(env.DB) });
    }

    if (request.method === 'POST' && url.pathname === '/__test/neuralese-queue') {
      const contentType = request.headers.get('content-type')?.split(';')[0]?.trim();
      if (contentType !== 'text/plain') return json({ error: 'text_plain_required' }, 415);
      let source;
      try { source = await request.text(); } catch { return json({ error: 'invalid_neuralese_source' }, 400); }
      const result = await enqueueNeuraleseTask(source, createD1QueueStorage(env.DB));
      return json(result, result.state === 'BLOCKED' ? 400 : 201);
    }

    if (request.method === 'POST' && url.pathname === '/__test/queue') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'invalid_json' }, 400); }
      const result = await enqueueTask({
        action: 'publish_content',
        idempotencyKey: body.idempotencyKey,
        payloadRef: 'wlf://test/payload',
        evidence: [{
          type: 'url',
          ref: 'https://example.test/source',
          observedAt: new Date().toISOString(),
        }],
      }, createD1QueueStorage(env.DB));
      return json(result, result.state === 'BLOCKED' ? 400 : 201);
    }

    if (request.method === 'POST' && url.pathname === '/__test/approve-owner') {
      const result = await createD1ApprovalStorage(env.DB).decideTask(
        { taskId: parseTaskId(url), decision: 'approve' },
        { getIdentity: async () => ({ email: env.WLF_TEST_OWNER_EMAIL }) },
        { ownerEmail: env.WLF_TEST_OWNER_EMAIL },
      );
      return json(result);
    }

    if (request.method === 'POST' && url.pathname === '/__test/reject-owner') {
      const result = await createD1ApprovalStorage(env.DB).decideTask(
        { taskId: parseTaskId(url), decision: 'reject' },
        { getIdentity: async () => ({ email: env.WLF_TEST_OWNER_EMAIL }) },
        { ownerEmail: env.WLF_TEST_OWNER_EMAIL },
      );
      return json(result);
    }

    if (request.method === 'POST' && url.pathname === '/__test/approve-non-owner') {
      const result = await createD1ApprovalStorage(env.DB).decideTask(
        { taskId: parseTaskId(url), decision: 'approve' },
        { getIdentity: async () => ({ email: 'agent@example.test' }) },
        { ownerEmail: env.WLF_TEST_OWNER_EMAIL },
      );
      return json(result);
    }

    if (request.method === 'GET' && url.pathname === '/__test/audit-snapshot') {
      const rawLimit = url.searchParams.get('maxRecords');
      const options = rawLimit === null ? {} : { maxRecords: Number(rawLimit) };
      return json(await inspectD1AuditSnapshot(env.DB, options));
    }

    if (request.method === 'GET' && url.pathname === '/__test/neuralese-runtime') {
      const rawLimit = url.searchParams.get('maxRecords');
      const options = rawLimit === null ? {} : { maxRecords: Number(rawLimit) };
      return json(await inspectD1NeuraleseRuntime(env.DB, options));
    }

    if (request.method === 'GET' && url.pathname === '/__test/task-metadata-immutability') {
      const taskId = parseTaskId(url);
      const current = await env.DB.prepare(
        'SELECT action FROM wlf_ai_tasks WHERE task_id = ?',
      ).bind(taskId).first();
      if (!current) return json({ error: 'task_not_found' }, 404);

      let updateBlocked = false;
      try {
        const result = await env.DB.prepare(
          'UPDATE wlf_ai_tasks SET action = ? WHERE task_id = ?',
        ).bind('send_customer_message', taskId).run();
        updateBlocked = result?.success === false || result?.meta?.changes === 0;
      } catch (error) {
        updateBlocked = String(error?.message ?? '').includes('wlf_ai_task_metadata_is_immutable');
      }
      if (!updateBlocked) {
        await env.DB.prepare(
          'UPDATE wlf_ai_tasks SET action = ? WHERE task_id = ?',
        ).bind(current.action, taskId).run();
      }

      let deleteBlocked = false;
      try {
        const result = await env.DB.prepare(
          'DELETE FROM wlf_ai_tasks WHERE task_id = ?',
        ).bind(taskId).run();
        deleteBlocked = result?.success === false || result?.meta?.changes === 0;
      } catch (error) {
        deleteBlocked = String(error?.message ?? '').includes('wlf_ai_task_is_immutable');
      }
      return json({ updateBlocked, deleteBlocked });
    }

    if (request.method === 'GET' && url.pathname === '/__test/state') {
      const [tasks, approvals, audit, head] = await Promise.all([
        env.DB.prepare('SELECT task_id, state, approval_status FROM wlf_ai_tasks ORDER BY created_at').all(),
        env.DB.prepare('SELECT task_id, decision, actor FROM wlf_ai_approvals ORDER BY occurred_at').all(),
        env.DB.prepare(`
          SELECT
            protocol,
            event_id,
            task_id,
            event,
            actor,
            decision,
            reason_code,
            occurred_at,
            previous_hash,
            record_hash
          FROM wlf_ai_audit_events
          ORDER BY rowid
        `).all(),
        env.DB.prepare('SELECT head_hash, version FROM wlf_ai_audit_chain_head WHERE singleton = 1').first(),
      ]);
      return json({
        tasks: tasks.results ?? [],
        approvals: approvals.results ?? [],
        audit: audit.results ?? [],
        head,
      });
    }

    return json({ error: 'not_found' }, 404);
  },
};
