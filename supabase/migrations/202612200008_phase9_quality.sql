-- Phase 9: privacy/security hardening (idempotent, safe to re-run).
--
-- Audit result: every user-owned table already has owner-only RLS from
-- Phase 1, reference tables (food_items, exercises, supplements) are
-- authenticated-read-only, and the progress-photos bucket is created
-- private. Two defence-in-depth gaps are closed here:
--   1. The Phase 6 bucket insert used ON CONFLICT DO NOTHING, so a
--      pre-existing PUBLIC bucket of the same name would have stayed
--      public. Force it private.
--   2. Supabase grants table privileges to the anon role by default;
--      RLS already blocks anon access (no anon policies), but revoking
--      the grants removes a whole class of future policy mistakes.

-- 1. Force the progress-photos bucket private if it exists.
do $$
begin
  if to_regclass('storage.buckets') is not null then
    update storage.buckets set public = false where id = 'progress-photos';
  end if;
end;
$$;

-- 2. Re-assert RLS on every table and revoke anon table privileges.
do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'profiles', 'fitness_goals', 'body_measurements', 'food_items', 'meals',
    'meal_logs', 'exercises', 'workout_plans', 'workout_sessions',
    'exercise_sets', 'personal_records', 'supplements', 'supplement_logs',
    'water_logs', 'sleep_logs', 'progress_photos', 'ai_conversations'
  ]
  loop
    execute format('alter table public.%I enable row level security', table_name);
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke all on public.%I from anon', table_name);
    end if;
  end loop;
end;
$$;
