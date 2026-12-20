import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.calculations import (
    ACTIVITY_MULTIPLIERS,
    CalculationInput,
    bmi_category,
    calculate_bmi,
    calculate_bmr,
    calculate_fitness_targets,
)
from app.main import app

client = TestClient(app)
FIXTURES = json.loads(
    (Path(__file__).resolve().parents[2] / "shared" / "calculation-fixtures.json").read_text()
)


def calc(**overrides):
    data = {
        "age_years": 35,
        "height_cm": 178,
        "current_weight_kg": 92,
        "sex": "male",
        "activity_level": "lightly_active",
        "goal": "lose_fat",
    }
    data.update(overrides)
    return calculate_fitness_targets(CalculationInput(**data))


def warning_codes(result):
    return {warning["code"] for warning in result["warnings"]}


@pytest.mark.parametrize("fixture", FIXTURES["cases"], ids=[c["name"] for c in FIXTURES["cases"]])
def test_shared_fixtures(fixture):
    result = calculate_fitness_targets(CalculationInput(**fixture["input"]))
    for key, expected in fixture["expected"].items():
        assert result[key] == expected, key


def test_bmi_and_categories():
    assert calculate_bmi(70, 175) == 22.9
    assert bmi_category(18.4, 30) == "underweight"
    assert bmi_category(18.5, 30) == "healthy_weight"
    assert bmi_category(25, 30) == "overweight"
    assert bmi_category(30, 30) == "obesity_class_1"
    assert bmi_category(22, 16) == "not_classified_under_18"


def test_mifflin_st_jeor_male_and_female():
    male = calculate_bmr(80, 180, 30, "male")
    female = calculate_bmr(80, 180, 30, "female")
    assert male["bmr_kcal_per_day"] == 1780
    assert female["bmr_kcal_per_day"] == 1614
    assert male["bmr_kcal_per_day"] - female["bmr_kcal_per_day"] == 166


@pytest.mark.parametrize(
    ("activity", "multiplier"),
    list(ACTIVITY_MULTIPLIERS.items()),
)
def test_activity_multipliers(activity, multiplier):
    result = calc(activity_level=activity, goal="maintain")
    assert result["inputs"]["activity_multiplier"] == multiplier
    expected = round(result["bmr_kcal_per_day"] * multiplier / 10) * 10
    # Public BMR is rounded before display, so allow the 10-kcal display step.
    assert abs(result["maintenance_calories_kcal_per_day"] - expected) <= 10


def test_goal_adjustments_are_capped():
    lose = calc()
    gain = calc(goal="gain_muscle")
    maintain = calc(goal="maintain")
    general = calc(goal="general_fitness")
    assert lose["calorie_adjustment_kcal_per_day"] == -500
    assert 0 < gain["calorie_adjustment_kcal_per_day"] <= 300
    assert maintain["calorie_adjustment_kcal_per_day"] == 0
    assert general["calorie_adjustment_kcal_per_day"] == 0
    assert lose["estimated_weekly_weight_change_kg"]["midpoint"] < 0
    assert gain["estimated_weekly_weight_change_kg"]["midpoint"] > 0


@pytest.mark.parametrize(
    "overrides",
    [
        {},
        {"sex": "female", "goal": "gain_muscle"},
        {"age_years": 70, "sex": "female", "height_cm": 160, "current_weight_kg": 72},
        {"goal": "maintain", "activity_level": "athlete"},
    ],
)
def test_macro_calories_approximately_match_target(overrides):
    result = calc(**overrides)
    macro_kcal = (
        result["protein_g_per_day"] * 4
        + result["carbohydrate_g_per_day"] * 4
        + result["fat_g_per_day"] * 9
    )
    assert abs(macro_kcal - result["calorie_target_kcal_per_day"]) <= 8
    assert abs(sum(result["macro_percentages"].values()) - 100) <= 0.3


def test_calorie_floor_limits_deficit():
    # Small, sedentary older female: raw deficit would fall below 1200 kcal.
    result = calc(
        age_years=72,
        height_cm=150,
        current_weight_kg=55,
        sex="female",
        activity_level="sedentary",
        goal="lose_fat",
    )
    assert result["calorie_target_kcal_per_day"] >= 1200
    assert "calorie_floor_applied" in warning_codes(result)


def test_underweight_never_gets_deficit():
    result = calc(height_cm=175, current_weight_kg=52, sex="female", goal="lose_fat")
    assert result["bmi_category"] == "underweight"
    assert result["calorie_adjustment_kcal_per_day"] == 0
    assert result["safety"]["deficit_applied"] is False
    assert "underweight_no_deficit" in warning_codes(result)


def test_very_low_bmi_important_warning():
    result = calc(height_cm=175, current_weight_kg=45, sex="female", goal="lose_fat")
    assert result["bmi"] < 16
    assert "very_low_bmi" in warning_codes(result)
    assert result["calorie_adjustment_kcal_per_day"] == 0


def test_older_adult_conservative_cap_and_protein():
    result = calc(
        age_years=70,
        height_cm=160,
        current_weight_kg=72,
        sex="female",
        activity_level="lightly_active",
        goal="lose_fat",
    )
    assert result["safety"]["conservative_mode"] is True
    assert result["safety"]["adjustment_cap_percent"] == 10
    assert result["safety"]["adjustment_cap_kcal_per_day"] == 300
    assert abs(result["calorie_adjustment_kcal_per_day"]) <= 300
    assert result["protein_g_per_kg_reference_weight"] == 2.0
    assert "older_adult_conservative" in warning_codes(result)


def test_missing_sex_returns_range_not_guess():
    result = calc(sex=None, goal="maintain")
    low, high = result["bmr_range_kcal_per_day"]
    assert high - low == 166
    assert low < result["bmr_kcal_per_day"] < high
    assert "sex_not_provided" in warning_codes(result)


@pytest.mark.parametrize("sex", ["intersex", "prefer_not_to_say"])
def test_non_binary_or_undisclosed_sex_returns_range(sex):
    result = calc(sex=sex, goal="maintain")
    assert result["bmr_range_kcal_per_day"][1] > result["bmr_range_kcal_per_day"][0]
    assert "sex_not_provided" in warning_codes(result)


def test_missing_data_state_and_null_targets():
    result = calculate_fitness_targets(
        CalculationInput(height_cm=170, current_weight_kg=70)
    )
    assert result["status"] == "missing_data"
    assert result["bmi"] == 24.2
    assert result["bmr_kcal_per_day"] is None
    assert result["calorie_target_kcal_per_day"] is None
    assert result["protein_g_per_day"] is None
    assert set(result["missing_fields"]) == {
        "age_years_or_date_of_birth",
        "activity_level",
        "goal",
    }


def test_pregnancy_flag_blocks_deficit():
    result = calc(
        sex="female",
        goal="lose_fat",
        health_considerations="Currently pregnant",
    )
    assert result["calorie_adjustment_kcal_per_day"] == 0
    assert "pregnancy_or_breastfeeding" in warning_codes(result)


def test_medical_and_mobility_flags_are_conservative():
    result = calc(
        goal="lose_fat",
        health_considerations="Type 2 diabetes, takes medication",
        mobility_considerations="Knee pain and balance issues",
    )
    assert result["safety"]["conservative_mode"] is True
    assert result["safety"]["adjustment_cap_percent"] == 10
    assert {"medical_consideration", "mobility_consideration"} <= warning_codes(result)


def test_minor_gets_no_deficit_or_adult_bmi_category():
    result = calc(age_years=16, goal="lose_fat")
    assert result["bmi_category"] == "not_classified_under_18"
    assert result["calorie_adjustment_kcal_per_day"] == 0
    assert "under_18" in warning_codes(result)


def test_api_fitness_targets_success():
    response = client.post(
        "/api/v1/calculations/fitness-targets",
        json={
            "age_years": 30,
            "height_cm": 172,
            "current_weight_kg": 74.5,
            "sex": "female",
            "activity_level": "moderately_active",
            "goal": "gain_muscle",
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "complete"
    assert body["calorie_target_kcal_per_day"] == 2570
    assert body["protein_g_per_day"] == 134


def test_api_missing_data_is_structured_not_zero():
    response = client.post(
        "/api/v1/calculations/fitness-targets",
        json={"height_cm": 170, "current_weight_kg": 70},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "missing_data"
    assert body["calorie_target_kcal_per_day"] is None
    assert "goal" in body["missing_fields"]


@pytest.mark.parametrize(
    "payload",
    [
        {"age_years": 12, "height_cm": 170, "current_weight_kg": 70,
         "activity_level": "sedentary", "goal": "maintain"},
        {"age_years": 30, "height_cm": 40, "current_weight_kg": 70,
         "activity_level": "sedentary", "goal": "maintain"},
        {"age_years": 30, "height_cm": 170, "current_weight_kg": 500,
         "activity_level": "sedentary", "goal": "maintain"},
        {"age_years": 30, "height_cm": 170, "current_weight_kg": 70,
         "activity_level": "extreme", "goal": "maintain"},
        {"age_years": 30, "height_cm": 170, "current_weight_kg": 70,
         "activity_level": "sedentary", "goal": "lose_weight_fast"},
        {"age_years": 30, "height_cm": 170, "current_weight_kg": 70,
         "activity_level": "sedentary", "goal": "maintain", "unknown": 1},
    ],
)
def test_api_rejects_invalid_ranges_and_values(payload):
    response = client.post("/api/v1/calculations/fitness-targets", json=payload)
    assert response.status_code == 422
