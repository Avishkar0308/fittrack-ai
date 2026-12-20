# FitTrack AI Nutrition System — Phase 3

Phase 3 adds an Indian food database, personalised day meal plans, meal
substitutions, daily food logging and grocery-list generation. It builds on the
Phase 2 calorie and macro targets; it does not generate workouts, supplement
advice or AI responses.

## Shared food data

The single source of truth is
[`shared/indian-foods.json`](../shared/indian-foods.json). The FastAPI backend
loads that file, the React frontend imports it, and the Supabase seed migration
is generated from it with:

```bash
python3 scripts/generate_food_seed.py
```

Do not hand-edit seeded food values in SQL. Update the shared JSON and
regenerate the migration so backend, frontend and database stay aligned.

The database currently contains 57 foods, including roti, rice, dal, paneer,
eggs, chicken, fish, soy chunks, chana, poha, idli, dosa, oats, fruits,
vegetables, nuts, milk and curd, plus additional pulses, breakfast foods,
snacks, fats and protein sources for variety.

Each food records:

- stable `id` and display name
- category and planner role (`protein`, `carb`, `mixed`, `produce`, `fat`, `drink`)
- serving description and serving grams
- estimated calories, protein, carbohydrate, fat and fibre
- dietary suitability: vegetarian, eggetarian, non-vegetarian and/or vegan
- common allergens
- budget tier and estimated cost per serving in INR
- suitable meal types
- grocery name and unit

## Estimate quality

Nutrition and cost values are plausible, rounded estimates for common Indian
home-style servings. They are not laboratory values and do not claim false
precision. Actual values change with:

- recipe and cooking oil
- brand and packaged-food formulation
- water absorbed during cooking
- cut of meat/fish and visible fat
- restaurant or packaged-food preparation
- the user's actual portion size

Users should verify packaged-food labels and recipes themselves, especially for
allergies. Allergy filtering is an aid, not a guarantee that a prepared food is
safe: cross-contact and hidden ingredients cannot be detected by the planner.

## Planner logic

The planner uses Phase 2 targets plus profile dietary preference, allergies,
food budget and goal.

1. Foods that do not match the dietary preference are excluded.
2. Foods containing a listed allergen, or whose name/category matches an
   allergy term, are excluded. Common synonyms are normalised, for example
   dairy/lactose → milk, soya → soy, prawns/shrimp → shellfish and
   nuts/almond/walnut/cashew → tree nut.
3. Breakfast, lunch, snack and dinner receive approximately 25%, 35%, 10% and
   30% of daily calories.
4. Each meal is assembled from role slots, such as protein + carb + produce +
   fat for lunch and dinner.
5. Candidate foods are scored by protein density, budget, repetition, goal and
   a deterministic seed-based variation value. The same seed and inputs produce
   the same plan; changing the seed regenerates alternatives.
6. Portions are adjusted in quarter-serving steps with a deterministic greedy
   optimiser. It prioritises calorie accuracy, then meeting protein, staying
   within budget and avoiding implausibly large portions.

### Stated tolerance

For the tested target/profile combinations, generated plans are expected to be:

- within **±8% of the calorie target**, and
- at or above **90% of the protein target**.

Carbohydrate and fat are reported and generally follow from the selected foods,
but Phase 3 does not guarantee the same tight tolerance for them. Extreme
combinations — for example very high protein at very low calories with several
allergies — may need substitutions or professional dietetic input.

### Budget handling

Budget mode is derived from the profile:

- **Affordable:** ₹250/day or less, or explicit affordable mode
- **Balanced:** ₹251–₹450/day
- **Flexible:** above ₹450/day or no budget set

Affordable mode strongly prefers low-tier foods and penalises estimated cost
above budget. It is a preference, not an absolute price guarantee: local prices
vary and the planner may still warn that the estimated total exceeds budget.

## Substitutions

For a selected plan item, substitutions:

- respect dietary preference and allergies
- respect meal suitability when a meal type is supplied
- scale the alternative's servings to approximate the original calories
- rank by calorie similarity, protein similarity, same role/category and budget

After a swap in the frontend, meal and day totals are recalculated immediately
and the chosen plan is persisted locally.

## Food logging and persistence boundary

The frontend nutrition page supports:

- searching/filtering foods by text, category, budget and meal suitability
- adding a food with servings to breakfast, lunch, snack or dinner
- choosing the log date
- removing entries
- daily calorie/protein/carbohydrate/fat progress against Phase 2 targets

In local demo mode, plan choices and logs persist in browser `localStorage`
only.

When Supabase is configured, food-log entries are also written to the existing
`meal_logs` table using `custom_food_name` plus macro snapshots. This works with
the Phase 1 schema and owner-only Row Level Security even before the Phase 3
food seed is applied. The generated plan/swap choices remain in browser storage
in Phase 3; they are not yet stored as Supabase `meals` records. If Supabase sync
fails, the UI keeps the browser copy and shows a sync note rather than losing the
entry silently.

## Grocery list

The grocery list aggregates the current day plan across 1, 3, 7 or 14 days in
the frontend, and 1–31 days through the API. Quantities use serving grams ×
servings × days, grouped by grocery ingredient and rounded up to the nearest
10 g/ml. Estimated costs are aggregated from per-serving estimates. The list can
be copied or downloaded as text.

Repeatedly eating the identical day plan is a shopping convenience, not a
recommendation to avoid dietary variety. Regenerate plans and rotate foods for
variety and micronutrient coverage.

## Safety and limitations

- This is an educational starting plan, not a medical diet prescription.
- It does not diagnose or treat diabetes, kidney disease, eating disorders,
  allergies or any other condition.
- Users who are pregnant/breastfeeding, under 18, older adults with frailty,
  people taking medication, or people with medical conditions should seek
  qualified professional guidance before following a calorie deficit/surplus or
  high-protein plan.
- The planner does not assess micronutrient adequacy, sodium, added sugar,
  food intolerances beyond listed allergies, cultural/religious restrictions
  beyond the selected dietary preference, or individual food dislikes.
- Supplement recommendations are intentionally out of scope for Phase 3.

## API

See [`API.md`](API.md) for:

- `GET /api/v1/nutrition/foods`
- `POST /api/v1/nutrition/meal-plan`
- `POST /api/v1/nutrition/substitutions`
- `POST /api/v1/nutrition/grocery-list`
