/**
 * Authentication security regression suite — CRITICAL remediation (C1 + C2).
 *
 * Run with:  npx tsx lib/security/__tests__/authSecurityRegression.test.ts
 *
 * Covers the two critical production authentication vulnerabilities reported in
 * PRODUCTION_ENVIRONMENT_SECURITY_AUDIT.md:
 *
 *   C1  Public demo authentication bypass  → POST /api/auth/demo issued a
 *       privileged JWT to unauthenticated callers.
 *   C2  Registration privilege escalation  → POST /api/auth/register accepted a
 *       client-supplied privileged role (SUPER_ADMIN / ADMIN / HOD / …).
 *
 * Design constraints (mirrors the existing Phase 2–5 suites):
 *  - No database writes, no production data, no real network calls.
 *  - Checks that genuinely require the isolated DB are reported BLOCKED/DB
 *    rather than fake-passed. They only run when the isolated test database is
 *    explicitly opted in via AUTH_SECURITY_TEST_ALLOW_DB_WRITE=1.
 *  - The real route handlers are imported and invoked so the HTTP boundary is
 *    exercised, not just the extracted policy.
 */

import fs from 'node:fs';
import path from 'node:path';
import 'dotenv/config';

import {
  PUBLIC_REGISTRATION_DEFAULT_ROLE,
  PRIVILEGED_ROLES,
  isPrivilegedRole,
  resolvePublicRegistrationRole,
} from '../registrationPolicy';

// ── Tiny assertion harness ───────────────────────────────────────────────────

let passed = 0;
const failures: string[] = [];
const blocked: string[] = [];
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

function blockedCase(name: string, reason: string) {
  blocked.push(`${currentSection} › ${name} — ${reason}`);
  console.log(`  ⚠ BLOCKED (DB): ${name} — ${reason}`);
}

// ── Test environment ─────────────────────────────────────────────────────────
// lib/serverAuth.ts intentionally throws when JWT_SECRET is absent. Provide a
// clearly-labelled, process-local test-only value so the real handlers can be
// imported. Nothing on disk is modified and no secret is written anywhere.
const ROOT = process.cwd();
process.env.JWT_SECRET = process.env.JWT_SECRET || 'auth-security-regression-test-only-secret-32+';
const ALLOW_DB_WRITE = process.env.AUTH_SECURITY_TEST_ALLOW_DB_WRITE === '1';

// ── Small helpers ────────────────────────────────────────────────────────────

let ipCounter = 0;
function uniqueIp(): string {
  ipCounter += 1;
  return `10.9.${Math.floor(ipCounter / 250)}.${ipCounter % 250}`;
}

function jsonRequest(body: unknown): Request {
  return new Request('http://localhost/api/auth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': uniqueIp() },
    body: JSON.stringify(body),
  });
}

const VALID_BASE = {
  name: 'Regression Tester',
  email: 'regression.tester@example.com',
  password: 'Passw0rd1',
};

function walkSourceFiles(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.next' || entry.name === '__tests__') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkSourceFiles(full, out);
    else if (/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(entry.name)) out.push(full);
  }
  return out;
}

function grepSourceFiles(needle: string): string[] {
  const hits: string[] = [];
  for (const dir of ['app', 'components', 'context', 'lib', 'types']) {
    for (const file of walkSourceFiles(path.join(ROOT, dir))) {
      if (fs.readFileSync(file, 'utf8').includes(needle)) {
        hits.push(path.relative(ROOT, file));
      }
    }
  }
  return hits;
}

async function main() {
  // ── A. C1 — public demo authentication bypass removed ──────────────────────
  section('A. C1 — public demo authentication bypass removed');

  const demoRouteFile = path.join(ROOT, 'app', 'api', 'auth', 'demo', 'route.ts');
  check(
    'the /api/auth/demo route no longer exists (no endpoint to issue a JWT)',
    !fs.existsSync(demoRouteFile),
    demoRouteFile,
  );

  const demoRefs = [...grepSourceFiles('/api/auth/demo'), ...grepSourceFiles('auth/demo')];
  check(
    'no application source references the demo authentication endpoint',
    demoRefs.length === 0,
    demoRefs.join(', '),
  );

  const demoClientRefs = [...grepSourceFiles('demoLogin'), ...grepSourceFiles('DEMO_ACCOUNTS')];
  check(
    'the dead demo-login client wiring (demoLogin / DEMO_ACCOUNTS) is gone',
    demoClientRefs.length === 0,
    demoClientRefs.join(', '),
  );

  // The router must not expose any module under app/api/auth/demo.
  const demoDir = path.join(ROOT, 'app', 'api', 'auth', 'demo');
  const demoDirFiles = fs.existsSync(demoDir) ? fs.readdirSync(demoDir) : [];
  check('app/api/auth/demo contains no route module', demoDirFiles.length === 0, demoDirFiles.join(', '));

  // ── B. C2 — registration role policy is server-enforced, student-only ──────
  section('B. C2 — public registration assigns only the default student role');

  eq('default public role is STUDENT', PUBLIC_REGISTRATION_DEFAULT_ROLE, 'STUDENT');
  eq(
    'privileged role list is exactly the elevated roles',
    [...PRIVILEGED_ROLES].sort(),
    ['ADMIN', 'FACULTY', 'HOD', 'MENTOR', 'PLACEMENT_CELL', 'SUPER_ADMIN'],
  );

  // Pure policy: permitted inputs.
  for (const input of [undefined, null, '', '   ', 'STUDENT', 'student', ' Student ']) {
    const key = input === undefined ? 'undefined' : input === null ? 'null' : JSON.stringify(input);
    const res = resolvePublicRegistrationRole(input as unknown);
    check(
      `role ${key} resolves to the default STUDENT role`,
      res.ok === true && res.role === 'STUDENT',
      JSON.stringify(res),
    );
  }

  // Pure policy: every privileged role is rejected (regression for C2).
  for (const privileged of PRIVILEGED_ROLES) {
    const res = resolvePublicRegistrationRole(privileged);
    check(
      `policy rejects self-assignment of ${privileged}`,
      res.ok === false,
      JSON.stringify(res),
    );
    check(`isPrivilegedRole('${privileged}') is true`, isPrivilegedRole(privileged) === true);
  }
  check('isPrivilegedRole is case-insensitive', isPrivilegedRole('super_admin') === true);

  // Pure policy: unknown/garbage roles are also rejected.
  const bogus = resolvePublicRegistrationRole('SUPERADMIN');
  check('policy rejects an unknown role value (SUPERADMIN)', bogus.ok === false, JSON.stringify(bogus));

  // ── C. C2 — HTTP boundary (real route handler) ─────────────────────────────
  section('C. C2 — register handler rejects privileged roles at the HTTP boundary');

  const registerRoute = await import('../../../app/api/auth/register/route');
  const registerPOST = registerRoute.POST;

  // Role assignment happens on the server: the route must derive the role from
  // the policy helper, never from the request payload directly.
  const registerSource = fs.readFileSync(
    path.join(ROOT, 'app', 'api', 'auth', 'register', 'route.ts'),
    'utf8',
  );
  check(
    'register route resolves the role via resolvePublicRegistrationRole',
    registerSource.includes('resolvePublicRegistrationRole('),
  );
  check(
    'register route writes the server-resolved role (role: assignedRole)',
    registerSource.includes('role: assignedRole'),
  );
  check(
    'register route no longer trusts the raw client role in the create call',
    !/role:\s*role\b/.test(registerSource),
  );

  // Privileged self-registration must be rejected with 403 and no token.
  for (const privileged of ['SUPER_ADMIN', 'ADMIN', 'HOD', 'MENTOR', 'FACULTY', 'PLACEMENT_CELL']) {
    const res = await registerPOST(jsonRequest({ ...VALID_BASE, role: privileged }));
    const body = await res.json().catch(() => ({}));
    check(
      `POST /api/auth/register with role=${privileged} is rejected (403, no JWT)`,
      res.status === 403 && !body?.data?.token,
      `status=${res.status} body=${JSON.stringify(body)}`,
    );
  }

  // Unknown role → validation error (400), still no token.
  {
    const res = await registerPOST(jsonRequest({ ...VALID_BASE, role: 'SUPERADMIN' }));
    const body = await res.json().catch(() => ({}));
    check(
      'POST /api/auth/register with an unknown role is rejected (400, no JWT)',
      res.status === 400 && !body?.data?.token,
      `status=${res.status} body=${JSON.stringify(body)}`,
    );
  }

  // Existing input validation is preserved (missing password → 400).
  {
    const res = await registerPOST(jsonRequest({ name: 'Regression Tester', email: 'a@b.com' }));
    check('register input validation is preserved (missing password → 400)', res.status === 400, `status=${res.status}`);
  }

  // ── D. Preserved authentication flows ──────────────────────────────────────
  section('D. Preserved authentication flows');

  const loginSource = fs.readFileSync(
    path.join(ROOT, 'app', 'api', 'auth', 'login', 'route.ts'),
    'utf8',
  );
  check('login route still verifies the password with bcrypt.compare', loginSource.includes('bcrypt.compare('));
  check('login route still issues a token via signToken', loginSource.includes('signToken('));

  check(
    'register route still hashes the password and issues a token',
    registerSource.includes('bcrypt.hash(') && registerSource.includes('signToken('),
  );

  if (ALLOW_DB_WRITE) {
    // Only reachable when the operator explicitly opts into an isolated test DB.
    const email = `regression.${Date.now()}@example.test`;
    const res = await registerPOST(jsonRequest({ name: 'Regression Student', email, password: 'Passw0rd1' }));
    const body = await res.json().catch(() => ({}));
    check(
      'valid student registration succeeds and creates a STUDENT account',
      res.status === 200 && body?.data?.user?.role === 'STUDENT' && Boolean(body?.data?.token),
      `status=${res.status} body=${JSON.stringify(body)}`,
    );
  } else {
    blockedCase(
      'valid student registration succeeds and creates a STUDENT account',
      'requires an isolated test database (set AUTH_SECURITY_TEST_ALLOW_DB_WRITE=1)',
    );
    blockedCase(
      'existing login returns a valid token for a valid student',
      'requires an isolated test database (set AUTH_SECURITY_TEST_ALLOW_DB_WRITE=1)',
    );
  }

  // ── E. RBAC remains intact ─────────────────────────────────────────────────
  section('E. Role-based access control remains intact');

  const serverAuth = await import('../../serverAuth');

  // Token contract round-trip (no DB): sign → verify preserves sub/email/role.
  const token = serverAuth.signToken({ sub: 'user-123', email: 'student@example.test', role: 'STUDENT' });
  const decoded = serverAuth.verifyToken(token) as Record<string, unknown> | null;
  check(
    'signed JWT round-trips with sub / email / role intact',
    !!decoded && decoded.sub === 'user-123' && decoded.email === 'student@example.test' && decoded.role === 'STUDENT',
    JSON.stringify(decoded),
  );
  check(
    'a tampered token fails verification',
    serverAuth.verifyToken(`${token}tampered`) === null,
  );

  // Unauthenticated RBAC decision is denied before any DB access (real runtime check).
  const unauthDecision = await serverAuth.checkAuthAndPermission(
    new Request('http://localhost/api/protected'),
    'Reports',
    'read',
  );
  check(
    'RBAC denies an unauthenticated request with 401 (no token required)',
    unauthDecision.allowed === false && (unauthDecision as { status?: number }).status === 401,
    JSON.stringify(unauthDecision),
  );

  const badTokenDecision = await serverAuth.checkAuthAndPermission(
    new Request('http://localhost/api/protected', { headers: { authorization: 'Bearer not-a-real-token' } }),
    'Reports',
    'read',
  );
  check(
    'RBAC denies an invalid bearer token with 401',
    badTokenDecision.allowed === false && (badTokenDecision as { status?: number }).status === 401,
  );

  blockedCase(
    'SUPER_ADMIN bypass and role_permission matrix are enforced end-to-end',
    'requires an isolated test database with rolePermission / appFeature rows',
  );

  // ── Summary ────────────────────────────────────────────────────────────────
  console.log('\n════════════════════════════════════════════');
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failures.length}`);
  if (blocked.length > 0) {
    console.log(`Blocked (needs isolated DB): ${blocked.length}`);
    for (const b of blocked) console.log(`  - ${b}`);
  }
  if (failures.length > 0) {
    console.log('\nFailures:');
    for (const f of failures) console.log(`  - ${f}`);
  } else {
    console.log('All authentication security regression checks passed.');
  }
  console.log('════════════════════════════════════════════');

  // The rate-limit module registers a keep-alive interval; exit explicitly.
  process.exit(failures.length > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error('Test suite crashed:', err);
  process.exit(1);
});
