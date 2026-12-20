# FitTrack AI

FitTrack AI is an AI-powered personal fitness and nutrition platform being built phase by phase. This repository currently contains **Phase 1: Project Foundation** and **Phase 2: Calculation Engine**.

Phase 1 provides a runnable React frontend, FastAPI service, Supabase Auth integration, profile management, a guided personal fitness assessment, a dashboard foundation, and a PostgreSQL schema with Row Level Security plus foundational tables for later phases. Phase 2 adds BMI, BMR, TDEE/maintenance, safety-capped goal calories, macro targets and weekly weight-change estimates in both the API and dashboard.

> Later modules — meal planning, workout generation, PR tracking, progress analytics, supplements and the AI assistant — are planned, not implemented yet.

## Phase 1–2 features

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
- Supabase/PostgreSQL schema with constraints, indexes, updated-at triggers and owner-only RLS policies

## Technology

- **Frontend:** React, Vite, JavaScript, CSS, Lucide React, Supabase JS
- **Backend:** Python, FastAPI, Pydantic
- **Database/Auth:** Supabase, PostgreSQL, Row Level Security
- **Planned later:** Recharts analytics, Pandas/NumPy/scikit-learn where appropriate, AI assistant integration

Recharts is intentionally not installed yet because there is no genuine tracked time-series data to chart.

## Repository structure

```text
fittrack-ai/
├── frontend/
│   ├── src/
│   │   ├── lib/calculations.js
│   │   ├── lib/supabase.js
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── styles.css
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── backend/
│   ├── app/
│   │   ├── calculations.py
│   │   ├── main.py
│   │   └── schemas.py
│   ├── tests/test_api.py
│   ├── .env.example
│   ├── requirements.txt
│   └── requirements-dev.txt
├── supabase/
│   └── migrations/
│       └── 202612200001_phase1_foundation.sql
├── docs/
│   ├── API.md
│   ├── CALCULATIONS.md
│   └── DEPLOYMENT.md
├── shared/
│   └── calculation-fixtures.json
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
3. Run:

   ```text
   supabase/migrations/202612200001_phase1_foundation.sql
   ```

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

See [`docs/API.md`](docs/API.md).

Current endpoints:

- `GET /health`
- `GET /api/v1/meta`
- `POST /api/v1/assessment/validate`
- `POST /api/v1/calculations/fitness-targets`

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

See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for the Vercel, Render and Supabase outline.

The GitHub repository contains the Phase 1–2 source code. A Supabase project, Vercel project and Render service still require the owner's accounts, credentials and approval.

## Known limitations

- Supabase mode cannot be end-to-end verified until a real Supabase project URL and anon key are supplied and the migration is applied.
- Local demo mode is browser-only and must not be treated as production authentication or secure health-data storage.
- The backend validates assessments and calculates targets; it does not persist profiles.
- Calculation results are estimates. Activity level, body composition, health, medication and adherence can make real needs differ.
- Pregnancy calorie additions are not guessed; pregnancy/breastfeeding targets stay at estimated maintenance with professional-guidance warnings.
- Imperial units can be recorded as a preference, but Phase 1 forms collect metric values.
- Progress photos have a database table, but Supabase Storage bucket/policies and upload UI belong to a later phase.
- No meal plans, workouts, charts, supplement content or AI responses are generated yet.

## Roadmap

1. **Phase 1 — Foundation:** auth, profile, assessment, dashboard, schema ✅
2. **Phase 2 — Calculation engine:** BMI, BMR, TDEE, calories, macros, safety validation ✅
3. **Phase 3 — Nutrition:** Indian food database, meal planner, logs, grocery list
4. **Phase 4 — Workouts:** exercise library and personalised generator
5. **Phase 5 — Tracking:** sessions, sets, PRs and strength progression
6. **Phase 6 — Body progress:** weekly measurements and comparisons
7. **Phase 7 — Supplements:** evidence, risks and food alternatives
8. **Phase 8 — AI assistant:** data-grounded insights and weekly reports
9. **Phase 9 — Quality:** accessibility, privacy, security and calculation testing
10. **Phase 10 — Deployment:** GitHub, Vercel, Render, Supabase production setup

## Health note

FitTrack AI provides educational fitness information. It does not diagnose medical conditions, prescribe supplements or replace advice from a qualified clinician, physiotherapist or registered dietitian.
