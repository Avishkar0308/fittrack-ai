from __future__ import annotations

import os
import time
from collections import defaultdict, deque

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from .calculations import CalculationInput, calculate_fitness_targets
from .nutrition import (
    FOOD_SOURCE_NOTE,
    build_grocery_list,
    filter_foods,
    find_substitutions,
    generate_meal_plan,
)
from .workouts import (
    EXERCISE_SOURCE_NOTE,
    filter_exercises,
    find_exercise_substitutions,
    generate_workout_plan,
    progression_recommendation,
)
from .tracking import (
    TRACKING_SOURCE_NOTE,
    compute_prs,
    detect_new_prs,
    exercise_series,
    next_session_recommendation,
    session_summary,
    weekly_summary,
)
from .supplements import (
    HIGH_RISK,
    HIGH_RISK_INTRO,
    SUPPLEMENT_SAFETY_NOTE,
    SUPPLEMENT_SOURCE_NOTE,
    educational_guidance,
    filter_supplements,
    safety_check_stack,
)
from .assistant import (
    SUGGESTED_QUESTIONS,
    assistant_status,
    build_insights,
    chat as assistant_chat,
    weekly_report,
)
from .progress import (
    PROGRESS_SOURCE_NOTE,
    analyse_progress,
    entry_warnings,
    period_comparison,
    progress_series,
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
    ExerciseListOut,
    ExerciseSubstitutionIn,
    ExerciseSubstitutionOut,
    ProgressionIn,
    ProgressionOut,
    WorkoutPlanIn,
    WorkoutPlanOut,
    ExerciseSeriesIn,
    ExerciseSeriesOut,
    NextSessionIn,
    NextSessionOut,
    PersonalRecordsOut,
    SessionAnalysisIn,
    SessionAnalysisOut,
    TrackingHistoryIn,
    WeeklySummaryIn,
    WeeklySummaryOut,
    EntryValidationIn,
    EntryValidationOut,
    ProgressAnalysisOut,
    ProgressComparisonIn,
    ProgressComparisonOut,
    ProgressHistoryIn,
    ProgressSeriesOut,
    SupplementGuidanceIn,
    SupplementGuidanceOut,
    SupplementListOut,
    SupplementSafetyCheckIn,
    SupplementSafetyCheckOut,
    AssistantChatIn,
    AssistantChatOut,
    AssistantInsightsIn,
    AssistantInsightsOut,
    AssistantStatusOut,
    WeeklyReportOut,
)

load_dotenv()

VERSION = "1.0.0"

app = FastAPI(
    title="FitTrack AI API",
    version=VERSION,
    description=(
        "Phase 10 API: health, product metadata, fitness-assessment "
        "validation, BMI/BMR/TDEE/calorie/macro targets, Indian food "
        "database, personalised meal plans, substitutions, grocery lists, "
        "exercise library, personalised workout plans, exercise "
        "substitutions, progressive-overload guidance and stateless "
        "workout-tracking analysis (session validation, personal records, "
        "strength progression series, weekly summaries and next-session "
        "recommendations over client-supplied history) and stateless "
        "body-progress analysis (rolling averages, weekly/monthly "
        "comparisons, trend and goal-aware summary) and supplement "
        "education (evidence library, food-first guidance buckets and "
        "stack safety flags; educational only, never prescribing) and a "
        "data-grounded local AI assistant (insights, weekly reports and "
        "chat over client-supplied data, missing data never treated as "
        "zero) with an optional server-side OpenAI-compatible external "
        "adapter that is disabled by default. "
        "Authenticated profile persistence is handled by the "
        "frontend through Supabase Auth + Row Level Security."
    ),
)

# Phase 9 hardening: a wildcard origin must never be combined with
# credentialed CORS, so "*" entries are dropped rather than honoured.
cors_origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip() and origin.strip() != "*"
]

MAX_REQUEST_BODY_BYTES = 1_000_000  # histories are small JSON payloads
_rate_buckets: dict[str, deque] = defaultdict(deque)


class SecurityMiddleware(BaseHTTPMiddleware):
    """Security headers, request-size cap and a basic per-IP rate limit.

    The rate limit is intentionally generous (default 1000 requests/minute,
    ``RATE_LIMIT_PER_MINUTE=0`` disables it) — it blunts abuse of the
    stateless analysis endpoints without affecting normal app use. Behind a
    reverse proxy, enforce real limits at the proxy as well.
    """

    async def dispatch(self, request: Request, call_next):
        content_length = request.headers.get("content-length")
        if content_length and content_length.isdigit() and int(content_length) > MAX_REQUEST_BODY_BYTES:
            return JSONResponse(status_code=413, content={"detail": "Request body too large."})
        limit = int(os.getenv("RATE_LIMIT_PER_MINUTE", "1000") or 0)
        if limit > 0:
            client = request.client.host if request.client else "unknown"
            now = time.monotonic()
            bucket = _rate_buckets[client]
            while bucket and bucket[0] < now - 60:
                bucket.popleft()
            if len(bucket) >= limit:
                return JSONResponse(
                    status_code=429,
                    content={"detail": "Too many requests. Please retry shortly."},
                    headers={"Retry-After": "60"},
                )
            bucket.append(now)
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "no-referrer")
        response.headers.setdefault(
            "Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'"
        )
        response.headers.setdefault(
            "Permissions-Policy", "camera=(), microphone=(), geolocation=()"
        )
        if os.getenv("APP_ENV", "development") == "production":
            response.headers.setdefault(
                "Strict-Transport-Security", "max-age=31536000; includeSubDomains"
            )
        return response




@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError):
    # Phase 9: never echo submitted values back — payloads can contain
    # health notes and other private free text.
    errors = [
        {"loc": list(error.get("loc", [])), "msg": error.get("msg", ""), "type": error.get("type", "")}
        for error in exc.errors()
    ]
    return JSONResponse(status_code=422, content={"detail": errors})


@app.exception_handler(Exception)
async def unhandled_error_handler(request: Request, exc: Exception):
    # Generic response; details belong in server logs, not the API surface.
    return JSONResponse(status_code=500, content={"detail": "Internal server error."})

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)
# Added last so it is outermost: headers/rate-limit also cover CORS responses.
app.add_middleware(SecurityMiddleware)


@app.get("/health", response_model=HealthOut, tags=["system"])
def health() -> HealthOut:
    return HealthOut(status="ok", service="fittrack-ai-api", version=VERSION, phase=10)


@app.get("/api/v1/meta", response_model=MetaOut, tags=["system"])
def meta() -> MetaOut:
    return MetaOut(
        name="FitTrack AI",
        phase=10,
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
            "Shared exercise library with equipment/location/difficulty filters",
            "Personalised weekly workout generator with safety modes",
            "Exercise substitutions respecting equipment and cautions",
            "Progressive-overload guidance from RPE, reps, recovery and pain",
            "Workout plan saving in the frontend (local + Supabase best-effort)",
            "Workout session logging with sets, reps, load, RPE, pain and readiness",
            "Personal records recomputed from history (no stale PRs)",
            "Strength progression charts, weekly volume and consistency analytics",
            "Next-session recommendations from logged history (confirmation required)",
            "Weekly weigh-ins and body measurements with unit conversion",
            "Rolling 7/28-day weight averages and weekly/monthly comparisons",
            "Goal-aware body-progress summary with strength/nutrition context",
            "Progress-photo metadata with private, local-only image preview",
            "Supplement education library with evidence levels and food alternatives",
            "Food-first supplement guidance buckets (never prescribing)",
            "Supplement stack logging with duplicate/high-risk safety flags",
            "High-risk product education (steroids, SARMs, dangerous fat burners)",
            "Data-grounded local AI assistant (insights, weekly report, chat)",
            "Assistant safety redirects (urgent symptoms, pain, eating-disorder signals, high-risk products)",
            "Optional server-side external AI adapter (OpenAI-compatible/Ollama, disabled by default, local fallback)",
            "Quality, accessibility, privacy and security hardening (Phase 9)",
            "Export and delete local data controls in the frontend",
            "Deployment preparation: Vercel, Render and Supabase runbooks (Phase 10)",
        ],
        upcoming=[],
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


@app.get("/api/v1/workouts/exercises", response_model=ExerciseListOut, tags=["workouts"])
def list_exercises(
    query: str | None = Query(default=None, max_length=120),
    category: str | None = Query(
        default=None,
        pattern="^(push|pull|legs|core|cardio|mobility|balance)$",
    ),
    muscle: str | None = Query(default=None, max_length=60),
    equipment: str | None = Query(default=None, max_length=60),
    location: str | None = Query(default=None, pattern="^(gym|home|both)$"),
    difficulty: str | None = Query(
        default=None, pattern="^(beginner|intermediate|advanced)$"
    ),
    impact_level: str | None = Query(default=None, pattern="^(low|moderate|high)$"),
    older_adult_friendly: bool | None = Query(default=None),
    movement_pattern: str | None = Query(default=None, max_length=60),
) -> ExerciseListOut:
    exercises = filter_exercises(
        query=query,
        category=category,
        muscle=muscle,
        equipment=equipment,
        location=location,
        difficulty=difficulty,
        impact_level=impact_level,
        older_adult_friendly=older_adult_friendly,
        movement_pattern=movement_pattern,
    )
    return ExerciseListOut(
        count=len(exercises), source_note=EXERCISE_SOURCE_NOTE, exercises=exercises
    )


@app.post("/api/v1/workouts/plan", response_model=WorkoutPlanOut, tags=["workouts"])
def workout_plan(payload: WorkoutPlanIn) -> WorkoutPlanOut:
    try:
        result = generate_workout_plan(
            goal=payload.goal.value,
            experience=payload.experience.value,
            age_years=payload.age_years,
            workout_location=payload.workout_location.value,
            available_days_per_week=payload.available_days_per_week,
            equipment=payload.equipment,
            health_considerations=payload.health_considerations,
            mobility_considerations=payload.mobility_considerations,
            has_medical_condition=payload.has_medical_condition,
            has_mobility_limitation=payload.has_mobility_limitation,
            seed=payload.seed,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return WorkoutPlanOut(**result)


@app.post(
    "/api/v1/workouts/substitutions",
    response_model=ExerciseSubstitutionOut,
    tags=["workouts"],
)
def exercise_substitutions(
    payload: ExerciseSubstitutionIn,
) -> ExerciseSubstitutionOut:
    try:
        alternatives = find_exercise_substitutions(
            exercise_id=payload.exercise_id,
            location=payload.workout_location.value,
            equipment=payload.equipment,
            experience=payload.experience.value,
            cautions=payload.caution_areas,
            age_years=payload.age_years,
            limit=payload.limit,
        )
    except KeyError as exc:
        raise HTTPException(
            status_code=404, detail=f"Unknown exercise_id: {payload.exercise_id}"
        ) from exc
    return ExerciseSubstitutionOut(
        original_exercise_id=payload.exercise_id,
        alternatives=alternatives,
        source_note=EXERCISE_SOURCE_NOTE,
    )


@app.post(
    "/api/v1/workouts/progression", response_model=ProgressionOut, tags=["workouts"]
)
def progression(payload: ProgressionIn) -> ProgressionOut:
    try:
        result = progression_recommendation(
            exercise_id=payload.exercise_id,
            current_load_kg=payload.current_load_kg,
            target_reps=payload.target_reps,
            completed_reps=payload.completed_reps,
            target_sets=payload.target_sets,
            completed_sets=payload.completed_sets,
            rpe=payload.rpe,
            recovery_score=payload.recovery_score,
            pain=payload.pain,
            pain_severity=payload.pain_severity,
        )
    except KeyError as exc:
        raise HTTPException(
            status_code=404, detail=f"Unknown exercise_id: {payload.exercise_id}"
        ) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return ProgressionOut(**result)


# --- Phase 5: workout tracking (stateless analysis over supplied history) ---

def _session_dicts(sessions) -> list[dict]:
    return [session.model_dump() for session in sessions]


@app.post(
    "/api/v1/tracking/sessions/analyse",
    response_model=SessionAnalysisOut,
    tags=["tracking"],
)
def analyse_session(payload: SessionAnalysisIn) -> SessionAnalysisOut:
    """Validate a session and report PRs it would set against history."""
    candidate = payload.session.model_dump()
    history = [s for s in _session_dicts(payload.history) if s["id"] != candidate["id"]]
    result = detect_new_prs(history, candidate)
    return SessionAnalysisOut(
        valid=True,
        summary=session_summary(candidate),
        new_prs=result["new_prs"],
        baselines=result["baselines"],
        is_first_log=result["is_first_log"],
        note=TRACKING_SOURCE_NOTE,
    )


@app.post(
    "/api/v1/tracking/personal-records",
    response_model=PersonalRecordsOut,
    tags=["tracking"],
)
def personal_records(payload: TrackingHistoryIn) -> PersonalRecordsOut:
    return PersonalRecordsOut(
        exercises=compute_prs(_session_dicts(payload.sessions)),
        note=TRACKING_SOURCE_NOTE,
    )


@app.post(
    "/api/v1/tracking/exercise-series",
    response_model=ExerciseSeriesOut,
    tags=["tracking"],
)
def tracking_exercise_series(payload: ExerciseSeriesIn) -> ExerciseSeriesOut:
    result = exercise_series(_session_dicts(payload.sessions), payload.exercise_key)
    return ExerciseSeriesOut(**result, note=TRACKING_SOURCE_NOTE)


@app.post(
    "/api/v1/tracking/weekly-summary",
    response_model=WeeklySummaryOut,
    tags=["tracking"],
)
def tracking_weekly_summary(payload: WeeklySummaryIn) -> WeeklySummaryOut:
    result = weekly_summary(
        _session_dicts(payload.sessions),
        planned_days_per_week=payload.planned_days_per_week,
        weeks=payload.weeks,
        reference_date=payload.reference_date,
    )
    return WeeklySummaryOut(**result)


@app.post(
    "/api/v1/tracking/next-session",
    response_model=NextSessionOut,
    tags=["tracking"],
)
def tracking_next_session(payload: NextSessionIn) -> NextSessionOut:
    try:
        result = next_session_recommendation(
            _session_dicts(payload.sessions),
            payload.exercise_key,
            target_reps=payload.target_reps,
            target_sets=payload.target_sets,
            recovery_score=payload.recovery_score,
            pain=payload.pain,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return NextSessionOut(**result)


# --- Phase 6: body progress (stateless analysis over supplied history) ---

def _entry_dicts(entries) -> list[dict]:
    return [entry.model_dump(mode="json") for entry in entries]


@app.post("/api/v1/progress/analyse", response_model=ProgressAnalysisOut,
          tags=["progress"])
def progress_analyse(payload: ProgressHistoryIn) -> ProgressAnalysisOut:
    """Rolling averages, comparisons, trend and goal-aware summary.

    Strength/nutrition context is optional; when absent it is reported as
    missing, never as zero.
    """
    result = analyse_progress(
        _entry_dicts(payload.entries),
        goal=payload.goal.value if payload.goal else None,
        height_cm=payload.height_cm,
        context=payload.context.model_dump() if payload.context else None,
    )
    return ProgressAnalysisOut(**result)


@app.post("/api/v1/progress/comparison", response_model=ProgressComparisonOut,
          tags=["progress"])
def progress_comparison(payload: ProgressComparisonIn) -> ProgressComparisonOut:
    return ProgressComparisonOut(
        comparison=period_comparison(_entry_dicts(payload.entries), payload.days_ago),
        note=PROGRESS_SOURCE_NOTE,
    )


@app.post("/api/v1/progress/series", response_model=ProgressSeriesOut,
          tags=["progress"])
def progress_chart_series(payload: ProgressHistoryIn) -> ProgressSeriesOut:
    return ProgressSeriesOut(**progress_series(_entry_dicts(payload.entries)))


@app.post("/api/v1/progress/validate-entry", response_model=EntryValidationOut,
          tags=["progress"])
def progress_validate_entry(payload: EntryValidationIn) -> EntryValidationOut:
    """Range-check an entry and warn (never block) on implausible jumps."""
    entry = payload.entry.model_dump(mode="json")
    history = _entry_dicts(payload.history)
    duplicate = any(
        item["measured_on"] == entry["measured_on"] and item["id"] != entry["id"]
        for item in history)
    return EntryValidationOut(
        valid=True,
        warnings=entry_warnings(entry, history),
        duplicate_date=duplicate,
        note=PROGRESS_SOURCE_NOTE,
    )


# --- Phase 7: supplement education (educational only, never prescribing) ---

@app.get("/api/v1/supplements", response_model=SupplementListOut,
         tags=["supplements"])
def list_supplements(
    query: str | None = Query(default=None, max_length=120),
    category: str | None = Query(default=None, max_length=60),
    evidence_level: str | None = Query(
        default=None, pattern="^(strong|moderate|limited|mixed)$"),
    dietary_preference: str | None = Query(
        default=None,
        pattern="^(vegetarian|eggetarian|non_vegetarian|vegan)$"),
    cost_tier: str | None = Query(default=None, pattern="^(low|medium|high)$"),
    max_caution: str | None = Query(default=None, pattern="^(standard|caution)$"),
) -> SupplementListOut:
    supplements = filter_supplements(
        query=query, category=category, evidence_level=evidence_level,
        dietary_preference=dietary_preference, cost_tier=cost_tier,
        max_caution=max_caution)
    return SupplementListOut(
        count=len(supplements), source_note=SUPPLEMENT_SOURCE_NOTE,
        safety_note=SUPPLEMENT_SAFETY_NOTE, supplements=supplements,
        high_risk=HIGH_RISK, high_risk_intro=HIGH_RISK_INTRO)


@app.post("/api/v1/supplements/guidance",
          response_model=SupplementGuidanceOut, tags=["supplements"])
def supplement_guidance(payload: SupplementGuidanceIn) -> SupplementGuidanceOut:
    """Food-first educational buckets; never a personal prescription."""
    result = educational_guidance(
        goal=payload.goal.value if payload.goal else None,
        dietary_preference=(payload.dietary_preference.value
                            if payload.dietary_preference else None),
        age_years=payload.age_years,
        health_considerations=payload.health_considerations,
        mobility_considerations=payload.mobility_considerations,
        is_pregnant_or_breastfeeding=payload.is_pregnant_or_breastfeeding,
        has_medical_condition=payload.has_medical_condition,
        takes_medication=payload.takes_medication,
        protein_target_g=payload.protein_target_g,
        average_protein_intake_g=payload.average_protein_intake_g,
        food_budget_inr_per_day=payload.food_budget_inr_per_day,
    )
    return SupplementGuidanceOut(**result)


@app.post("/api/v1/supplements/safety-check",
          response_model=SupplementSafetyCheckOut, tags=["supplements"])
def supplement_safety_check(
        payload: SupplementSafetyCheckIn) -> SupplementSafetyCheckOut:
    """Flag duplicate/high-risk/caution items in a logged stack.

    Flags prompt a clinician/pharmacist check; they do not diagnose
    interactions.
    """
    result = safety_check_stack(
        [entry.model_dump(mode="json") for entry in payload.entries],
        goal=payload.goal.value if payload.goal else None,
        dietary_preference=(payload.dietary_preference.value
                            if payload.dietary_preference else None),
        age_years=payload.age_years,
        health_considerations=payload.health_considerations,
        mobility_considerations=payload.mobility_considerations,
        is_pregnant_or_breastfeeding=payload.is_pregnant_or_breastfeeding,
        has_medical_condition=payload.has_medical_condition,
        takes_medication=payload.takes_medication,
    )
    return SupplementSafetyCheckOut(**result)


# --- Phase 8: AI assistant (local-first; external adapter optional) ---

def _assistant_context(payload) -> dict:
    return payload.context.model_dump(mode="json")


@app.get("/api/v1/assistant/status", response_model=AssistantStatusOut,
         tags=["assistant"])
def get_assistant_status() -> AssistantStatusOut:
    """Local/external configuration without ever exposing the API key."""
    return AssistantStatusOut(**assistant_status(),
                              suggested_questions=SUGGESTED_QUESTIONS)


@app.post("/api/v1/assistant/insights", response_model=AssistantInsightsOut,
          tags=["assistant"])
def post_assistant_insights(payload: AssistantInsightsIn) -> AssistantInsightsOut:
    """Deterministic insights from supplied data; missing stays missing."""
    return AssistantInsightsOut(**build_insights(_assistant_context(payload)))


@app.post("/api/v1/assistant/weekly-report", response_model=WeeklyReportOut,
          tags=["assistant"])
def post_weekly_report(payload: AssistantInsightsIn) -> WeeklyReportOut:
    return WeeklyReportOut(**weekly_report(_assistant_context(payload),
                                           payload.mode.value))


@app.post("/api/v1/assistant/chat", response_model=AssistantChatOut,
          tags=["assistant"])
def post_assistant_chat(payload: AssistantChatIn) -> AssistantChatOut:
    """Grounded chat. Safety intents are always answered locally; the
    optional external adapter only receives aggregate metrics and any
    failure falls back to the local engine."""
    result = assistant_chat(payload.message, _assistant_context(payload),
                            payload.mode.value,
                            use_external=payload.use_external)
    return AssistantChatOut(**result, suggested_questions=SUGGESTED_QUESTIONS)
