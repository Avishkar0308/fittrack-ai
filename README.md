# FitTrack AI

FitTrack AI is an AI-powered personal fitness and nutrition platform being built phase by phase. This repository currently contains **Phase 1: Project Foundation**, **Phase 2: Calculation Engine**, **Phase 3: Nutrition System**, **Phase 4: Workout System**, **Phase 5: Workout Tracking**, **Phase 6: Body Progress**, **Phase 7: Supplement Education Centre**, **Phase 8: AI Assistant**, **Phase 9: Quality, Accessibility, Privacy & Security** and **Phase 10: Deployment Preparation** (v1.0.0).

Phase 1 provides a runnable React frontend, FastAPI service, Supabase Auth integration, profile management, a guided personal fitness assessment, a dashboard foundation, and a PostgreSQL schema with Row Level Security plus foundational tables for later phases. Phase 2 adds BMI, BMR, TDEE/maintenance, safety-capped goal calories, macro targets and weekly weight-change estimates. Phase 3 adds a shared Indian food database, personalised meal plans, substitutions, daily food logging and grocery lists. Phase 4 adds a shared exercise library, a personalised weekly workout generator, exercise substitutions and progressive-overload guidance. Phase 5 adds workout session logging, personal records, strength-progression charts and next-session recommendations from real logged history. Phase 6 adds weekly weigh-ins/measurements, rolling averages, weekly/monthly comparisons, goal-aware progress interpretation with strength/nutrition context, and private progress-photo metadata. Phase 7 adds an evidence-based supplement education centre: a 20-supplement library with Indian food alternatives, food-first personalised guidance buckets, stack logging with safety flags, and a high-risk/avoid section — educational only, never prescribing. Phase 8 adds a data-grounded local AI assistant: deterministic insights, a weekly report with three prioritised actions, and chat grounded in logged data (missing data is never treated as zero), with an optional server-side OpenAI-compatible external adapter (e.g. local Ollama) that is disabled by default. Phase 9 hardens quality: CI, security headers/rate limits, accessibility fixes (44px targets, mobile overflow), export/delete local-data controls and privacy/security documentation. Phase 10 prepares production deployment: Vercel config with security/cache headers, a Render Blueprint (plus Dockerfile), a Supabase migration/auth runbook with verification queries, an environment-variable matrix, and a step-by-step go-live checklist — the owner only needs to create the free Supabase/Render/Vercel projects and paste keys (see `docs/DEPLOYMENT.md`).

> The AI assistant runs locally with no API key; an external AI endpoint is optional and server-side only (see `docs/AI_ASSISTANT.md`).

## Phase 1–10 features

- Registration and login with Supabase Auth when configured
- Clearly labelled local demo mode when Supabase environment variables are absent
- Multi-step fitness assessment collecting:
  - name, date of birth or age, height, weight and optional sex
  - goal, activity level, experience, workout location and available days
  - dietary preference, allergies, food budget and equipment
  - optional waist, chest, arm and thigh measurements
  - optional health and mobility considerations
- Profile editing
- Dashboard summarising goal, profile completeness, nutrition preference and training setup
- Beginner and Advanced experience modes
- Light and dark themes
- Responsive, accessible forms and navigation
- FastAPI health, metadata, assessment-validation and fitness-target calculation endpoints
- BMI with category and limitations
- Mifflin-St Jeor BMR, including a transparent range when sex is not provided
- TDEE/maintenance calories with activity multipliers and uncertainty range
- Safety-capped calorie targets with calorie floors and conservative mode
- Protein, carbohydrate and fat targets that approximately match target calories
- Estimated weekly weight-change range and structured safety warnings
- Dashboard/profile target cards in Beginner and Advanced modes, including local demo mode
- Shared Indian food database (57 foods) used by backend, frontend and Supabase seed
- Personalised breakfast/lunch/snack/dinner plans by target, diet, allergies, budget, goal and seed
- Meal substitutions ranked by calorie/protein similarity
- Daily food logging with search/filter, servings, removal and target progress bars
- Grocery list aggregation for 1–14 days in the UI, with copy/download
- Nutrition page in Beginner and Advanced modes, including local demo mode
- Shared exercise library (106 exercises: push/pull/legs/core/cardio/mobility/balance) used by backend, frontend and Supabase seed, with instructions, form cues, common mistakes, alternatives/progressions/regressions and caution tags; demonstration media is clearly labelled as planned
- Personalised weekly workout generator by goal, experience, age, location, days (1–7), equipment and health/mobility considerations, with warm-ups, cool-downs, rest days, RPE guidance and estimated durations
- Beginner full-body, push/pull/legs, upper/lower, mobility and conservative older-adult routines; home no-equipment plans never require gym machines
- Exercise substitutions respecting equipment, location, difficulty and caution areas
- Progressive-overload guidance from RPE, completed reps, recovery and pain flags — pain stops progression and loads never increase automatically
- Workouts page with schedule/session views, swaps, library search/filter and plan saving (localStorage, plus best-effort Supabase `workout_plans` sync), in Beginner and Advanced modes
- Workout session logging from a planned session, a duplicated session or a custom session: date/time, duration, sets with weight (kg/lb input, stored as kg), reps, duration/distance, RPE, completed/warm-up flags, notes, pain flag and recovery/energy/sleep readiness; edit/delete with full recompute
- Personal records per exercise (max weight, max reps at max weight, estimated 1RM via Epley for 1–12 reps, best set/session volume, longest duration/distance) with first-log baselines, tie handling and new-PR celebration
- Strength progression charts (Recharts) with accessible data tables, weekly volume/sessions, muscle-group volume, streaks and adherence vs planned days; no fake data, optional clearly-labelled sample data only on explicit click
- Next-session recommendations from logged history using Phase 4 progression rules — pain stops progression and suggestions are never applied without user confirmation
- Tracking page with history, PR board and analytics (localStorage demo mode, plus best-effort Supabase sync to `workout_sessions`/`exercise_sets`/`personal_records` under RLS)
- Weekly weigh-ins and measurements (weight kg/lb, waist/chest/arm/thigh/hip/neck cm/inches, body-fat % with method, resting heart rate, sleep/energy) with edit/delete, duplicate-date update-or-keep-both choice, assessment/latest prefill, range validation and confirm-before-saving warnings for implausible jumps
- Rolling 7/28-day weight averages, 7/28-day and since-start comparisons, least-squares trend with uncertainty, waist-to-height ratio, Recharts weight/measurement charts with accessible data tables, and honest insufficient-data states
- Goal-aware progress interpretation (fat loss, muscle gain, maintain, general fitness) combining waist trend with Phase 5 strength/consistency and Phase 3 nutrition adherence — missing context is reported as missing, never zero; rapid loss/gain flags prompt professional guidance
- Progress-photo metadata (date/pose/notes) with session-only local image preview and side-by-side comparison; images are never uploaded or persisted in this version, and the private Supabase Storage bucket/policies are designed in the Phase 6 migration
- Progress page (localStorage demo mode, plus best-effort Supabase sync to `body_measurements`/`progress_photos` metadata under RLS)
- Shared supplement database (20 supplements) used by backend, frontend and Supabase seed: evidence levels, studied dose ranges as general information, Indian food alternatives, cautions, interactions, dietary suitability, cost tiers, quality/anti-doping notes
- Personalised supplement guidance in food-first / may-be-worth-discussing / usually-unnecessary / avoid buckets from goal, diet, age, health notes, pregnancy/medication flags, protein gap and budget — performance suggestions suppressed for under-18s, older adults, pregnancy/breastfeeding, medical conditions and medication use; iron/vitamin D/B12 are test-first; output machine-checked against prescriptive language
- Supplement stack logging (dose, timing, frequency, start date, effects/side effects, professional-discussion flag) with daily check-in, 7-day adherence and safety flags for high-risk products, duplicate ingredients (for example caffeine across coffee/pre-workout/energy drinks) and missing professional discussion
- High-risk/avoid education for steroids, SARMs/prohormones, dangerous fat burners, extreme weight-loss products, hormone misuse and proprietary-blend test boosters — no instructions for use
- Supplements page in Beginner and Advanced modes (localStorage demo mode, plus best-effort Supabase sync to `supplement_logs` under RLS)
- Local AI assistant (no paid API key): deterministic insights and weekly report (wins, watch-outs, nutrition/training/body/recovery sections, 3 prioritised actions, missing-data checklist) from logged data, with data-used citations and uncertainty; copy/download as markdown
- Assistant chat with suggested questions and intents for progress, weight plateau, protein, consistency, next workout, recovery, supplement safety, meal ideas (diet/allergy/budget aware) and exercise alternatives; safety redirects for urgent symptoms, pain, eating-disorder signals and high-risk products
- Optional external AI adapter on the backend only (OpenAI-compatible, e.g. free local Ollama): disabled by default, aggregate metrics only, response safety validation, automatic fallback to the local engine
- Assistant page in Beginner and Advanced modes (localStorage conversation history with clear, plus best-effort Supabase sync to `ai_conversations` under RLS)
- Supabase/PostgreSQL schema with constraints, indexes, updated-at triggers and owner-only RLS policies
- Phase 9 quality hardening: GitHub Actions CI (backend + frontend tests, build, secret scan), backend security headers, request-size cap, rate limit, validation errors that never echo private input, CORS wildcard guard
- Accessibility: skip link, landmarks, aria-current nav, live regions, visible focus, reduced-motion support, 44px tap targets, AA contrast in both themes, chart data tables (see `docs/QUALITY.md`)
- Privacy controls: export local data as JSON (password hashes excluded) and delete all local data from Profile (see `docs/PRIVACY_SECURITY.md`)
- All panels lazy-loaded; initial bundle ~290 kB (gzip ~90 kB)
- Deployment-ready (Phase 10): `frontend/vercel.json`, `render.yaml`, `backend/Dockerfile`, bundled backend reference data so `backend/` deploys standalone, `scripts/verify_migrations.py`, full runbook in `docs/DEPLOYMENT.md`

## Technology

- **Frontend:** React, Vite, JavaScript, CSS, Lucide React, Recharts, Supabase JS
- **Backend:** Python, FastAPI, Pydantic
- **Database/Auth:** Supabase, PostgreSQL, Row Level Security
- **Planned later:** Pandas/NumPy/scikit-learn where appropriate

Recharts arrived in Phase 5, now that genuine tracked time-series data exists to chart.

## Repository structure

```text
fittrack-ai/
├── frontend/
│   ├── src/
│   │   ├── components/NutritionPanel.jsx
│   │   ├── components/WorkoutPanel.jsx
│   │   ├── components/TrackingPanel.jsx
│   │   ├── components/ProgressPanel.jsx
│   │   ├── components/SupplementPanel.jsx
│   │   ├── components/AssistantPanel.jsx
│   │   ├── lib/calculations.js
│   │   ├── lib/nutrition.js
│   │   ├── lib/workouts.js
│   │   ├── lib/tracking.js
│   │   ├── lib/progress.js
│   │   ├── lib/supplements.js
│   │   ├── lib/supabase.js
│   │   ├── lib/api.js
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── styles.css
│   ├── .env.example
│   ├── vercel.json
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── backend/
│   ├── app/
│   │   ├── calculations.py
│   │   ├── nutrition.py
│   │   ├── workouts.py
│   │   ├── tracking.py
│   │   ├── progress.py
│   │   ├── supplements.py
│   │   ├── assistant.py
│   │   ├── data.py
│   │   ├── data/ (bundled reference-data fallback)
│   │   ├── main.py
│   │   └── schemas.py
│   ├── tests/test_api.py
│   ├── .env.example
│   ├── Dockerfile
│   ├── requirements.txt
│   └── requirements-dev.txt
├── supabase/
│   └── migrations/
│       ├── 202612200001_phase1_foundation.sql
│       ├── 202612200002_phase3_nutrition.sql
│       ├── 202612200003_phase4_workouts.sql
│       ├── 202612200004_phase5_tracking.sql
│       ├── 202612200005_phase6_progress.sql
│       ├── 202612200006_phase7_supplements.sql
│       ├── 202612200007_phase8_assistant.sql
│       └── 202612200008_phase9_quality.sql
├── docs/
│   ├── API.md
│   ├── CALCULATIONS.md
│   ├── NUTRITION.md
│   ├── WORKOUTS.md
│   ├── TRACKING.md
│   ├── PROGRESS.md
│   ├── SUPPLEMENTS.md
│   ├── AI_ASSISTANT.md
│   ├── QUALITY.md
│   ├── PRIVACY_SECURITY.md
│   └── DEPLOYMENT.md
├── scripts/
│   ├── generate_food_seed.py
│   ├── generate_exercise_seed.py
│   ├── generate_supplement_seed.py
│   └── verify_migrations.py
├── shared/
│   ├── calculation-fixtures.json
│   ├── indian-foods.json
│   ├── exercises.json
│   └── supplements.json
├── render.yaml
├── .gitignore
└── README.md
```

## Run locally — demo mode

No Supabase project is required for a first local run. If the frontend Supabase variables are absent, the UI clearly labels itself **Local demo mode** and stores demo accounts/profiles only in that browser's local storage. Demo mode is for evaluation and development, not production authentication.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

### Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn app.main:app --reload --port 8000
```

Open:

- Health: `http://localhost:8000/health`
- API docs: `http://localhost:8000/docs`

## Run with Supabase

1. Create a Supabase project.
2. Open the Supabase **SQL Editor**.
3. Run, in order:

   ```text
   supabase/migrations/202612200001_phase1_foundation.sql
   supabase/migrations/202612200002_phase3_nutrition.sql
   supabase/migrations/202612200003_phase4_workouts.sql
   supabase/migrations/202612200004_phase5_tracking.sql
   supabase/migrations/202612200005_phase6_progress.sql
   supabase/migrations/202612200006_phase7_supplements.sql
   supabase/migrations/202612200007_phase8_assistant.sql
   supabase/migrations/202612200008_phase9_quality.sql
   ```

   Verify order/checksums first with `python3 scripts/verify_migrations.py`.
   Full production instructions: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

4. Copy the frontend environment example:

   ```bash
   cp frontend/.env.example frontend/.env.local
   ```

5. Set:

   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-public-anon-key
   VITE_API_BASE_URL=http://localhost:8000
   ```

6. In Supabase **Authentication → URL Configuration**, add:
   - Site URL: `http://localhost:5173` for local development
   - Redirect URL: `http://localhost:5173`
   - Later, replace/add your production frontend URL.
7. Restart the Vite dev server.

Only the public anon key belongs in frontend configuration. **Never expose the Supabase service-role key in frontend code or commit it to GitHub.**

## Database and security

The migration creates:

`profiles`, `fitness_goals`, `body_measurements`, `food_items`, `meals`, `meal_logs`, `workout_plans`, `exercises`, `workout_sessions`, `exercise_sets`, `personal_records`, `supplements`, `supplement_logs`, `water_logs`, `sleep_logs`, `progress_photos`, and `ai_conversations`.

Security rules:

- A profile is created automatically for each new Supabase Auth user.
- User-owned tables use owner-only RLS policies based on `auth.uid()`.
- `food_items`, `exercises` and `supplements` are readable by authenticated users and are not client-writable through RLS.
- Foreign keys cascade private data when a profile/auth user is deleted.
- Constraints validate ranges and controlled values.
- Indexes support user/date and user/exercise lookups.
- `updated_at` triggers maintain modification timestamps.

## API

See [`docs/API.md`](docs/API.md), [`docs/NUTRITION.md`](docs/NUTRITION.md), [`docs/WORKOUTS.md`](docs/WORKOUTS.md), [`docs/TRACKING.md`](docs/TRACKING.md), [`docs/PROGRESS.md`](docs/PROGRESS.md), [`docs/SUPPLEMENTS.md`](docs/SUPPLEMENTS.md), [`docs/AI_ASSISTANT.md`](docs/AI_ASSISTANT.md), [`docs/QUALITY.md`](docs/QUALITY.md) and [`docs/PRIVACY_SECURITY.md`](docs/PRIVACY_SECURITY.md).

Current endpoints:

- `GET /health`
- `GET /api/v1/meta`
- `POST /api/v1/assessment/validate`
- `POST /api/v1/calculations/fitness-targets`
- `GET /api/v1/nutrition/foods`
- `POST /api/v1/nutrition/meal-plan`
- `POST /api/v1/nutrition/substitutions`
- `POST /api/v1/nutrition/grocery-list`
- `GET /api/v1/workouts/exercises`
- `POST /api/v1/workouts/plan`
- `POST /api/v1/workouts/substitutions`
- `POST /api/v1/workouts/progression`
- `POST /api/v1/tracking/sessions/analyse`
- `POST /api/v1/tracking/personal-records`
- `POST /api/v1/tracking/exercise-series`
- `POST /api/v1/tracking/weekly-summary`
- `POST /api/v1/tracking/next-session`
- `POST /api/v1/progress/analyse`
- `POST /api/v1/progress/comparison`
- `POST /api/v1/progress/series`
- `POST /api/v1/progress/validate-entry`
- `GET /api/v1/supplements`
- `POST /api/v1/supplements/guidance`
- `POST /api/v1/supplements/safety-check`
- `GET /api/v1/assistant/status`
- `POST /api/v1/assistant/insights`
- `POST /api/v1/assistant/weekly-report`
- `POST /api/v1/assistant/chat`

Authenticated profile persistence uses Supabase directly from the frontend under RLS. The backend does not handle passwords. Future authenticated backend features should verify Supabase JWTs server-side before accessing user data.

## Tests and build

Backend:

```bash
cd backend
.venv/bin/python -m pytest -q
```

Frontend:

```bash
cd frontend
npm test
npm run build
```

## Deployment

Phase 10 prepares everything that does not need the owner's accounts:
`frontend/vercel.json` (build, SPA rewrite, security/cache headers),
`render.yaml` (free Render web service, `/health` check), a
`backend/Dockerfile` alternative, and the full step-by-step runbook in
[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — Supabase project +
migrations, Render backend, Vercel frontend (root directory
`frontend`), env vars, CORS/redirect wiring, smoke-test checklist,
rollback and free-tier limits.

Live links (fill in after first deploy):

- Frontend: _not deployed yet_ (`https://<project>.vercel.app`)
- Backend health: _not deployed yet_ (`https://fittrack-ai-api.onrender.com/health`)

Screenshots in `docs/screenshots/` are local-only and are not part of
the deployed app or the GitHub push.

## Known limitations

- Not deployed yet: Supabase mode cannot be end-to-end verified until the owner creates the Supabase/Render/Vercel projects, runs all eight migrations and supplies the project URL + anon key (runbook: `docs/DEPLOYMENT.md`). Until then the app runs in clearly labelled local demo mode.
- Local demo mode is browser-only and must not be treated as production authentication or secure health-data storage.
- The backend validates assessments and calculates targets/plans; authenticated profile persistence remains frontend-to-Supabase under RLS.
- Calculation results are estimates. Activity level, body composition, health, medication and adherence can make real needs differ.
- Pregnancy calorie additions are not guessed; pregnancy/breastfeeding targets stay at estimated maintenance with professional-guidance warnings.
- Imperial units can be recorded as a preference; assessment forms collect metric values, while workout weights can be entered in lb and are stored as kg.
- Progress-photo images are not uploaded or persisted yet: only metadata syncs, previews are session-only, and the private Storage bucket/policies in the Phase 6 migration await an upload UI. The Phase 6 migration/sync is not yet live-tested.
- Meal plans are educational estimates, not medical diet prescriptions. Supplement content is educational only and never prescriptive (see `docs/SUPPLEMENTS.md`); the Phase 7 migration/sync is not yet live-tested. The Phase 8 assistant is a deterministic local engine (keyword intents, grounded in logged data); the optional external adapter and Phase 8 migration/sync are not yet live-tested (see `docs/AI_ASSISTANT.md`).
- Workout plans are educational starting points, not rehabilitation prescriptions. Demonstration media is planned (written instructions and demo cues only), caution screening is keyword-based, and progression guidance depends on honest RPE/recovery reporting. Estimated 1RM (Epley, 1–12 reps) is a trend estimate, not a tested maximum; the Phase 5 Supabase migration/sync is not yet live-tested.

## Roadmap

1. **Phase 1 — Foundation:** auth, profile, assessment, dashboard, schema ✅
2. **Phase 2 — Calculation engine:** BMI, BMR, TDEE, calories, macros, safety validation ✅
3. **Phase 3 — Nutrition:** Indian food database, meal planner, logs, grocery list ✅
4. **Phase 4 — Workouts:** exercise library and personalised generator ✅
5. **Phase 5 — Tracking:** sessions, sets, PRs and strength progression ✅
6. **Phase 6 — Body progress:** weekly measurements and comparisons ✅
7. **Phase 7 — Supplements:** evidence, risks and food alternatives ✅
8. **Phase 8 — AI assistant:** data-grounded insights and weekly reports ✅
9. **Phase 9 — Quality:** accessibility, privacy, security and calculation testing ✅
10. **Phase 10 — Deployment:** Vercel/Render/Supabase configs and runbook prepared ✅ (owner go-live pending)

## Health note

FitTrack AI provides educational fitness information. It does not diagnose medical conditions, prescribe supplements or replace advice from a qualified clinician, physiotherapist or registered dietitian.
