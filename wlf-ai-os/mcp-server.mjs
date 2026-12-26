import {
  createMcpHandler,
  hostHeaderValidationResponse,
  McpServer,
  originValidationResponse,
} from '@modelcontextprotocol/server';
import * as z from 'zod/v4';

import { compileNeuralese, NEURALESE_VERSION } from './neuralese.mjs';
import { enqueueNeuraleseTask } from './neuralese-queue.mjs';
import { createD1QueueStorage } from './d1-queue-storage.mjs';
import { inspectD1NeuraleseRuntime } from './d1-neuralese-runtime.mjs';
import { inspectD1TaskMetadata } from './d1-task-metadata-reader.mjs';
import { authorizeInternalMcpTool, INTERNAL_MCP_DEFAULTS } from './mcp-tool-contract.mjs';

const SOURCE_MAX_BYTES = 16_384;
const TASK_LIST_MAX = 50;

function jsonText(value, isError = false) {
  return {
    content: [{ type: 'text', text: JSON.stringify(value) }],
    ...(isError ? { isError: true } : {}),
  };
}

function configuredHosts(value) {
  if (typeof value !== 'string') return [];
  return [...new Set(value.split(',')
    .map((host) => host.trim().toLowerCase())
    .filter((host) => host.length > 0 && host.length <= 253
      && /^[a-z0-9.-]+$/.test(host)
      && !host.startsWith('.') && !host.endsWith('.')))];
}

async function inspectTaskStore(db) {
  if (!db) return { valid: false, reason: 'database_not_provisioned' };

  let snapshot;
  try {
    snapshot = await inspectD1NeuraleseRuntime(db, { maxRecords: 10_000 });
  } catch {
    return { valid: false, reason: 'audit_snapshot_unavailable' };
  }
  if (!snapshot.valid) {
    return {
      valid: false,
      reason: snapshot.status === 'invalid' ? 'audit_or_runtime_invalid' : 'audit_snapshot_unavailable',
    };
  }

  const metadata = await inspectD1TaskMetadata(db, snapshot.runtime);
  if (!metadata.valid) {
    return { valid: false, reason: 'task_metadata_unavailable' };
  }
  return { valid: true, snapshot, metadata };
}

function createWlfMcpServer(env, principal) {
  const server = new McpServer({
    name: 'wlf-ai-os-neuralese',
    version: '1.0.0',
  });

  server.registerTool(
    'wlf_neuralese_validate',
    {
      title: 'Validar instrução NEURALESE/1',
      description: 'Valida sintaxe, ação, risco e política WLF-NX sem gravar dados ou executar tarefas.',
      inputSchema: z.object({
        source: z.string().min(1).max(SOURCE_MAX_BYTES)
          .describe('Instrução declarativa completa no formato NEURALESE/1.'),
      }).strict(),
      annotations: {
        readOnlyHint: true,
        idempotentHint: true,
        destructiveHint: false,
        openWorldHint: false,
      },
    },
    async ({ source }) => {
      const permission = authorizeInternalMcpTool({ toolName: 'wlf_neuralese_submit', env, principal, hostAllowed: true });
      if (!permission.allowed) return jsonText({ state: 'BLOCKED', reason: permission.reason, executionStarted: false }, true);
      const compiled = compileNeuralese(source);
      const result = {
        languageVersion: NEURALESE_VERSION,
        valid: compiled.valid,
        action: compiled.ast?.action ?? null,
        risk: compiled.plan?.risk ?? null,
        state: compiled.plan?.state ?? 'BLOCKED',
        requiresApproval: compiled.plan?.requiresApproval ?? false,
        errors: compiled.errors,
        executionStarted: false,
      };
      return jsonText(result, !compiled.valid);
    },
  );

  server.registerTool(
    'wlf_neuralese_submit',
    {
      title: 'Enviar tarefa para a fila WLF-NX',
      description: 'Valida e persiste uma instrução NEURALESE/1 na fila D1. Risco elevado fica aguardando aprovação humana. Esta ferramenta nunca aprova nem executa tarefas ou ações externas.',
      inputSchema: z.object({
        source: z.string().min(1).max(SOURCE_MAX_BYTES)
          .describe('Instrução NEURALESE/1 completa, incluindo chave idempotente e evidências exigidas pela política.'),
      }).strict(),
      annotations: {
        readOnlyHint: false,
        idempotentHint: true,
        destructiveHint: false,
        openWorldHint: false,
      },
    },
    async ({ source }) => {
      const compiled = compileNeuralese(source);
      if (!compiled.valid) {
        return jsonText({
          state: 'BLOCKED',
          reason: 'invalid_neuralese_or_policy',
          languageVersion: NEURALESE_VERSION,
          errors: compiled.errors,
          executionStarted: false,
        }, true);
      }

      const store = await inspectTaskStore(env?.DB);
      if (!store.valid) {
        return jsonText({
          state: 'UNAVAILABLE',
          reason: store.reason,
          readOnly: true,
          executionStarted: false,
        }, true);
      }

      let result;
      try {
        result = await enqueueNeuraleseTask(source, createD1QueueStorage(env.DB));
      } catch {
        return jsonText({
          state: 'UNAVAILABLE',
          reason: 'queue_storage_unavailable',
          readOnly: true,
          executionStarted: false,
        }, true);
      }

      return jsonText({
        ...result,
        languageVersion: NEURALESE_VERSION,
        readOnly: false,
        executionStarted: false,
        approvalChannel: result.state === 'WAITING_APPROVAL' ? 'private_wlf_dashboard' : null,
      }, result.state === 'BLOCKED');
    },
  );

  server.registerTool(
    'wlf_neuralese_list_tasks',
    {
      title: 'Consultar tarefas WLF-NX',
      description: 'Lista até 50 tarefas recentes cujos estados coincidem com a trilha WLF-AUDIT validada. Somente leitura; não expõe payloads, evidências completas, chaves idempotentes ou dados de clientes.',
      inputSchema: z.object({
        limit: z.number().int().min(1).max(TASK_LIST_MAX).optional()
          .describe('Quantidade máxima de tarefas recentes (padrão 20, máximo 50).'),
      }).strict(),
      annotations: {
        readOnlyHint: true,
        idempotentHint: true,
        destructiveHint: false,
        openWorldHint: false,
      },
    },
    async ({ limit }) => {
      const store = await inspectTaskStore(env?.DB);
      if (!store.valid) {
        return jsonText({
          status: 'unavailable',
          reason: store.reason,
          readOnly: true,
          tasks: [],
        }, true);
      }

      const requestedLimit = limit ?? 20;
      const allTasks = store.metadata.tasks;
      const tasks = allTasks.slice(-requestedLimit).map((task) => ({
        taskId: task.taskId,
        action: task.action,
        risk: task.risk,
        state: task.state,
        approvalStatus: task.approvalStatus,
        requiresApproval: task.requiresApproval,
        executionStatus: task.execution.status,
        executionObserved: task.executionObserved,
        reviewRequired: task.reviewRequired,
        lastEvent: task.lastEvent,
        lastEventAt: task.lastEventAt,
        eventCount: task.eventCount,
        createdAt: task.createdAt,
        expiresAt: task.expiresAt,
      }));

      return jsonText({
        status: 'valid',
        readOnly: true,
        executionStarted: false,
        taskCount: allTasks.length,
        returnedCount: tasks.length,
        truncated: tasks.length < allTasks.length,
        audit: {
          valid: true,
          totalRecords: store.snapshot.totalRecords,
          headHashMatches: store.snapshot.audit.headHashMatches,
        },
        tasks,
      });
    },
  );

  return server;
}

/**
 * Handles the owner's MCP endpoint. The caller must authenticate through
 * Cloudflare Access before this function is called.
 *
 * WLF_AI_OS_MCP_ALLOWED_HOSTS is a comma-separated hostname allowlist.
 * The endpoint deliberately stays unavailable until that allowlist is set.
 */
export async function handleWlfMcpRequest(request, env, principal) {
  // Defence in depth: require the owner principal resolved by the Worker
  // after Cloudflare Access verification; do not trust request headers here.
  if (principal?.actor !== 'owner') {
    return new Response(JSON.stringify({ error: 'owner_access_required' }), {
      status: 401,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store' },
    });
  }
  if (request.method !== 'POST') {
    return new Response('Method Not Allowed', {
      status: 405,
      headers: { allow: 'POST', 'cache-control': 'private, no-store' },
    });
  }

  const hosts = configuredHosts(env?.WLF_AI_OS_MCP_ALLOWED_HOSTS);
  if (hosts.length === 0) {
    return new Response(JSON.stringify({
      error: 'mcp_host_allowlist_not_configured',
    }), {
      status: 503,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'private, no-store',
      },
    });
  }

  const rejected = hostHeaderValidationResponse(request, hosts)
    ?? originValidationResponse(request, hosts);
  if (rejected) return rejected;

  const gate = authorizeInternalMcpTool({
    toolName: 'wlf_neuralese_validate', env, principal, hostAllowed: true,
  });
  if (!gate.allowed) {
    return new Response(JSON.stringify({ error: gate.reason }), {
      status: 503,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store' },
    });
  }

  const declaredLength = request.headers.get('content-length');
  if (declaredLength !== null && (!/^\\d+$/.test(declaredLength) || Number(declaredLength) > INTERNAL_MCP_DEFAULTS.maxRequestBytes)) {
    return new Response(JSON.stringify({ error: 'mcp_request_too_large' }), {
      status: 413,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store' },
    });
  }
  const reader = request.body?.getReader();
  const chunks = [];
  let totalBytes = 0;
  if (reader) {
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.byteLength;
        if (totalBytes > INTERNAL_MCP_DEFAULTS.maxRequestBytes) {
          try { await reader.cancel(); } catch {}
          return new Response(JSON.stringify({ error: 'mcp_request_too_large' }), {
            status: 413,
            headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store' },
          });
        }
        chunks.push(value);
      }
    } catch {
      return new Response(JSON.stringify({ error: 'invalid_mcp_request_body' }), {
        status: 400,
        headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store' },
      });
    } finally {
      try { reader.releaseLock(); } catch {}
    }
  }
  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
  const boundedRequest = new Request(request.url, { method: 'POST', headers: request.headers, body });
  const handler = createMcpHandler(() => createWlfMcpServer(env, principal));
  return handler.fetch(boundedRequest);
}
