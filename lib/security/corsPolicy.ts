/**
 * Centralized server-only CORS origin policy (H4 remediation).
 *
 * Single source of truth for every CORS decision in the application:
 *   - proxy.ts (Next.js middleware for /api/extension, /api/agent, /api/auth)
 *   - lib/applyAgent/cors.ts (per-route helpers used by those API routes)
 *
 * Guarantees:
 *   - Exact origin matching only — no prefix, suffix or substring matches.
 *   - Production fails CLOSED: an unset/empty ALLOWED_ORIGINS means "no
 *     cross-origin caller is trusted". There is NO silent localhost fallback.
 *   - Local development origins are trusted only when NODE_ENV !== 'production'.
 *   - Localhost origins are rejected in production even if explicitly listed.
 *   - Wildcards (`*`) are never trusted and never emitted.
 *   - Browser-extension origins require explicit configuration (ALLOWED_EXTENSION_IDS).
 *   - Untrusted origins are never echoed back in Access-Control-Allow-Origin —
 *     the header is omitted entirely, so the browser blocks the response.
 *
 * This module is intentionally dependency-free and edge-runtime safe (only the
 * global `URL` and `process.env` are used). It reads the environment at call
 * time so tests can inject `env` without re-importing.
 */

/** Localhost defaults used ONLY when NODE_ENV is not 'production'. */
export const DEV_DEFAULT_ORIGINS = ['http://localhost:3000', 'http://127.0.0.1:3000'] as const;

const EXTENSION_SCHEMES = ['chrome-extension://', 'moz-extension://', 'safari-web-extension://'] as const;

/** Minimal shape of the environment this policy reads. */
export type CorsEnv = {
  NODE_ENV?: string;
  ALLOWED_ORIGINS?: string;
  ALLOWED_EXTENSION_IDS?: string;
};

export function isProduction(env: CorsEnv = process.env): boolean {
  return env.NODE_ENV === 'production';
}

/** Split a comma-separated list, trim, drop empties and reject wildcards. */
function parseCsv(raw: string | undefined | null): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((value) => value.trim())
    .filter((value) => value.length > 0 && value !== '*');
}

function normalize(origin: string): string {
  return origin.trim().replace(/\/+$/, '');
}

/** Exact, configured list of trusted web origins. Empty ⇒ nothing is trusted. */
export function getAllowedOrigins(env: CorsEnv = process.env): string[] {
  const configured = parseCsv(env.ALLOWED_ORIGINS).map(normalize);
  if (configured.length > 0) return configured;
  // Fail closed in production; fall back to localhost only in development.
  return isProduction(env) ? [] : [...DEV_DEFAULT_ORIGINS];
}

/** Exact, configured list of trusted browser-extension IDs. */
export function getAllowedExtensionIds(env: CorsEnv = process.env): string[] {
  return parseCsv(env.ALLOWED_EXTENSION_IDS);
}

export function isLocalhostOrigin(origin: string): boolean {
  try {
    const { hostname } = new URL(origin);
    return (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '::1' ||
      hostname === '[::1]'
    );
  } catch {
    return false;
  }
}

function extensionIdOf(origin: string): string | null {
  for (const scheme of EXTENSION_SCHEMES) {
    if (origin.startsWith(scheme)) return origin.slice(scheme.length);
  }
  return null;
}

/**
 * Core decision. Returns true only when `origin` is explicitly trusted under
 * the current environment. A missing/opaque origin is never trusted.
 */
export function isOriginAllowed(origin: string | null | undefined, env: CorsEnv = process.env): boolean {
  if (!origin) return false;
  // `Origin: null` comes from sandboxed iframes / opaque origins — never trust it.
  if (origin === 'null') return false;

  const candidate = normalize(origin);

  // Localhost is never trusted in production, even if listed in ALLOWED_ORIGINS.
  if (isProduction(env) && isLocalhostOrigin(candidate)) return false;

  // Exact match against ALLOWED_ORIGINS (also permits an explicitly listed
  // extension origin, e.g. ALLOWED_ORIGINS="chrome-extension://<id>").
  if (getAllowedOrigins(env).includes(candidate)) return true;

  // Browser-extension origins require explicit configuration.
  const extensionId = extensionIdOf(candidate);
  if (extensionId !== null) {
    const allowedIds = getAllowedExtensionIds(env);
    if (allowedIds.length > 0) return allowedIds.includes(extensionId);
    // No whitelist configured: allow in development only; reject in production.
    return !isProduction(env);
  }

  return false;
}

/**
 * The value to place in Access-Control-Allow-Origin, or `null` when the origin
 * is untrusted. `null` ⇒ the caller MUST omit the header so the browser blocks
 * the response rather than exposing an untrusted origin.
 */
export function resolveCorsOrigin(origin: string | null | undefined, env: CorsEnv = process.env): string | null {
  return isOriginAllowed(origin, env) ? normalize(origin as string) : null;
}

/**
 * CORS response headers for a request. When the origin is not trusted the
 * Access-Control-Allow-Origin / -Credentials headers are omitted entirely.
 */
export function buildCorsHeaders(origin: string | null | undefined, env: CorsEnv = process.env): Record<string, string> {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };

  const allowOrigin = resolveCorsOrigin(origin, env);
  if (allowOrigin) {
    headers['Access-Control-Allow-Origin'] = allowOrigin;
    headers['Access-Control-Allow-Credentials'] = 'true';
  }

  return headers;
}
