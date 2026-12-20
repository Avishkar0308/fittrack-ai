#!/usr/bin/env python3
"""Generate the Phase 3 Supabase food seed from shared/indian-foods.json.

Run from the repository root:
    python3 scripts/generate_food_seed.py
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "shared" / "indian-foods.json"
TARGET = ROOT / "supabase" / "migrations" / "202612200002_phase3_nutrition.sql"


def sql_text(value: str) -> str:
    return "'" + value.replace("'", "''") + "'"


def sql_array(values: list[str]) -> str:
    return "array[" + ", ".join(sql_text(value) for value in values) + "]::text[]"


def main() -> None:
    data = json.loads(SOURCE.read_text(encoding="utf-8"))
    rows = []
    for food in data["foods"]:
        rows.append(
            "  ("
            + ", ".join([
                sql_text(food["id"]), sql_text(food["name"]), sql_text(food["category"]),
                sql_text(food["serving_description"]), str(food["serving_grams"]),
                str(food["calories_kcal"]), str(food["protein_g"]),
                str(food["carbohydrate_g"]), str(food["fat_g"]), str(food["fibre_g"]),
                sql_array(food["dietary_tags"]), sql_array(food["allergens"]),
                sql_text(food["budget_tier"]), str(food["estimated_cost_inr"]),
                sql_array(food["meal_types"]), sql_text(food["role"]),
                sql_text(food["grocery_name"]), sql_text(food["grocery_unit"]),
                sql_text(data["source_note"]),
            ])
            + ")"
        )
    sql = f"""-- FitTrack AI Phase 3 nutrition seed.
-- Generated systematically from shared/indian-foods.json by
-- scripts/generate_food_seed.py. Do not hand-edit seeded values here;
-- update the shared JSON and regenerate so backend, frontend and database agree.
-- Values are rounded estimates, not medical or label-accurate nutrition data.

alter table public.food_items
  add column if not exists slug text,
  add column if not exists budget_tier text,
  add column if not exists meal_types text[] not null default '{{}}',
  add column if not exists role text,
  add column if not exists grocery_name text,
  add column if not exists grocery_unit text;

create unique index if not exists food_items_slug_unique_idx
  on public.food_items(slug) where slug is not null;
create index if not exists food_items_dietary_tags_idx
  on public.food_items using gin(dietary_tags);
create index if not exists food_items_allergen_tags_idx
  on public.food_items using gin(allergen_tags);
create index if not exists food_items_meal_types_idx
  on public.food_items using gin(meal_types);
create index if not exists food_items_budget_tier_idx
  on public.food_items(budget_tier);

insert into public.food_items (
  slug, name, category, serving_description, serving_grams,
  calories_kcal, protein_g, carbohydrates_g, fat_g, fibre_g,
  dietary_tags, allergen_tags, budget_tier, estimated_cost_inr,
  meal_types, role, grocery_name, grocery_unit, source_note
) values
{',\n'.join(rows)}
on conflict (slug) where slug is not null do update set
  name = excluded.name,
  category = excluded.category,
  serving_description = excluded.serving_description,
  serving_grams = excluded.serving_grams,
  calories_kcal = excluded.calories_kcal,
  protein_g = excluded.protein_g,
  carbohydrates_g = excluded.carbohydrates_g,
  fat_g = excluded.fat_g,
  fibre_g = excluded.fibre_g,
  dietary_tags = excluded.dietary_tags,
  allergen_tags = excluded.allergen_tags,
  budget_tier = excluded.budget_tier,
  estimated_cost_inr = excluded.estimated_cost_inr,
  meal_types = excluded.meal_types,
  role = excluded.role,
  grocery_name = excluded.grocery_name,
  grocery_unit = excluded.grocery_unit,
  source_note = excluded.source_note,
  updated_at = now();

-- Reference foods remain authenticated-read-only. User meal logs/plans keep
-- the Phase 1 owner-only policies based on auth.uid().
alter table public.food_items enable row level security;
drop policy if exists "food_items_select_authenticated" on public.food_items;
create policy "food_items_select_authenticated"
  on public.food_items for select
  to authenticated
  using (true);
"""
    TARGET.write_text(sql, encoding="utf-8")
    print(f"Wrote {TARGET} with {len(rows)} foods")


if __name__ == "__main__":
    main()
