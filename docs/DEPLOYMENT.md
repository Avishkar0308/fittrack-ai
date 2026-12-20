# Deployment runbook (Phase 10)

FitTrack AI v1.0.0 is deployment-ready. Everything that can be prepared
without accounts is in the repo:

| Piece | Config in repo | Host |
| --- | --- | --- |
| Frontend (React/Vite) | `frontend/vercel.json` | Vercel (free) |
| Backend (FastAPI) | `render.yaml`, `backend/Dockerfile` | Render (free web service) |
| Database/Auth/Storage | `supabase/migrations/` (8 files) | Supabase (free) |
| CI | `.github/workflows/ci.yml` (add manually, see §9) | GitHub Actions |

What only the owner can do: create the Supabase, Render and Vercel
accounts/projects, paste the keys into their dashboards, and run the
migrations. No step below needs a paid plan. Each dashboard works on a
phone browser, but copying SQL and keys is easier on a laptop.

**Order matters:** Supabase first (you need its URL + anon key), then
Render (you need its URL), then Vercel, then one CORS/redirect-URL
update pass.

```text
Browser ──► Vercel (frontend, static)
              │  Supabase JS (auth + data, RLS) ──► Supabase
              └─ optional API calls ──────────────► Render (FastAPI)
```

The frontend works fully without the backend (all logic is mirrored in
the browser); the API mirrors the same engines for API consumers and
hosts the optional external-AI adapter.

## 1. Environment variable matrix

| Variable | Where | Public? | Example / notes |
| --- | --- | --- | --- |
| `VITE_SUPABASE_URL` | Vercel + `frontend/.env.local` | Public | `https://abcd1234.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Vercel + `frontend/.env.local` | Public (RLS protects data) | anon key from Supabase → Settings → API |
| `VITE_API_BASE_URL` | Vercel + `frontend/.env.local` | Public | `https://fittrack-ai-api.onrender.com` (unset = `http://localhost:8000`) |
| `APP_ENV` | Render + `backend/.env` | No | `production` on Render |
| `CORS_ORIGINS` | Render + `backend/.env` | No | `https://your-frontend.vercel.app,http://localhost:5173` — never `*` |
| `RATE_LIMIT_PER_MINUTE` | Render + `backend/.env` | No | `1000` (`0` disables) |
| `FITTRACK_SHARED_DIR` | optional | No | Override reference-data folder; normally unset |
| `SUPABASE_URL` | Render (future JWT checks) | No | Not required today |
| `SUPABASE_JWT_SECRET` | Render only | **Secret** | Not required today; never in frontend |
| `AI_ASSISTANT_ENABLED` | Render + `backend/.env` | No | `false` (default) |
| `AI_API_BASE_URL` | Render only | No | OpenAI-compatible endpoint, e.g. local Ollama |
| `AI_MODEL` | Render only | No | e.g. `llama3.1` |
| `AI_API_KEY` | Render only | **Secret** | Never in frontend, never committed |
| `PYTHON_VERSION` | Render (set in `render.yaml`) | No | `3.12.7` |
| `PORT` | Injected by Render | No | Do not set manually |

Rules: every `VITE_*` value is baked into the public browser bundle.
The Supabase **service-role key must never** appear in the frontend, in
Vercel env vars, or in git. It is not needed anywhere in this app today.

## 2. Supabase project

1. Go to [supabase.com](https://supabase.com) → **Start your project** →
   sign in with GitHub.
2. **New project**: name `fittrack-ai`, generate a strong database
   password and save it in a password manager (you rarely need it, but
   losing it is painful), region closest to you (e.g. Mumbai
   `ap-south-1`), free plan.
3. Wait for provisioning, then open **Project Settings → API** and note:
   - **Project URL** → `VITE_SUPABASE_URL`
   - **anon public key** → `VITE_SUPABASE_ANON_KEY`
   - Ignore the `service_role` key; do not copy it anywhere.

## 3. Run the migrations

Apply all eight files **in this exact order** (Phase 2 had no schema
change, so numbering jumps from phase1 to phase3):

```text
1. supabase/migrations/202612200001_phase1_foundation.sql
2. supabase/migrations/202612200002_phase3_nutrition.sql
3. supabase/migrations/202612200003_phase4_workouts.sql
4. supabase/migrations/202612200004_phase5_tracking.sql
5. supabase/migrations/202612200005_phase6_progress.sql
6. supabase/migrations/202612200006_phase7_supplements.sql
7. supabase/migrations/202612200007_phase8_assistant.sql
8. supabase/migrations/202612200008_phase9_quality.sql
```

Before applying, verify the local files (order + SHA-256 checksums):

```bash
python3 scripts/verify_migrations.py
```

### Option A — SQL Editor (simplest, works from a phone)

For each file in order: open the file on GitHub, copy its full
contents, paste into Supabase **SQL Editor → New query**, press **Run**,
and confirm "Success" before moving to the next file. The migrations
are written to be idempotent where practical, but still run them once,
in order, and do not skip any.

### Option B — Supabase CLI (laptop)

```bash
npm install -g supabase   # or: brew install supabase/tap/supabase
supabase login
supabase link --project-ref <your-project-ref>
supabase db push          # applies supabase/migrations/ in filename order
```

### Verify the database

Run these read-only checks in the SQL Editor:

```sql
-- Seed counts: expect 57 / 106 / 20
select (select count(*) from public.food_items)  as foods,
       (select count(*) from public.exercises)   as exercises,
       (select count(*) from public.supplements) as supplements;

-- All 17 app tables exist
select count(*) from information_schema.tables
where table_schema = 'public';
-- (17 app tables; more only if you added your own)

-- RLS enabled on every public table: expect 0 rows
select tablename from pg_tables
where schemaname = 'public' and rowsecurity = false;

-- Progress-photo bucket exists and is private: expect public = false
select id, public from storage.buckets where id = 'progress-photos';

-- Policies present (owner-only user tables, read-only reference tables)
select tablename, policyname, cmd from pg_policies
where schemaname = 'public' order by tablename, policyname;
```

## 4. Supabase Auth settings

In **Authentication → URL Configuration**:

- **Site URL**: your Vercel URL once known (placeholder
  `http://localhost:5173` until then).
- **Redirect URLs**: add both
  - `http://localhost:5173`
  - `https://your-frontend.vercel.app`

In **Authentication → Providers → Email**: keep email/password enabled.
Decide on **Confirm email**: ON is safer for a public launch (users
must click a confirmation link; make sure the redirect URLs above are
set first), OFF is smoother for personal testing. The app handles both.


## 5. Backend on Render

`render.yaml` at the repo root is a Render Blueprint: free Python web
service, root directory `backend`, build `pip install -r
requirements.txt`, start `uvicorn app.main:app --host 0.0.0.0 --port
$PORT`, health check `/health`, Python 3.12.7. Reference data ships
inside `backend/app/data/`, so the service boots even though only the
`backend/` folder is the root directory.

1. Go to [render.com](https://render.com) → sign in with GitHub.
2. **New → Blueprint** → connect the `fittrack-ai` repository → Render
   reads `render.yaml` → **Apply**.
3. When prompted for `sync: false` variables, leave the AI/Supabase
   secrets blank (assistant stays local-only, which is the default).
4. Wait for the first deploy, then open
   `https://fittrack-ai-api.onrender.com/health` — expect
   `{"status":"ok","service":"fittrack-ai-api","version":"1.0.0","phase":10}`.
   (Your exact subdomain is shown in the Render dashboard.)
5. Note the service URL for `VITE_API_BASE_URL` in the next step.

Manual alternative (no Blueprint): **New → Web Service** → repo →
root directory `backend`, runtime Python, build/start commands as
above, instance type Free, health check path `/health`, then add the
env vars from §1. A `backend/Dockerfile` is also provided if you ever
prefer a Docker deploy.

## 6. Frontend on Vercel

`frontend/vercel.json` already sets the Vite build, `dist` output, SPA
rewrite, security headers (including a CSP that allows Supabase and
Render) and immutable caching for hashed assets.

1. Go to [vercel.com](https://vercel.com) → sign in with GitHub →
   **Add New → Project** → import `fittrack-ai`.
2. **Root Directory**: `frontend` (click Edit and select it — this is
   the step people miss). Framework preset: Vite (auto-detected).
3. **Environment Variables** — add all three from §1:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_API_BASE_URL` = your Render URL from §5
4. **Deploy**. When it finishes, open the production URL
   (`https://<project>.vercel.app`) and confirm the app loads and does
   **not** say "Local demo mode" (that label means the Supabase vars
   are missing — check step 3 and redeploy; env changes need a redeploy
   because Vite bakes them in at build time).

## 7. Wire CORS and redirects (one update pass)

Now that both URLs exist:

1. Render → service → **Environment** → set
   `CORS_ORIGINS=https://<project>.vercel.app,http://localhost:5173`
   → save (triggers redeploy).
2. Supabase → **Authentication → URL Configuration** → Site URL =
   `https://<project>.vercel.app`; Redirect URLs include that URL and
   `http://localhost:5173`.
3. If you later add a custom domain (§10), repeat both updates with
   the new origin.

## 8. Smoke tests (test-user end-to-end checklist)

Use a throwaway email you control. Tick each step on the live site:

- [ ] `GET /health` on Render returns version `1.0.0`, phase `10`
      (first hit after idle can take ~30–60 s on the free tier).
- [ ] Sign up; confirm email if confirmation is enabled; log in.
- [ ] Complete the assessment; dashboard shows calorie/macro targets.
- [ ] Nutrition: generate a meal plan; log a food; grocery list loads.
- [ ] Workouts: generate a weekly plan; swap one exercise.
- [ ] Tracking: log a session with sets; PR board updates.
- [ ] Progress: add a weigh-in + waist measurement; chart renders.
- [ ] Supplements: open the library; guidance buckets show; log a
      stack item and see safety flags behave.
- [ ] Assistant: weekly report generates; ask "How is my progress?".
- [ ] Log out and back in: profile and logs are still there
      (proves Supabase persistence + RLS, not just local storage).
- [ ] Second account cannot see the first account's data.
- [ ] Phone check: no horizontal scrolling on any page; tap targets
      comfortable; dark mode readable.

If a sync note appears in the UI, the local copy is kept and the
message says so — check the browser console and Supabase logs, and
confirm all eight migrations ran.

## 9. CI workflow (manual add)

`.github/workflows/ci.yml` (backend tests, frontend tests + build,
secret scan) exists in the repo working copy but could not be pushed
by the GitHub integration used during development (it lacks workflow
permission). Add it once, manually:

1. GitHub → repo → **Add file → Create new file**.
2. Name it exactly `.github/workflows/ci.yml`.
3. Paste the contents of the local `.github/workflows/ci.yml`.
4. Commit to `main`. The **Actions** tab should show a CI run; all
   three jobs (backend, frontend, secret-scan) must pass.

## 10. Custom domain (optional)

- Vercel → Project → **Settings → Domains** → add your domain and
  follow the DNS instructions (usually a `CNAME` to
  `cname.vercel-dns.com`).
- Render custom domains need a paid instance type for the API; the
  `*.onrender.com` URL is fine to keep.
- After adding a domain, redo §7 with the new origin and update
  Supabase redirect URLs.

## 11. Rollback

- **Frontend**: Vercel → Deployments → previous deployment →
  **⋯ → Promote to Production** (instant, no rebuild).
- **Backend**: Render → service → **Events/Deploys** → previous deploy
  → **Rollback** (free tier keeps limited history; alternatively
  redeploy an older commit via Manual Deploy).
- **Database**: migrations are additive; there is no down-migration.
  Take a backup first (Supabase → Database → Backups; free tier has
  daily backups with short retention), and prefer forward-fix SQL over
  restoring. Never edit an already-applied migration file — add a new
  one and re-run `scripts/verify_migrations.py` after updating its
  expected list.

## 12. Free-tier limits and sleep behaviour

- **Render free web service** sleeps after ~15 minutes idle; the next
  request cold-starts (~30–60 s). The frontend does not depend on the
  API for core features, so users are unaffected; only API consumers
  notice. 750 free instance-hours/month covers one always-on service
  only if it never sleeps — expect sleep, or upgrade later.
- **Supabase free**: 500 MB database, 1 GB storage, project pauses
  after ~1 week of inactivity (restore from the dashboard; data is
  kept). Auth emails are rate-limited on the built-in sender — fine
  for personal use, add custom SMTP before a public launch.
- **Vercel Hobby**: generous bandwidth/build limits for a personal
  project; commercial use requires Pro.
- Keep secrets in dashboards only. If a key ever leaks: rotate it in
  Supabase/Render, update the dashboard values, redeploy.

## 13. Local production rehearsal

```bash
# Backend exactly as Render runs it
cd backend && PORT=8000 uvicorn app.main:app --host 0.0.0.0 --port $PORT
curl http://localhost:8000/health

# Frontend production build + preview (demo mode without env vars)
cd frontend && npm run build && npm run preview
```

With `frontend/.env.local` filled in (see `frontend/.env.example`),
the preview runs against your real Supabase project — use the §8
checklist against `http://localhost:4173` before going live.
