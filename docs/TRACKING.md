# FitTrack AI — Phase 5 Workout Tracking

Phase 5 turns the Phase 4 plan into a training log: record what you actually
did, see personal records (PRs) recomputed from your real history, chart
strength progression, and get next-session suggestions you confirm yourself.

## Logging a session

- Start from a saved Phase 4 plan session (sets prefill from your last
  performance of each exercise), duplicate a previous session, or create a
  custom session with library or free-text exercise names.
- Each session records date/time, title, duration, notes, a pain flag, and
  optional recovery / energy / sleep-readiness scores (1–10).
- Each set records weight, reps, duration (seconds) and/or distance (km) for
  cardio/mobility, RPE, completed and warm-up flags, and notes.
- Weights can be entered in kg or lb; **kg is the canonical stored unit**
  (lb input is converted on save).
- Sessions and sets can be edited or deleted at any time. PRs, charts and
  weekly summaries are always recomputed from the remaining history, so
  edits/deletes never leave stale records.
- Sample data is only loaded when you explicitly click "Load sample data",
  is labelled "Sample", and can be cleared in one click. Nothing is seeded
  silently, and charts never show fake data.

## Personal records

Only **completed, non-warm-up** sets count. Ties keep the earliest date.
The first-ever log of an exercise sets a **baseline**, not a PR; beating it
later is celebrated as a new PR with the previous value shown.

| Record | Definition |
| --- | --- |
| Max weight | Heaviest single set |
| Max reps at max weight | Most reps in a set at that max weight |
| Max reps | Most reps in any single set (bodyweight-friendly) |
| Estimated 1RM | Epley estimate (below) |
| Best set volume | Highest weight × reps in one set |
| Best session volume | Highest summed weight × reps for the exercise in one session |
| Longest duration / distance | Cardio and mobility bests |

### Estimated 1RM

`estimated 1RM = weight × (1 + reps / 30)` (Epley formula), computed only
for sets of **1–12 reps** — beyond that the estimate is unreliable and is
not shown. A single-rep set estimates to its own weight. This is an
estimate for tracking trends, not a tested maximum; do not attempt a true
1RM based on it without appropriate experience, spotters/safeties and
professional guidance.

### Volume

Set volume = weight (kg) × reps for completed working sets. Weekly
muscle-group volume splits each set's volume evenly across the exercise's
primary muscles from the shared library, so totals are never double-counted.
Custom exercises not in the library count toward total volume under
"unknown".

## Consistency

Weeks start on Monday. Adherence compares sessions logged with planned
days per week (from your saved plan, else your assessment). Streaks count
consecutive weeks meeting the planned-days threshold (the current week
does not break a streak while it is still in progress). Consistency is the
last four weeks' sessions against plan, capped at 100%.

## Next-session recommendations

Suggestions use your last logged performance of the exercise (top load,
completed reps at that load, highest RPE) plus recovery and pain inputs,
applying the Phase 4 progressive-overload rules:

- **Pain** (flagged on the session or entered now) → stop and seek guidance;
  no load is suggested.
- Poor recovery, RPE ≥ 9.5, or reps far below target → deload 5–10%.
- All sets at target reps, RPE ≤ 7, good recovery → consider +2.5%
  (upper body) or +5% (legs), or add reps/variation for bodyweight.
- Target reps at higher effort → keep load, add reps.
- Otherwise → maintain and build consistency.

A suggestion is never applied automatically. "Use suggestion in a new log"
only prefills a draft you review and save yourself.

## Persistence and privacy

- **Demo/local mode:** sessions live in browser `localStorage` under a
  per-user key. They never leave the device, but clearing browser data
  deletes them.
- **Supabase mode:** saving also syncs best-effort to `workout_sessions`
  (upserted by a client-generated id), `exercise_sets` (exercise slug
  resolved to the seeded library row where possible; custom names are kept
  as text), and `personal_records` (derived rows replaced from a fresh
  recompute). The Phase 5 migration
  (`supabase/migrations/202612200004_phase5_tracking.sql`) adds the needed
  columns, constraints and indexes; Phase 1 owner-only Row Level Security
  (`user_id = auth.uid()`) governs all three tables. If sync fails — for
  example because the migration has not been applied — the local copy is
  kept and the UI says so honestly.
- The backend tracking endpoints are **stateless analysis** over history
  the client supplies; the API stores nothing.
- Training logs can reveal health information (pain flags, readiness).
  They are private to your account under RLS and are not shared.

## Limitations

- The Supabase migration and sync path have not been executed against a
  live Supabase project yet.
- RPE and readiness are self-reported; recommendations are educational and
  do not replace coaching or medical advice.
- Body measurements and progress photos arrive in Phase 6.
