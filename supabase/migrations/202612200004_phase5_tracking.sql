-- FitTrack AI Phase 5: workout tracking, PRs and strength progression.
-- Extends the Phase 1 workout_sessions / exercise_sets / personal_records
-- tables. Idempotent; safe to re-run. Owner-only RLS from Phase 1 is
-- reaffirmed below. NOT yet executed against a live Supabase project.

-- Client-generated session id so local/demo logs can upsert idempotently.
alter table public.workout_sessions
  add column if not exists client_id text
    check (client_id is null or char_length(client_id) between 1 and 80);
alter table public.workout_sessions
  add column if not exists pain boolean not null default false;
alter table public.workout_sessions
  add column if not exists recovery_score smallint
    check (recovery_score between 1 and 10);
alter table public.workout_sessions
  add column if not exists energy_score smallint
    check (energy_score between 1 and 10);
alter table public.workout_sessions
  add column if not exists sleep_score smallint
    check (sleep_score between 1 and 10);

create unique index if not exists workout_sessions_user_client_idx
  on public.workout_sessions(user_id, client_id)
  where client_id is not null;

-- Cardio/mobility distance, warm-up and completion flags per set.
alter table public.exercise_sets
  add column if not exists distance_km numeric(10, 3)
    check (distance_km >= 0 and distance_km <= 1000);
alter table public.exercise_sets
  add column if not exists is_warmup boolean not null default false;
alter table public.exercise_sets
  add column if not exists completed boolean not null default true;

create index if not exists exercise_sets_user_exercise_idx
  on public.exercise_sets(user_id, exercise_name, created_at desc);

-- Widen PR record types/units for Phase 5 definitions. PR rows are derived
-- data: the app recomputes them from exercise_sets history and replaces the
-- user's rows, so edits/deletes never leave stale records.
alter table public.personal_records
  drop constraint if exists personal_records_record_type_check;
alter table public.personal_records
  add constraint personal_records_record_type_check check (
    record_type in (
      'max_weight', 'max_repetitions', 'max_volume', 'best_time',
      'longest_duration', 'max_reps', 'max_reps_at_weight',
      'estimated_1rm', 'max_volume_set', 'max_session_volume',
      'longest_distance'
    )
  );
alter table public.personal_records
  drop constraint if exists personal_records_unit_check;
alter table public.personal_records
  add constraint personal_records_unit_check check (
    unit in ('kg', 'repetitions', 'kg_repetitions', 'seconds', 'km')
  );

create index if not exists personal_records_user_type_idx
  on public.personal_records(user_id, record_type, achieved_at desc);

-- Row Level Security stays enabled; Phase 1 already created owner-only
-- select/insert/update/delete policies (user_id = auth.uid()) for
-- workout_sessions, exercise_sets and personal_records.
alter table public.workout_sessions enable row level security;
alter table public.exercise_sets enable row level security;
alter table public.personal_records enable row level security;
