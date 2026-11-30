# PRODUCTION ENVIRONMENT & SECURITY AUDIT

**Project:** AI Career Platform (ATLYX / CareerAI)
**Repository root:** `ai-career-platform/`
**Deployment target:** Vercel (Next.js 16 App Router)
**Database:** Neon PostgreSQL (via `@prisma/adapter-pg`)
**Audit date:** 2026-11-10
**Audit type:** READ-ONLY. No files, env vars, migrations, Vercel/Neon settings, or git state were modified. No secrets are printed anywhere in this document.

> **Secret-handling note:** This report intentionally contains **no secret values**. Only variable names, presence, format class, and exposure classification are reported, as required.

---

## 0. EXECUTIVE SUMMARY

| Area | Status |
|---|---|
| Environment file hygiene (git) | PASS |
| Env var presence/completeness | WARNING |
| Hardcoded/fallback secrets | FAIL |
| Authentication & API security | **FAIL (critical)** |
| Cron configuration | WARNING |
| Vercel deployment config | WARNING |
| Database safety configuration | WARNING |
| Build (`next build`) | PASS |
| TypeScript (`tsc --noEmit`) | PASS |
| Git push safety | PASS (with hygiene warnings) |

### **FINAL VERDICT: `NOT READY FOR DEPLOYMENT`**

The application **builds and type-checks cleanly**, and **no secrets are committed to Git**, but there are **two critical authentication bypasses** that make the app unsafe to expose publicly, plus several required production environment variables that are **not configured**. The build succeeding does **not** imply deployment readiness.

---

## 1. ENVIRONMENT FILES INVENTORY

| File | Exists | Tracked by Git | Gitignored | Contents class | Status |
|---|---|---|---|---|---|
| `.env` | Yes | **No** | Yes (`.gitignore:34`) | Real credentials (dev values incl. `NEXT_PUBLIC_APP_URL=http://localhost:3000`) | WARNING |
| `.env.local` | Yes | **No** | Yes (`.gitignore:35`) | `CRON_SECRET` = **placeholder**, `APP_TIMEZONE` | WARNING |
| `.env.example` | Yes | **Yes** | n/a | Placeholders only | PASS |
| `.env.development` | No | — | covered | — | NOT CONFIGURED |
| `.env.production` | No | — | covered | — | NOT CONFIGURED |
| `.env.test` | No | — | covered | — | NOT CONFIGURED |
| `_deprecated_backend/.env` | Yes | **No** | Yes | Legacy backend credentials | WARNING (dead code) |
| `_deprecated_backend/.env.example` | Yes | Yes | n/a | Placeholders | PASS (dead code) |
| `vercel.json` | Yes | Yes | — | Cron definitions only | See §5 |
| `.vercel/` | No | — | Yes (`.gitignore:43`) | — | PASS |
| `Dockerfile` / `docker-compose*` | **None** | — | — | — | PASS (n/a) |
| `.github/workflows/*` | **None** | — | — | — | PASS (no CI) |

**Findings**
- `.gitignore` is correctly configured: `.env`, `.env.local`, `.env.production`, `.env.development`, `.env.test` are ignored, and `!.env.example` is whitelisted.
- **No `.env` file has ever been committed** (verified against full git history — see §8).
- `.env` on disk contains **real** third-party credentials (Google OAuth, SMTP, Twilio, Cloudinary, database). This is acceptable for a local dev machine but is a **WARNING**: confirm that any secrets in the local `.env` are **development-only** credentials and are not shared with / identical to production.
- There is a **stray nested folder** `ai-career-platform/ai-career-platform/` containing only a `.next` build cache, which triggers a Turbopack root warning during build (see §11).

---

## 2. ENVIRONMENT VARIABLE INVENTORY

Legend — **Exposure:** `SRV` = server only, `PUB` = bundled to browser (`NEXT_PUBLIC_`), `BOTH`.
**Configured:** `Y` = real value in `.env`/`.env.local`; `PLACEHOLDER`; `N` = absent.

### 2.1 Authentication
| Variable | Exposure | Configured | Fallback in code | Status |
|---|---|---|---|---|
| `JWT_SECRET` | SRV | Y (`.env`, ≥32 chars) | **None** — throws at startup if missing (`lib/serverAuth.ts:9`) | PASS (code) / prod NOT VERIFIED |
| `JWT_EXPIRES_IN` | SRV | Y (`7d`) | `'7d'` | PASS |
| `GOOGLE_CLIENT_ID` | SRV | Y | `''` | WARNING (see §4) |
| `GOOGLE_CLIENT_SECRET` | SRV | Y | `''` | WARNING (see §4) |
| `NEXTAUTH_SECRET` / `AUTH_SECRET` | SRV | N | Used only as fallback for email-sync crypto | NOT CONFIGURED |

### 2.2 Database
| Variable | Exposure | Configured | Fallback | Status |
|---|---|---|---|---|
| `DATABASE_URL` | SRV | Y | none (required) | WARNING (SSL, see §6) |
| `DIRECT_URL` | — | N | — | NOT USED by code |
| `DB_POOL_MAX` | SRV | N (default `75`) | `75` | WARNING (§6) |

### 2.3 Cron / Scheduler
| Variable | Exposure | Configured | Fallback | Status |
|---|---|---|---|---|
| `CRON_SECRET` | SRV | **PLACEHOLDER in `.env.local`; absent in `.env`** | none (fail-closed) | **FAIL (prod)** |
| `APP_TIMEZONE` | SRV | Y (`Asia/Kolkata`, in `.env.local`) | `'Asia/Kolkata'` | PASS (default exists) |

### 2.4 CORS / Security
| Variable | Exposure | Configured | Fallback | Status |
|---|---|---|---|---|
| `ALLOWED_ORIGINS` | SRV | **N** (example only) | `http://localhost:3000,http://127.0.0.1:3000` | **FAIL (prod)** |
| `ALLOWED_EXTENSION_IDS` | SRV | N | `''` (prod rejects all extensions) | WARNING |
| `RATE_LIMIT_AUTH_PER_MINUTE` | SRV | N (default `5`) | `5` | WARNING (in-memory, §7) |
| `RATE_LIMIT_API_PER_MINUTE` | SRV | N (default `100`) | `100` | WARNING |
| `RATE_LIMIT_SENSITIVE_PER_SECOND` | SRV | N (default `1`) | `1` | WARNING |
| `RATE_LIMIT_STORAGE` | — | N | — | NOT USED by code (memory only) |
| `REDIS_URL` | — | N (localhost in example) | — | NOT USED by code |

### 2.5 AI Providers
| Variable | Exposure | Configured | Fallback | Status |
|---|---|---|---|---|
| `AI_API_KEY` | SRV | N | falls back to `OPENAI_API_KEY` | NOT CONFIGURED (feature optional) |
| `OPENAI_API_KEY` | SRV | N | none | NOT CONFIGURED |
| `AI_MODEL` | SRV | N | `'gpt-4o-mini'` | NOT CONFIGURED |
| Gemini / Grok (xAI) | — | N | — | **NOT USED in codebase** |

### 2.6 File Storage
| Variable | Exposure | Configured | Fallback | Status |
|---|---|---|---|---|
| `CLOUDINARY_CLOUD_NAME` | SRV | Y | `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | PASS |
| `CLOUDINARY_API_KEY` | SRV | Y | legacy aliases | PASS |
| `CLOUDINARY_API_SECRET` | SRV | Y | legacy aliases | PASS |
| `CLOUDINARY_FOLDER` | SRV | N | `'careerai/profile-photos'` | PASS |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | PUB | N | `''` | INFO (not required; uploads are server-side) |
| AWS `AWS_*` / S3 `S3_*` | — | N | — | **NOT USED** in main app |

### 2.7 Payment
| Variable | Exposure | Configured | Status |
|---|---|---|---|
| Razorpay (`RAZORPAY_*`) | — | N | **NOT USED in codebase** |

### 2.8 Email
| Variable | Exposure | Configured | Code reference | Status |
|---|---|---|---|---|
| `SMTP_HOST` | SRV | Y | `lib/email/email.service.ts` | PASS |
| `SMTP_PORT` | SRV | Y | `lib/email/email.service.ts` | PASS |
| `SMTP_USER` | SRV | Y | `email.service.ts:8` | PASS |
| `SMTP_PASSWORD` | SRV | Y | `email.service.ts:9` | PASS |
| `FROM_EMAIL` | SRV | Y | `email.service.ts:109` | PASS |
| `EMAIL_FROM` | — | N | **not read by code** (only in `.env.example`) | LOW (doc mismatch, §12) |
| `EMAIL_SERVICE` | — | N | not read by code | INFO |
| `EMAIL_SYNC_ENCRYPTION_KEY` | SRV | **N** | `lib/emailSync/crypto.ts:8` | **HIGH** (§3) |
| `EMAIL_SYNC_WEBHOOK_SECRET` | SRV | **N** | `app/api/email-sync/webhook/route.ts:11` | **HIGH** (§3) |
| `ENABLE_EMAIL_SYNC` | — | N | not read by code | INFO |

### 2.9 WhatsApp / Twilio
| Variable | Exposure | Configured | Fallback | Status |
|---|---|---|---|---|
| `TWILIO_ACCOUNT_SID` | SRV | Y | `''` | PASS |
| `TWILIO_API_KEY_SID` | SRV | Y | `''` | PASS |
| `TWILIO_API_KEY_SECRET` | SRV | Y | `''` | PASS |
| `TWILIO_AUTH_TOKEN` | SRV | **N** | `''` | WARNING (provider may rely on API-key auth) |
| `TWILIO_WHATSAPP_FROM` | SRV | Y | `''` | PASS |
| `TWILIO_OPPORTUNITY_TEMPLATE_SID` | SRV | N | `''` | NOT CONFIGURED |
| `WHATSAPP_PROVIDER` | SRV | Y | `'mock'` | PASS |
| `WHATSAPP_ALLOW_REAL_SEND` | SRV | Y | `'false'` | PASS |
| `WHATSAPP_DAILY_LIMIT` / `_MONTHLY_LIMIT` | SRV | Y | `10` / `100` | PASS |

### 2.10 External Verification (LeetCode / CodeChef / AtCoder / Codeforces / Codolio)
| Variable | Exposure | Configured | Status |
|---|---|---|---|
| `OWNERSHIP_CHALLENGE_SECRET` | SRV | N | WARNING — falls back to `JWT_SECRET` (`lib/external-verification/ownershipService.ts:54`) |
| Provider API keys | — | N | **Not required** — providers are accessed via public endpoints / scraping; no credentials used |

### 2.11 Application / Public
| Variable | Exposure | Configured | Fallback | Status |
|---|---|---|---|---|
| `NEXT_PUBLIC_APP_URL` | PUB | Y (`http://localhost:3000`) | `'http://localhost:3000'` | **WARNING (must be prod domain)** |
| `NEXT_PUBLIC_API_URL` | PUB | Y (`/api`) | `'/api'` | PASS |
| `NODE_ENV` | SRV | platform-managed | — | PASS |
| `SENTRY_DSN` | — | N (empty) | — | optional / NOT CONFIGURED |
| `LOG_LEVEL` | — | N | — | not read by code |
| `ENABLE_WHATSAPP` / `ENABLE_AUTO_FILL_AGENT` / `ENABLE_AI_RESUME_ANALYSIS` | — | N | — | not read by code |

**Client-leak check:** No credential-bearing variable is prefixed with `NEXT_PUBLIC_`. The only public variables are `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_API_URL`, and `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` (all non-sensitive). **PASS.**

---

## 3. SECRET SECURITY CHECK (hardcoded / fallback secrets)

Findings verified by direct source inspection. **Values are not reproduced.**

| # | File : line | Type | Severity | Notes |
|---|---|---|---|---|
| S1 | `lib/emailSync/crypto.ts:8` | Hardcoded fallback encryption-key literal | **HIGH** | If `EMAIL_SYNC_ENCRYPTION_KEY` and `NEXTAUTH_SECRET` are unset, a **known literal** key is used to encrypt stored mail credentials. Repo-visible ⇒ effectively public. |
| S2 | `app/api/email-sync/webhook/route.ts:11` | Hardcoded fallback webhook secret literal | **HIGH** | If `EMAIL_SYNC_WEBHOOK_SECRET` is unset, the webhook accepts a **known default** secret ⇒ unauthenticated email injection. |
| S3 | `prisma/seed.ts` (≈L82–88) | Default privileged seed passwords | **HIGH** | Seeds `superadmin@careerai.edu` and demo/mentor/HOD accounts with fixed passwords. Must **never** be run against production. |
| S4 | `app/api/auth/demo/route.ts:78` | Hardcoded demo password | **HIGH** | Combined with the public demo endpoint (C1) ⇒ known-credential privileged login. |
| S5 | `_deprecated_backend/src/config/configuration.ts:8` | Hardcoded JWT fallback secret | LOW | Dead/legacy backend, not part of the Next build. Should be deleted. |
| S6 | `lib/leaderboard/...`, `lib/external-verification/__tests__/...` | Test-only literal secrets | INFO | Confined to test files; acceptable. |

**Verified NON-issues (corrected from automated scan):**
- `lib/serverAuth.ts` does **not** contain a JWT fallback — it **throws** if `JWT_SECRET` is missing. (An automated scanner falsely flagged this; manually verified as safe.)
- No secrets were found embedded in the generated client bundles for the listed env vars.

**Rotation recommended (names/locations only — no values shown):**
- Any credential present in the local `.env` that is **also** used in production (Google OAuth secret, SMTP password, Twilio credentials, Cloudinary API secret, `DATABASE_URL`) should be rotated **if** that file was ever shared, committed to any other repo, or transmitted insecurely. Rotate the two hardcoded-fallback literals (S1, S2) by introducing real env values.

---

## 4. ENVIRONMENT VALIDATION

| Variable | Requirement | Result |
|---|---|---|
| `JWT_SECRET` | Must exist in prod; ≥32 chars; no fallback | Code enforces presence (throws). Local value ≥32 chars. **Prod value NOT VERIFIED** (set in Vercel dashboard). |
| `DATABASE_URL` | Prod-only DB; not exposed to browser; secure TLS | Present & server-only. **TLS verification disabled** in code (§6). Prod value NOT VERIFIED. |
| `CRON_SECRET` | Must be set before enabling scheduled jobs | **NOT CONFIGURED for production** (only a placeholder in `.env.local`). Cron endpoints fail closed (500). |
| `ALLOWED_ORIGINS` | Trusted prod origins; no wildcard | **NOT CONFIGURED** — code falls back to `localhost` origins. |
| Google OAuth | Authorized origin + redirect URI match prod domain | Client ID/secret present, but `NEXT_PUBLIC_APP_URL=http://localhost:3000` ⇒ redirect URI would be `http://localhost:3000/api/auth/google/callback`. **Must be updated to the production domain and whitelisted in Google Cloud Console.** |
| `APP_TIMEZONE` | `Asia/Kolkata` | Configured locally; code default is `Asia/Kolkata`. |

### Required before production (summary)
1. `CRON_SECRET` — **must set** (currently placeholder).
2. `ALLOWED_ORIGINS` — **must set** to the production origin(s).
3. `NEXT_PUBLIC_APP_URL` — **must set** to the production HTTPS domain (public ⇒ requires rebuild).
4. `EMAIL_SYNC_ENCRYPTION_KEY` and `EMAIL_SYNC_WEBHOOK_SECRET` — **should set** (else insecure fallbacks S1/S2).
5. `OWNERSHIP_CHALLENGE_SECRET` — recommended (else derives from `JWT_SECRET`).
6. `ALLOWED_EXTENSION_IDS` — required if the Chrome/agent extension is used in production.
7. `JWT_SECRET`, `DATABASE_URL`, Google/Cloudinary/SMTP/Twilio — must exist in Vercel and point at **production** resources.

No insecure **wildcard CORS** (`*`) was found in code or config. **PASS.**

---

## 5. VERCEL DEPLOYMENT CONFIGURATION

`vercel.json`:
```
crons:
  /api/cron/weekly-rewards     -> "30 12 * * 6"
  /api/cron/monthly-recognition -> "0 19 1 * *"
```

| Check | Result |
|---|---|
| Weekly Mystery Gift schedule | **Correct**: `30 12 * * 6` = Saturday 12:30 UTC = **Saturday 18:00 Asia/Kolkata**. PASS |
| Monthly recognition schedule | `0 19 1 * *` = 1st, 19:00 UTC = 1st 00:30 IST. Consistent with comment. PASS |
| Opportunity-lifecycle cron | **Not scheduled** in `vercel.json` (only weekly + monthly are). Endpoint exists but is not auto-triggered. WARNING |
| Framework | `nextjs`, detected. PASS |
| Build / install / output commands | Not overridden (defaults used). See §11 for the missing `prisma generate`. |
| Node.js version | **Not pinned** (no `engines` in `package.json`). Prisma 7 requires Node ≥20. NOT VERIFIED |
| Function duration | Cron routes declare `export const maxDuration = 300`. Vercel **Hobby** plan caps functions at ~60s (default 10s); 300s requires **Pro**. WARNING |
| Cron plan limits | Vercel Hobby cron jobs run at most once/day and time precision is not guaranteed; the minute-level expressions (12:30/19:00) are only honored on **Pro**. WARNING |
| Middleware convention | Next 16 emits a deprecation warning: the `middleware` convention is superseded by `proxy`. Non-blocking. |
| `next.config.ts` security headers | Good: `X-Content-Type-Options`, `X-Frame-Options`, CSP, HSTS, Referrer-Policy, `poweredByHeader:false`. PASS |

**Cron execution was NOT triggered; reward distribution was NOT run** during this audit.

---

## 6. DATABASE SAFETY (Prisma 7 + Neon)

| Check | Result |
|---|---|
| Production DB mutation during audit | **None performed.** No `db push`, no migration, no SQL executed. PASS |
| `prisma db push` in build/deploy scripts | **Absent** (`package.json` has none). PASS |
| Destructive SQL in build scripts | **None.** (`prisma/EXTERNAL_VERIFICATION_MIGRATION.sql` contains only commented-out `DROP` lines as rollback notes.) PASS |
| Automatic schema mutation on deploy | **None.** PASS |
| SSL configuration | **WARNING:** `lib/prisma.ts:16` uses `ssl: { rejectUnauthorized: false }`, which **disables TLS certificate verification** for the Neon connection. Prefer default verification (`sslmode=require` / `rejectUnauthorized: true`). |
| Connection pooling | `DB_POOL_MAX` defaults to **75 per serverless instance**. On Vercel, many concurrent lambdas × 75 can exhaust Neon connection limits. Recommend a much lower per-instance max (e.g. 1–5) or Neon pooler endpoint. WARNING |
| Migration workflow | Repository has **no `prisma/migrations` baseline**; documented as using `db push` (`PRISMA_MIGRATION_WORKFLOW.md`). Production should adopt `prisma migrate deploy` with a reviewed baseline. WARNING |
| Backup / recovery | Not documented in-repo. Recommend documenting Neon PITR/branch-based restore. NOT VERIFIED |

No migration baseline was created and no migrations were applied during this audit.

---

## 7. AUTHENTICATION AND API SECURITY

### Critical
- **C1 — Public demo authentication bypass.** [`app/api/auth/demo/route.ts`](file:///d:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/app/api/auth/demo/route.ts) exposes `POST /api/auth/demo` with **no `NODE_ENV` guard**. An unauthenticated caller can request role `SUPER_ADMIN` and receive a **valid JWT** (uses a fixed, in-repo password). The demo **UI was removed**, but the **API remains reachable**. This is a full privileged authentication bypass.
- **C2 — Privilege escalation on self-registration.** [`app/api/auth/register/route.ts`](file:///d:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/app/api/auth/register/route.ts) accepts an arbitrary `role` validated only against the enum (`STUDENT…SUPER_ADMIN`) and creates the account with that role. Any anonymous user can self-register as `SUPER_ADMIN`, `ADMIN`, `HOD`, or `PLACEMENT_CELL`.

### High
- **H1 — JWT exposed in URL (OAuth callback).** [`app/api/auth/google/callback/route.ts`](file:///d:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/app/api/auth/google/callback/route.ts) redirects to `/auth/callback?token=<JWT>&user=...`, and [`app/auth/callback/page.tsx`](file:///d:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/app/auth/callback/page.tsx) reads the token from the query string. Tokens in URLs leak via browser history, `Referer` headers, and server/proxy logs. This contradicts the explicit "URL-based token extraction removed" security note in `lib/serverAuth.ts:62`. Prefer an HttpOnly cookie set server-side.
- **H2 — `CRON_SECRET` not configured for production.** Weekly/monthly cron endpoints fail closed (HTTP 500/401) and will **never run** until the secret is set. (Positive: they correctly reject unauthorized calls.)
- **H3 — Hardcoded fallback secrets** for email-sync (S1, S2 in §3).
- **H4 — `ALLOWED_ORIGINS` unset.** Middleware CORS ([`middleware.ts:8`](file:///d:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/middleware.ts)) falls back to localhost; the production origin would be rejected for `/api/extension`, `/api/agent`, `/api/auth` routes, and CSRF origin checks weaken.

### Medium
- **M1 — In-memory rate limiting.** [`lib/security/rateLimit.ts`](file:///d:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/security/rateLimit.ts) uses a per-instance `Map`; in serverless this is trivially bypassed by horizontal scaling. `RATE_LIMIT_STORAGE`/`REDIS_URL` exist in the example but are unused.
- **M2 — JWT in `localStorage`.** [`lib/api.ts`](file:///d:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/api.ts) stores the token in `localStorage` ⇒ XSS-exfiltrable. Consider HttpOnly, `Secure`, `SameSite` cookies.
- **M3 — CSRF origin check is permissive.** [`lib/security/csrf.ts`](file:///d:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/security/csrf.ts) returns `valid: true` when both `Origin` and `Referer` are absent, and `TRUSTED_ORIGINS` is computed once at module load (env changes need restart).
- **M4 — Dormant demo client wiring.** [`context/AuthContext.tsx:90`](file:///d:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/context/AuthContext.tsx) still defines/exposes `demoLogin` (no UI consumes it). Remove alongside C1.
- **M5 — Test scaffolding shipped.** Routes under `/test-apply*` are included in the production build and are publicly reachable.
- **M6 — Seed privileged credentials** (§3, S3) must not be executed against production.

### Verified good
- Error responses do **not** leak stack traces or internal details in production (`lib/security/errorHandler.ts` gates details behind `NODE_ENV === 'development'`). PASS
- Cron endpoints (`weekly-rewards`, `monthly-recognition`) **fail closed** and validate `Authorization: Bearer`/`?secret`. PASS
- No URL-query token extraction in `lib/serverAuth.ts` (header/cookie only). PASS
- Demo **UI** is removed from the login page. PASS (but API remains — C1)
- `poweredByHeader: false` + CSP/HSTS headers. PASS

**Note:** `app/api/cron/opportunity-lifecycle/route.ts` also authorizes any ADMIN/HOD/MENTOR/PLACEMENT_CELL user and grants a blanket bypass when `NODE_ENV === 'development'`. Acceptable in dev; ensure the endpoint is not reachable/triggerable in production by non-privileged roles.

---

## 8. GIT AND DEPLOYMENT SAFETY

| Check | Result |
|---|---|
| Repo detected | Yes (root: `ai-career-platform`) |
| `.env` / `.env.local` tracked | **No** (gitignored) — PASS |
| Ever committed to history (`*.env`, `.env*`) | **No matches** across `git log --all` — PASS |
| Currently tracked credential-looking files | Only `.env.example` and `.env.example` (deprecated) — PASS |
| Untracked but secret-bearing on disk | `.env`, `.env.local`, `_deprecated_backend/.env` — all gitignored — WARNING (ensure never force-added) |
| Working tree state | Many modified/untracked files (feature work + report `.md` files + verification screenshots/Dirs). No `.env` staged. |
| Untracked non-source artifacts to review before push | `login-redesign-verification/`, `phase1-browser-verification/`, `screenshots/`, `_verify/`, `scratch/`, various `PHASE*/REPORT*.md`, `prisma/*.sql` |

**Repository is safe to push to GitHub** with respect to secrets (no `.env`/credentials are tracked or historically committed). Hygiene: consider removing build/verification artifacts and screenshots from the commit, and deleting `_deprecated_backend/` if truly unused.

No commit, push, file deletion, or history rewrite was performed.

---

## 9. SAFE VALIDATION PERFORMED

| Command | Result |
|---|---|
| `npx tsc --noEmit` | **PASS** (exit 0, no type errors) |
| `npm run build` (no dev server running) | **PASS** (exit 0) |
| Env config audit (secret-safe) | Completed |
| Secret pattern scan (values redacted) | Completed |
| Production cron | **Not executed** |
| Reward distribution | **Not executed** |
| Production DB / migrations | **Not touched** |
| Deployment | **Not performed** |

---

## 10. BUILD & TYPESCRIPT RESULTS

```
npx tsc --noEmit              → exit 0 (no errors)
npm run build                 → exit 0
  ✓ Compiled successfully (~89s, Turbopack)
  ✓ Finished TypeScript (~81s)
  Environments used for the LOCAL build: .env.local, .env
```

Build warnings (non-blocking):
- `middleware` file convention deprecated → migrate to `proxy`.
- Turbopack ignored a `package-lock.json` located **outside** the git repo (in the parent directory) → set `turbopack.root` or remove the stray lockfile.
- No build cache configured.
- Custom `Cache-Control` on `/_next/static/:path*`.

**Deployment risk — Prisma client generation:** `package.json` has **no `postinstall`** and the build script is plain `next build` with **no `prisma generate`**. `@prisma/client`'s own `package.json` also defines **no `postinstall`**. On a clean Vercel install the Prisma client may not be generated, risking a failed/partial build. **Recommended:** add `prisma generate` to the build (e.g. `"build": "prisma generate && next build"`) or add a `postinstall` script. NOT VERIFIED on a clean machine (the local build reused an already-generated client).

---

## 11. SEVERITY SUMMARY

### CRITICAL
1. **C1** Public `/api/auth/demo` returns privileged JWTs (no production guard).
2. **C2** `/api/auth/register` allows anonymous self-assignment of `SUPER_ADMIN`/`ADMIN`/`HOD`/`PLACEMENT_CELL`.

### HIGH
3. **H1** JWT passed/exposed in OAuth redirect URL.
4. **H2** `CRON_SECRET` not configured for production.
5. **H3** Hardcoded fallback secrets (`lib/emailSync/crypto.ts:8`, `app/api/email-sync/webhook/route.ts:11`).
6. **H4** `ALLOWED_ORIGINS` not configured for production.
7. **H5** Privileged seed/default passwords in repo (`prisma/seed.ts`, demo route).
8. **H6** Prisma client not generated in build pipeline (deploy risk).

### MEDIUM
9. **M1** In-memory rate limiting (serverless-ineffective).
10. **M2** JWT in `localStorage`.
11. **M3** Permissive CSRF origin handling.
12. **M4** Dead `demoLogin` client wiring.
13. **M5** `/test-apply*` scaffolding exposed in production build.
14. **M6** Neon TLS verification disabled (`rejectUnauthorized:false`).
15. **M7** DB pool max 75/instance (connection exhaustion risk).
16. **M8** `maxDuration = 300` + cron cadence require Vercel Pro.
17. **M9** No migration baseline (`db push` workflow).
18. **M10** Real credentials stored in local `.env`.

### LOW
19. `.env.example` documents `EMAIL_FROM`; code reads `FROM_EMAIL`.
20. `_deprecated_backend/` dead code incl. a fallback-secret literal.
21. Untracked build/verification artifacts and screenshots in the working tree.
22. Node version not pinned; backup/recovery not documented; `REDIS_URL`/`RATE_LIMIT_STORAGE` unused.

---

## 12. EXACT REMEDIATION STEPS (report only — not applied)

**Blockers (must fix before deploy):**
1. **C1:** Add a hard guard to `app/api/auth/demo/route.ts` (e.g. return 404 when `process.env.NODE_ENV === 'production'`) **or delete the route**, and remove the matching `demoLogin` client code (M4).
2. **C2:** In `app/api/auth/register/route.ts`, force `role = 'STUDENT'` (ignore client-supplied privileged roles); grant elevated roles only via an authenticated admin flow.
3. **H2:** Set `CRON_SECRET` (≥32 random bytes) in **Vercel → Project → Environment Variables** (Production). Verify Vercel Cron sends `Authorization: Bearer $CRON_SECRET`.
4. **H3:** Set `EMAIL_SYNC_ENCRYPTION_KEY` and `EMAIL_SYNC_WEBHOOK_SECRET` and remove the hardcoded fallbacks in `lib/emailSync/crypto.ts` and `app/api/email-sync/webhook/route.ts` (fail closed instead).
5. **H4:** Set `ALLOWED_ORIGINS` to the production origin(s); ensure no wildcard.
6. **H5:** Never run `prisma/seed.ts` against production; if privileged seed accounts exist in prod, rotate their passwords.
7. **H6:** Add `prisma generate` to the build or a `postinstall` script.

**Required production env values:** `JWT_SECRET`, `DATABASE_URL`, `CRON_SECRET`, `ALLOWED_ORIGINS`, `NEXT_PUBLIC_APP_URL` (prod HTTPS domain), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET`, `SMTP_HOST/PORT/USER/PASSWORD/FROM_EMAIL`, `APP_TIMEZONE=Asia/Kolkata`; plus `ALLOWED_EXTENSION_IDS`, `OWNERSHIP_CHALLENGE_SECRET` as applicable.

**Hardening (recommended):**
8. **H1:** Replace URL-embedded JWT with a server-set HttpOnly `Secure` `SameSite=Lax` cookie.
9. **M6:** Remove `rejectUnauthorized: false`; use verified TLS to Neon.
10. **M7:** Lower `DB_POOL_MAX` per serverless instance (or use Neon pooled endpoint).
11. **M1:** Move rate limiting to Redis/Upstash; wire `RATE_LIMIT_STORAGE`/`REDIS_URL`.
12. **M2:** Migrate tokens to HttpOnly cookies to reduce XSS impact.
13. **M5:** Remove `/test-apply*` from production or gate behind a flag.
14. **M8:** Confirm Vercel plan supports 300s functions and the cron schedules, or reduce `maxDuration`.
15. **M9:** Baseline `prisma/migrations` and switch to `prisma migrate deploy`.
16. **LOW:** Align `.env.example` with real variable names; delete `_deprecated_backend/`; clean untracked artifacts before pushing; pin Node in `engines`; document Neon backup/recovery.
17. **Rotate** any credential that is shared between the local `.env` and production, and the two hardcoded fallback literals (S1/S2).

---

## 13. PRODUCTION DEPLOYMENT READINESS VERDICT

### **NOT READY FOR DEPLOYMENT**

Rationale: although `tsc --noEmit` and `next build` both pass and no secrets are committed to Git, the application currently exposes **two unauthenticated privilege paths** (public demo login issuing SUPER_ADMIN JWTs; self-registration with arbitrary role) and is missing **required production environment variables** (`CRON_SECRET`, `ALLOWED_ORIGINS`, production `NEXT_PUBLIC_APP_URL`) plus secure values for two hardcoded-fallback secrets. These must be remediated before any production exposure.

**Path to READY AFTER REQUIRED FIXES:** resolve CRITICAL C1–C2, HIGH H2–H6, configure the production environment variables in §12, then re-run this audit.

---

*Audit performed read-only. No source, env files, secrets, Vercel/Neon settings, migrations, commits, or deployments were modified. Report generation only.*
