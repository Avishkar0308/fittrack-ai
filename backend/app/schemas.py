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
    calculations deliberately belong to Phase 2.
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
