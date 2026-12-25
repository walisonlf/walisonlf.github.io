import { resolveOwnerPrincipal } from './auth.mjs';
import { ADMIN_UI } from './ui.mjs';
import { AGENT_REGISTRY } from './policy.mjs';
import { inspectAgentGovernance } from './agent-diagnostics.mjs';
import { inspectSystemHealth } from './system-health.mjs';

const SECURITY_HEADERS = Object.freeze({
  'Cache-Control': 'private, no-store, max-age=0',
  'Content-Security-Policy': [
    "default-src 'self'",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    "connect-src 'self'",
  ].join('; '),
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
});

function secureResponse(body, status, contentType) {
  const headers = new Headers(SECURITY_HEADERS);
  if (contentType) headers.set('Content-Type', contentType);
  return new Response(body, { status, headers });
}

function jsonResponse(body, status = 200) {
  return secureResponse(JSON.stringify(body), status, 'application/json; charset=utf-8');
}

function unauthorized() {
  return jsonResponse({
    error: 'owner_access_required',
    message: 'Acesso administrativo não autorizado.',
  }, 401);
}

/**
 * Every request is authenticated before any UI or API response is returned.
 * Do not configure Workers Static Assets here: Cloudflare's internal asset
 * router does not pass ctx.access to the user Worker.
 */
export default {
  async fetch(request, env, ctx) {
    const principal = await resolveOwnerPrincipal(ctx?.access, env?.WLF_OWNER_EMAIL);
    if (!principal) return unauthorized();

    const url = new URL(request.url);
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return jsonResponse({ error: 'method_not_allowed' }, 405);
    }

    if (url.pathname === '/api/session') {
      return jsonResponse({
        app: 'WLF AI OS',
        authenticated: true,
        actor: principal.actor,
        capabilities: ['dashboard.read'],
      });
    }

    if (url.pathname === '/api/agents') {
      return jsonResponse({
        agents: AGENT_REGISTRY.map((agent) => ({
          id: agent.id,
          name: agent.name,
          purpose: agent.purpose,
          mayApprove: agent.mayApprove,
          status: 'registered_not_observed',
        })),
        diagnostics: inspectAgentGovernance(),
      });
    }

    if (url.pathname === '/api/health') {
      return jsonResponse({
        status: 'shell_ready',
        integrations: {
          queue: 'not_connected',
          database: 'not_provisioned',
          radar: 'read_only_not_connected',
          model: 'not_enabled',
        },
        agents: {
          registered: AGENT_REGISTRY.length,
          executing: false,
          executionState: 'not_observed',
          executionObserved: false,
          canApprove: AGENT_REGISTRY.some((agent) => agent.mayApprove),
        },
        externalActionsEnabled: false,
        diagnostics: inspectSystemHealth({ workerRequestObserved: true }),
      });
    }

    if (url.pathname.startsWith('/api/')) {
      return jsonResponse({ error: 'not_found' }, 404);
    }

    const asset = ADMIN_UI[url.pathname];
    if (!asset) return secureResponse('Not Found', 404, 'text/plain; charset=utf-8');
    return secureResponse(request.method === 'HEAD' ? null : asset.body, 200, asset.type);
  },
};
