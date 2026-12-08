# Security Policy & Threat Model — TripSplit

## Core Security Guarantees

1. **Zero Committed Secrets**
   - Only public browser-safe variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) are read via `import.meta.env`.
   - Service-role / admin database keys are never placed in frontend code, Dockerfiles, or repository history.
   - `.env` and `.env.*` (except `.env.example`) are strictly excluded via `.gitignore` and `.dockerignore`.

2. **XSS Prevention**
   - Zero use of `dangerouslySetInnerHTML`, `innerHTML`, or `outerHTML` anywhere in React components.
   - Dynamic Leaflet map markers, tooltips, and popups (`src/components/RouteMap.tsx`) construct safe DOM nodes via `document.createElement` + `textContent` instead of raw HTML string interpolation.
   - Pure output encoding helpers (`src/lib/sanitize.ts`) are verified with automated XSS unit tests.

3. **CSV Formula Injection Mitigation (OWASP CWE-1236)**
   - `sanitizeCsvCell` in `src/lib/sanitize.ts` prefixes non-numeric cell values starting with `=`, `+`, `-`, `@`, `\t`, or `\r` with `'` before RFC-4180 quoting so exported `.csv` files cannot trigger formula execution in Excel or Google Sheets.

4. **Deep-Link & Input Validation**
   - `buildUpiUri` validates UPI VPA format (`name@bank`), clamps non-negative integer minor units, strips ASCII control characters, and URL-encodes query parameters with `URLSearchParams`.
   - Join codes are normalized to uppercase alphanumeric characters (`[A-Z0-9]{4,16}`).
   - Database tables enforce PostgreSQL `CHECK` constraints (positive amounts, valid enums, non-self settlement payments, text length bounds).

5. **Financial Integrity & Concurrency Control**
   - All money is represented strictly as integer minor units (`BIGINT` paise/cents) — zero floating-point math and zero LLM-computed arithmetic.
   - `upsert_expense_with_splits` executes atomically inside PostgreSQL, rejecting any write on a closed trip or where `SUM(share_cents) <> amount_cents`.
   - `upsert_expense_with_splits` and `update_stop_safe` enforce optimistic concurrency via `SELECT ... FOR UPDATE` + `version` matching (`CONFLICT_VERSION`).
   - All PL/pgSQL RPCs pin `SET search_path = public` to prevent search-path hijacking.

6. **HTTP Security Headers**
   - Configured in both `vercel.json` and `nginx.conf`: strict `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Strict-Transport-Security`, and `Permissions-Policy`.

7. **Collaborative RLS Scope (Hackathon Evaluator Access vs. Production Auth)**
   - Per the hackathon specification, evaluators access pre-filled and newly created trips immediately via shareable link or join code without email-verification friction. Therefore, the live demo enables Row-Level Security with open link-based collaborative policies.
   - For multi-tenant authenticated production rollouts, replace `open_all` policies with `auth.uid()` membership checks (`EXISTS (SELECT 1 FROM public.members WHERE trip_id = <table>.trip_id AND user_id = auth.uid())`) and enforce `role = 'admin'` checks inside `upsert_expense_with_splits` when `override = true`.

8. **Dependency Hygiene**
   - Production dependency tree reports **0 known vulnerabilities** (`npm audit --omit=dev`).
   - External API calls (Esri map tiles, Nominatim geocoding) degrade gracefully offline to built-in vector schematics and curated local datasets.
