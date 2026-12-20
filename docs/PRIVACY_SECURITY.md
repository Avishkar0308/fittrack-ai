# Privacy and security — Phase 9

## Where data lives

### Demo mode (no Supabase configured)
Everything stays in the browser's `localStorage` under `fittrack*` keys:
demo accounts (email + SHA-256 password hash — **not** production-grade
auth), profiles, food logs, plans, workout sessions, measurements,
supplement stack and assistant history. Anyone with access to the device
and browser profile can read it. Demo mode is for evaluation only.

### Supabase mode
Auth and rows live in the owner's Supabase project. The frontend uses
only the public anon key; Row Level Security decides access:

- Every user-owned table has owner-only policies (`user_id = auth.uid()`,
  profiles keyed by `id = auth.uid()`).
- Reference tables (`food_items`, `exercises`, `supplements`) are
  readable by authenticated users and not client-writable.
- The `progress-photos` Storage bucket is private with owner-folder
  policies; Phase 9 forces it private even if it pre-existed as public
  and revokes default `anon` table grants (defence in depth).
- Deleting the auth user/profile cascades to private rows via foreign
  keys. There is no in-app account-deletion button yet — deletion is via
  Supabase Auth admin or a future phase; this is a known limitation.

Local copies are still kept in the browser for offline/demo continuity
and best-effort sync; sync failures are shown in the UI, never silent.

## Your controls (Profile → "Your data on this device")

- **Export my local data** downloads all local FitTrack data as JSON.
  Demo password hashes are always excluded.
- **Delete my local data** (with confirmation) removes every FitTrack
  key from the browser and signs out locally. It does **not** delete
  Supabase server-side data, and the UI says so.

## Backend API

The FastAPI service is stateless analysis over client-supplied payloads;
it stores nothing and never sees passwords.

- CORS origins come from `CORS_ORIGINS` (default: localhost dev only);
  a `*` entry is dropped, never combined with credentials.
- Security headers on every response: `nosniff`, `X-Frame-Options: DENY`,
  `Referrer-Policy: no-referrer`, restrictive CSP and Permissions-Policy;
  HSTS when `APP_ENV=production`.
- Request bodies are capped at 1 MB (413); a generous per-IP rate limit
  (default 1000/min, `RATE_LIMIT_PER_MINUTE`) blunts abuse. Enforce real
  limits at the reverse proxy in production.
- Validation errors never echo submitted values (payloads may contain
  health notes); unhandled errors return a generic 500.
- Free-text fields are length-capped in schemas (chat 2000 chars, health
  notes 2000 chars, names 120 chars, lists bounded).

## AI assistant data flow

- Default: the deterministic local engine runs in the browser/backend
  with no external calls and no API key.
- Optional external adapter (disabled by default): server-side only,
  key in backend env, sends **aggregate metrics only** (never raw logs,
  names or free-text health notes), safety intents are never sent
  externally, responses are safety-validated with local fallback.
  Pointing it at a hosted provider means those aggregates leave your
  infrastructure — a local Ollama endpoint avoids that.

## Secrets hygiene

- `.env*` files are git-ignored except `.env.example` placeholders.
- No service-role key, AI key or JWT secret belongs in frontend code;
  CI fails if those identifiers appear under `frontend/src`.
- The Supabase anon key is public by design; RLS is the protection.

## Known limitations

- Migrations and Supabase sync are not yet live-tested against a real
  project; RLS is audited in SQL, not yet proven end-to-end.
- Demo-mode password hashing is unsalted SHA-256 in localStorage —
  evaluation only, never reuse a real password there.
- No in-app Supabase account deletion, data-export from server rows, or
  audit logging yet (deployment phase).
- Backend endpoints are unauthenticated stateless analysis; if they ever
  access user data, Supabase JWT verification must be added first.
