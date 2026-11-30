# VERCEL PREVIEW ENVIRONMENT SETUP

**Project:** AI Career Platform (ATLYX / CareerAI)
**Repository:** `Balasujith2007/Ai-application-assistant`
**Framework:** Next.js 16.3.0 (App Router) · Prisma 7.9.1 · Neon PostgreSQL
**Document type:** Manual configuration guide (documentation only)
**Date:** November 10, 2026

> **This document contains no secret values and invents none.** Every secret is shown as a placeholder. Follow the steps manually in the Vercel / Google Cloud / Neon dashboards. Nothing in this document has been applied.

---

## 0. SAFETY & SCOPE

| Rule | Status |
|------|--------|
| No Vercel settings changed | Honored (guide only) |
| No Neon settings changed | Honored (guide only) |
| No environment files modified | Honored |
| No production infrastructure touched | Honored |
| No deployment | Honored |
| No database migrations run | Honored |
| No secret values printed or invented | Honored |

**Sources used:** `FINAL_CORS_REMEDIATION_REPORT.md`, `FINAL_PRODUCTION_DEPLOYMENT_CHECKLIST.md`, `PRODUCTION_SECURITY_REMEDIATION_REPORT.md`, `VERCEL_DEPLOYMENT_PREPARATION_REPORT.md`, plus direct inspection of the current source (`package.json`, `vercel.json`, `lib/prisma.ts`, `lib/security/corsPolicy.ts`, `proxy.ts`, `app/api/auth/google/*`, `lib/serverAuth.ts`, `app/api/cron/*`) and an exhaustive scan of every `process.env.*` reference in `app/`, `lib/`, `components/`, `context/`, `scripts/`, `types/`, `proxy.ts`, `next.config.ts`.

---

## 1. VERCEEL PROJECT SETTINGS (exact)

| Setting | Value |
|---------|-------|
| Framework Preset | **Next.js** |
| Root Directory | **`./`** — repository root (do **NOT** set to `app/`) |
| Build Command | **`npm run build`** (already runs `prisma generate && next build`) |
| Install Command | **`npm install`** |
| Output Directory | **`.next`** (default) |
| Node.js Version | **20.x** (Prisma 7 requires Node ≥ 20) |
| Environment scope in use | **Preview** |

**Domain behaviour:** Vercel creates (a) a **stable branch alias** per branch, e.g. `https://ai-career-platform-git-<branch>-<team>.vercel.app`, and (b) an **ephemeral per-deployment URL**, e.g. `https://ai-career-platform-<hash>-<team>.vercel.app`. Use the **branch alias** as the canonical Preview origin because ephemeral URLs change on every push. Associate your working branch with the `Preview` environment in Project Settings → Git.

---

## 2. ENVIRONMENT VARIABLE CHECKLIST (Preview)

Authoritative inventory derived from **actual code references** (50 names found). `Server`/`Public` indicates whether the value is bundled into the client (only `NEXT_PUBLIC_*`).

### 2.1 Required — application will not behave correctly without these

| Variable | Req | Server/Public | Preview value | Production value | Notes (code reference) |
|----------|-----|---------------|---------------|------------------|------------------------|
| `JWT_SECRET` | REQUIRED | Server | **Unique ≥32-char secret (Preview)** | **Different** ≥32-char secret | `lib/serverAuth.ts` throws if missing |
| `DATABASE_URL` | REQUIRED | Server | **Neon STAGING** pooled URL | Neon **production** pooled URL | `lib/prisma.ts` (`pg` Pool) |
| `CRON_SECRET` | REQUIRED for cron | Server | **Unique** secret (Preview) | **Different** secret | `app/api/cron/*` fail closed if missing |
| `ALLOWED_ORIGINS` | REQUIRED for cross-origin | Server | `https://<preview-branch-alias>.vercel.app` | `https://<prod-domain>` | `lib/security/corsPolicy.ts` (fail-closed) |
| `NEXT_PUBLIC_APP_URL` | REQUIRED | **Public** | `https://<preview-branch-alias>.vercel.app` | `https://<prod-domain>` | OAuth redirect base + UI links; **baked at build time** |
| `GOOGLE_CLIENT_ID` | REQUIRED (OAuth) | Server | Preview OAuth client ID | Production OAuth client ID | `app/api/auth/google/route.ts` |
| `GOOGLE_CLIENT_SECRET` | REQUIRED (OAuth) | Server | Preview OAuth client secret | Production OAuth client secret | `app/api/auth/google/callback/route.ts` |
| `APP_TIMEZONE` | REQUIRED | Server | `Asia/Kolkata` | `Asia/Kolkata` | IANA name; used by cron/schedule logic |
| `CLOUDINARY_CLOUD_NAME` | REQUIRED (uploads) | Server | Cloudinary cloud name | Cloudinary cloud name | `lib` Cloudinary config |
| `CLOUDINARY_API_KEY` | REQUIRED (uploads) | Server | Cloudinary API key | Cloudinary API key | as above |
| `CLOUDINARY_API_SECRET` | REQUIRED (uploads) | Server | Cloudinary API secret | Cloudinary API secret | as above |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | REQUIRED if client uploads | **Public** | Cloudinary cloud name | Cloudinary cloud name | client-side upload widget |

### 2.2 Conditional

| Variable | Req | Server/Public | Preview value | Production value | Notes |
|----------|-----|---------------|---------------|------------------|-------|
| `EMAIL_SYNC_ENCRYPTION_KEY` | COND (email-sync on) | Server | ≥32-char secret (Preview) | ≥32-char secret (Prod) | `lib/emailSync/crypto.ts` throws if missing/<32 |
| `EMAIL_SYNC_WEBHOOK_SECRET` | COND (email-sync on) | Server | ≥32-char secret (Preview) | ≥32-char secret (Prod) | `app/api/email-sync/webhook/route.ts` returns 500 if missing/<32 |
| `ALLOWED_EXTENSION_IDS` | COND (extension used) | Server | Extension ID(s) | Same Extension ID(s) | extension origins rejected in prod if unset |

### 2.3 Recommended

| Variable | Req | Server/Public | Preview value | Production value | Notes |
|----------|-----|---------------|---------------|------------------|-------|
| `DB_POOL_MAX` | RECOMMENDED | Server | `1`–`5` | `1`–`5` | Default is **75**/instance — too high for serverless |
| `OWNERSHIP_CHALLENGE_SECRET` | RECOMMENDED | Server | unique secret | unique secret | falls back to `JWT_SECRET` if unset |
| `JWT_EXPIRES_IN` | OPTIONAL | Server | `7d` | `7d` | default `7d` |

### 2.4 Optional

| Variable | Server/Public | Notes |
|----------|---------------|-------|
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_SECURE`, `FROM_EMAIL` | Server | email delivery |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_API_KEY_SID`, `TWILIO_API_KEY_SECRET`, `TWILIO_WHATSAPP_FROM`, `TWILIO_OPPORTUNITY_TEMPLATE_SID` | Server | WhatsApp / SMS |
| `WHATSAPP_PROVIDER`, `WHATSAPP_ALLOW_REAL_SEND`, `WHATSAPP_DAILY_LIMIT`, `WHATSAPP_MONTHLY_LIMIT` | Server | WhatsApp routing/limits |
| `OPENAI_API_KEY`, `AI_API_KEY`, `AI_MODEL` | Server | AI features |
| `NEXT_PUBLIC_API_URL` | **Public** | client API base (defaults to `/api`) |
| `CLOUDINARY_FOLDER` | Server | upload folder |
| `REDIS_URL`, `RATE_LIMIT_STORAGE`, `RATE_LIMIT_API_PER_MINUTE`, `RATE_LIMIT_AUTH_PER_MINUTE`, `RATE_LIMIT_SENSITIVE_PER_SECOND` | Server | rate limiting (in-memory if unset) |

### 2.5 Do NOT set in Vercel

| Name | Why |
|------|-----|
| `GOOGLE_CALLBACK_URL` | **Not referenced by any code.** The redirect URI is derived at runtime as `` `${NEXT_PUBLIC_APP_URL}/api/auth/google/callback` `` (`app/api/auth/google/route.ts`, `.../callback/route.ts`). Setting it has no effect — configure the URL in Google Cloud Console instead (see §4). |
| `AUTH_SECURITY_TEST_ALLOW_DB_WRITE`, `BADGE_DB_TESTS`, `RUN_DB_TESTS` | Test-only opt-in flags used by the local test suites. |
| `NODE_ENV`, `LOCALAPPDATA`, `APP_URL`, `API_KEY`, `API_SECRET` | Provided by the platform / used only by local scripts, not by the app runtime. |

---

## 3. PREVIEW vs PRODUCTION — WHAT MUST DIFFER

| Variable | Preview | Production | Must differ? |
|----------|---------|------------|--------------|
| `NEXT_PUBLIC_APP_URL` | Preview branch-alias URL | Prod domain | **Yes** (build-time value) |
| `ALLOWED_ORIGINS` | Preview origin(s) | Prod origin(s) | **Yes** |
| `DATABASE_URL` | Neon **staging** | Neon **production** | **Yes — never share** |
| `CRON_SECRET` | Preview-only secret | Production-only secret | **Yes** |
| `JWT_SECRET` | Preview-only secret | Production-only secret | **Yes** |
| `EMAIL_SYNC_ENCRYPTION_KEY` / `EMAIL_SYNC_WEBHOOK_SECRET` | Preview-only | Production-only | **Yes** |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Preview OAuth client (or same client with both redirect URIs) | Production OAuth client | Recommended |
| `CLOUDINARY_*` | Separate cloud/folder recommended | Production cloud | Recommended |
| `APP_TIMEZONE`, `ALLOWED_EXTENSION_IDS`, `JWT_EXPIRES_IN` | Same | Same | No |

**Rule of thumb:** never let a Preview deployment hold a Production secret or a Production database URL.

---

## 4. PREVIEW DOMAIN & GOOGLE OAUTH CALLBACK FORMAT

**Canonical Preview origin (use the stable branch alias):**

```
https://<project>-git-<branch>-<team>.vercel.app
```

**OAuth callback that MUST be registered in Google Cloud Console:**

```
https://<preview-branch-alias>/api/auth/google/callback
```

**Steps (Google Cloud Console → APIs & Services → Credentials → OAuth 2.0 Client):**
1. Add **Authorized JavaScript origins**: `https://<preview-branch-alias>` (scheme + host, no trailing slash, no path).
2. Add **Authorized redirect URIs**: `https://<preview-branch-alias>/api/auth/google/callback` (exact, full path).
3. Google does **not** support wildcards in redirect URIs — each preview origin must be added explicitly. To avoid re-editing Google for every ephemeral URL, use the **branch alias** or a **custom preview domain**.
4. Repeat for Production with `https://<prod-domain>/api/auth/google/callback`.
5. Set `NEXT_PUBLIC_APP_URL` (Preview scope) to `https://<preview-branch-alias>` so the app derives the same callback URL, then **redeploy** (public vars are compiled at build time).

> If `NEXT_PUBLIC_APP_URL` and the Google-registered redirect URI do not match **exactly**, Google returns `redirect_uri_mismatch`.

---

## 5. `ALLOWED_ORIGINS` — EXACT CONFIGURATION

Enforced by `lib/security/corsPolicy.ts` (used by `proxy.ts` and `lib/applyAgent/cors.ts`).

**Format rules:**
- Comma-separated list of **exact** origins.
- Each entry: `scheme://host[:port]` — **no** trailing slash, **no** path, **no** wildcard.
- Matching is **exact** (case-sensitive; scheme included). Subdomains must be listed individually.
- A `*` entry is **ignored** (never trusted, never emitted).
- If the variable is **missing or empty → fail closed** (no cross-origin caller is trusted). There is **no localhost fallback in production**.
- Only the **exact trusted origin** is echoed in `Access-Control-Allow-Origin`; untrusted origins get **no** ACAO header.

**Preview:**
```
ALLOWED_ORIGINS=https://<project>-git-<branch>-<team>.vercel.app
```
Add any additional first-party origins (e.g. a custom preview domain) comma-separated:
```
ALLOWED_ORIGINS=https://<project>-git-<branch>-<team>.vercel.app,https://preview-<your-domain>
```

**Production:**
```
ALLOWED_ORIGINS=https://<prod-domain>
```

> Because preview URLs are ephemeral, exact-origin CORS will **not** match a fresh `-<hash>-` URL. Use the branch alias (stable) or a custom preview domain for reliable preview testing.

---

## 6. `ALLOWED_EXTENSION_IDS` — REQUIREMENTS (if the browser extension is used)

- The Apply-Agent routes (`/api/extension/*`, `/api/agent/*`) are called by the browser extension with a `chrome-extension://<id>` / `moz-extension://<id>` origin.
- **Production and Preview fail closed** for extension origins unless the exact ID(s) are configured:
  ```
  ALLOWED_EXTENSION_IDS=<32-char-extension-id>[,<another-id>]
  ```
- The ID is the part **after** the `chrome-extension://` scheme (32 lowercase a–p characters for Chrome). Do not include the scheme.
- If the extension is **not** used, **leave `ALLOWED_EXTENSION_IDS` unset** (all extension origins are rejected).
- Values are the **same** for Preview and Production (the published extension ID does not change per environment).
- Alternatively, a full extension origin may be listed directly in `ALLOWED_ORIGINS` (exact match).

---

## 7. GENERATING STRONG `JWT_SECRET` AND `CRON_SECRET` (securely)

Generate **locally**, paste into Vercel, and never commit them. Use a **different** value per environment (Preview ≠ Production).

**Recommended (URL-safe, ≥32 chars) — Node (already available):**
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

**OpenSSL (note: base64 output may contain `+ / =`):**
```bash
openssl rand -base64 48
```

**Windows PowerShell (no extra tools):**
```powershell
[Convert]::ToBase64String([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
```

Guidance:
- Minimum 32 characters; 48 bytes of entropy is recommended.
- Prefer **base64url**/hex to avoid URL-encoding issues (`CRON_SECRET` can also be passed as `?secret=`).
- Generate **four** values: `JWT_SECRET` (Preview + Prod) and `CRON_SECRET` (Preview + Prod).
- Vercel Cron automatically sends `Authorization: Bearer <CRON_SECRET>` when `CRON_SECRET` is defined — this is what the endpoints validate (`app/api/cron/*`).
- Store the values in a password manager; do not paste them into code, docs, tickets, or chat.
- Rotate by setting a new value in Vercel and redeploying — never rotate automatically during this task.

---

## 8. PRISMA GENERATION DURING BUILD — CONFIRMED

- `package.json` build script: **`"build": "prisma generate && next build"`** — confirmed.
- A production build was executed during verification and the log showed **`✔ Generated Prisma Client (v7.9.1)`** followed by a successful Next.js build.
- Vercel runs `npm run build` by default, so Prisma generation runs on **every** Preview and Production build (no `postinstall` hook required).
- Keep the Vercel **Build Command** as `npm run build` (do not override it with a bare `next build`).

---

## 9. CRON SAFETY — PREVIEW CANNOT EXECUTE PRODUCTION REWARD CRONS

`vercel.json` schedules only reward-related jobs:
```json
{ "crons": [
  { "path": "/api/cron/weekly-rewards", "schedule": "30 12 * * 6" },
  { "path": "/api/cron/monthly-recognition", "schedule": "0 19 1 * *" }
] }
```
(`/api/cron/opportunity-lifecycle` exists but is **not** scheduled.)

Layered protection (defence in depth):

| Layer | Mechanism | Effect |
|-------|-----------|--------|
| 1. Platform | Vercel **Cron Jobs are triggered for the Production deployment only**; Preview deployments do not run scheduled crons | Preview does not auto-execute reward jobs |
| 2. Separate secret | Use a **Preview-only `CRON_SECRET`** (≠ Production value) | A Production cron invocation (carrying the Production secret) is rejected by Preview and vice-versa |
| 3. Separate database | Preview `DATABASE_URL` points at Neon **staging** | Even a manual trigger cannot mutate production data |
| 4. Fail-closed code | `app/api/cron/*`: missing `CRON_SECRET` → **500/401**; wrong secret → **401**; plus schedule-window validation | No endpoint performs reward work without authorization |
| 5. Not scheduled | `opportunity-lifecycle` is absent from `vercel.json` | Not auto-invoked |

**Verified in code and by live probing** (from the checklist): all three cron endpoints return 401/500 without valid authorization and perform no reward distribution.

**Operator rules:**
- Confirm in **Vercel Dashboard → Project → Settings → Cron Jobs** that crons are attached to the Production deployment only.
- Do **not** manually invoke `/api/cron/weekly-rewards` or `/api/cron/monthly-recognition` against Preview with the Production secret, and never point Preview at the production database.
- Never run reward/cron endpoints against production from this setup process.

---

## 10. NEON STAGING DATABASE & CONNECTION POOLING

**Create an isolated staging database (choose one):**
- **Option A (recommended):** In Neon, create a **branch** off `main` (e.g. `preview`) — instant, copy-on-write, fully independent.
- **Option B:** Create a separate Neon **project** for staging.

**Connection strings:**
- `DATABASE_URL` (Preview) → the **staging** connection string.
- Use the **Neon pooled endpoint** (host contains `-pooler`) for serverless runtime connections.
- Keep a **direct** (non-pooled) URL for migrations/admin, if/when migrations are introduced.
- Include `sslmode=require`; the app already enforces `rejectUnauthorized: true` (`lib/prisma.ts`), so TLS verification is on.

**Why pooled matters (serverless):**
- `lib/prisma.ts` creates a `pg` `Pool` per instance with `max = DB_POOL_MAX || 75`.
- Vercel scales to many concurrent function instances; **75 × N instances** can exhaust Neon's connection limit.
- **Set `DB_POOL_MAX=1`–`5`** in Vercel for Preview (and Production) — this is a documented recommendation, not a blind change (no code was modified).

**Pooling checklist:**
1. Neon staging branch created; **do not** reuse the production branch.
2. Preview `DATABASE_URL` = staging **pooled** endpoint (+ `sslmode=require`).
3. `DB_POOL_MAX=1`–`5` set for Preview.
4. Confirm no Preview variable holds a production connection string.

> Do **not** run `prisma migrate deploy` / `db push` as part of this setup. Note: the repo has **no `prisma/migrations` baseline**; production migrations require a reviewed baseline first (out of scope here).

---

## 11. SAFE PREVIEW TESTING STEPS

Run these **after** the Preview deployment succeeds, against the **Preview** URL only.

1. **Build sanity** — confirm the Vercel build log contains `Generated Prisma Client` and ends successfully.
2. **Env presence** — in Vercel → Deployment → Functions, confirm the required Preview variables exist (names only). Do not print values.
3. **App loads** — open `https://<preview-branch-alias>/` and `/login`; confirm no runtime error page.
4. **CORS preflight (trusted)** — should echo the origin:
   ```bash
   curl -s -D - -o NUL -X OPTIONS \
     -H "Origin: https://<preview-branch-alias>" \
     -H "Access-Control-Request-Method: POST" \
     https://<preview-branch-alias>/api/auth/login
   ```
   Expect `204` with `access-control-allow-origin: https://<preview-branch-alias>`.
5. **CORS preflight (untrusted)** — must NOT echo the origin:
   ```bash
   curl -s -D - -o NUL -X OPTIONS \
     -H "Origin: https://evil.example.com" \
     -H "Access-Control-Request-Method: POST" \
     https://<preview-branch-alias>/api/auth/login
   ```
   Expect `204` **with no** `access-control-allow-origin` header.
6. **Cron authorization (do NOT trigger a real run)** — verify fail-closed only:
   ```bash
   curl -s -o NUL -w "%{http_code}\n" -X POST https://<preview-branch-alias>/api/cron/weekly-rewards
   ```
   Expect `401` (or `500` if `CRON_SECRET` is unset in Preview). **Never** send the valid secret — that would execute reward logic against staging.
7. **Auth flows** — register a throwaway student, log in, confirm a session; verify privileged self-registration returns **403**.
8. **OAuth** — complete one Google sign-in against the Preview callback; confirm the JWT is not present in the URL and the session cookie is HttpOnly.
9. **Database isolation** — verify any records created land in the **staging** branch, not production.
10. **Cleanup** — remove throwaway test accounts/data from the staging branch.

**Do not** on Preview: run reward distribution, apply migrations, use production secrets, or load-test against the production database.

---

## 12. COMPLIANCE

| Constraint | Status |
|-----------|--------|
| No Vercel settings modified | Honored |
| No Neon settings modified | Honored |
| No environment files modified | Honored |
| No production infrastructure touched | Honored |
| No deployment performed | Honored |
| No database migrations run | Honored |
| No secret values printed or invented | Honored |
| Documentation only | Honored |

---

**Prepared:** November 10, 2026
**Status:** COMPLETE
