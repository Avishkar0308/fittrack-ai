# FitTrack AI API — Phase 10 (v1.0.0)

Base URL locally: `http://localhost:8000`

Interactive OpenAPI documentation is available at `/docs` while the backend is running.

## Endpoints

### `GET /health`

Returns service status, version and implemented phase.

### `GET /api/v1/meta`

Returns implemented Phase 1–9 capabilities and explicitly lists later-phase modules as upcoming.

### `POST /api/v1/assessment/validate`

Validates and normalises a fitness assessment.

Example:

```json
{
  "full_name": "Test User",
  "age_years": 30,
  "height_cm": 172,
  "current_weight_kg": 74.5,
  "sex": "female",
  "goal": "gain_muscle",
  "activity_level": "moderately_active",
  "experience": "beginner",
  "workout_location": "both",
  "available_days_per_week": 4,
  "dietary_preference": "vegetarian",
  "food_allergies": ["Peanut"],
  "food_budget_inr_per_day": 350,
  "equipment": ["Dumbbells", "Resistance bands"],
  "measurements": {"waist_cm": 82},
  "experience_mode": "beginner",
  "unit_system": "metric"
}
```

Response includes:

- `valid`
- `completeness_percent`
- `readiness`
- `missing_optional_fields`
- `warnings`
- normalised `assessment`

Invalid ranges, unknown fields, missing age/date of birth, and inconsistent age/date-of-birth combinations return HTTP `422`.

### `POST /api/v1/calculations/fitness-targets`

Calculates BMI, BMR, TDEE/maintenance calories, a safety-capped goal calorie
target, protein/carbohydrate/fat targets, an estimated weekly weight-change
range and structured safety warnings. See
[`CALCULATIONS.md`](CALCULATIONS.md) for formulas and limitations.

Example request:

```json
{
  "age_years": 30,
  "height_cm": 172,
  "current_weight_kg": 74.5,
  "sex": "female",
  "activity_level": "moderately_active",
  "goal": "gain_muscle"
}
```

Example response fields include:

```json
{
  "status": "complete",
  "missing_fields": [],
  "bmi": 25.2,
  "bmi_category": "overweight",
  "bmr_kcal_per_day": 1509,
  "maintenance_calories_kcal_per_day": 2340,
  "calorie_target_kcal_per_day": 2570,
  "calorie_adjustment_kcal_per_day": 230,
  "protein_g_per_day": 134,
  "carbohydrate_g_per_day": 349,
  "fat_g_per_day": 71,
  "warnings": []
}
```

Required calculation inputs are age or date of birth, height, weight, activity
level and goal. If any are missing, the endpoint returns HTTP `200` with
`status: "missing_data"`, a `missing_fields` list and null target fields.
Missing values are not treated as zero. Sex is optional: when it is missing,
intersex or prefer-not-to-say, BMR and maintenance are returned as ranges and
the midpoint is used with a warning.

Optional safety inputs:

- `health_considerations`
- `mobility_considerations`
- `is_pregnant_or_breastfeeding`
- `has_medical_condition`
- `has_mobility_limitation`

Supplied values outside supported ranges, invalid enum values, unknown fields
and inconsistent age/date-of-birth combinations return HTTP `422`.

## Authentication boundary

Profile persistence is performed by the frontend directly against Supabase. Supabase Auth identifies the user and PostgreSQL Row Level Security restricts each user to their own rows.

The FastAPI service does not accept or store passwords and does not expose a service-role key. Authenticated backend endpoints that need user data should be added in a later phase with proper Supabase JWT verification.

### `GET /api/v1/nutrition/foods`

Lists/searches the shared Indian food database. Optional query parameters:

- `query` — text search across name, category and id
- `category`
- `dietary_preference` — `vegetarian`, `eggetarian`, `non_vegetarian`, `vegan`
- `allergies` — comma-separated, for example `peanut,soy`
- `budget_tier` — `low`, `medium`, `high`
- `meal_type` — `breakfast`, `lunch`, `dinner`, `snack`
- `max_cost_inr`

Response: `{ "count": 57, "source_note": "...", "foods": [...] }`.
Nutrition and cost values are rounded estimates; see
[`NUTRITION.md`](NUTRITION.md).

### `POST /api/v1/nutrition/meal-plan`

Generates a deterministic personalised day plan from Phase 2 targets.

```json
{
  "calorie_target_kcal": 2100,
  "protein_target_g": 135,
  "carbohydrate_target_g": 260,
  "fat_target_g": 65,
  "dietary_preference": "vegetarian",
  "food_allergies": ["peanut"],
  "food_budget_inr_per_day": 320,
  "affordable_only": false,
  "goal": "gain_muscle",
  "seed": 4
}
```

The response contains breakfast/lunch/snack/dinner meals, item portions,
meal/day totals, estimated cost, budget mode, tolerance metadata and safety
warnings. Tested plans land within ±8% of calorie target and at or above 90%
of protein target. Change `seed` to regenerate alternatives. Invalid target
ranges or enum values return HTTP `422`.

### `POST /api/v1/nutrition/substitutions`

Returns similar alternatives for one food, scaled to approximate its calories.

```json
{
  "food_id": "paneer_bhurji",
  "servings": 1,
  "meal_type": "lunch",
  "dietary_preference": "vegan",
  "food_allergies": ["soy"],
  "affordable_only": true,
  "limit": 5
}
```

Unknown `food_id` returns HTTP `404`.

### `POST /api/v1/nutrition/grocery-list`

Aggregates a generated plan into grocery quantities. The request accepts the
`meals` array returned by the meal-plan endpoint plus `days` from 1 to 31.
Quantities are rounded up to the nearest 10 g/ml and costs are estimates.
Plans with no recognised foods return HTTP `422`.

### `GET /api/v1/workouts/exercises`

Lists/searches the shared exercise library (106 exercises). Optional query
parameters:

- `query` — text search across name, category, pattern, muscles, equipment
- `category` — `push`, `pull`, `legs`, `core`, `cardio`, `mobility`, `balance`
- `muscle`, `equipment`, `movement_pattern`
- `location` — `gym`, `home`, `both`
- `difficulty` — `beginner`, `intermediate`, `advanced`
- `impact_level` — `low`, `moderate`, `high`
- `older_adult_friendly` — boolean

Response: `{ "count": 106, "source_note": "...", "exercises": [...] }`.
Demonstration media is planned (`demonstration.type: "planned"`,
`media_url: null`); see [`WORKOUTS.md`](WORKOUTS.md).

### `POST /api/v1/workouts/plan`

Generates a deterministic personalised weekly workout plan.

```json
{
  "goal": "gain_muscle",
  "experience": "intermediate",
  "age_years": 29,
  "workout_location": "home",
  "available_days_per_week": 4,
  "equipment": ["Dumbbells", "Resistance bands"],
  "health_considerations": "knee pain",
  "seed": 2
}
```

`goal` also accepts `strength` and `mobility`. The response contains the
split, named sessions by weekday with warm-up/cool-down, exercises with sets,
reps/duration, rest and RPE guidance, rest days, weekly volume/muscle
coverage, progression guidance and safety warnings. Age 60+ or
medical/mobility flags switch on conservative low-impact mode. Invalid
ranges or enum values return HTTP `422`.

### `POST /api/v1/workouts/substitutions`

Returns similar exercises respecting location, equipment, experience and
caution areas.

```json
{
  "exercise_id": "barbell_bench_press",
  "workout_location": "home",
  "equipment": ["Dumbbells"],
  "experience": "beginner",
  "caution_areas": ["wrist"],
  "limit": 5
}
```

Unknown `exercise_id` returns HTTP `404`.

### `POST /api/v1/workouts/progression`

Progressive-overload guidance from perceived difficulty and recovery.
Pain always stops progression. For history-driven suggestions see
`POST /api/v1/tracking/next-session` below.

```json
{
  "exercise_id": "barbell_back_squat",
  "current_load_kg": 100,
  "target_reps": 5,
  "completed_reps": [5, 5, 5],
  "target_sets": 3,
  "rpe": 7,
  "recovery_score": 8,
  "pain": false
}
```

Actions: `stop_and_seek_guidance`, `deload`,
`consider_small_load_increase`, `consider_rep_or_variation_progression`,
`add_reps`, `maintain`. Load changes are suggestions only, never automatic.
Unknown `exercise_id` returns HTTP `404`; out-of-range values return `422`.

### Phase 5 tracking endpoints (stateless analysis)

Persistence lives in the frontend (localStorage demo mode) or Supabase
(`workout_sessions`, `exercise_sets`, `personal_records`) under Row Level
Security. These endpoints store nothing; the client supplies session
history and receives computed analysis. Canonical units: kg, km, seconds.
A session payload is `{id, title, started_at (ISO-8601), duration_minutes,
notes, pain, recovery_score, energy_score, sleep_score, exercises:
[{exercise_id, exercise_name, sets: [{weight_kg, reps, duration_seconds,
distance_km, rpe, completed, is_warmup, notes}]}]}`. Invalid payloads
(empty set, unparseable date, out-of-range values) return HTTP `422`.

### `POST /api/v1/tracking/sessions/analyse`

Body: `{session, history}`. Validates the session, returns its summary
(working sets, reps, volume) plus `new_prs` it would set against history
and `baselines` for first-ever exercise logs. Ties are not PRs.

### `POST /api/v1/tracking/personal-records`

Body: `{sessions}`. Recomputes all PRs from scratch (completed,
non-warm-up sets only): max weight, max reps at max weight, max reps,
estimated 1RM (Epley, 1–12 reps), best set/session volume, longest
duration/distance. Editing or deleting history therefore never leaves
stale PRs.

### `POST /api/v1/tracking/exercise-series`

Body: `{exercise_key, sessions}` where `exercise_key` is the library
exercise id or the lower-cased custom name. Returns per-session points:
best weight, best reps, best estimated 1RM, volume, working sets, total
reps, longest duration/distance.

### `POST /api/v1/tracking/weekly-summary`

Body: `{sessions, planned_days_per_week, weeks, reference_date}`. Returns
Monday-start weekly buckets (sessions, volume, duration, working sets,
reps, muscle-group volume split evenly across primary muscles, adherence
vs planned days), current/longest weekly streaks and 4-week consistency.

### `POST /api/v1/tracking/next-session`

Body: `{exercise_key, sessions, target_reps, target_sets, recovery_score,
pain}`. Derives the suggestion from the last logged performance of the
exercise using the Phase 4 progression rules. Pain stops progression;
`requires_confirmation` is always `true` — loads never increase
automatically. No history returns `action: "no_history"`.

### Phase 6 progress endpoints (stateless analysis)

Persistence lives in the frontend (localStorage demo mode) or Supabase
(`body_measurements`, `progress_photos` metadata) under Row Level Security.
These endpoints store nothing; the client supplies measurement history and
receives computed analysis. Canonical units: kg, cm. An entry payload is
`{id, measured_on (YYYY-MM-DD), weight_kg, waist_cm, chest_cm, arm_cm,
thigh_cm, hip_cm, neck_cm, body_fat_percent, body_fat_method,
resting_heart_rate_bpm, sleep_score, energy_score, notes}` with at least
one measurement present. Out-of-range values, bad dates and unknown fields
return HTTP `422`.

### `POST /api/v1/progress/analyse`

Body: `{entries, goal, height_cm, context}` where `goal` is one of
`lose_fat`, `gain_muscle`, `maintain`, `general_fitness`, `strength`,
`mobility`, and `context` optionally carries Phase 5 strength
(`sessions_last_28_days`, `consistency_percent`, `pr_count`) and Phase 3
nutrition (`days_logged_last_28_days`, `avg_calories_kcal`, `avg_protein_g`,
`protein_target_g`) summaries. Returns latest entry, rolling 7/28-day
weight averages, 7/28-day and since-start comparisons, least-squares trend
with uncertainty, waist-to-height ratio, duplicate dates and goal-aware
insights. Absent context is reported as missing, never zero; sparse history
returns explicit `insufficient_data` states. Rapid loss (>1% body
weight/week) or gain (>0.75%/week) is flagged with a professional-guidance
prompt.

### `POST /api/v1/progress/comparison`

Body: `{entries, days_ago}`. Latest weigh-in vs the entry closest to
`days_ago` earlier (tolerance ±3 days up to 10 days, ±7 days beyond):
weight change, % change, rate kg/week and per-measurement deltas, or
`insufficient_data` with a reason.

### `POST /api/v1/progress/series`

Body: `{entries}`. Chart-ready weight points with 7/28-day rolling
averages, per-measurement series and the weight trend.

### `POST /api/v1/progress/validate-entry`

Body: `{entry, history}`. Range-checks the entry (422 on violation) and
returns `warnings` for implausible jumps versus the nearest prior entry
(confirm-before-saving; never blocking) plus `duplicate_date` when another
entry already exists for that date.

### Phase 7 supplement endpoints (educational only)

Supplement content is educational and never prescriptive: responses contain
food-first guidance buckets and safety flags, not personal dose
recommendations. See [`SUPPLEMENTS.md`](SUPPLEMENTS.md) for the evidence
approach and safety boundaries. Persistence lives in the frontend
(localStorage demo mode) or Supabase (`supplements` reference seed,
`supplement_logs` user stack) under Row Level Security.

### `GET /api/v1/supplements`

Query parameters: `query`, `category`, `evidence_level`
(`strong|moderate|limited|mixed`), `dietary_preference`
(`vegetarian|eggetarian|non_vegetarian|vegan`), `cost_tier`
(`low|medium|high`), `max_caution` (`standard|caution`). Returns the
filtered educational library (20 supplements) plus the `high_risk`
avoid/high-risk education section and source/safety notes. Invalid filter
values return HTTP `422`.

### `POST /api/v1/supplements/guidance`

Body: `{goal, dietary_preference, age_years, health_considerations,
mobility_considerations, is_pregnant_or_breastfeeding,
has_medical_condition, takes_medication, protein_target_g,
average_protein_intake_g, food_budget_inr_per_day}` (all optional).
Returns `groups` (caution-group detection), `protein_gap_g_per_day`
(`null` when intake is unknown — missing is never treated as zero),
`performance_suggestions_suppressed`, `warnings`, and four buckets:
`food_first`, `may_be_worth_discussing`, `usually_unnecessary` and
`avoid_or_seek_professional_advice`. Performance-supplement suggestions
are suppressed for under-18s, older adults, pregnancy/breastfeeding,
medical conditions and medication use; iron, vitamin D and B12 are
test-first. Output is checked against a banned prescriptive-phrase list.

### `POST /api/v1/supplements/safety-check`

Body: `{entries, goal, dietary_preference, age_years,
health_considerations, mobility_considerations,
is_pregnant_or_breastfeeding, has_medical_condition, takes_medication}`
where each entry is `{id, supplement_id, name, dose_amount, dose_unit,
dose_text, timing, frequency, start_date, notes, perceived_effects,
side_effects, discussed_with_professional, active, taken_dates}`.
Returns `flags` (high-risk products, duplicate ingredients such as
caffeine across coffee/pre-workout/energy drinks, caution items without a
recorded professional discussion, general dose sanity thresholds,
proprietary blends, logged side effects and urgent-symptom prompts) with
severity counts. Flags prompt a clinician/pharmacist check; they do not
diagnose interactions. Invalid payloads return HTTP `422`.

### Phase 8 assistant endpoints (local-first)

The assistant is deterministic and free by default: it analyses only the
authorised data supplied in the request, distinguishes missing data from
zero, cites data used and states uncertainty. An optional OpenAI-compatible
external adapter (including a local Ollama endpoint) can be enabled through
backend environment variables only; it receives aggregate metrics, never
raw logs or names, and any failure falls back to the local engine. Safety
intents (urgent symptoms, pain, eating-disorder signals, high-risk
products) are always answered locally. See
[`AI_ASSISTANT.md`](AI_ASSISTANT.md).

### `GET /api/v1/assistant/status`

Returns `local_engine`, whether the optional external adapter is enabled/
configured, its model name and whether a key is present — never the key
itself — plus suggested questions.

### `POST /api/v1/assistant/insights`

Body: `{context, mode}` where `context` is `{profile, targets, food_logs,
workout_plan, workout_sessions, body_entries, supplement_stack,
reference_date}` (all optional). Returns `insights` (each with severity,
detail and data basis), the aggregate `analysis`, `data_used`,
`uncertainty` and `missing_data` checklist items.

### `POST /api/v1/assistant/weekly-report`

Body: `{context, mode}`. Returns the weekly report: summary, wins,
watch-outs, nutrition/training/body/recovery/supplement sections, three
prioritised `next_week_actions`, `missing_data`, and a ready-to-copy
`markdown` rendering.

### `POST /api/v1/assistant/chat`

Body: `{message, context, mode, use_external}`. Returns `intent`,
`severity`, `answer`, `source` (`local`, `local_safety` or `external`),
`external_used` (plus `external_fallback_reason` when an external attempt
failed validation), `data_used`, `uncertainty`, `missing_data` and
`suggested_questions`. Empty messages and unknown fields return HTTP `422`.

## Phase 9 hardening (all endpoints)

- Security headers on every response (`nosniff`, frame denial, no-referrer,
  restrictive CSP/Permissions-Policy; HSTS in production).
- Request bodies over 1 MB are rejected with `413`.
- Per-IP rate limit (default 1000 requests/minute, `RATE_LIMIT_PER_MINUTE`
  env; `0` disables) returns `429` with `Retry-After`.
- CORS origins are allow-listed via `CORS_ORIGINS`; `*` is never honoured
  with credentials.
- `422` validation errors list locations/messages only — submitted values
  are never echoed back. Unhandled errors return a generic `500`.

## Phase 10 deployment

No endpoint changes. Production base URL will be the Render service URL
(e.g. `https://fittrack-ai-api.onrender.com`); the frontend reads it
from `VITE_API_BASE_URL`. `GET /health` returns
`{"status":"ok","service":"fittrack-ai-api","version":"1.0.0","phase":10}`
and is the Render health check. See `docs/DEPLOYMENT.md`.
