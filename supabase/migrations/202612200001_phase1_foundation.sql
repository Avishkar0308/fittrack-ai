-- FitTrack AI — Phase 1 foundation schema
-- Run this in the Supabase SQL Editor for a new project, or apply it with
-- the Supabase CLI as a migration. It creates Phase 1 profile/assessment
-- storage plus foundational tables for later phases.
--
-- Security model:
--   * User-owned tables: authenticated users can access only rows where
--     user_id (or profiles.id) equals auth.uid().
--   * Reference tables (food_items, exercises, supplements): authenticated
--     users can read; client writes are not granted by policy.
--   * Never expose the Supabase service-role key in frontend code.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profiles and goals (Phase 1)
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  date_of_birth date,
  age_years integer check (age_years between 13 and 110),
  height_cm numeric(6,2) check (height_cm between 90 and 260),
  current_weight_kg numeric(6,2) check (current_weight_kg between 25 and 450),
  sex text check (sex in ('female', 'male', 'intersex', 'prefer_not_to_say')),
  activity_level text check (
    activity_level in ('sedentary', 'lightly_active', 'moderately_active', 'very_active', 'athlete')
  ),
  experience text check (experience in ('beginner', 'intermediate', 'advanced')),
  workout_location text check (workout_location in ('gym', 'home', 'both')),
  available_days_per_week integer check (available_days_per_week between 1 and 7),
  dietary_preference text check (
    dietary_preference in ('vegetarian', 'eggetarian', 'non_vegetarian', 'vegan')
  ),
  food_allergies text[] not null default '{}',
  food_budget_inr_per_day integer check (food_budget_inr_per_day between 0 and 100000),
  equipment text[] not null default '{}',
  waist_cm numeric(6,2) check (waist_cm between 30 and 300),
  chest_cm numeric(6,2) check (chest_cm between 30 and 300),
  arm_cm numeric(6,2) check (arm_cm between 10 and 120),
  thigh_cm numeric(6,2) check (thigh_cm between 20 and 200),
  health_considerations text check (char_length(health_considerations) <= 2000),
  mobility_considerations text check (char_length(mobility_considerations) <= 2000),
  experience_mode text not null default 'beginner'
    check (experience_mode in ('beginner', 'advanced')),
  unit_system text not null default 'metric'
    check (unit_system in ('metric', 'imperial')),
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_age_source_check check (
    date_of_birth is not null or age_years is not null or onboarding_completed_at is null
  )
);

create table if not exists public.fitness_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  goal text not null check (
    goal in ('lose_fat', 'gain_muscle', 'maintain', 'general_fitness')
  ),
  target_weight_kg numeric(6,2) check (target_weight_kg between 25 and 450),
  target_date date,
  is_active boolean not null default true,
  notes text check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists fitness_goals_one_active_per_user_idx
  on public.fitness_goals(user_id)
  where is_active;

-- Create a profile row automatically when a Supabase Auth user is created.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Foundational tables for later phases
-- ---------------------------------------------------------------------------

create table if not exists public.body_measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  measured_on date not null default current_date,
  weight_kg numeric(6,2) check (weight_kg between 25 and 450),
  waist_cm numeric(6,2) check (waist_cm between 30 and 300),
  chest_cm numeric(6,2) check (chest_cm between 30 and 300),
  arm_cm numeric(6,2) check (arm_cm between 10 and 120),
  thigh_cm numeric(6,2) check (thigh_cm between 20 and 200),
  sleep_quality smallint check (sleep_quality between 1 and 5),
  energy_level smallint check (energy_level between 1 and 5),
  notes text check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, measured_on)
);

create table if not exists public.food_items (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 160),
  category text not null default 'general',
  serving_description text not null default '1 serving',
  serving_grams numeric(8,2) check (serving_grams > 0),
  calories_kcal numeric(8,2) not null check (calories_kcal >= 0),
  protein_g numeric(8,2) not null default 0 check (protein_g >= 0),
  carbohydrates_g numeric(8,2) not null default 0 check (carbohydrates_g >= 0),
  fat_g numeric(8,2) not null default 0 check (fat_g >= 0),
  fibre_g numeric(8,2) check (fibre_g >= 0),
  dietary_tags text[] not null default '{}',
  allergen_tags text[] not null default '{}',
  estimated_cost_inr numeric(8,2) check (estimated_cost_inr >= 0),
  source_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 160),
  meal_type text not null check (meal_type in ('breakfast', 'lunch', 'dinner', 'snack')),
  planned_for date,
  notes text check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.meal_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  meal_id uuid references public.meals(id) on delete set null,
  food_item_id uuid references public.food_items(id) on delete set null,
  custom_food_name text check (char_length(custom_food_name) <= 160),
  meal_type text not null check (meal_type in ('breakfast', 'lunch', 'dinner', 'snack')),
  servings numeric(6,2) not null default 1 check (servings > 0 and servings <= 50),
  calories_kcal numeric(8,2) check (calories_kcal >= 0),
  protein_g numeric(8,2) check (protein_g >= 0),
  carbohydrates_g numeric(8,2) check (carbohydrates_g >= 0),
  fat_g numeric(8,2) check (fat_g >= 0),
  logged_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint meal_logs_food_source_check check (
    food_item_id is not null or nullif(trim(custom_food_name), '') is not null
  )
);

create table if not exists public.exercises (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 160),
  primary_muscle_group text not null,
  secondary_muscle_groups text[] not null default '{}',
  equipment text[] not null default '{}',
  difficulty text check (difficulty in ('beginner', 'intermediate', 'advanced')),
  instructions text,
  common_mistakes text,
  media_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workout_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 160),
  goal text check (goal in ('lose_fat', 'gain_muscle', 'maintain', 'general_fitness', 'strength', 'mobility')),
  schedule jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  workout_plan_id uuid references public.workout_plans(id) on delete set null,
  title text check (char_length(title) <= 160),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  duration_minutes integer check (duration_minutes between 0 and 1440),
  perceived_difficulty smallint check (perceived_difficulty between 1 and 10),
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workout_sessions_time_check check (
    completed_at is null or completed_at >= started_at
  )
);

create table if not exists public.exercise_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  workout_session_id uuid not null references public.workout_sessions(id) on delete cascade,
  exercise_id uuid references public.exercises(id) on delete set null,
  exercise_name text not null check (char_length(exercise_name) between 1 and 160),
  set_number integer not null check (set_number between 1 and 100),
  weight_kg numeric(8,2) check (weight_kg >= 0 and weight_kg <= 1000),
  repetitions integer check (repetitions between 0 and 1000),
  duration_seconds integer check (duration_seconds between 0 and 86400),
  rest_seconds integer check (rest_seconds between 0 and 3600),
  perceived_difficulty smallint check (perceived_difficulty between 1 and 10),
  notes text check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workout_session_id, exercise_name, set_number)
);

create table if not exists public.personal_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  exercise_id uuid references public.exercises(id) on delete set null,
  exercise_name text not null check (char_length(exercise_name) between 1 and 160),
  record_type text not null check (
    record_type in ('max_weight', 'max_repetitions', 'max_volume', 'best_time', 'longest_duration')
  ),
  value numeric(12,2) not null check (value >= 0),
  unit text not null check (unit in ('kg', 'repetitions', 'kg_repetitions', 'seconds')),
  achieved_at timestamptz not null default now(),
  workout_session_id uuid references public.workout_sessions(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.supplements (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 160),
  summary text,
  potential_benefits text,
  who_might_benefit text,
  possible_side_effects text,
  caution_groups text,
  food_alternatives text,
  evidence_strength text check (
    evidence_strength in ('strong', 'moderate', 'limited', 'insufficient')
  ),
  quality_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.supplement_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  supplement_id uuid references public.supplements(id) on delete set null,
  supplement_name text not null check (char_length(supplement_name) between 1 and 160),
  dose_description text check (char_length(dose_description) <= 160),
  taken_at timestamptz not null default now(),
  notes text check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.water_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount_ml integer not null check (amount_ml between 1 and 10000),
  logged_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sleep_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  sleep_date date not null,
  duration_minutes integer check (duration_minutes between 0 and 1440),
  quality smallint check (quality between 1 and 5),
  notes text check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, sleep_date)
);

create table if not exists public.progress_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  storage_path text not null check (char_length(storage_path) between 1 and 1000),
  taken_on date not null default current_date,
  pose text check (pose in ('front', 'side', 'back', 'other')),
  notes text check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text check (char_length(title) <= 200),
  messages jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

create index if not exists fitness_goals_user_idx on public.fitness_goals(user_id);
create index if not exists body_measurements_user_date_idx
  on public.body_measurements(user_id, measured_on desc);
create index if not exists food_items_category_idx on public.food_items(category);
create index if not exists meals_user_date_idx on public.meals(user_id, planned_for desc);
create index if not exists meal_logs_user_logged_idx
  on public.meal_logs(user_id, logged_at desc);
create index if not exists exercises_muscle_idx on public.exercises(primary_muscle_group);
create index if not exists workout_plans_user_idx on public.workout_plans(user_id);
create index if not exists workout_sessions_user_started_idx
  on public.workout_sessions(user_id, started_at desc);
create index if not exists exercise_sets_user_session_idx
  on public.exercise_sets(user_id, workout_session_id);
create index if not exists exercise_sets_exercise_name_idx
  on public.exercise_sets(user_id, exercise_name);
create index if not exists personal_records_user_exercise_idx
  on public.personal_records(user_id, exercise_name, achieved_at desc);
create index if not exists supplement_logs_user_taken_idx
  on public.supplement_logs(user_id, taken_at desc);
create index if not exists water_logs_user_logged_idx
  on public.water_logs(user_id, logged_at desc);
create index if not exists sleep_logs_user_date_idx
  on public.sleep_logs(user_id, sleep_date desc);
create index if not exists progress_photos_user_date_idx
  on public.progress_photos(user_id, taken_on desc);
create index if not exists ai_conversations_user_updated_idx
  on public.ai_conversations(user_id, updated_at desc);

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------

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
    execute format('drop trigger if exists set_%I_updated_at on public.%I', table_name, table_name);
    execute format(
      'create trigger set_%I_updated_at before update on public.%I '
      'for each row execute function public.set_updated_at()',
      table_name,
      table_name
    );
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.fitness_goals enable row level security;
alter table public.body_measurements enable row level security;
alter table public.food_items enable row level security;
alter table public.meals enable row level security;
alter table public.meal_logs enable row level security;
alter table public.exercises enable row level security;
alter table public.workout_plans enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.exercise_sets enable row level security;
alter table public.personal_records enable row level security;
alter table public.supplements enable row level security;
alter table public.supplement_logs enable row level security;
alter table public.water_logs enable row level security;
alter table public.sleep_logs enable row level security;
alter table public.progress_photos enable row level security;
alter table public.ai_conversations enable row level security;

-- Profiles use id as the owner key.
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (id = auth.uid());

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own"
  on public.profiles for delete
  to authenticated
  using (id = auth.uid());

-- Owner-only policies for every user-owned table.
do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'fitness_goals', 'body_measurements', 'meals', 'meal_logs',
    'workout_plans', 'workout_sessions', 'exercise_sets',
    'personal_records', 'supplement_logs', 'water_logs', 'sleep_logs',
    'progress_photos', 'ai_conversations'
  ]
  loop
    execute format('drop policy if exists "%I_select_own" on public.%I', table_name, table_name);
    execute format(
      'create policy "%I_select_own" on public.%I for select to authenticated '
      'using (user_id = auth.uid())',
      table_name, table_name
    );

    execute format('drop policy if exists "%I_insert_own" on public.%I', table_name, table_name);
    execute format(
      'create policy "%I_insert_own" on public.%I for insert to authenticated '
      'with check (user_id = auth.uid())',
      table_name, table_name
    );

    execute format('drop policy if exists "%I_update_own" on public.%I', table_name, table_name);
    execute format(
      'create policy "%I_update_own" on public.%I for update to authenticated '
      'using (user_id = auth.uid()) with check (user_id = auth.uid())',
      table_name, table_name
    );

    execute format('drop policy if exists "%I_delete_own" on public.%I', table_name, table_name);
    execute format(
      'create policy "%I_delete_own" on public.%I for delete to authenticated '
      'using (user_id = auth.uid())',
      table_name, table_name
    );
  end loop;
end;
$$;

-- Reference data is readable after login, but not client-writable.
drop policy if exists "food_items_select_authenticated" on public.food_items;
create policy "food_items_select_authenticated"
  on public.food_items for select
  to authenticated
  using (true);

drop policy if exists "exercises_select_authenticated" on public.exercises;
create policy "exercises_select_authenticated"
  on public.exercises for select
  to authenticated
  using (true);

drop policy if exists "supplements_select_authenticated" on public.supplements;
create policy "supplements_select_authenticated"
  on public.supplements for select
  to authenticated
  using (true);
