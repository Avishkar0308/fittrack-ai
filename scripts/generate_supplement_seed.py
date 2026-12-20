#!/usr/bin/env python3
"""Generate the Phase 7 Supabase supplement seed from shared/supplements.json.

Run from the repository root:
    python3 scripts/generate_supplement_seed.py
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "shared" / "supplements.json"
TARGET = ROOT / "supabase" / "migrations" / "202612200006_phase7_supplements.sql"


def sql_text(value: str) -> str:
    return "'" + value.replace("'", "''") + "'"


def sql_array(values: list[str]) -> str:
    return "array[" + ", ".join(sql_text(v) for v in values) + "]::text[]"


def sql_bool(value: bool) -> str:
    return "true" if value else "false"


def main() -> None:
    data = json.loads(SOURCE.read_text(encoding="utf-8"))
    rows = []
    for item in data["supplements"]:
        rows.append(
            "  ("
            + ", ".join([
                sql_text(item["id"]), sql_text(item["name"]),
                sql_text(item["what_it_is"]), sql_text(item["evidence_summary"]),
                sql_text("; ".join(item["discuss_if"])),
                sql_text("; ".join(item["side_effects"])),
                sql_text("; ".join(item["avoid_or_seek_advice"])),
                sql_text("; ".join(item["food_alternatives"])),
                sql_text(item["evidence_level"]
                         if item["evidence_level"] != "mixed" else "limited"),
                sql_text(item["quality_guidance"]),
                sql_text(item["category"]), sql_text(item["purpose_type"]),
                sql_text(item["evidence_level"]), sql_text(item["caution_level"]),
                sql_bool(item["performance_supplement"]),
                sql_bool(item["test_first"]),
                sql_text(item["studied_dose_range"]), sql_text(item["timing"]),
                sql_text(item["vegetarian"]), sql_text(item["vegan"]),
                sql_text(item["cost_tier"]), sql_text(item["sport_note"]),
                sql_array(item["aliases"]), sql_array(item["ingredient_tags"]),
                sql_text(json.dumps(item, ensure_ascii=False)) + "::jsonb",
                sql_text(data["source_note"]),
            ])
            + ")"
        )
    sql = f"""-- FitTrack AI Phase 7: supplement education centre.
-- Generated systematically from shared/supplements.json by
-- scripts/generate_supplement_seed.py. Do not hand-edit seeded values here;
-- update the shared JSON and regenerate so backend, frontend and database
-- agree. Educational content only: nothing here prescribes supplements.
-- Idempotent; safe to re-run. NOT yet executed against a live Supabase
-- project.

-- Reference-table extensions (Phase 1 supplements table).
alter table public.supplements
  add column if not exists slug text,
  add column if not exists category text,
  add column if not exists purpose_type text,
  add column if not exists evidence_level text
    check (evidence_level is null
           or evidence_level in ('strong', 'moderate', 'limited', 'mixed')),
  add column if not exists caution_level text
    check (caution_level is null or caution_level in ('standard', 'caution')),
  add column if not exists performance_supplement boolean not null default false,
  add column if not exists test_first boolean not null default false,
  add column if not exists studied_dose_range text,
  add column if not exists timing text,
  add column if not exists vegetarian text
    check (vegetarian is null or vegetarian in ('yes', 'no', 'depends')),
  add column if not exists vegan text
    check (vegan is null or vegan in ('yes', 'no', 'depends')),
  add column if not exists cost_tier text
    check (cost_tier is null or cost_tier in ('low', 'medium', 'high')),
  add column if not exists sport_note text,
  add column if not exists aliases text[] not null default '{{}}',
  add column if not exists ingredient_tags text[] not null default '{{}}',
  add column if not exists detail jsonb,
  add column if not exists source_note text;

create unique index if not exists supplements_slug_unique_idx
  on public.supplements(slug) where slug is not null;
create index if not exists supplements_category_idx
  on public.supplements(category);
create index if not exists supplements_evidence_level_idx
  on public.supplements(evidence_level);
create index if not exists supplements_cost_tier_idx
  on public.supplements(cost_tier);
create index if not exists supplements_ingredient_tags_idx
  on public.supplements using gin(ingredient_tags);

insert into public.supplements (
  slug, name, summary, potential_benefits, who_might_benefit,
  possible_side_effects, caution_groups, food_alternatives,
  evidence_strength, quality_notes, category, purpose_type,
  evidence_level, caution_level, performance_supplement, test_first,
  studied_dose_range, timing, vegetarian, vegan, cost_tier, sport_note,
  aliases, ingredient_tags, detail, source_note
) values
{',\n'.join(rows)}
on conflict (slug) where slug is not null do update set
  name = excluded.name,
  summary = excluded.summary,
  potential_benefits = excluded.potential_benefits,
  who_might_benefit = excluded.who_might_benefit,
  possible_side_effects = excluded.possible_side_effects,
  caution_groups = excluded.caution_groups,
  food_alternatives = excluded.food_alternatives,
  evidence_strength = excluded.evidence_strength,
  quality_notes = excluded.quality_notes,
  category = excluded.category,
  purpose_type = excluded.purpose_type,
  evidence_level = excluded.evidence_level,
  caution_level = excluded.caution_level,
  performance_supplement = excluded.performance_supplement,
  test_first = excluded.test_first,
  studied_dose_range = excluded.studied_dose_range,
  timing = excluded.timing,
  vegetarian = excluded.vegetarian,
  vegan = excluded.vegan,
  cost_tier = excluded.cost_tier,
  sport_note = excluded.sport_note,
  aliases = excluded.aliases,
  ingredient_tags = excluded.ingredient_tags,
  detail = excluded.detail,
  source_note = excluded.source_note,
  updated_at = now();

-- User stack logging extensions (Phase 1 supplement_logs table).
-- client_id lets local/demo entries upsert idempotently.
alter table public.supplement_logs
  add column if not exists client_id text
    check (client_id is null or char_length(client_id) between 1 and 80),
  add column if not exists supplement_slug text,
  add column if not exists dose_amount numeric(12,3)
    check (dose_amount is null or dose_amount >= 0),
  add column if not exists dose_unit text
    check (dose_unit is null or char_length(dose_unit) <= 20),
  add column if not exists timing text
    check (timing is null or char_length(timing) <= 120),
  add column if not exists frequency text
    check (frequency is null or char_length(frequency) <= 120),
  add column if not exists start_date date,
  add column if not exists perceived_effects text
    check (perceived_effects is null or char_length(perceived_effects) <= 1000),
  add column if not exists side_effects text
    check (side_effects is null or char_length(side_effects) <= 1000),
  add column if not exists discussed_with_professional boolean not null default false,
  add column if not exists active boolean not null default true,
  add column if not exists taken_dates jsonb not null default '[]'::jsonb;

create unique index if not exists supplement_logs_user_client_idx
  on public.supplement_logs(user_id, client_id)
  where client_id is not null;
create index if not exists supplement_logs_user_active_idx
  on public.supplement_logs(user_id, active, taken_at desc);

-- Reference supplements remain authenticated-read-only; user stack logs
-- keep the Phase 1 owner-only policies based on auth.uid().
alter table public.supplements enable row level security;
alter table public.supplement_logs enable row level security;
drop policy if exists "supplements_select_authenticated" on public.supplements;
create policy "supplements_select_authenticated"
  on public.supplements for select
  to authenticated
  using (true);
"""
    TARGET.write_text(sql, encoding="utf-8")
    print(f"Wrote {TARGET} with {len(rows)} supplements")


if __name__ == "__main__":
    main()
