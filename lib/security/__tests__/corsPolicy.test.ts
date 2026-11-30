/**
 * CORS policy regression suite — H4 remediation.
 *
 * Run with:  npx tsx lib/security/__tests__/corsPolicy.test.ts
 *
 * Verifies the centralized origin policy in lib/security/corsPolicy.ts and that
 * BOTH consumers (proxy.ts middleware and lib/applyAgent/cors.ts route helpers)
 * enforce the exact same decision:
 *   - production fails closed when ALLOWED_ORIGINS is missing or empty
 *   - exact trusted-origin matching
 *   - untrusted origins are never echoed in Access-Control-Allow-Origin
 *   - localhost trusted in development, rejected in production
 *   - browser-extension origins require explicit configuration
 *   - OPTIONS preflight honours the policy
 *   - no wildcard production origins
 *
 * No database, no network, no secret values. Environment mutations are
 * restored immediately after each block.
 */

import {
  buildCorsHeaders,
  getAllowedOrigins,
  isLocalhostOrigin,
  isOriginAllowed,
  resolveCorsOrigin,
  type CorsEnv,
} from '../corsPolicy';

// ── Tiny assertion harness (mirrors the other security suites) ───────────────

let passed = 0;
const failures: string[] = [];
let currentSection = '';

function section(name: string) {
  currentSection = name;
  console.log(`\n── ${name}`);
}

function check(name: string, condition: boolean, detail?: string) {
  if (condition) {
    passed++;
    console.log(`  ✔ ${name}`);
  } else {
    failures.push(`${currentSection} › ${name}${detail ? ` — ${detail}` : ''}`);
    console.log(`  ✘ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function eq(name: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  check(name, ok, ok ? undefined : `expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}

const PROD: CorsEnv = { NODE_ENV: 'production' };
const DEV: CorsEnv = { NODE_ENV: 'development' };

const APP = 'https://app.careerai.example';
const trust = (origins: string, env: CorsEnv = PROD): CorsEnv => ({ ...env, ALLOWED_ORIGINS: origins });

function acao(headers: Record<string, string>): string | undefined {
  return headers['Access-Control-Allow-Origin'];
}

// ── Environment snapshot/restore for integration checks ──────────────────────

const savedEnv = {
  NODE_ENV: process.env.NODE_ENV,
  ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS,
  ALLOWED_EXTENSION_IDS: process.env.ALLOWED_EXTENSION_IDS,
};

function setEnv(values: Partial<Record<'NODE_ENV' | 'ALLOWED_ORIGINS' | 'ALLOWED_EXTENSION_IDS', string | undefined>>) {
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete (process.env as Record<string, string | undefined>)[key];
    else (process.env as Record<string, string>)[key] = value;
  }
}

function restoreEnv() {
  setEnv(savedEnv);
}

async function main() {
  // ── A. Production fail-closed on missing / empty ALLOWED_ORIGINS ───────────
  section('A. Production fails closed when ALLOWED_ORIGINS is missing or empty');

  eq('missing ALLOWED_ORIGINS → no trusted origins', getAllowedOrigins(PROD), []);
  eq('empty ALLOWED_ORIGINS → no trusted origins', getAllowedOrigins(trust('', PROD)), []);
  eq('whitespace-only ALLOWED_ORIGINS → no trusted origins', getAllowedOrigins(trust('   ,  , ', PROD)), []);

  check('missing ALLOWED_ORIGINS in production rejects the app origin', isOriginAllowed(APP, PROD) === false);
  check('empty ALLOWED_ORIGINS in production rejects the app origin', isOriginAllowed(APP, trust('', PROD)) === false);
  eq('untrusted origin yields no Access-Control-Allow-Origin', acao(buildCorsHeaders(APP, PROD)), undefined);
  eq('untrusted origin also omits allow-credentials', buildCorsHeaders(APP, PROD)['Access-Control-Allow-Credentials'], undefined);

  // ── B. Exact matching ──────────────────────────────────────────────────────
  section('B. Exact origin matching');

  const envB = trust(`https://a.example, ${APP} ,http://b.example`, PROD);
  check('exact listed origin is trusted', isOriginAllowed(APP, envB) === true);
  eq('trusted origin is echoed exactly', acao(buildCorsHeaders(APP, envB)), APP);
  check('another listed origin is trusted', isOriginAllowed('https://a.example', envB) === true);
  eq('trailing-slash form normalises to the same origin', resolveCorsOrigin(`${APP}/`, envB), APP);
  check('case-different origin is NOT trusted (exact match)', isOriginAllowed('https://APP.careerai.example', envB) === false);
  check('substring/suffix origin is NOT trusted', isOriginAllowed('https://evil-app.careerai.example', envB) === false);
  check('prefix origin is NOT trusted', isOriginAllowed('https://app.careerai.example.evil.com', envB) === false);
  check('different scheme is NOT trusted', isOriginAllowed('http://app.careerai.example', envB) === false);

  // ── C. Untrusted origins ───────────────────────────────────────────────────
  section('C. Untrusted origins are rejected without leaking the origin');

  const envC = trust(APP, PROD);
  for (const bad of ['https://evil.example', 'http://localhost:3000', 'null', '']) {
    const headers = buildCorsHeaders(bad, envC);
    check(`origin ${JSON.stringify(bad)} is rejected`, isOriginAllowed(bad, envC) === false);
    check(`origin ${JSON.stringify(bad)} is not echoed in ACAO`, acao(headers) !== bad);
  }
  check('a missing Origin header is never trusted', isOriginAllowed(null, envC) === false);
  eq('a missing Origin header yields no ACAO', acao(buildCorsHeaders(null, envC)), undefined);
  check('the app origin is NOT implicitly trusted when not listed', isOriginAllowed(APP, trust('https://other.example', PROD)) === false);

  // ── D. Wildcards are never used ────────────────────────────────────────────
  section('D. No wildcard production origins');

  const envD = trust(`*,${APP}`, PROD);
  eq('wildcard entry is ignored, only the exact origin remains', getAllowedOrigins(envD), [APP]);
  check('wildcard-only ALLOWED_ORIGINS trusts nothing', getAllowedOrigins(trust('*', PROD)).length === 0);
  eq('wildcard never appears in ACAO', acao(buildCorsHeaders(APP, envD)), APP);
  check('ACAO is never "*"', acao(buildCorsHeaders(APP, envD)) !== '*');

  // ── E. Localhost handling ──────────────────────────────────────────────────
  section('E. Localhost is trusted in development but rejected in production');

  check('localhost is trusted in development by default', isOriginAllowed('http://localhost:3000', DEV) === true);
  check('127.0.0.1 is trusted in development by default', isOriginAllowed('http://127.0.0.1:3000', DEV) === true);
  eq('development default allowlist is localhost only', getAllowedOrigins(DEV), ['http://localhost:3000', 'http://127.0.0.1:3000']);

  check('localhost is NOT trusted in production by default', isOriginAllowed('http://localhost:3000', PROD) === false);
  check('localhost is rejected in production even if explicitly listed', isOriginAllowed('http://localhost:3000', trust('http://localhost:3000', PROD)) === false);
  check('127.0.0.1 is rejected in production even if listed', isOriginAllowed('http://127.0.0.1:9000', trust('http://127.0.0.1:9000', PROD)) === false);
  check('isLocalhostOrigin detects ::1', isLocalhostOrigin('http://[::1]:3000') === true);

  // ── F. Browser-extension origins ───────────────────────────────────────────
  section('F. Browser-extension origins require explicit configuration');

  const EXT_ID = 'abcdefghijklmnopabcdefghijklmnop';
  const extOrigin = `chrome-extension://${EXT_ID}`;

  check('extension origin is trusted when its ID is configured', isOriginAllowed(extOrigin, { ...PROD, ALLOWED_EXTENSION_IDS: EXT_ID }) === true);
  eq('configured extension origin is echoed in ACAO', acao(buildCorsHeaders(extOrigin, { ...PROD, ALLOWED_EXTENSION_IDS: EXT_ID })), extOrigin);
  check('a different extension ID is rejected', isOriginAllowed('chrome-extension://other', { ...PROD, ALLOWED_EXTENSION_IDS: EXT_ID }) === false);
  check('extension origin is rejected in production when no ID is configured', isOriginAllowed(extOrigin, PROD) === false);
  check('extension origin is allowed in development when no ID is configured', isOriginAllowed(extOrigin, DEV) === true);
  check('extension origin listed in ALLOWED_ORIGINS is trusted', isOriginAllowed(extOrigin, trust(extOrigin, PROD)) === true);
  check('firefox/mozilla extension origin follows the same rule', isOriginAllowed('moz-extension://xyz', PROD) === false && isOriginAllowed('moz-extension://xyz', DEV) === true);

  // ── G. Policy is identical across both CORS implementations ────────────────
  section('G. proxy.ts and lib/applyAgent/cors.ts share one policy');

  const applyAgentCors = await import('../../applyAgent/cors');
  const { proxy } = await import('../../../proxy');
  const { NextRequest } = await import('next/server');

  const trusted = APP;
  const cases: Array<{ env: Partial<Record<'NODE_ENV' | 'ALLOWED_ORIGINS' | 'ALLOWED_EXTENSION_IDS', string>>; origin: string }> = [
    { env: { NODE_ENV: 'production', ALLOWED_ORIGINS: APP }, origin: trusted },
    { env: { NODE_ENV: 'production', ALLOWED_ORIGINS: APP }, origin: 'https://evil.example' },
    { env: { NODE_ENV: 'production' }, origin: APP },
    { env: { NODE_ENV: 'development' }, origin: 'http://localhost:3000' },
    { env: { NODE_ENV: 'production', ALLOWED_EXTENSION_IDS: EXT_ID }, origin: extOrigin },
  ];

  for (const { env, origin } of cases) {
    setEnv({ ...env, NODE_ENV: env.NODE_ENV } as never);
    const expected = acao(buildCorsHeaders(origin));

    const routeHeaders = applyAgentCors.corsHeaders(new Request('http://localhost/api/extension/config', { headers: { origin } }));
    const proxyRes = proxy(new NextRequest('http://localhost/api/extension/config', { headers: { origin } }));
    const proxyAcao = proxyRes.headers.get('access-control-allow-origin') ?? undefined;

    const label = `${env.NODE_ENV} / ${origin}`;
    eq(`route helper ACAO matches policy (${label})`, acao(routeHeaders), expected);
    eq(`proxy middleware ACAO matches policy (${label})`, proxyAcao, expected);
    eq(`both implementations agree (${label})`, proxyAcao, acao(routeHeaders));
  }
  restoreEnv();

  // ── H. OPTIONS preflight ───────────────────────────────────────────────────
  section('H. OPTIONS preflight handling');

  setEnv({ NODE_ENV: 'production', ALLOWED_ORIGINS: APP, ALLOWED_EXTENSION_IDS: undefined });

  const preflight = applyAgentCors.optionsOk(
    new Request('http://localhost/api/extension/config', { method: 'OPTIONS', headers: { origin: APP } }),
  );
  check('trusted preflight returns 204', preflight.status === 204);
  eq('trusted preflight echoes the origin', preflight.headers.get('access-control-allow-origin'), APP);
  eq('trusted preflight advertises methods', preflight.headers.get('access-control-allow-methods'), 'GET,POST,PATCH,DELETE,OPTIONS');

  const badPreflight = applyAgentCors.optionsOk(
    new Request('http://localhost/api/extension/config', { method: 'OPTIONS', headers: { origin: 'https://evil.example' } }),
  );
  check('untrusted preflight returns 204 but exposes no ACAO', badPreflight.status === 204 && badPreflight.headers.get('access-control-allow-origin') === null);

  const proxyPreflight = proxy(
    new NextRequest('http://localhost/api/auth/login', { method: 'OPTIONS', headers: { origin: APP } }),
  );
  check('proxy OPTIONS preflight returns 204', proxyPreflight.status === 204);
  eq('proxy OPTIONS preflight echoes the trusted origin', proxyPreflight.headers.get('access-control-allow-origin'), APP);

  // Real route handler boundary.
  const configRoute = await import('../../../app/api/extension/config/route');
  const routePreflight = configRoute.OPTIONS(
    new Request('http://localhost/api/extension/config', { method: 'OPTIONS', headers: { origin: APP } }),
  );
  check('real route OPTIONS handler returns 204', routePreflight.status === 204);
  eq('real route OPTIONS handler echoes the trusted origin', routePreflight.headers.get('access-control-allow-origin'), APP);

  const routePreflightUntrusted = configRoute.OPTIONS(
    new Request('http://localhost/api/extension/config', { method: 'OPTIONS', headers: { origin: 'https://evil.example' } }),
  );
  check('real route OPTIONS rejects an untrusted origin (no ACAO)', routePreflightUntrusted.headers.get('access-control-allow-origin') === null);

  restoreEnv();

  // ── I. proxy.ts passthrough for non-CORS routes ────────────────────────────
  section('I. Non-CORS routes are untouched by the middleware');

  const passthrough = proxy(new NextRequest('http://localhost/api/students', { headers: { origin: 'https://evil.example' } }));
  check('middleware adds no ACAO to non-matched routes', passthrough.headers.get('access-control-allow-origin') === null);

  // ── Summary ────────────────────────────────────────────────────────────────
  console.log('\n════════════════════════════════════════════');
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failures.length}`);
  if (failures.length > 0) {
    console.log('\nFailures:');
    for (const f of failures) console.log(`  - ${f}`);
  } else {
    console.log('All CORS policy regression checks passed.');
  }
  console.log('════════════════════════════════════════════');

  process.exit(failures.length > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error('Test suite crashed:', err);
  process.exit(1);
});
