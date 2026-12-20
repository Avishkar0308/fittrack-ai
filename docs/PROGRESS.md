# Body progress — Phase 6

Weekly weigh-ins and measurements, interpreted beyond the scale: rolling
averages, waist and measurement trends, and strength/nutrition context from
Phases 5 and 3. Canonical units are **kg** and **cm**; the form accepts
lb/inches and converts on save.

## What you can log

Each entry has a date and any combination of:

- weight (kg/lb)
- waist, chest, arm, thigh, hip, neck circumferences (cm/inches)
- body-fat % with a method note (smart scale, calipers, …)
- resting heart rate (bpm)
- sleep and energy scores (1–10)
- notes

At least one measurement is required. Values outside plausible ranges are
rejected with a message; large jumps versus your previous entry (e.g. more
than 2 kg in two days, or a circumference change over 10 cm in a week) show
a **confirm-before-saving** warning — they can be genuine (water, timing, a
different scale), so they are never silently blocked or silently accepted.

**Duplicate dates:** if an entry already exists for the chosen date, the
form asks whether to update that entry (recommended — one entry per day) or
keep both. Analytics handle both; for same-day entries the later one counts
as the latest.

**Prefill:** a new entry starts from your latest measurements, or from your
assessment values if you have not logged yet.

## How to measure (same conditions every time)

Consistency matters more than precision:

- **Weight:** morning, after the bathroom, before food/drink, same scale on
  a hard floor. Weekly is enough; daily is fine too — the rolling average
  handles the noise.
- **Waist:** at navel level (or the narrowest point — pick one and keep
  it), tape level, relaxed breath out, snug but not compressing.
- **Chest:** around the fullest part, tape level under the arms.
- **Arm:** midpoint between shoulder and elbow, relaxed (or flexed — keep
  it consistent and note which).
- **Thigh:** midpoint between hip crease and knee, standing with weight
  even on both feet.
- **Hip:** around the fullest part of the glutes, feet together.
- **Neck:** just below the Adam's apple, tape slightly sloped.
- **Body fat %:** consumer methods (smart scales, calipers, formulas) are
  estimates with wide error bars. Use the same method and conditions, and
  read the trend over months, not single values.
- **Resting heart rate:** on waking, before getting up, or from a wearable's
  overnight average.

## Analytics

- **Rolling averages (7-day and 28-day):** trailing mean of weigh-ins in
  the window ending at your latest entry. Daily weight can swing 1–2 kg
  with water, food, salt and timing; the average is the signal. If a window
  contains only one entry it is flagged as not yet sufficient.
- **Comparisons:** latest weigh-in vs the entry closest to 7 and 28 days
  earlier (tolerance ±3 / ±7 days), plus since-start. Each shows weight
  change, % change, rate in kg/week, and every measurement present at both
  ends. If no entry falls within tolerance the result is an explicit
  *insufficient data* state — comparisons are never stretched.
- **Trend:** least-squares slope (kg/week) over all weigh-ins, requiring at
  least 3 points spanning 14+ days. Reported with R², residual SD (typical
  deviation from the trend line) and a low/moderate confidence label, so
  uncertainty is visible rather than hidden.
- **Waist-to-height ratio:** latest waist ÷ height. A ratio under 0.5 is a
  commonly used general screening reference, not a diagnosis.
- **Charts:** weight with 7/28-day averages and a measurement selector
  (Recharts), each with an accessible data table. No fake data; sample data
  loads only on explicit click, is labelled "Sample", and clears in one
  click.

## Interpretation (goal-aware, never weight alone)

Insights combine the weight rate (28-day comparison preferred), waist
change, Phase 5 training consistency/PRs and Phase 3 food-log adherence.
When strength or nutrition data does not exist, the summary says so —
**missing is never treated as zero**.

- Fat loss: steady loss is "on track"; flat weight with shrinking waist or
  rising strength still counts as progress.
- Muscle gain: slow gain plus rising strength is the confirming signal.
- Maintenance: |rate| ≤ 0.1 kg/week counts as stable.
- **Rapid change flags:** loss faster than 1% of body weight per week, or
  gain faster than 0.75% per week, prompts a smaller deficit/surplus and
  professional guidance, especially if unintentional or you feel unwell.
  This is a safety prompt, not a diagnosis.

## Progress photos — privacy boundary

Photo *records* (date, pose front/side/back/other, notes) are saved
locally, and metadata syncs to Supabase `progress_photos` under RLS when
configured. **Image bytes are never uploaded or persisted in this
version:** attaching a photo creates a browser object-URL preview for the
current session only (side-by-side comparison of two records), and it
disappears on refresh. Nothing is written to localStorage as base64, so
there is no quota or silent-copy problem. Keep originals in your own
gallery, and use the same pose, lighting and distance for fair comparison.

### Supabase Storage design (migration included, upload not wired yet)

`supabase/migrations/202612200005_phase6_progress.sql` creates a **private**
bucket `progress-photos` with owner-only select/insert/update/delete
policies on `storage.objects`: the first path segment must equal
`auth.uid()`. The path convention is:

```
progress-photos/{user_id}/{photo_client_id}.{ext}
```

`progress_photos.storage_path` stores that path once upload is implemented;
until then it stays `null` for metadata-only rows (the column is made
nullable by the migration). Signed URLs (short-lived) should be used for
display — never public URLs.

## Persistence and sync

- Demo mode: entries and photo metadata in `localStorage`, per user.
  Browser-only; clearing site data deletes them.
- Supabase mode: entries upsert to `body_measurements` by
  `(user_id, client_id)` under owner-only RLS; deletes propagate. The
  Phase 1 one-row-per-day constraint is dropped by the Phase 6 migration so
  "keep both" duplicate dates can sync. Sync is best-effort: failures keep
  the local log and say so in the UI.
- The backend endpoints are stateless analysis over client-supplied
  history (see `docs/API.md`); they store nothing.

## Limitations

- The Phase 6 migration and Supabase sync are **not yet live-tested**
  against a real Supabase project.
- Body-fat %, waist-to-height and trend estimates are screening/trend
  tools, not medical measurements or diagnoses.
- Interpretation depends on honest, consistent logging; sparse data yields
  explicit insufficient-data states rather than guesses.
