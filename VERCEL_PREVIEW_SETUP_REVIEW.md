# VERCEL PREVIEW SETUP REVIEW

**Document under review:** `VERCEL_PREVIEW_ENVIRONMENT_SETUP.md`
**Project:** AI Career Platform (ATLYX / CareerAI) · Next.js 16.3.0 · Prisma 7.9.1 · Neon PostgreSQL
**Review type:** Read-only verification against the current source code
**Date:** November 10, 2026

> **Scope compliance:** No code, environment variables, Vercel, Neon, Google Cloud or production infrastructure was modified. No secrets were printed or invented. No migrations, cron jobs or deployments were run. This document is analysis only.

---

## 0. METHOD

Every `process.env.*` reference was scanned in the runtime directories (`app/`, `lib/`, `components/`, `context/`, `types/`, `proxy.ts`, `next.config.ts`) and cross-checked against `scripts/`, `_verify/` and `.env.example`. Each guide claim was checked against the file and line shown below.

---

## 1. ENVIRONMENT VARIABLE NAMES, REQUIREMENTS & USAGE

**Result: PASS (with 3 corrections — see §7)**

### 1.1 Required variables — verified

| Guide variable | Code reference | Verdict |
|----------------|----------------|---------|
| `JWT_SECRET` | [lib/serverAuth.ts](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/serverAuth.ts#L6-L15) — throws at import if missing | PASS |
| `DATABASE_URL` | [lib/prisma.ts](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/prisma.ts#L15) · [prisma.config.ts](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/prisma.config.ts#L6) | PASS |
| `CRON_SECRET` | [weekly-rewards/route.ts](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/app/api/cron/weekly-rewards/route.ts#L26-L45) | PASS |
| `ALLOWED_ORIGINS` | [corsPolicy.ts](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/security/corsPolicy.ts#L54-L59) | PASS |
| `NEXT_PUBLIC_APP_URL` | [google/route.ts:5](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/app/api/auth/google/route.ts#L5) + 5 other files | PASS |
| `GOOGLE_CLIENT_ID` | [google/route.ts:4](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/app/api/auth/google/route.ts#L4) · `lib/emailSync/gmailService.ts:24,42,106` | PASS |
| `GOOGLE_CLIENT_SECRET` | [google/callback/route.ts:23](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/app/api/auth/google/callback/route.ts#L23) · `gmailService.ts` | PASS |
| `CLOUDINARY_CLOUD_NAME` / `_API_KEY` / `_API_SECRET` | [lib/cloudinary.ts:15-28](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/cloudinary.ts#L15-L28) | PASS |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | [lib/cloudinary.ts:16](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/cloudinary.ts#L16) | PASS |
| `APP_TIMEZONE` | [rewardConfig.ts:10](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/gamification/rewardConfig.ts#L10) · `xpConfig.ts:15` | **NEEDS CLARIFICATION** — code defaults to `'Asia/Kolkata'`, so this is OPTIONAL (see §7, C2) |

### 1.2 Conditional variables — verified

| Guide variable | Code reference | Verdict |
|----------------|----------------|---------|
| `EMAIL_SYNC_ENCRYPTION_KEY` | [lib/emailSync/crypto.ts:8-13](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/emailSync/crypto.ts#L8-L13) — throws if missing or `< 32` | PASS |
| `EMAIL_SYNC_WEBHOOK_SECRET` | [email-sync/webhook/route.ts:10-15](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/app/api/email-sync/webhook/route.ts#L10-L15) — 500 if missing/`< 32` | PASS |
| `ALLOWED_EXTENSION_IDS` | [corsPolicy.ts:62-64](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/security/corsPolicy.ts#L62-L64) | PASS |

### 1.3 Recommended / optional — verified

| Guide variable | Code reference | Verdict |
|----------------|----------------|---------|
| `DB_POOL_MAX` | [lib/prisma.ts:13](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/prisma.ts#L13) — default `75` | PASS |
| `OWNERSHIP_CHALLENGE_SECRET` | [ownershipService.ts:54](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/external-verification/ownershipService.ts#L54) — falls back to `JWT_SECRET` | PASS (guide's fallback note is correct) |
| `JWT_EXPIRES_IN` | [lib/serverAuth.ts:7](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/serverAuth.ts#L7) — default `'7d'` | PASS |
| `SMTP_HOST/PORT/SECURE/USER/PASSWORD`, `FROM_EMAIL` | [lib/email/email.service.ts:4-9,109](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/email/email.service.ts#L4-L9) | PASS |
| `TWILIO_*` (incl. `TWILIO_WHATSAPP_FROM`, `TWILIO_OPPORTUNITY_TEMPLATE_SID`) | `lib/whatsapp/twilio.provider.ts:56-60,117-121` · `whatsapp.service.ts:328` | PASS |
| `WHATSAPP_PROVIDER/ALLOW_REAL_SEND/DAILY_LIMIT/MONTHLY_LIMIT` | `whatsapp.service.ts:16,27-28` · `rateLimiter.ts:18-19` | PASS |
| `OPENAI_API_KEY` / `AI_API_KEY` / `AI_MODEL` | [extension/map-fields/route.ts:54,84](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/app/api/extension/map-fields/route.ts#L54) | PASS |
| `NEXT_PUBLIC_API_URL` | [lib/api.ts:4](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/api.ts#L4) | PASS |
| `CLOUDINARY_FOLDER` | [lib/cloudinary.ts:140](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/cloudinary.ts#L140) | PASS |
| `RATE_LIMIT_API_PER_MINUTE` / `_AUTH_PER_MINUTE` / `_SENSITIVE_PER_SECOND` | [lib/security/rateLimit.ts:109-117](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/security/rateLimit.ts#L109-L117) | PASS |
| `REDIS_URL`, `RATE_LIMIT_STORAGE` | **No runtime reference** (only `.env.example:173,177`) | **FAIL** — these are listed as usable but are code-unused (see §7, C1) |

### 1.4 "Do NOT set" list — verified

| Guide entry | Verdict |
|-------------|---------|
| `GOOGLE_CALLBACK_URL` | PASS — only in `.env.example:164`, never read by code |
| `AUTH_SECURITY_TEST_ALLOW_DB_WRITE`, `BADGE_DB_TESTS`, `RUN_DB_TESTS` | PASS — test-only (`lib/security/__tests__/authSecurityRegression.test.ts:72`, `scripts/test_gamification_suite.ts:48`, `scripts/test_checkin_streak_leaderboard_suite.ts:28`) |
| `NODE_ENV`, `LOCALAPPDATA`, `APP_URL` | PASS — platform/script only |
| `API_KEY`, `API_SECRET` — "used only by local scripts" | **FAIL (reasoning only)** — they ARE read at [lib/cloudinary.ts:22,28](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/cloudinary.ts#L22) as Cloudinary fallbacks (see §7, C3) |

---

## 2. GOOGLE OAUTH CALLBACK URL & REDIRECT FLOW

**Result: PASS**

- The guide's claim that the redirect URI is derived at runtime (`${NEXT_PUBLIC_APP_URL}/api/auth/google/callback`) is confirmed:
  - Initiation: [app/api/auth/google/route.ts:5-6](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/app/api/auth/google/route.ts#L5-L6)
  - Exchange (must match the same string): [app/api/auth/google/callback/route.ts:6,21](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/app/api/auth/google/callback/route.ts#L6-L21)
- `GOOGLE_CALLBACK_URL` is **not** referenced anywhere in runtime code — confirmed by repository-wide search (only `.env.example` and prior reports).
- Guide §4 callback format `https://<preview-branch-alias>/api/auth/google/callback` and the "no wildcards / exact match" note are correct.
- Post-login cookie handling matches the guide's testing expectation: HttpOnly, `secure` only in production, `sameSite: 'lax'` ([callback/route.ts:90-99](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/app/api/auth/google/callback/route.ts#L90-L99)). Note the guide's step-8 wording "JWT not present in the URL" is consistent — the flow redirects to `/auth/callback` with the token set as a cookie only.

---

## 3. CORS MATCHING, PREVIEW DOMAIN BEHAVIOR & EXTENSION ORIGINS

**Result: PASS**

- **Exact matching / fail-closed / no localhost fallback in production / wildcard rejected / `Vary: Origin` / ACAO omitted for untrusted** — all confirmed in [lib/security/corsPolicy.ts](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/security/corsPolicy.ts#L41-L145):
  - `parseCsv` drops empties **and** `*` → [L41-47](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/security/corsPolicy.ts#L41-L47)
  - fail-closed in production, dev-only localhost → [L54-59](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/security/corsPolicy.ts#L54-L59)
  - localhost rejected in production even if listed → [L98-99](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/security/corsPolicy.ts#L98-L99)
  - `Origin: null` rejected → [L93-94](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/security/corsPolicy.ts#L93-L94)
  - ACAO + `Allow-Credentials` only when trusted → [L138-142](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/security/corsPolicy.ts#L138-L142)
- **Guide §5 `ALLOWED_ORIGINS` rules** (comma list, `scheme://host[:port]`, no trailing slash/path/wildcard, exact/case-sensitive, individually-listed subdomains) — all correct.
- **Both consumers delegate to the single policy** — confirmed: [proxy.ts:3,19](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/proxy.ts#L3) and [lib/applyAgent/cors.ts:11](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/applyAgent/cors.ts#L11).
- **Extension origins** — schemes `chrome-extension://`, `moz-extension://`, `safari-web-extension://` gated by `ALLOWED_EXTENSION_IDS`, dev-only when unset ([L27,80-111](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/security/corsPolicy.ts#L27)). Guide §6 is accurate, including "a full extension origin may be listed directly in `ALLOWED_ORIGINS`" ([L101-103](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/security/corsPolicy.ts#L101-L103)).
- **Stable Preview domain behavior** — the "use the branch alias, ephemeral `-<hash>-` URLs will not match exact-origin CORS" instruction is correct behavior of the exact-match policy (code-consistent). Platform naming is a Vercel fact and could not be verified from the repo, but the guidance is sound.
- **Minor (not a change required):** a third, **unwired** implementation still reads `ALLOWED_ORIGINS` at [lib/security/csrf.ts:10](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/security/csrf.ts#L10). It is not referenced by any route (verified previously) and does not affect the guide.

---

## 4. PRISMA BUILD CONFIGURATION & NEON POOLED/DIRECT GUIDANCE

**Result: PASS**

- **Prisma generation during build — CONFIRMED:** [package.json:7](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/package.json#L7) → `"build": "prisma generate && next build"`. Vercel runs `npm run build`, so generation runs on every build. Guide §8 is correct.
- **`DB_POOL_MAX` default `75`/instance:** confirmed at [lib/prisma.ts:13](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/prisma.ts#L13). The recommendation to set `1`–`5` is consistent (guide correctly frames it as documentation, not a code change).
- **TLS:** `ssl: { rejectUnauthorized: true }` confirmed ([L16](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/prisma.ts#L16)) — guide's `sslmode=require` guidance is aligned.
- **Pooled vs direct endpoint** guidance is platform-level and correct for serverless (`pg` `Pool` per instance).
- **No `prisma/migrations` baseline** — confirmed by repository search; the guide's warning ("do not run `prisma migrate deploy` / `db push`; no baseline") is accurate.

---

## 5. CRON ROUTES, SCHEDULES & FAIL-CLOSED BEHAVIOR

**Result: PASS (with one precision note — see §7, C4)**

- **Schedules match `vercel.json` exactly:** [vercel.json:3-12](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/vercel.json#L3-L12) → `/api/cron/weekly-rewards` `30 12 * * 6`, `/api/cron/monthly-recognition` `0 19 1 * *`.
- **`opportunity-lifecycle` is not scheduled** — correct; it exists as a route but is absent from `vercel.json`.
- **Fail-closed (reward jobs):**
  - `weekly-rewards` POST: missing `CRON_SECRET` → **500**; wrong secret → **401** ([L37-45](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/app/api/cron/weekly-rewards/route.ts#L37-L45)).
  - `monthly-recognition` POST: same pattern ([L35-43](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/app/api/cron/monthly-recognition/route.ts#L35-L43)).
  - Both GET handlers require the same secret → **401**.
- **"Vercel Cron runs on the Production deployment only"** — correct platform behavior; layer 1 of guide §9 holds. This is a Vercel platform guarantee, not code-verifiable, and is stated as such.
- **Defence-in-depth layers** (separate secret, staging DB, idempotency) are consistent with the code.
- **Precision note:** `opportunity-lifecycle` behaves differently from the two reward jobs — it also authorizes `ADMIN`/`SUPER_ADMIN`/`PLACEMENT_CELL`/`HOD`/`MENTOR`, permits dev triggers, and returns **401** (not 500) when `CRON_SECRET` is unset ([opportunity-lifecycle/route.ts:22-49](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/app/api/cron/opportunity-lifecycle/route.ts#L22-L49)). The guide's blanket "`app/api/cron/*`: missing → 500/401; wrong → 401" is broadly true but not exact for this route. It is **not scheduled**, so this does not affect Preview cron safety.

---

## 6. MISSING VARIABLES, INCORRECT INSTRUCTIONS & UNSAFE TESTING STEPS

**Result: NEEDS CLARIFICATION (documentation corrections; no unsafe step found)**

- **Missing runtime variables:** none. Every runtime `process.env.*` name is covered by the guide (§1.3/§1.4 confirm only categorization issues, not omissions).
- **Unsafe testing steps (§11):** none found.
  - The cron probe (step 6) deliberately **does not** send the secret and expects 401/500 — correct and safe.
  - CORS preflight target `/api/auth/login` is covered by the proxy matcher `/api/auth/:path*` ([proxy.ts:33](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/proxy.ts#L33)), so steps 4–5 will produce the expected 204 responses.
  - Steps 2, 9, 10 explicitly prohibit printing values, reward runs, migrations and production DB usage.
- **Stale companion file (informational):** `.env.example` names several variables that the runtime does **not** read (`GOOGLE_CALLBACK_URL:164`, `RATE_LIMIT_STORAGE:173`, `REDIS_URL:177`, `EMAIL_FROM:111`, `EMAIL_FROM_NAME:114`, `EMAIL_SERVICE:93`, `TWILIO_WHATSAPP_NUMBER:131`, `ENABLE_*:210-213`, `LOG_LEVEL:202`, `SENTRY_DSN:198`). The guide correctly uses the **code** names (`FROM_EMAIL`, `TWILIO_WHATSAPP_FROM`), so this does not affect the guide — but it is why `REDIS_URL`/`RATE_LIMIT_STORAGE` slipped into §2.4.

---

## 7. CORRECTIONS NEEDED IN THE SETUP GUIDE

| # | Location in guide | Issue | Required correction |
|---|-------------------|-------|---------------------|
| **C1** | §2.4 row "`REDIS_URL`, `RATE_LIMIT_STORAGE`, `RATE_LIMIT_API_PER_MINUTE`, …" | `REDIS_URL` and `RATE_LIMIT_STORAGE` are **not referenced by any runtime code** (only `.env.example:173,177`). The three `RATE_LIMIT_*_PER_*` limits are used. | Split the row: keep the three `RATE_LIMIT_*` limits as Optional; move `REDIS_URL`/`RATE_LIMIT_STORAGE` to §2.5 "Do NOT set" (code-unused; in-memory limiter). |
| **C2** | §2.1 (`APP_TIMEZONE` = REQUIRED) | Code supplies a default: `'Asia/Kolkata'` ([rewardConfig.ts:10](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/gamification/rewardConfig.ts#L10), `xpConfig.ts:15`). | Reclassify `APP_TIMEZONE` as **OPTIONAL / Recommended** (defaults to `Asia/Kolkata`), not REQUIRED. |
| **C3** | §2.5 (`API_KEY`, `API_SECRET` — "used only by local scripts") | Incorrect reason: both are read as Cloudinary fallbacks ([lib/cloudinary.ts:22,28](file:///D:/Downloads/tom%20and%20jerry%20images%20300px%20height%20-%20Search%20Images_files/ai%20application%20assitent/ai-career-platform/lib/cloudinary.ts#L22)). | Keep the recommendation (do not set), but correct the rationale: "generic fallback names also read by `lib/cloudinary.ts`; set the explicit `CLOUDINARY_*` names instead." |
| **C4** | §9 layer 4 | The blanket statement is imprecise for `opportunity-lifecycle`, which also authorizes privileged roles and returns 401 (not 500) when the secret is missing. | Add a footnote clarifying that only the two **scheduled** reward jobs use the strict 500/401 fail-closed pattern; `opportunity-lifecycle` is not scheduled and additionally allows privileged roles. |
| **C5** | §1 (Node version) | No `engines` pin exists in `package.json`. | Optional: note that the Node version is set in Vercel project settings (not enforced by the repo). |

---

## 8. SECTION SCORECARD

| Guide section | Verdict |
|---------------|---------|
| §1 Vercel project settings | PASS (C5 optional) |
| §2 Env var checklist | **NEEDS CLARIFICATION** (C1, C2, C3) |
| §3 Preview vs Production values | PASS |
| §4 Preview domain & Google OAuth callback | PASS |
| §5 `ALLOWED_ORIGINS` | PASS |
| §6 `ALLOWED_EXTENSION_IDS` | PASS |
| §7 Generating `JWT_SECRET` / `CRON_SECRET` | PASS (no values printed/invented) |
| §8 Prisma generation during build | PASS |
| §9 Cron safety | **NEEDS CLARIFICATION (precision)** (C4) |
| §10 Neon staging & pooling | PASS |
| §11 Safe Preview testing | PASS |
| §12 Compliance | PASS |

---

## 9. FINAL VERDICT

**READY FOR MANUAL PREVIEW CONFIGURATION.**

The guide's core instructions are accurate and safe against the current codebase: the environment-variable inventory is complete, the Google OAuth callback derivation is correct, the CORS policy description matches `lib/security/corsPolicy.ts` exactly, Prisma generation is correctly described, cron fail-closed behavior is correctly stated, and no testing step is unsafe.

The five items above (C1–C5) are **documentation-accuracy corrections only** — none would break a Preview deployment or expose secrets. Apply C1–C3 before circulating the guide; C4 is a precision footnote; C5 is optional.

No code, environment variable, Vercel, Neon, Google Cloud or production setting was modified; no secrets were printed or invented; no migrations, cron jobs or deployments were run.
