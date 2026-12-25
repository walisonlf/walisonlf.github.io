import { resolveOwnerPrincipal } from './auth.mjs';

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

function withSecurityHeaders(response) {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    headers.set(key, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function jsonResponse(body, status = 200) {
  return withSecurityHeaders(Response.json(body, { status }));
}

function unauthorized() {
  return jsonResponse({
    error: 'owner_access_required',
    message: 'Acesso administrativo não autorizado.',
  }, 401);
}

/**
 * Private WLF AI OS dashboard shell.
 *
 * Cloudflare Access must protect the entire Worker before it is attached to a
 * public hostname. This handler independently verifies the Access identity
 * and the owner allowlist before serving either API responses or static assets.
 *
 * No D1 binding, task execution, approval mutation, customer data, or external
 * side effect is enabled in this first shell.
 */
export default {
  async fetch(request, env, ctx) {
    const principal = await resolveOwnerPrincipal(ctx?.access, env?.WLF_OWNER_EMAIL);
    if (!principal) return unauthorized();

    const url = new URL(request.url);
    const isApiPath = url.pathname === '/api' || url.pathname.startsWith('/api/');

    if (isApiPath) {
      if (request.method !== 'GET') {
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

      if (url.pathname === '/api/health') {
        return jsonResponse({
          status: 'shell_ready',
          integrations: {
            queue: 'not_connected',
            database: 'not_provisioned',
            radar: 'read_only_not_connected',
            model: 'not_enabled',
          },
          externalActionsEnabled: false,
        });
      }

      return jsonResponse({ error: 'not_found' }, 404);
    }

    if (!['GET', 'HEAD'].includes(request.method)) {
      return jsonResponse({ error: 'method_not_allowed' }, 405);
    }

    if (!env?.ASSETS || typeof env.ASSETS.fetch !== 'function') {
      return jsonResponse({ error: 'admin_assets_unavailable' }, 503);
    }

    try {
      const response = await env.ASSETS.fetch(request);
      return withSecurityHeaders(response);
    } catch {
      return jsonResponse({ error: 'admin_assets_unavailable' }, 503);
    }
  },
};
