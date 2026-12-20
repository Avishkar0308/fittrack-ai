from __future__ import annotations

from datetime import date
from enum import StrEnum
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class Sex(StrEnum):
    female = "female"
    male = "male"
    intersex = "intersex"
    prefer_not_to_say = "prefer_not_to_say"


class Goal(StrEnum):
    lose_fat = "lose_fat"
    gain_muscle = "gain_muscle"
    maintain = "maintain"
    general_fitness = "general_fitness"


class ActivityLevel(StrEnum):
    sedentary = "sedentary"
    lightly_active = "lightly_active"
    moderately_active = "moderately_active"
    very_active = "very_active"
    athlete = "athlete"


class Experience(StrEnum):
    beginner = "beginner"
    intermediate = "intermediate"
    advanced = "advanced"


class WorkoutLocation(StrEnum):
    gym = "gym"
    home = "home"
    both = "both"


class DietaryPreference(StrEnum):
    vegetarian = "vegetarian"
    eggetarian = "eggetarian"
    non_vegetarian = "non_vegetarian"
    vegan = "vegan"


class ExperienceMode(StrEnum):
    beginner = "beginner"
    advanced = "advanced"


class UnitSystem(StrEnum):
    metric = "metric"
    imperial = "imperial"


class BodyMeasurements(BaseModel):
    model_config = ConfigDict(extra="forbid")

    waist_cm: float | None = Field(default=None, ge=30, le=300)
    chest_cm: float | None = Field(default=None, ge=30, le=300)
    arm_cm: float | None = Field(default=None, ge=10, le=120)
    thigh_cm: float | None = Field(default=None, ge=20, le=200)


class AssessmentIn(BaseModel):
    """Phase 1 fitness assessment payload.

    This schema validates and normalises onboarding data. Calorie and macro
    calculations use FitnessTargetsIn below.
    """

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    full_name: Annotated[str, Field(min_length=1, max_length=120)]
    date_of_birth: date | None = None
    age_years: int | None = Field(default=None, ge=13, le=110)
    height_cm: float = Field(ge=90, le=260)
    current_weight_kg: float = Field(ge=25, le=450)
    sex: Sex | None = None
    goal: Goal
    activity_level: ActivityLevel
    experience: Experience
    workout_location: WorkoutLocation
    available_days_per_week: int = Field(ge=1, le=7)
    dietary_preference: DietaryPreference
    food_allergies: list[Annotated[str, Field(min_length=1, max_length=80)]] = Field(
        default_factory=list, max_length=30
    )
    food_budget_inr_per_day: int | None = Field(default=None, ge=0, le=100_000)
    equipment: list[Annotated[str, Field(min_length=1, max_length=80)]] = Field(
        default_factory=list, max_length=40
    )
    measurements: BodyMeasurements = Field(default_factory=BodyMeasurements)
    health_considerations: str | None = Field(default=None, max_length=2000)
    mobility_considerations: str | None = Field(default=None, max_length=2000)
    experience_mode: ExperienceMode = ExperienceMode.beginner
    unit_system: UnitSystem = UnitSystem.metric

    @field_validator("food_allergies", "equipment")
    @classmethod
    def unique_clean_list(cls, values: list[str]) -> list[str]:
        seen: set[str] = set()
        cleaned: list[str] = []
        for value in values:
            item = " ".join(value.split())
            key = item.casefold()
            if item and key not in seen:
                seen.add(key)
                cleaned.append(item)
        return cleaned

    @model_validator(mode="after")
    def validate_age_source(self) -> "AssessmentIn":
        if self.date_of_birth is None and self.age_years is None:
            raise ValueError("Provide date_of_birth or age_years.")
        if self.date_of_birth is not None:
            today = date.today()
            if self.date_of_birth > today:
                raise ValueError("date_of_birth cannot be in the future.")
            computed_age = today.year - self.date_of_birth.year - (
                (today.month, today.day)
                < (self.date_of_birth.month, self.date_of_birth.day)
            )
            if not 13 <= computed_age <= 110:
                raise ValueError("Age derived from date_of_birth must be between 13 and 110.")
            if self.age_years is not None and abs(self.age_years - computed_age) > 1:
                raise ValueError("age_years does not match date_of_birth.")
            self.age_years = computed_age
        return self


class AssessmentValidationOut(BaseModel):
    valid: bool
    completeness_percent: int
    readiness: str
    missing_optional_fields: list[str]
    warnings: list[str]
    assessment: AssessmentIn


class HealthOut(BaseModel):
    status: str
    service: str
    version: str
    phase: int


class MetaOut(BaseModel):
    name: str
    phase: int
    implemented: list[str]
    upcoming: list[str]


class CalculationWarning(BaseModel):
    code: str
    severity: str
    message: str


class FitnessTargetsIn(BaseModel):
    """Phase 2 calculation request.

    Fields are optional at the schema level so missing assessment data can be
    reported as a structured ``missing_data`` result instead of being guessed.
    Values that are supplied must still be within plausible ranges.
    """

    model_config = ConfigDict(
        extra="forbid",
        str_strip_whitespace=True,
        json_schema_extra={
            "examples": [
                {
                    "age_years": 30,
                    "height_cm": 172,
                    "current_weight_kg": 74.5,
                    "sex": "female",
                    "activity_level": "moderately_active",
                    "goal": "gain_muscle",
                },
                {
                    "age_years": 68,
                    "height_cm": 160,
                    "current_weight_kg": 58,
                    "activity_level": "lightly_active",
                    "goal": "lose_fat",
                    "mobility_considerations": "Knee pain on stairs",
                },
            ]
        },
    )

    date_of_birth: date | None = None
    age_years: int | None = Field(default=None, ge=13, le=110)
    height_cm: float | None = Field(default=None, ge=90, le=260)
    current_weight_kg: float | None = Field(default=None, ge=25, le=450)
    sex: Sex | None = None
    activity_level: ActivityLevel | None = None
    goal: Goal | None = None
    health_considerations: str | None = Field(default=None, max_length=2000)
    mobility_considerations: str | None = Field(default=None, max_length=2000)
    is_pregnant_or_breastfeeding: bool | None = None
    has_medical_condition: bool | None = None
    has_mobility_limitation: bool | None = None

    @model_validator(mode="after")
    def validate_age_source(self) -> "FitnessTargetsIn":
        if self.date_of_birth is not None:
            today = date.today()
            if self.date_of_birth > today:
                raise ValueError("date_of_birth cannot be in the future.")
            computed_age = today.year - self.date_of_birth.year - (
                (today.month, today.day)
                < (self.date_of_birth.month, self.date_of_birth.day)
            )
            if not 13 <= computed_age <= 110:
                raise ValueError("Age derived from date_of_birth must be between 13 and 110.")
            if self.age_years is not None and abs(self.age_years - computed_age) > 1:
                raise ValueError("age_years does not match date_of_birth.")
            self.age_years = computed_age
        return self


class CalculationInputsOut(BaseModel):
    age_years: int | None
    height_cm: float | None
    current_weight_kg: float | None
    sex: str | None
    activity_level: str | None
    activity_multiplier: float | None
    goal: str | None


class MacroPercentagesOut(BaseModel):
    protein: float
    carbohydrate: float
    fat: float


class WeeklyWeightChangeOut(BaseModel):
    midpoint: float
    range: list[float]
    note: str


class CalculationSafetyOut(BaseModel):
    conservative_mode: bool
    deficit_applied: bool
    surplus_applied: bool
    calorie_floor_kcal_per_day: int | None
    adjustment_cap_percent: float | None
    adjustment_cap_kcal_per_day: int | None


class FitnessTargetsOut(BaseModel):
    status: str
    missing_fields: list[str]
    inputs: CalculationInputsOut
    bmi: float | None
    bmi_category: str | None
    bmi_limitations: str
    bmr_kcal_per_day: int | None
    bmr_range_kcal_per_day: list[int] | None
    bmr_basis: str | None
    tdee_kcal_per_day: int | None
    maintenance_calories_kcal_per_day: int | None
    maintenance_range_kcal_per_day: list[int] | None
    calorie_target_kcal_per_day: int | None
    calorie_adjustment_kcal_per_day: int | None
    protein_g_per_day: int | None
    carbohydrate_g_per_day: int | None
    fat_g_per_day: int | None
    macro_percentages: MacroPercentagesOut | None
    protein_g_per_kg_reference_weight: float | None
    estimated_weekly_weight_change_kg: WeeklyWeightChangeOut | None
    safety: CalculationSafetyOut
    warnings: list[CalculationWarning]
    estimate_notes: list[str]


class MealType(StrEnum):
    breakfast = "breakfast"
    lunch = "lunch"
    dinner = "dinner"
    snack = "snack"


class BudgetTier(StrEnum):
    low = "low"
    medium = "medium"
    high = "high"


class FoodItemOut(BaseModel):
    id: str
    name: str
    category: str
    serving_description: str
    serving_grams: float
    calories_kcal: float
    protein_g: float
    carbohydrate_g: float
    fat_g: float
    fibre_g: float
    dietary_tags: list[str]
    allergens: list[str]
    budget_tier: str
    estimated_cost_inr: float
    meal_types: list[str]
    role: str
    grocery_name: str
    grocery_unit: str


class FoodListOut(BaseModel):
    count: int
    source_note: str
    foods: list[FoodItemOut]


class NutritionTargetsIn(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    calorie_target_kcal: float = Field(ge=800, le=8000)
    protein_target_g: float = Field(ge=20, le=500)
    carbohydrate_target_g: float | None = Field(default=None, ge=0, le=1500)
    fat_target_g: float | None = Field(default=None, ge=0, le=500)
    dietary_preference: DietaryPreference = DietaryPreference.vegetarian
    food_allergies: list[Annotated[str, Field(min_length=1, max_length=80)]] = Field(
        default_factory=list, max_length=30
    )
    food_budget_inr_per_day: float | None = Field(default=None, ge=0, le=100_000)
    affordable_only: bool = False
    goal: Goal | None = None
    seed: int = Field(default=1, ge=0, le=1_000_000)


class PlanItemOut(FoodItemOut):
    food_id: str
    servings: float
    quantity_grams: float
    meal_type: str | None = None
    similarity_score: float | None = None


class NutritionTotalsOut(BaseModel):
    calories_kcal: float
    protein_g: float
    carbohydrate_g: float
    fat_g: float
    fibre_g: float
    estimated_cost_inr: float


class MealPlanMealOut(BaseModel):
    meal_type: str
    items: list[PlanItemOut]
    totals: NutritionTotalsOut


class MealPlanOut(BaseModel):
    seed: int
    budget_mode: str
    targets: dict[str, float | None]
    meals: list[MealPlanMealOut]
    totals: NutritionTotalsOut
    tolerance: dict[str, float]
    warnings: list[str]
    source_note: str


class SubstitutionIn(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    food_id: Annotated[str, Field(min_length=1, max_length=120)]
    servings: float = Field(default=1, gt=0, le=10)
    meal_type: MealType | None = None
    dietary_preference: DietaryPreference = DietaryPreference.vegetarian
    food_allergies: list[Annotated[str, Field(min_length=1, max_length=80)]] = Field(
        default_factory=list, max_length=30
    )
    food_budget_inr_per_day: float | None = Field(default=None, ge=0, le=100_000)
    affordable_only: bool = False
    limit: int = Field(default=5, ge=1, le=20)


class SubstitutionOut(BaseModel):
    original_food_id: str
    alternatives: list[PlanItemOut]
    source_note: str


class GroceryPlanItemIn(BaseModel):
    model_config = ConfigDict(extra="ignore")

    food_id: str | None = None
    id: str | None = None
    servings: float = Field(default=1, gt=0, le=20)


class GroceryMealIn(BaseModel):
    model_config = ConfigDict(extra="ignore")

    meal_type: str | None = None
    items: list[GroceryPlanItemIn] = Field(default_factory=list, max_length=100)


class GroceryListIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    meals: list[GroceryMealIn] = Field(min_length=1, max_length=20)
    days: int = Field(default=7, ge=1, le=31)


class GroceryItemOut(BaseModel):
    name: str
    unit: str
    quantity: float
    estimated_cost_inr: float
    foods: list[str]


class GroceryListOut(BaseModel):
    days: int
    items: list[GroceryItemOut]
    estimated_total_cost_inr: float
    note: str


# --- Phase 4: workout system ---

class WorkoutGoal(StrEnum):
    lose_fat = "lose_fat"
    gain_muscle = "gain_muscle"
    maintain = "maintain"
    general_fitness = "general_fitness"
    strength = "strength"
    mobility = "mobility"


class DemonstrationOut(BaseModel):
    type: str
    label: str
    media_url: str | None = None
    demo_cues: list[str]


class ExerciseOut(BaseModel):
    id: str
    slug: str
    name: str
    category: str
    primary_muscles: list[str]
    secondary_muscles: list[str]
    movement_pattern: str
    equipment: list[str]
    locations: list[str]
    difficulty: str
    impact_level: str
    older_adult_friendly: bool
    instructions: list[str]
    form_cues: list[str]
    common_mistakes: list[str]
    alternatives: list[str]
    progressions: list[str]
    regressions: list[str]
    default_sets: int
    default_reps: str | None = None
    default_duration_seconds: int | None = None
    rest_seconds: int
    caution_tags: list[str]
    demonstration: DemonstrationOut
    similarity_score: float | None = None


class ExerciseListOut(BaseModel):
    count: int
    source_note: str
    exercises: list[ExerciseOut]


class WorkoutPlanIn(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    goal: WorkoutGoal = WorkoutGoal.general_fitness
    experience: Experience = Experience.beginner
    age_years: int | None = Field(default=None, ge=13, le=110)
    workout_location: WorkoutLocation = WorkoutLocation.both
    available_days_per_week: int = Field(default=3, ge=1, le=7)
    equipment: list[Annotated[str, Field(min_length=1, max_length=80)]] = Field(
        default_factory=list, max_length=30
    )
    health_considerations: str | None = Field(default=None, max_length=1000)
    mobility_considerations: str | None = Field(default=None, max_length=1000)
    has_medical_condition: bool | None = None
    has_mobility_limitation: bool | None = None
    seed: int = Field(default=1, ge=0, le=1_000_000)


class PlannedExerciseOut(BaseModel):
    slot: str
    role: str
    exercise: ExerciseOut
    sets: int
    reps: str | None = None
    duration_seconds: int | None = None
    rest_seconds: int
    effort_rpe: str
    effort_guidance: str
    notes: str


class WorkoutSessionOut(BaseModel):
    day: str
    name: str
    session_type: str
    focus: str
    estimated_duration_minutes: int
    warm_up: list[str]
    exercises: list[PlannedExerciseOut]
    cool_down: list[str]


class WorkoutPlanOut(BaseModel):
    name: str
    seed: int
    split: str
    inputs: dict
    sessions: list[WorkoutSessionOut]
    rest_days: list[str]
    summary: dict
    progression_guidance: list[str]
    warnings: list[str]
    source_note: str


class ExerciseSubstitutionIn(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    exercise_id: Annotated[str, Field(min_length=1, max_length=120)]
    workout_location: WorkoutLocation = WorkoutLocation.both
    equipment: list[Annotated[str, Field(min_length=1, max_length=80)]] = Field(
        default_factory=list, max_length=30
    )
    experience: Experience = Experience.beginner
    age_years: int | None = Field(default=None, ge=13, le=110)
    caution_areas: list[Annotated[str, Field(min_length=1, max_length=40)]] = Field(
        default_factory=list, max_length=20
    )
    limit: int = Field(default=5, ge=1, le=20)


class ExerciseSubstitutionOut(BaseModel):
    original_exercise_id: str
    alternatives: list[ExerciseOut]
    source_note: str


class ProgressionIn(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    exercise_id: str | None = Field(default=None, max_length=120)
    current_load_kg: float | None = Field(default=None, gt=0, le=1000)
    target_reps: int = Field(default=10, ge=1, le=200)
    completed_reps: list[Annotated[int, Field(ge=0, le=500)]] = Field(
        default_factory=list, max_length=20
    )
    target_sets: int = Field(default=3, ge=1, le=20)
    completed_sets: int | None = Field(default=None, ge=0, le=20)
    rpe: float = Field(default=7, ge=1, le=10)
    recovery_score: int = Field(default=7, ge=1, le=10)
    pain: bool = False
    pain_severity: int | None = Field(default=None, ge=0, le=10)


class ProgressionOut(BaseModel):
    action: str
    load_change_percent: float | None = None
    suggested_load_kg: float | None = None
    rep_guidance: str
    rationale: str
    warnings: list[str]


# --- Phase 5: workout tracking ---

class TrackedSetIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str | None = Field(default=None, max_length=80)
    weight_kg: float | None = Field(default=None, ge=0, le=1000)
    reps: int | None = Field(default=None, ge=0, le=1000)
    duration_seconds: int | None = Field(default=None, ge=0, le=86400)
    distance_km: float | None = Field(default=None, ge=0, le=1000)
    rpe: float | None = Field(default=None, ge=1, le=10)
    completed: bool = True
    is_warmup: bool = False
    notes: str | None = Field(default=None, max_length=500)

    @model_validator(mode="after")
    def needs_a_measure(self) -> "TrackedSetIn":
        if not any([self.weight_kg, self.reps, self.duration_seconds, self.distance_km]):
            raise ValueError("A set needs weight/reps, duration, or distance.")
        return self


class TrackedExerciseIn(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    exercise_id: str | None = Field(default=None, max_length=120)
    exercise_name: Annotated[str, Field(min_length=1, max_length=160)]
    sets: list[TrackedSetIn] = Field(min_length=1, max_length=30)


class TrackedSessionIn(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    id: Annotated[str, Field(min_length=1, max_length=80)]
    title: Annotated[str, Field(min_length=1, max_length=160)]
    started_at: str = Field(min_length=10, max_length=40)
    duration_minutes: int | None = Field(default=None, ge=0, le=1440)
    notes: str | None = Field(default=None, max_length=2000)
    pain: bool = False
    pain_severity: int | None = Field(default=None, ge=0, le=10)
    recovery_score: int | None = Field(default=None, ge=1, le=10)
    energy_score: int | None = Field(default=None, ge=1, le=10)
    sleep_score: int | None = Field(default=None, ge=1, le=10)
    planned_day: str | None = Field(default=None, max_length=40)
    exercises: list[TrackedExerciseIn] = Field(min_length=1, max_length=40)

    @field_validator("started_at")
    @classmethod
    def parseable_datetime(cls, value: str) -> str:
        from datetime import datetime

        try:
            datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError as exc:
            raise ValueError("started_at must be an ISO-8601 datetime.") from exc
        return value


class TrackingHistoryIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    sessions: list[TrackedSessionIn] = Field(default_factory=list, max_length=1000)


class SessionAnalysisIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    session: TrackedSessionIn
    history: list[TrackedSessionIn] = Field(default_factory=list, max_length=1000)


class SessionAnalysisOut(BaseModel):
    valid: bool
    summary: dict
    new_prs: list[dict]
    baselines: list[dict]
    is_first_log: bool
    note: str


class PersonalRecordsOut(BaseModel):
    exercises: list[dict]
    note: str


class ExerciseSeriesIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    exercise_key: Annotated[str, Field(min_length=1, max_length=160)]
    sessions: list[TrackedSessionIn] = Field(default_factory=list, max_length=1000)


class ExerciseSeriesOut(BaseModel):
    exercise_key: str
    exercise_name: str | None = None
    points: list[dict]
    note: str


class WeeklySummaryIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    sessions: list[TrackedSessionIn] = Field(default_factory=list, max_length=1000)
    planned_days_per_week: int | None = Field(default=None, ge=1, le=7)
    weeks: int = Field(default=8, ge=1, le=52)
    reference_date: date | None = None


class WeeklySummaryOut(BaseModel):
    weeks: list[dict]
    planned_days_per_week: int | None = None
    current_week_streak: int
    longest_week_streak: int
    consistency_last_4_weeks_percent: int | None = None
    total_sessions: int
    note: str


class NextSessionIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    exercise_key: Annotated[str, Field(min_length=1, max_length=160)]
    sessions: list[TrackedSessionIn] = Field(default_factory=list, max_length=1000)
    target_reps: int | None = Field(default=None, ge=1, le=200)
    target_sets: int | None = Field(default=None, ge=1, le=20)
    recovery_score: int | None = Field(default=None, ge=1, le=10)
    pain: bool = False


class NextSessionOut(BaseModel):
    exercise_key: str
    exercise_name: str | None = None
    action: str
    load_change_percent: float | None = None
    suggested_load_kg: float | None = None
    suggested_sets: int | None = None
    suggested_reps: int | None = None
    rep_guidance: str | None = None
    rationale: str
    warnings: list[str] = Field(default_factory=list)
    based_on: dict | None = None
    requires_confirmation: bool = True


# --- Phase 6: body progress ---

class ProgressGoal(StrEnum):
    lose_fat = "lose_fat"
    gain_muscle = "gain_muscle"
    maintain = "maintain"
    general_fitness = "general_fitness"
    strength = "strength"
    mobility = "mobility"


class BodyEntryIn(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    id: Annotated[str, Field(min_length=1, max_length=80)]
    measured_on: date
    weight_kg: float | None = Field(default=None, ge=25, le=450)
    waist_cm: float | None = Field(default=None, ge=30, le=300)
    chest_cm: float | None = Field(default=None, ge=30, le=300)
    arm_cm: float | None = Field(default=None, ge=10, le=120)
    thigh_cm: float | None = Field(default=None, ge=20, le=200)
    hip_cm: float | None = Field(default=None, ge=30, le=300)
    neck_cm: float | None = Field(default=None, ge=15, le=100)
    body_fat_percent: float | None = Field(default=None, ge=2, le=75)
    body_fat_method: str | None = Field(default=None, max_length=80)
    resting_heart_rate_bpm: int | None = Field(default=None, ge=30, le=220)
    sleep_score: int | None = Field(default=None, ge=1, le=10)
    energy_score: int | None = Field(default=None, ge=1, le=10)
    notes: str | None = Field(default=None, max_length=1000)

    @model_validator(mode="after")
    def needs_a_measure(self) -> "BodyEntryIn":
        measured = [self.weight_kg, self.waist_cm, self.chest_cm, self.arm_cm,
                    self.thigh_cm, self.hip_cm, self.neck_cm,
                    self.body_fat_percent, self.resting_heart_rate_bpm]
        if all(value is None for value in measured):
            raise ValueError(
                "An entry needs at least one measurement (weight, a "
                "circumference, body-fat % or resting heart rate).")
        return self


class StrengthContextIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    sessions_last_28_days: int | None = Field(default=None, ge=0, le=200)
    consistency_percent: int | None = Field(default=None, ge=0, le=100)
    pr_count: int | None = Field(default=None, ge=0, le=10000)


class NutritionContextIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    days_logged_last_28_days: int | None = Field(default=None, ge=0, le=28)
    avg_calories_kcal: float | None = Field(default=None, ge=0, le=20000)
    avg_protein_g: float | None = Field(default=None, ge=0, le=1000)
    protein_target_g: float | None = Field(default=None, ge=0, le=1000)


class ProgressContextIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    strength: StrengthContextIn | None = None
    nutrition: NutritionContextIn | None = None


class ProgressHistoryIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    entries: list[BodyEntryIn] = Field(default_factory=list, max_length=2000)
    goal: ProgressGoal | None = None
    height_cm: float | None = Field(default=None, ge=90, le=260)
    context: ProgressContextIn | None = None


class ProgressAnalysisOut(BaseModel):
    entry_count: int
    weight_entry_count: int
    span_days: int
    duplicate_dates: list[str]
    latest: dict | None = None
    rolling_averages: dict
    comparisons: dict
    trend: dict
    waist_to_height: dict | None = None
    context: dict | None = None
    goal: str | None = None
    insights: list[dict]
    note: str


class ProgressComparisonIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    entries: list[BodyEntryIn] = Field(default_factory=list, max_length=2000)
    days_ago: int = Field(default=28, ge=1, le=365)


class ProgressComparisonOut(BaseModel):
    comparison: dict
    note: str


class ProgressSeriesOut(BaseModel):
    weight_points: list[dict]
    measurements: dict
    trend: dict
    note: str


class EntryValidationIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    entry: BodyEntryIn
    history: list[BodyEntryIn] = Field(default_factory=list, max_length=2000)


class EntryValidationOut(BaseModel):
    valid: bool
    warnings: list[dict]
    duplicate_date: bool
    note: str


# --- Phase 7: supplement education centre (educational only) ---

class SupplementGoal(StrEnum):
    lose_fat = "lose_fat"
    gain_muscle = "gain_muscle"
    maintain = "maintain"
    general_fitness = "general_fitness"
    strength = "strength"
    mobility = "mobility"


class SupplementListOut(BaseModel):
    count: int
    source_note: str
    safety_note: str
    supplements: list[dict]
    high_risk: list[dict]
    high_risk_intro: str


class SupplementGuidanceIn(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    goal: SupplementGoal | None = None
    dietary_preference: DietaryPreference | None = None
    age_years: float | None = Field(default=None, ge=5, le=110)
    health_considerations: str | None = Field(default=None, max_length=1000)
    mobility_considerations: str | None = Field(default=None, max_length=1000)
    is_pregnant_or_breastfeeding: bool = False
    has_medical_condition: bool = False
    takes_medication: bool = False
    protein_target_g: float | None = Field(default=None, ge=0, le=500)
    average_protein_intake_g: float | None = Field(default=None, ge=0, le=500)
    food_budget_inr_per_day: float | None = Field(default=None, ge=0, le=100000)


class SupplementGuidanceOut(BaseModel):
    groups: dict
    protein_gap_g_per_day: float | None = None
    performance_suggestions_suppressed: bool
    warnings: list[dict]
    food_first: list[dict]
    may_be_worth_discussing: list[dict]
    usually_unnecessary: list[dict]
    avoid_or_seek_professional_advice: list[dict]
    disclaimer: str
    note: str


class SupplementLogEntryIn(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    id: Annotated[str, Field(min_length=1, max_length=80)]
    supplement_id: str | None = Field(default=None, max_length=80)
    name: Annotated[str, Field(min_length=1, max_length=160)]
    dose_amount: float | None = Field(default=None, ge=0, le=100000)
    dose_unit: str | None = Field(default=None, max_length=20)
    dose_text: str | None = Field(default=None, max_length=160)
    timing: str | None = Field(default=None, max_length=120)
    frequency: str | None = Field(default=None, max_length=120)
    start_date: date | None = None
    notes: str | None = Field(default=None, max_length=1000)
    perceived_effects: str | None = Field(default=None, max_length=1000)
    side_effects: str | None = Field(default=None, max_length=1000)
    discussed_with_professional: bool = False
    active: bool = True
    taken_dates: list[date] = Field(default_factory=list, max_length=366)


class SupplementSafetyCheckIn(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    entries: list[SupplementLogEntryIn] = Field(default_factory=list, max_length=200)
    goal: SupplementGoal | None = None
    dietary_preference: DietaryPreference | None = None
    age_years: float | None = Field(default=None, ge=5, le=110)
    health_considerations: str | None = Field(default=None, max_length=1000)
    mobility_considerations: str | None = Field(default=None, max_length=1000)
    is_pregnant_or_breastfeeding: bool = False
    has_medical_condition: bool = False
    takes_medication: bool = False


class SupplementSafetyCheckOut(BaseModel):
    entry_count: int
    groups: dict
    flags: list[dict]
    high_flag_count: int
    caution_flag_count: int
    note: str


# --- Phase 8: AI assistant (local-first, optional external adapter) ---

class AssistantProfileIn(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    goal: SupplementGoal | None = None
    dietary_preference: DietaryPreference | None = None
    food_allergies: list[Annotated[str, Field(max_length=80)]] = Field(
        default_factory=list, max_length=30)
    food_budget_inr_per_day: float | None = Field(default=None, ge=0, le=100000)
    available_days_per_week: int | None = Field(default=None, ge=1, le=7)
    workout_location: WorkoutLocation | None = None
    equipment: list[Annotated[str, Field(max_length=80)]] = Field(
        default_factory=list, max_length=40)
    experience: Experience | None = None
    age_years: float | None = Field(default=None, ge=5, le=110)
    height_cm: float | None = Field(default=None, ge=90, le=260)
    current_weight_kg: float | None = Field(default=None, ge=25, le=450)
    health_considerations: str | None = Field(default=None, max_length=1000)
    mobility_considerations: str | None = Field(default=None, max_length=1000)


class AssistantTargetsIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: str | None = Field(default=None, max_length=40)
    calorie_target_kcal_per_day: float | None = Field(default=None, ge=0, le=20000)
    protein_g_per_day: float | None = Field(default=None, ge=0, le=1000)


class FoodLogEntryIn(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    logged_date: date | None = None
    logged_at: str | None = Field(default=None, max_length=40)
    meal_type: str | None = Field(default=None, max_length=40)
    name: str | None = Field(default=None, max_length=160)
    servings: float | None = Field(default=None, ge=0, le=100)
    calories_kcal: float | None = Field(default=None, ge=0, le=20000)
    protein_g: float | None = Field(default=None, ge=0, le=1000)
    carbohydrate_g: float | None = Field(default=None, ge=0, le=2000)
    fat_g: float | None = Field(default=None, ge=0, le=1000)


class AssistantContextIn(BaseModel):
    """Authorised user data supplied by the client for one request.

    The backend is stateless here: nothing is stored, and only aggregate
    metrics are ever sent to an optional external AI endpoint.
    """

    model_config = ConfigDict(extra="forbid")

    profile: AssistantProfileIn | None = None
    targets: AssistantTargetsIn | None = None
    food_logs: list[FoodLogEntryIn] = Field(default_factory=list, max_length=2000)
    workout_plan: dict | None = None
    workout_sessions: list[TrackedSessionIn] = Field(
        default_factory=list, max_length=1000)
    body_entries: list[BodyEntryIn] = Field(default_factory=list, max_length=2000)
    supplement_stack: list[SupplementLogEntryIn] = Field(
        default_factory=list, max_length=200)
    reference_date: date | None = None


class AssistantInsightsIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    context: AssistantContextIn = Field(default_factory=AssistantContextIn)
    mode: ExperienceMode = ExperienceMode.beginner


class AssistantInsightsOut(BaseModel):
    insights: list[dict]
    analysis: dict
    data_used: list[str]
    uncertainty: str
    missing_data: list[dict]
    note: str


class WeeklyReportOut(BaseModel):
    week_ending: str
    goal: str | None = None
    summary: str
    wins: list[str]
    watch_outs: list[str]
    nutrition: dict
    training: dict
    body: dict
    recovery: dict
    supplements: dict
    next_week_actions: list[str]
    missing_data: list[dict]
    data_used: list[str]
    uncertainty: str
    note: str
    markdown: str


class AssistantChatIn(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    message: Annotated[str, Field(min_length=1, max_length=2000)]
    context: AssistantContextIn = Field(default_factory=AssistantContextIn)
    mode: ExperienceMode = ExperienceMode.beginner
    use_external: bool = True


class AssistantChatOut(BaseModel):
    intent: str
    severity: str
    answer: str
    source: str
    external_used: bool = False
    external_fallback_reason: str | None = None
    data_used: list[str]
    uncertainty: str
    missing_data: list[dict]
    suggested_questions: list[str] = Field(default_factory=list)


class AssistantStatusOut(BaseModel):
    local_engine: bool
    external_enabled: bool
    external_configured: bool
    external_model: str | None = None
    external_has_api_key: bool
    note: str
    suggested_questions: list[str] = Field(default_factory=list)
