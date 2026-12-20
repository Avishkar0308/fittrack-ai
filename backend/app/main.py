from __future__ import annotations

import os

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from .calculations import CalculationInput, calculate_fitness_targets
from .nutrition import (
    FOOD_SOURCE_NOTE,
    build_grocery_list,
    filter_foods,
    find_substitutions,
    generate_meal_plan,
)
from .schemas import (
    AssessmentIn,
    AssessmentValidationOut,
    FitnessTargetsIn,
    FitnessTargetsOut,
    FoodListOut,
    GroceryListIn,
    GroceryListOut,
    HealthOut,
    MealPlanOut,
    MetaOut,
    NutritionTargetsIn,
    SubstitutionIn,
    SubstitutionOut,
)

load_dotenv()

VERSION = "0.3.0"

app = FastAPI(
    title="FitTrack AI API",
    version=VERSION,
    description=(
        "Phase 3 API: health, product metadata, fitness-assessment "
        "validation, BMI/BMR/TDEE/calorie/macro targets, Indian food "
        "database, personalised meal plans, substitutions and grocery lists. "
        "Authenticated profile persistence is handled by the "
        "frontend through Supabase Auth + Row Level Security."
    ),
)

cors_origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.get("/health", response_model=HealthOut, tags=["system"])
def health() -> HealthOut:
    return HealthOut(status="ok", service="fittrack-ai-api", version=VERSION, phase=3)


@app.get("/api/v1/meta", response_model=MetaOut, tags=["system"])
def meta() -> MetaOut:
    return MetaOut(
        name="FitTrack AI",
        phase=3,
        implemented=[
            "Supabase Auth integration in the frontend",
            "Local demo mode when Supabase is not configured",
            "Profile management",
            "Multi-step fitness assessment",
            "Assessment validation API",
            "Dashboard foundation",
            "BMI, BMR, TDEE, calorie and macro calculation engine",
            "Calculation safety floors, caps and warnings",
            "Indian food database with diet, allergy and budget filters",
            "Personalised meal-plan generator and substitutions",
            "Daily food logging in the frontend",
            "Weekly grocery list generation",
        ],
        upcoming=[
            "Workout generator and PR tracking",
            "Body-progress analytics",
            "Supplement centre",
            "AI fitness assistant",
        ],
    )


@app.post(
    "/api/v1/assessment/validate",
    response_model=AssessmentValidationOut,
    tags=["assessment"],
)
def validate_assessment(payload: AssessmentIn) -> AssessmentValidationOut:
    optional_checks = {
        "sex": payload.sex is not None,
        "food_budget_inr_per_day": payload.food_budget_inr_per_day is not None,
        "equipment": bool(payload.equipment),
        "waist_cm": payload.measurements.waist_cm is not None,
        "chest_cm": payload.measurements.chest_cm is not None,
        "arm_cm": payload.measurements.arm_cm is not None,
        "thigh_cm": payload.measurements.thigh_cm is not None,
        "health_considerations": bool(payload.health_considerations),
        "mobility_considerations": bool(payload.mobility_considerations),
    }
    missing = [name for name, present in optional_checks.items() if not present]
    required_weight = 70
    optional_weight = 30
    completeness = required_weight + round(
        optional_weight
        * (len(optional_checks) - len(missing))
        / len(optional_checks)
    )

    warnings: list[str] = []
    if payload.sex is None or payload.sex.value == "prefer_not_to_say":
        warnings.append(
            "Metabolic estimates show a wider range without sex information."
        )
    if payload.workout_location.value in {"home", "both"} and not payload.equipment:
        warnings.append(
            "No home equipment was listed; later workout generation will assume bodyweight only."
        )
    if payload.available_days_per_week >= 6 and payload.experience.value == "beginner":
        warnings.append(
            "Six or more training days is ambitious for a beginner; recovery should be planned carefully."
        )

    readiness = "ready" if completeness >= 85 else "ready_with_optional_gaps"
    return AssessmentValidationOut(
        valid=True,
        completeness_percent=completeness,
        readiness=readiness,
        missing_optional_fields=missing,
        warnings=warnings,
        assessment=payload,
    )


@app.post(
    "/api/v1/calculations/fitness-targets",
    response_model=FitnessTargetsOut,
    tags=["calculations"],
)
def fitness_targets(payload: FitnessTargetsIn) -> FitnessTargetsOut:
    """Calculate BMI, BMR, TDEE, goal calories and macros.

    Missing required assessment fields return ``status="missing_data"`` with
    null targets rather than guessed values.  Supplied values outside the
    supported ranges return HTTP 422 through Pydantic validation.
    """
    result = calculate_fitness_targets(
        CalculationInput(
            age_years=payload.age_years,
            date_of_birth=payload.date_of_birth,
            height_cm=payload.height_cm,
            current_weight_kg=payload.current_weight_kg,
            sex=payload.sex.value if payload.sex else None,
            activity_level=payload.activity_level.value if payload.activity_level else None,
            goal=payload.goal.value if payload.goal else None,
            health_considerations=payload.health_considerations,
            mobility_considerations=payload.mobility_considerations,
            is_pregnant_or_breastfeeding=payload.is_pregnant_or_breastfeeding,
            has_medical_condition=payload.has_medical_condition,
            has_mobility_limitation=payload.has_mobility_limitation,
        )
    )
    return FitnessTargetsOut(**result)


@app.get("/api/v1/nutrition/foods", response_model=FoodListOut, tags=["nutrition"])
def list_foods(
    query: str | None = Query(default=None, max_length=120),
    category: str | None = Query(default=None, max_length=80),
    dietary_preference: str | None = Query(default=None, pattern="^(vegetarian|eggetarian|non_vegetarian|vegan)$"),
    allergies: str | None = Query(default=None, max_length=500, description="Comma-separated allergies"),
    budget_tier: str | None = Query(default=None, pattern="^(low|medium|high)$"),
    meal_type: str | None = Query(default=None, pattern="^(breakfast|lunch|dinner|snack)$"),
    max_cost_inr: float | None = Query(default=None, ge=0, le=100_000),
) -> FoodListOut:
    foods = filter_foods(
        query=query,
        category=category,
        dietary_preference=dietary_preference,
        allergies=[item.strip() for item in (allergies or "").split(",") if item.strip()],
        budget_tier=budget_tier,
        meal_type=meal_type,
        max_cost_inr=max_cost_inr,
    )
    return FoodListOut(count=len(foods), source_note=FOOD_SOURCE_NOTE, foods=foods)


@app.post("/api/v1/nutrition/meal-plan", response_model=MealPlanOut, tags=["nutrition"])
def meal_plan(payload: NutritionTargetsIn) -> MealPlanOut:
    try:
        result = generate_meal_plan(
            calorie_target_kcal=payload.calorie_target_kcal,
            protein_target_g=payload.protein_target_g,
            carbohydrate_target_g=payload.carbohydrate_target_g,
            fat_target_g=payload.fat_target_g,
            dietary_preference=payload.dietary_preference.value,
            allergies=payload.food_allergies,
            budget_inr_per_day=payload.food_budget_inr_per_day,
            affordable_only=payload.affordable_only,
            goal=payload.goal.value if payload.goal else None,
            seed=payload.seed,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return MealPlanOut(**result)


@app.post("/api/v1/nutrition/substitutions", response_model=SubstitutionOut, tags=["nutrition"])
def substitutions(payload: SubstitutionIn) -> SubstitutionOut:
    try:
        alternatives = find_substitutions(
            food_id=payload.food_id,
            servings=payload.servings,
            meal_type=payload.meal_type.value if payload.meal_type else None,
            dietary_preference=payload.dietary_preference.value,
            allergies=payload.food_allergies,
            budget_inr_per_day=payload.food_budget_inr_per_day,
            affordable_only=payload.affordable_only,
            limit=payload.limit,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=f"Unknown food_id: {payload.food_id}") from exc
    return SubstitutionOut(
        original_food_id=payload.food_id,
        alternatives=alternatives,
        source_note=FOOD_SOURCE_NOTE,
    )


@app.post("/api/v1/nutrition/grocery-list", response_model=GroceryListOut, tags=["nutrition"])
def grocery_list(payload: GroceryListIn) -> GroceryListOut:
    plan = {"meals": [meal.model_dump() for meal in payload.meals]}
    try:
        result = build_grocery_list(plan, days=payload.days)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    if not result["items"]:
        raise HTTPException(status_code=422, detail="Plan contains no recognised foods.")
    return GroceryListOut(**result)
