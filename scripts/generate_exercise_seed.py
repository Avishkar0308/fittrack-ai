#!/usr/bin/env python3
"""Generate the Phase 4 Supabase exercise seed from shared/exercises.json.

Run from the repository root:
    python3 scripts/generate_exercise_seed.py
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "shared" / "exercises.json"
TARGET = ROOT / "supabase" / "migrations" / "202612200003_phase4_workouts.sql"

COLUMNS = [
    "slug", "name", "category", "primary_muscle_group", "primary_muscles",
    "secondary_muscle_groups", "movement_pattern", "equipment", "locations",
    "difficulty", "impact_level", "older_adult_friendly", "instructions",
    "instruction_steps", "form_cues", "common_mistakes", "common_mistake_list",
    "alternatives", "progressions", "regressions", "default_sets",
    "default_reps", "default_duration_seconds", "rest_seconds",
    "caution_tags", "demonstration", "media_url",
]


def sql_text(value: str | None) -> str:
    if value is None:
        return "null"
    return "'" + value.replace("'", "''") + "'"


def sql_array(values: list[str]) -> str:
    return "array[" + ", ".join(sql_text(value) for value in values) + "]::text[]"


def sql_bool(value: bool) -> str:
    return "true" if value else "false"


def sql_int(value: int | None) -> str:
    return "null" if value is None else str(value)


def main() -> None:
    data = json.loads(SOURCE.read_text(encoding="utf-8"))
    rows = []
    for exercise in data["exercises"]:
        instructions_text = "\n".join(
            f"{index}. {step}"
            for index, step in enumerate(exercise["instructions"], start=1)
        )
        mistakes_text = "\n".join(
            f"- {mistake}" for mistake in exercise["common_mistakes"]
        )
        values = [
            sql_text(exercise["slug"]),
            sql_text(exercise["name"]),
            sql_text(exercise["category"]),
            sql_text(exercise["primary_muscles"][0]),
            sql_array(exercise["primary_muscles"]),
            sql_array(exercise["secondary_muscles"]),
            sql_text(exercise["movement_pattern"]),
            sql_array(exercise["equipment"]),
            sql_array(exercise["locations"]),
            sql_text(exercise["difficulty"]),
            sql_text(exercise["impact_level"]),
            sql_bool(exercise["older_adult_friendly"]),
            sql_text(instructions_text),
            sql_array(exercise["instructions"]),
            sql_array(exercise["form_cues"]),
            sql_text(mistakes_text),
            sql_array(exercise["common_mistakes"]),
            sql_array(exercise["alternatives"]),
            sql_array(exercise["progressions"]),
            sql_array(exercise["regressions"]),
            sql_int(exercise["default_sets"]),
            sql_text(exercise["default_reps"]),
            sql_int(exercise["default_duration_seconds"]),
            sql_int(exercise["rest_seconds"]),
            sql_array(exercise["caution_tags"]),
            sql_text(json.dumps(exercise["demonstration"])) + "::jsonb",
            "null",
        ]
        rows.append("  (" + ", ".join(values) + ")")

    updates = ",\n  ".join(
        f"{column} = excluded.{column}" for column in COLUMNS if column != "slug"
    )
    sql = f"""-- FitTrack AI Phase 4 workout seed.
-- Generated systematically from shared/exercises.json by
-- scripts/generate_exercise_seed.py. Do not hand-edit seeded values here;
-- update the shared JSON and regenerate so backend, frontend and database agree.
-- Demonstration media is planned (demonstration.type = 'planned',
-- media_url is null); written instructions and demo cues are the guidance.
-- Caution tags are educational prompts, not medical contraindication screening.

alter table public.exercises
  add column if not exists slug text,
  add column if not exists category text,
  add column if not exists primary_muscles text[] not null default '{{}}',
  add column if not exists movement_pattern text,
  add column if not exists locations text[] not null default '{{}}',
  add column if not exists impact_level text,
  add column if not exists older_adult_friendly boolean not null default false,
  add column if not exists instruction_steps text[] not null default '{{}}',
  add column if not exists form_cues text[] not null default '{{}}',
  add column if not exists common_mistake_list text[] not null default '{{}}',
  add column if not exists alternatives text[] not null default '{{}}',
  add column if not exists progressions text[] not null default '{{}}',
  add column if not exists regressions text[] not null default '{{}}',
  add column if not exists default_sets integer,
  add column if not exists default_reps text,
  add column if not exists default_duration_seconds integer,
  add column if not exists rest_seconds integer,
  add column if not exists caution_tags text[] not null default '{{}}',
  add column if not exists demonstration jsonb not null default '{{}}'::jsonb;

create unique index if not exists exercises_slug_unique_idx
  on public.exercises(slug) where slug is not null;
create index if not exists exercises_category_idx
  on public.exercises(category);
create index if not exists exercises_difficulty_idx
  on public.exercises(difficulty);
create index if not exists exercises_equipment_idx
  on public.exercises using gin(equipment);
create index if not exists exercises_primary_muscles_idx
  on public.exercises using gin(primary_muscles);
create index if not exists exercises_locations_idx
  on public.exercises using gin(locations);
create index if not exists exercises_caution_tags_idx
  on public.exercises using gin(caution_tags);
create index if not exists workout_plans_user_active_idx
  on public.workout_plans(user_id, is_active);

insert into public.exercises (
  {", ".join(COLUMNS)}
) values
{",\n".join(rows)}
on conflict (slug) where slug is not null do update set
  {updates},
  updated_at = now();

-- Reference exercises remain authenticated-read-only. Saved workout plans
-- keep the Phase 1 owner-only policies based on auth.uid(); the frontend
-- stores the chosen plan in workout_plans.schedule (jsonb) best-effort.
alter table public.exercises enable row level security;
drop policy if exists "exercises_select_authenticated" on public.exercises;
create policy "exercises_select_authenticated"
  on public.exercises for select
  to authenticated
  using (true);
"""
    TARGET.write_text(sql, encoding="utf-8")
    print(f"Wrote {TARGET} with {len(rows)} exercises")


if __name__ == "__main__":
    main()
