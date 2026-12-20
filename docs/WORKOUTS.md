# FitTrack AI — Phase 4 Workout System

Phase 4 adds a shared exercise library, a personalised weekly workout
generator, exercise substitutions and progressive-overload guidance. The same
logic runs in the FastAPI backend (`backend/app/workouts.py`) and the React
frontend (`frontend/src/lib/workouts.js`), reading one shared data file
(`shared/exercises.json`) so the two cannot silently diverge. The Supabase seed
migration is generated from that file by `scripts/generate_exercise_seed.py`.

## Exercise library

`shared/exercises.json` contains **106 exercises** across push, pull, legs,
core, cardio, mobility and balance, from beginner to advanced, for gym and
home (bodyweight, dumbbell, resistance-band, chair/wall/step support). 69 are
marked older-adult friendly and low impact.

Each exercise records: id/slug, name, primary/secondary muscles, movement
pattern, equipment, location suitability, difficulty, impact level,
older-adult-friendly flag, step-by-step instructions, form cues, common
mistakes, alternatives, progressions, regressions, default sets/reps or
duration, rest guidance, caution tags (knee, back, shoulder, wrist, elbow,
ankle, hip, neck, balance, hamstring) and a demonstration field.

**Demonstration media is planned, not real.** Every exercise has
`demonstration: { type: "planned", label: "Demonstration media planned",
media_url: null, demo_cues: [...] }`. No binary assets or hotlinked videos are
used; the written instructions and demo cues are the guidance until real,
licensed media is produced. Caution tags are educational prompts, not medical
contraindication screening.

## Generator inputs

- Goal: lose fat, gain muscle, maintain, general fitness, strength, mobility
- Experience: beginner, intermediate, advanced
- Age (optional), workout location (home, gym, both), available days 1–7
- Equipment list (profile labels such as "Dumbbells" / "Resistance bands" are
  normalised to canonical values)
- Health/mobility considerations (free text) and medical/mobility flags
- Seed, for deterministic regeneration variations

Equipment rules: gym (or "both") makes all library equipment available. Home
means bodyweight plus household support (chair, wall, step) plus only the
equipment listed — a home plan with no equipment never requires machines,
barbells, dumbbells or cables. A yoga mat is treated as an optional surface.

## Splits by days

| Days | Beginner | Intermediate / advanced | Conservative / older adult |
| --- | --- | --- | --- |
| 1 | Full body | Full body | Full body foundations |
| 2 | Full body ×2 | Upper/lower (muscle/strength) or full body ×2 | Full body ×2 |
| 3 | Full body ×3 | Push/pull/legs (muscle/strength) or full body ×3 | Full body + cardio/balance/mobility |
| 4 | Full body + cardio/mobility | Upper/lower ×2 | Strength + mobility rotation |
| 5 | Full body + conditioning/mobility | Push/pull/legs + upper/lower | Strength + mobility rotation |
| 6 | Full body + light days | Push/pull/legs ×2 | Strength + mobility rotation |
| 7 | Full body + recovery mobility | Push/pull/legs ×2 + recovery day | Strength + mobility rotation |

Mobility-goal plans rotate mobility, gentle full body and cardio/mobility
sessions. Sessions are spaced across the week (e.g. 3 days = Mon/Wed/Fri) and
remaining days are returned as rest days. Seven available days never means
seven hard sessions.

Each session has a name, warm-up, exercises with sets, reps or duration, rest
seconds, RPE/effort guidance, cool-down and an estimated duration. The plan
summary reports weekly minutes, sets by category and primary-muscle weekly
sets.

## Volume and effort

- **Strength:** main lifts 4×4–6 at RPE 7–8 (beginners 3×5–8 at RPE 6–7),
  accessories 3×8–10, longer rests.
- **Muscle gain:** 3–4×8–12 at RPE 7–8, 75-second rests.
- **Fat loss:** 2–3×10–15 at RPE 6–7 plus a conditioning finisher.
- **General/maintain:** 2–3×8–12 at RPE 6–7.
- **Mobility/balance:** 2 gentle sets, RPE 3–4.
- **Conservative mode** (age 60+, medical/mobility flags or mobility goal):
  2 sets, RPE capped at 5–6, low impact only, balance and mobility emphasis,
  longer rests. Older-adult mode additionally restricts selection to
  older-adult-friendly exercises.

No maximal loading is prescribed for beginners or older adults. Health and
mobility text is keyword-screened for caution areas (knee, back, shoulder,
wrist, …); matching high-impact/advanced exercises are excluded and others
penalised, with a warning that this is not a medical assessment. Plans are
educational starting points, not rehabilitation prescriptions, and warn users
to stop for sharp pain, chest pain, dizziness or unusual breathlessness and to
seek professional guidance.

## Substitutions

Substitutions prefer the same category and movement pattern and shared primary
muscles, and strictly respect location, available equipment, experience-level
difficulty cap and recorded caution areas. If no same-category option is
allowed, the search widens rather than returning an unsafe match.

## Progressive overload guidance

Phase 5 history tracking does not exist yet, so progression is based on
perceived difficulty and recovery feedback — never automatic:

1. **Pain flagged → stop.** Do not progress; stop the painful movement and
   seek qualified medical/physiotherapy guidance.
2. **Recovery ≤ 4/10, RPE ≥ 9.5, or reps far below target → deload**
   (about −5% to −10% load, or fewer reps/sets).
3. **All sets at the top of the range, RPE ≤ 7, recovery ≥ 7 → consider a
   small load increase** (about +2.5% upper body, +5% lower body) next
   session, only if form was clean. Bodyweight exercises progress by reps,
   tempo or the listed harder variation.
4. **All sets completed at RPE ≤ 8.5 → add reps** at the same load.
5. **Otherwise → maintain** and repeat until performance is consistent.

## Persistence

The Workouts page saves the chosen plan, controls and swaps in
`localStorage` (demo mode and as a local copy generally). In Supabase mode it
also best-effort upserts the active plan into the existing `workout_plans`
table (`schedule` JSONB) under owner-only RLS; if sync fails, the local plan
remains and the UI says so. No workout-session/PR tracking is recorded yet —
that is Phase 5.

## Database

`supabase/migrations/202612200003_phase4_workouts.sql` adds Phase 4 columns
and indexes to `exercises` idempotently, seeds all 106 exercises from the
shared JSON (upsert on slug), and reaffirms authenticated-read-only RLS for
the reference table. It has been generated and reviewed but **not executed
against a live Supabase/PostgreSQL instance**.

## Limitations

- Exercise selection is rule-based, not a coach's judgement; individual
  anatomy, injury history and technique cannot be assessed.
- Caution screening is keyword-based and can miss or over-flag concerns.
- Demonstration media is planned; follow written instructions and form cues.
- Estimated durations assume typical set/rest timing and vary in practice.
- Progression guidance depends on honest RPE/recovery reporting and does not
  replace professional advice, especially with pain or medical conditions.
