/**
 * Per-route CORS helpers for the Apply-Agent / browser-extension API routes.
 *
 * These helpers are thin wrappers over the single centralized policy in
 * lib/security/corsPolicy.ts. They intentionally keep their original exported
 * names/signatures so existing routes keep working, but the origin decision now
 * comes from the shared policy (exact ALLOWED_ORIGINS matching, explicit
 * extension configuration, no wildcard, no localhost fallback in production).
 */

import { buildCorsHeaders, isOriginAllowed } from '@/lib/security/corsPolicy';

/**
 * @deprecated Use `isOriginAllowed` from '@/lib/security/corsPolicy' directly.
 * Retained for backwards compatibility; it now enforces the full centralized
 * policy rather than allowing every extension/localhost origin.
 */
export function isAllowedExtensionOrigin(origin: string | null): boolean {
  return isOriginAllowed(origin);
}

export function corsHeaders(req: Request): Record<string, string> {
  return buildCorsHeaders(req.headers.get('origin'));
}

export function jsonWithCors(req: Request, body: unknown, status = 200) {
  return Response.json(body, { status, headers: corsHeaders(req) });
}

export function optionsOk(req: Request) {
  return new Response(null, { status: 204, headers: corsHeaders(req) });
}
