import type { APIRoute } from 'astro';
import status from '../data/radar-status.json';

export const prerender = true;

/** Public, sanitized collector telemetry consumed by the authenticated admin Worker. */
export const GET: APIRoute = () => new Response(JSON.stringify(status), {
  status: 200,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, max-age=0',
    'X-Content-Type-Options': 'nosniff',
  },
});
