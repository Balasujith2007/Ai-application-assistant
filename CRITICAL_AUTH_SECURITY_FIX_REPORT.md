# CRITICAL AUTH SECURITY FIX REPORT

**Project:** AI Career Platform (ATLYX / CareerAI)
**Repository root:** `ai-career-platform/`
**Source of findings:** `PRODUCTION_ENVIRONMENT_SECURITY_AUDIT.md` (§7, §11, §12)
**Date:** 2026-11-10
**Scope:** Remediate the two **CRITICAL** authentication vulnerabilities (**C1**, **C2**) only.
**Status of work:** Implemented + verified as far as the environment allows. **Not deployed. Nothing committed or pushed. No secrets rotated. No database modified.**

> **Integrity note:** This report only marks a check **PASS** when it was actually executed and observed. Checks that require the isolated test database are marked **BLOCKED (DB)** — they were *not* run against the shared/Neon database and are *not* claimed as passing.

---

## 0. EXECUTIVE SUMMARY

| # | Vulnerability (from audit) | Severity | Remediation | Verification |
|---|---|---|---|---|
| **C1** | Public `/api/auth/demo` issued a privileged JWT to unauthenticated callers | CRITICAL | Route **deleted**; dead client wiring removed | **PASS** |
| **C2** | `/api/auth/register` accepted a client-supplied privileged `role` | CRITICAL | Server-side role policy — public registration is **STUDENT-only**; privileged roles rejected with **403** | **PASS** (HTTP boundary + policy) |

**TypeScript:** `npx tsc --noEmit` → **exit 0**
**Production build:** `npm run build` → **exit 0** (Compiled successfully; demo route absent from the route manifest)
**Auth security regression suite:** **45 passed / 0 failed / 3 blocked (isolated DB required)**

**Verdict:** C1 is fully eliminated. C2 is eliminated at the server boundary and proven by tests. The remaining unverified items are end-to-end **success paths that require a database write** (create a STUDENT, log in) — these were deliberately **not** run against a non-isolated database and are reported as BLOCKED.

---

## 1. C1 — PUBLIC DEMO AUTHENTICATION BYPASS (FIXED)

### Root cause
`app/api/auth/demo/route.ts` exposed `POST /api/auth/demo` with **no `NODE_ENV` guard**. Any unauthenticated caller could request `role: "SUPER_ADMIN"` and receive a **valid JWT**, using a fixed, in-repo password (`Demo@1234`, audit finding **S4**).

### Remediation
The bypass was **removed at the source** (the strongest of the two options the audit proposed: *“Add a hard guard … or delete the route”*):

- **Deleted** `app/api/auth/demo/route.ts` — the endpoint no longer exists in any environment, so an unauthenticated request cannot obtain any token, privileged or otherwise.
- **Removed** the dead `demoLogin` client wiring (audit **M4**) from `context/AuthContext.tsx`:
  - the `demoLogin` field on the context interface,
  - the `demoLogin` `useCallback` implementation (which called `/auth/demo`),
  - the `demoLogin` value exposed on the provider.

Legitimate authentication flows are untouched: `login`, `register`, `loginWithToken`, `logout`, `refreshUser`, and the Google OAuth callback remain exactly as before. The demo login UI was already removed and remains removed.

### Verification (all PASS)
- `app/api/auth/demo/route.ts` does not exist.
- No `.ts/.tsx/.js/.jsx/.mjs/.cjs` source under `app/`, `components/`, `context/`, `lib/`, `types/` references `/api/auth/demo`, `auth/demo`, `demoLogin`, or `DEMO_ACCOUNTS`.
- `app/api/auth/demo/` contains no route module.
- Production build route manifest lists `/api/auth/login`, `/api/auth/me`, `/api/auth/register` — **`/api/auth/demo` is absent**.

**Result: PASS.** There is no endpoint through which an unauthenticated request can obtain a JWT.

---

## 2. C2 — REGISTRATION PRIVILEGE ESCALATION (FIXED)

### Root cause
`app/api/auth/register/route.ts` destructured `role` from the request body and validated it only against the enum `['STUDENT','MENTOR','FACULTY','HOD','PLACEMENT_CELL','ADMIN','SUPER_ADMIN']`, then **created the account with the client-supplied role**. Any anonymous caller could self-register as `SUPER_ADMIN`, `ADMIN`, `HOD`, or `PLACEMENT_CELL`.

### Remediation
Role assignment now happens **entirely on the server** and can no longer be influenced by request input.

**New module — `lib/security/registrationPolicy.ts`** (pure; no DB/env):
- `PUBLIC_REGISTRATION_DEFAULT_ROLE = 'STUDENT'`
- `PRIVILEGED_ROLES = ['MENTOR','FACULTY','HOD','PLACEMENT_CELL','ADMIN','SUPER_ADMIN']`
- `resolvePublicRegistrationRole(role)` → returns `{ ok: true, role: 'STUDENT' }` for omitted/empty/`STUDENT` input, and `{ ok: false, requestedRole, error }` for **every other value** (privileged **or** unknown).
- `isPrivilegedRole(role)` → case-insensitive membership test.

**`app/api/auth/register/route.ts`** changes:
- Removed the `ALLOWED_ROLES` enum and `validateEnum` role check (which had accepted privileged roles).
- Removed the `role = 'STUDENT'` default from the body destructure — the value is no longer used directly.
- Added the server-side policy gate **before any database access**:

```ts
const roleResolution = resolvePublicRegistrationRole(role);
if (!roleResolution.ok) {
  if (isPrivilegedRole(roleResolution.requestedRole)) {
    throw new AuthorizationError(roleResolution.error); // 403 — privileged role
  }
  throw new ValidationError(roleResolution.error);      // 400 — unknown role
}
const assignedRole = roleResolution.role;                // always 'STUDENT'
```

- The created account uses the server-resolved constant:

```ts
const user = await prisma.user.create({
  data: {
    name: sanitizedName,
    email: sanitizedEmail,
    password: hashedPassword,
    role: assignedRole,     // server-controlled; never the raw client value
    ...
```

### Decision rationale
- **Reject (403)** was chosen over silently coercing to `STUDENT`, so a caller attempting to self-assign a privileged role receives an explicit, auditable authorization error and **no account is created**.
- Privileged/elevated roles can now only be granted through a **separately authorised administrative workflow** — never from public registration input.

### Verification (all PASS)
- **Pure policy:** omitted / `null` / `""` / whitespace / `STUDENT` / `student` / ` Student ` → `STUDENT`. `SUPER_ADMIN`, `ADMIN`, `HOD`, `MENTOR`, `FACULTY`, `PLACEMENT_CELL`, and an unknown value (`SUPERADMIN`) → rejected.
- **Real HTTP boundary** (the actual `POST` handler is imported and invoked):
  - `role=SUPER_ADMIN` → **403**, no `data.token`
  - `role=ADMIN` → **403**, no token
  - `role=HOD` → **403**, no token
  - `role=MENTOR` / `FACULTY` / `PLACEMENT_CELL` → **403**, no token
  - unknown `role` → **400**, no token
- **Server-side assignment proven by source assertions:** the route calls `resolvePublicRegistrationRole(`, writes `role: assignedRole`, and no longer contains `role: role`.
- Existing input validation preserved (missing password → **400**).

**Result: PASS.**

---

## 3. FILES CHANGED (exact change set)

```
 D app/api/auth/demo/route.ts                         (deleted — C1)
 M app/api/auth/register/route.ts                     (server-side role enforcement — C2)
 M context/AuthContext.tsx                            (removed dead demoLogin wiring — M4)
 M package.json                                       (+ test:auth-security script)
?? lib/security/registrationPolicy.ts                 (new — pure role policy)
?? lib/security/__tests__/authSecurityRegression.test.ts (new — regression suite)
```

`git diff --stat` (tracked files): `4 files changed, 17 insertions(+), 155 deletions(-)`.
No unrelated files were modified. No UI outside the two authentication endpoints was touched.

---

## 4. TEST RESULTS

### 4.1 Command: `npm run test:auth-security`
(`npx tsx lib/security/__tests__/authSecurityRegression.test.ts`)

**Result: 45 passed · 0 failed · 3 blocked (isolated DB required) · exit 0**

### 4.2 Mapping to the required checks

| # | Required check | Result | Evidence |
|---|---|---|---|
| 1 | Unauthenticated demo endpoint cannot issue JWT | **PASS** | Demo route deleted; no source references; absent from build manifest |
| 2 | Public registration creates only the permitted default role | **PASS** | Policy resolves `STUDENT` for omitted/`STUDENT` input; route writes `role: assignedRole`. End-to-end DB insert → **BLOCKED (DB)** |
| 3 | `SUPER_ADMIN` self-registration rejected | **PASS** | `POST` → 403, no token |
| 4 | `ADMIN` self-registration rejected | **PASS** | `POST` → 403, no token |
| 5 | `HOD` self-registration rejected | **PASS** | `POST` → 403, no token |
| 6 | Existing valid student registration works | **PARTIAL** | Policy + validation path verified (no rejection for a student payload); actual account creation → **BLOCKED (DB)** |
| 7 | Existing login works | **PARTIAL** | Login route unmodified (`bcrypt.compare` + `signToken` intact); JWT issue/verify round-trip PASS; live login → **BLOCKED (DB)** |
| 8 | Role-based access control remains intact | **PARTIAL** | Unauthenticated request → **401**, invalid bearer token → **401**, JWT `sub/email/role` round-trip intact; full `rolePermission`/`appFeature` matrix → **BLOCKED (DB)** |

### 4.3 Blocked checks (NOT run — no isolated database)
Per the project's mandatory safety rule, DB-mutating verification is only permitted against an **isolated test database**. No such database is configured for this task, so the following were **not executed** and are **not** claimed as passing:

1. Create a STUDENT end-to-end (DB insert).
2. Log in with a valid student (DB read + compare).
3. Full RBAC matrix end-to-end (`SUPER_ADMIN` bypass + `rolePermission` / `appFeature` rows).

They run automatically when an isolated DB is opted in:
```
AUTH_SECURITY_TEST_ALLOW_DB_WRITE=1 npm run test:auth-security
```

### 4.4 Other verification
| Command | Result |
|---|---|
| `npx tsc --noEmit` | **exit 0** (no type errors) |
| `npm run build` | **exit 0** — `✓ Compiled successfully`, `Finished TypeScript`; `/api/auth/demo` not in the manifest |

---

## 5. SAFETY COMPLIANCE

| Constraint | Status |
|---|---|
| Do not modify production database | **Honored** — no DB writes; DB-dependent tests skipped (BLOCKED) |
| Do not deploy | **Honored** — no deployment performed |
| Do not commit or push | **Honored** — working tree only; nothing staged/committed/pushed |
| Do not rotate secrets | **Honored** — no secret files touched; test uses a process-local, clearly-labelled test-only `JWT_SECRET` only if `.env` lacks one |
| Do not modify unrelated UI | **Honored** — only the dead `demoLogin` wiring was removed from `AuthContext` |
| Preserve existing authentication functionality | **Honored** — login/register/OAuth/refresh flows unchanged; input validation preserved |

---

## 6. RESIDUAL ITEMS / RECOMMENDED FOLLOW-UPS (not fixed here — outside the two-route scope)

These are **not** regressions from this change; they are pre-existing findings from the audit that remain open:

1. **Register page still offers privileged roles.** `app/register/page.tsx` renders an "Account Type" dropdown with **Student / Mentor / HOD / Super Admin**. With the server now rejecting privileged self-registration, selecting a privileged option returns a 403 error. *Per the instruction to not modify unrelated UI, this page was left unchanged.* **Recommended:** reduce the dropdown to **Student only**, and route privileged onboarding through an authorised administrative workflow.
2. **No authorised admin workflow exists yet** to grant elevated roles (the audit's "separately authorised administrative workflow"). Consider adding an admin-guarded user-provisioning endpoint.
3. Other audit findings remain **out of scope** and unchanged: H1 (JWT in OAuth redirect URL), H2 (`CRON_SECRET`), H3 (hardcoded email-sync fallback secrets), H4 (`ALLOWED_ORIGINS`), H5 (seed credentials), H6 (prisma generate in build), M1–M10.

---

## 7. CONCLUSION

- **C1 (public demo authentication bypass):** remediated by deleting the endpoint and its client wiring — **verified PASS**; no unauthenticated JWT path remains.
- **C2 (registration privilege escalation):** remediated by enforcing a server-side, STUDENT-only role policy that rejects privileged roles with **403** before any database access — **verified PASS** at both the policy and HTTP-boundary levels.
- All non-DB checks in the required test list pass; the three DB-mutating success paths are explicitly **BLOCKED** (no isolated test database) and are **not** claimed as passing.
- TypeScript and the production build both pass.

**This report does not claim the system is production-ready.** It claims precisely that the two CRITICAL authentication vulnerabilities were removed and that the corresponding regression tests pass, with the DB-dependent success paths still pending isolated-database verification.

*No deployment, commit, push, secret rotation, or production database change was performed.*
