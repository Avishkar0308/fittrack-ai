"""FitTrack AI Phase 2 fitness calculation engine.

The functions in this module are deliberately pure and framework-free so they
can be unit-tested directly and mirrored by the frontend utility used in local
demo mode.  All results are estimates, not medical measurements or diagnoses.

Formulas
--------
* BMI = weight_kg / (height_m ** 2)
* BMR (Mifflin-St Jeor):
    male:   10*weight_kg + 6.25*height_cm - 5*age_years + 5
    female: 10*weight_kg + 6.25*height_cm - 5*age_years - 161
  When sex is missing, intersex, or prefer-not-to-say, both constants are
  calculated and returned as a range.  The midpoint is used for downstream
  estimates and is explicitly labelled as lower-confidence.
* TDEE / maintenance = BMR * activity multiplier.
* Goal calories apply capped percentage/absolute adjustments and safety
  floors.  Conservative groups receive smaller adjustments, and some groups
  never receive a deficit from this engine.
* Protein is based on body weight (adjusted body weight when BMI > 30), fat
  starts at 25% of calories, and carbohydrate fills the remainder.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date
from typing import Any

ACTIVITY_MULTIPLIERS: dict[str, float] = {
    "sedentary": 1.2,
    "lightly_active": 1.375,
    "moderately_active": 1.55,
    "very_active": 1.725,
    "athlete": 1.9,
}

GOALS = {"lose_fat", "gain_muscle", "maintain", "general_fitness"}

# Absolute daily calorie floors used only as a guardrail.  A floor can raise a
# calculated deficit target; it never creates a deficit by itself.
CALORIE_FLOORS = {"female": 1200, "male": 1500, "unknown": 1400}

PREGNANCY_TERMS = (
    "pregnant",
    "pregnancy",
    "breastfeeding",
    "breast feeding",
    "lactating",
    "lactation",
)
MEDICAL_TERMS = (
    "diabetes",
    "thyroid",
    "kidney",
    "renal",
    "heart disease",
    "cardiac",
    "hypertension",
    "high blood pressure",
    "eating disorder",
    "anorexia",
    "bulimia",
    "cancer",
    "epilepsy",
    "asthma",
    "pcos",
    "medication",
    "medicine",
)
MOBILITY_TERMS = (
    "wheelchair",
    "mobility",
    "arthritis",
    "balance",
    "disability",
    "disabled",
    "injury",
    "injured",
    "chronic pain",
    "joint pain",
    "back pain",
    "knee pain",
)


@dataclass(frozen=True)
class CalculationInput:
    age_years: int | None = None
    date_of_birth: date | None = None
    height_cm: float | None = None
    current_weight_kg: float | None = None
    sex: str | None = None
    activity_level: str | None = None
    goal: str | None = None
    health_considerations: str | None = None
    mobility_considerations: str | None = None
    is_pregnant_or_breastfeeding: bool | None = None
    has_medical_condition: bool | None = None
    has_mobility_limitation: bool | None = None


def _round(value: float, digits: int = 0) -> float:
    return round(value + 1e-9, digits)


def _round_to_10(value: float) -> int:
    return int(round(value / 10.0) * 10)


def derive_age(age_years: int | None, date_of_birth: date | None, today: date | None = None) -> int | None:
    if date_of_birth is None:
        return age_years
    today = today or date.today()
    computed = today.year - date_of_birth.year - (
        (today.month, today.day) < (date_of_birth.month, date_of_birth.day)
    )
    return computed


def calculate_bmi(weight_kg: float, height_cm: float) -> float:
    """Return BMI rounded to one decimal place."""
    height_m = height_cm / 100.0
    return _round(weight_kg / (height_m * height_m), 1)


def bmi_category(bmi: float, age_years: int | None) -> str:
    """Adult WHO-style category; under-18s need age/sex percentiles."""
    if age_years is not None and age_years < 18:
        return "not_classified_under_18"
    if bmi < 18.5:
        return "underweight"
    if bmi < 25:
        return "healthy_weight"
    if bmi < 30:
        return "overweight"
    if bmi < 35:
        return "obesity_class_1"
    if bmi < 40:
        return "obesity_class_2"
    return "obesity_class_3"


def calculate_bmr(weight_kg: float, height_cm: float, age_years: int, sex: str | None) -> dict[str, Any]:
    """Mifflin-St Jeor BMR, with a transparent range when sex is unknown."""
    base = 10 * weight_kg + 6.25 * height_cm - 5 * age_years
    female = base - 161
    male = base + 5
    if sex == "female":
        value = female
        low = high = female
        basis = "mifflin_st_jeor_female"
    elif sex == "male":
        value = male
        low = high = male
        basis = "mifflin_st_jeor_male"
    else:
        low, high = female, male
        value = (female + male) / 2
        basis = "mifflin_st_jeor_range_midpoint_sex_not_provided"
    return {
        "bmr_kcal_per_day": int(_round(value)),
        "bmr_range_kcal_per_day": [int(_round(low)), int(_round(high))],
        "bmr_basis": basis,
        "_raw_bmr": value,
        "_raw_low": low,
        "_raw_high": high,
    }


def _contains_term(text: str | None, terms: tuple[str, ...]) -> bool:
    if not text:
        return False
    lowered = text.casefold()
    return any(re.search(rf"\b{re.escape(term)}\b", lowered) for term in terms)


def _warning(code: str, severity: str, message: str) -> dict[str, str]:
    return {"code": code, "severity": severity, "message": message}


def _protein_reference_weight(weight_kg: float, height_cm: float, bmi: float) -> float:
    """Adjusted weight for protein when BMI is above 30.

    Uses weight at BMI 25 plus 40% of the excess.  This avoids prescribing
    implausibly high protein solely from total body weight while still
    recognising that larger bodies generally need more protein.
    """
    if bmi <= 30:
        return weight_kg
    height_m = height_cm / 100.0
    weight_at_bmi_25 = 25 * height_m * height_m
    return weight_at_bmi_25 + 0.4 * (weight_kg - weight_at_bmi_25)


def calculate_fitness_targets(data: CalculationInput) -> dict[str, Any]:
    """Calculate BMI, BMR, TDEE, goal calories and macros safely.

    Missing required inputs return ``status='missing_data'`` and null target
    fields.  BMI is still returned when height and weight are available.
    """
    age = derive_age(data.age_years, data.date_of_birth)
    sex = data.sex if data.sex in {"female", "male", "intersex", "prefer_not_to_say"} else None
    activity = data.activity_level if data.activity_level in ACTIVITY_MULTIPLIERS else None
    goal = data.goal if data.goal in GOALS else None

    missing: list[str] = []
    if age is None:
        missing.append("age_years_or_date_of_birth")
    if data.height_cm is None:
        missing.append("height_cm")
    if data.current_weight_kg is None:
        missing.append("current_weight_kg")
    if activity is None:
        missing.append("activity_level")
    if goal is None:
        missing.append("goal")

    bmi = None
    category = None
    if data.height_cm is not None and data.current_weight_kg is not None:
        bmi = calculate_bmi(data.current_weight_kg, data.height_cm)
        category = bmi_category(bmi, age)

    base_result: dict[str, Any] = {
        "status": "missing_data" if missing else "complete",
        "missing_fields": missing,
        "inputs": {
            "age_years": age,
            "height_cm": data.height_cm,
            "current_weight_kg": data.current_weight_kg,
            "sex": sex,
            "activity_level": activity,
            "activity_multiplier": ACTIVITY_MULTIPLIERS.get(activity) if activity else None,
            "goal": goal,
        },
        "bmi": bmi,
        "bmi_category": category,
        "bmi_limitations": (
            "BMI is a screening estimate. It does not distinguish muscle from fat, "
            "does not show fat distribution, and adult categories do not apply directly "
            "to under-18s, pregnancy, some older adults, or very muscular people."
        ),
        "bmr_kcal_per_day": None,
        "bmr_range_kcal_per_day": None,
        "bmr_basis": None,
        "tdee_kcal_per_day": None,
        "maintenance_calories_kcal_per_day": None,
        "maintenance_range_kcal_per_day": None,
        "calorie_target_kcal_per_day": None,
        "calorie_adjustment_kcal_per_day": None,
        "protein_g_per_day": None,
        "carbohydrate_g_per_day": None,
        "fat_g_per_day": None,
        "macro_percentages": None,
        "protein_g_per_kg_reference_weight": None,
        "estimated_weekly_weight_change_kg": None,
        "safety": {
            "conservative_mode": False,
            "deficit_applied": False,
            "surplus_applied": False,
            "calorie_floor_kcal_per_day": None,
            "adjustment_cap_percent": None,
            "adjustment_cap_kcal_per_day": None,
        },
        "warnings": [],
        "estimate_notes": [
            "BMR, TDEE, calorie and macro values are estimates, not measurements.",
            "Actual needs vary with body composition, medication, health, sleep, "
            "training, daily movement and measurement error.",
        ],
    }

    if missing:
        base_result["warnings"].append(
            _warning(
                "missing_data",
                "info",
                "Complete the missing assessment fields to calculate personal targets. "
                "Missing values are not treated as zero.",
            )
        )
        return base_result

    assert age is not None and data.height_cm is not None and data.current_weight_kg is not None
    assert activity is not None and goal is not None and bmi is not None

    warnings: list[dict[str, str]] = []
    health_text = data.health_considerations
    mobility_text = data.mobility_considerations
    pregnant = bool(data.is_pregnant_or_breastfeeding) or _contains_term(
        health_text, PREGNANCY_TERMS
    )
    medical = bool(data.has_medical_condition) or _contains_term(health_text, MEDICAL_TERMS)
    mobility = bool(data.has_mobility_limitation) or _contains_term(
        mobility_text, MOBILITY_TERMS
    ) or _contains_term(health_text, MOBILITY_TERMS)
    older_adult = age >= 65
    minor = age < 18
    underweight = bmi < 18.5 and not minor
    very_low_bmi = bmi < 16 and not minor
    sex_unknown = sex not in {"female", "male"}

    conservative = any([older_adult, minor, underweight, pregnant, medical, mobility])
    no_deficit = any([minor, underweight, pregnant])

    if sex_unknown:
        warnings.append(_warning(
            "sex_not_provided",
            "info",
            "Sex was not provided for the metabolic equation, so BMR and maintenance "
            "are shown as a range and the midpoint is used for targets.",
        ))
    if minor:
        warnings.append(_warning(
            "under_18",
            "caution",
            "Adult BMI categories and calorie-deficit targets are not applied under 18. "
            "Use maintenance as a starting estimate and seek clinician or dietitian guidance.",
        ))
    if older_adult:
        warnings.append(_warning(
            "older_adult_conservative",
            "caution",
            "A conservative adjustment is used for older adults to reduce risk of "
            "under-fuelling and muscle loss. Consider clinician or dietitian guidance.",
        ))
    if very_low_bmi:
        warnings.append(_warning(
            "very_low_bmi",
            "important",
            "BMI is very low. No calorie deficit is applied. Please seek prompt guidance "
            "from a qualified clinician or registered dietitian.",
        ))
    elif underweight:
        warnings.append(_warning(
            "underweight_no_deficit",
            "caution",
            "BMI is in the underweight range, so no calorie deficit is applied even if "
            "fat loss was selected. Consider clinician or dietitian guidance.",
        ))
    if pregnant:
        warnings.append(_warning(
            "pregnancy_or_breastfeeding",
            "important",
            "Pregnancy or breastfeeding was indicated. No deficit is applied and no "
            "pregnancy calorie addition is guessed; seek clinician or dietitian guidance.",
        ))
    if medical:
        warnings.append(_warning(
            "medical_consideration",
            "caution",
            "A medical consideration was indicated. Targets are conservative estimates, "
            "not medical advice; check them with your clinician or dietitian.",
        ))
    if mobility:
        warnings.append(_warning(
            "mobility_consideration",
            "caution",
            "A mobility consideration was indicated, so activity and calorie adjustments "
            "are conservative. Adjust activity level if it does not reflect daily movement.",
        ))

    bmr = calculate_bmr(data.current_weight_kg, data.height_cm, age, sex)
    multiplier = ACTIVITY_MULTIPLIERS[activity]
    raw_tdee = bmr["_raw_bmr"] * multiplier
    # Range combines sex-constant uncertainty (if any) with ±10% activity/equation uncertainty.
    maintenance_low = bmr["_raw_low"] * multiplier * 0.9
    maintenance_high = bmr["_raw_high"] * multiplier * 1.1
    maintenance = _round_to_10(raw_tdee)

    floor = CALORIE_FLOORS[sex if sex in CALORIE_FLOORS else "unknown"]
    adjustment = 0
    cap_percent: float | None = None
    cap_kcal: int | None = None

    if goal == "lose_fat" and not no_deficit:
        cap_percent = 10 if conservative else 20
        cap_kcal = 300 if conservative else 500
        desired_deficit = min(cap_kcal, raw_tdee * cap_percent / 100)
        adjustment = -int(_round(desired_deficit))
    elif goal == "gain_muscle" and not minor and not pregnant:
        cap_percent = 5 if conservative else 10
        cap_kcal = 200 if conservative else 300
        desired_surplus = min(cap_kcal, raw_tdee * cap_percent / 100)
        adjustment = int(_round(desired_surplus))
    elif goal in {"lose_fat", "gain_muscle"} and (minor or pregnant or (goal == "lose_fat" and underweight)):
        warnings.append(_warning(
            "goal_adjustment_not_applied",
            "caution",
            "The selected goal adjustment was not applied for safety; the target is "
            "set at estimated maintenance instead.",
        ))

    raw_target = raw_tdee + adjustment
    if adjustment < 0 and raw_target < floor:
        raw_target = floor
        adjustment = int(_round(raw_target - raw_tdee))
        warnings.append(_warning(
            "calorie_floor_applied",
            "caution",
            f"The calorie floor of {floor} kcal/day limited the deficit. "
            "Do not go below this target without qualified professional guidance.",
        ))
        if adjustment >= 0:
            warnings.append(_warning(
                "maintenance_below_floor",
                "caution",
                "Estimated maintenance is below the safety floor, so the target is "
                "raised to the floor instead of applying a deficit.",
            ))

    calorie_target = _round_to_10(raw_target)
    # Recompute adjustment from rounded public values so UI arithmetic matches.
    public_adjustment = calorie_target - maintenance

    # Protein: g/kg of reference weight.
    if goal == "lose_fat":
        protein_per_kg = 2.0 if older_adult else 1.8
    elif goal == "gain_muscle":
        protein_per_kg = 1.8
    else:
        protein_per_kg = 1.6 if older_adult else 1.4
    reference_weight = _protein_reference_weight(
        data.current_weight_kg, data.height_cm, bmi
    )
    protein_g = int(_round(reference_weight * protein_per_kg))
    # Keep protein at or below 35% of calories by reducing grams if needed.
    max_protein_g = int((calorie_target * 0.35) // 4)
    if protein_g > max_protein_g:
        protein_g = max_protein_g
        warnings.append(_warning(
            "protein_capped_for_calories",
            "info",
            "Protein was capped at 35% of the calorie target so the macro split remains practical.",
        ))

    fat_g = int(_round((calorie_target * 0.25) / 9))
    # Fat should generally remain at least about 20% of calories.
    min_fat_g = int(_round((calorie_target * 0.20) / 9))
    if fat_g < min_fat_g:
        fat_g = min_fat_g
    remaining_kcal = calorie_target - protein_g * 4 - fat_g * 9
    if remaining_kcal < 0:
        # Reduce fat toward 20%, then protein if still necessary.
        fat_g = min_fat_g
        remaining_kcal = calorie_target - protein_g * 4 - fat_g * 9
    if remaining_kcal < 0:
        protein_g = max(0, int((calorie_target - fat_g * 9) // 4))
        remaining_kcal = calorie_target - protein_g * 4 - fat_g * 9
    carbohydrate_g = max(0, int(_round(remaining_kcal / 4)))

    macro_kcal = {
        "protein": protein_g * 4,
        "carbohydrate": carbohydrate_g * 4,
        "fat": fat_g * 9,
    }
    macro_percentages = {
        key: _round((value / calorie_target) * 100, 1) if calorie_target else 0
        for key, value in macro_kcal.items()
    }

    # Rough energy-balance estimate: 7,000–8,500 kcal per kg gives a range.
    weekly_mid = public_adjustment * 7 / 7700
    if public_adjustment < 0:
        weekly_range = [
            _round(public_adjustment * 7 / 7000, 2),
            _round(public_adjustment * 7 / 8500, 2),
        ]
    elif public_adjustment > 0:
        weekly_range = [
            _round(public_adjustment * 7 / 8500, 2),
            _round(public_adjustment * 7 / 7000, 2),
        ]
    else:
        weekly_range = [0.0, 0.0]

    base_result.update(
        {
            "status": "complete_with_warnings" if warnings else "complete",
            "bmr_kcal_per_day": bmr["bmr_kcal_per_day"],
            "bmr_range_kcal_per_day": bmr["bmr_range_kcal_per_day"],
            "bmr_basis": bmr["bmr_basis"],
            "tdee_kcal_per_day": maintenance,
            "maintenance_calories_kcal_per_day": maintenance,
            "maintenance_range_kcal_per_day": [
                _round_to_10(maintenance_low),
                _round_to_10(maintenance_high),
            ],
            "calorie_target_kcal_per_day": calorie_target,
            "calorie_adjustment_kcal_per_day": public_adjustment,
            "protein_g_per_day": protein_g,
            "carbohydrate_g_per_day": carbohydrate_g,
            "fat_g_per_day": fat_g,
            "macro_percentages": macro_percentages,
            "protein_g_per_kg_reference_weight": protein_per_kg,
            "estimated_weekly_weight_change_kg": {
                "midpoint": _round(weekly_mid, 2),
                "range": weekly_range,
                "note": (
                    "Rough estimate from the calorie adjustment only. Real change varies "
                    "with water, glycogen, adherence, activity and adaptation; use rolling "
                    "averages rather than reacting to single weigh-ins."
                ),
            },
            "safety": {
                "conservative_mode": conservative,
                "deficit_applied": public_adjustment < 0,
                "surplus_applied": public_adjustment > 0,
                "calorie_floor_kcal_per_day": floor,
                "adjustment_cap_percent": cap_percent,
                "adjustment_cap_kcal_per_day": cap_kcal,
            },
            "warnings": warnings,
        }
    )
    return base_result
