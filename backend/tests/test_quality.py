"""Phase 9 regression tests: security hardening and calculation edges."""

import pytest
from fastapi.testclient import TestClient

from app.calculations import CalculationInput, calculate_fitness_targets
from app.main import app

client = TestClient(app)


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


# --- Security headers / limits ---------------------------------------------

def test_security_headers_present():
    response = client.get("/health")
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    assert response.headers["referrer-policy"] == "no-referrer"
    assert "frame-ancestors 'none'" in response.headers["content-security-policy"]


def test_oversized_body_rejected():
    response = client.post(
        "/api/v1/assistant/chat",
        content=b"x" * 1_000_001,
        headers={"Content-Type": "application/json"},
    )
    assert response.status_code == 413


def test_rate_limit_can_be_tightened_via_env(monkeypatch):
    monkeypatch.setenv("RATE_LIMIT_PER_MINUTE", "3")
    # The shared bucket may already hold earlier test requests, so the
    # limit must trip within a few calls rather than exactly on the 4th.
    statuses = [client.get("/health").status_code for _ in range(6)]
    assert 429 in statuses
    monkeypatch.setenv("RATE_LIMIT_PER_MINUTE", "0")
    assert client.get("/health").status_code == 200


def test_validation_errors_do_not_echo_submitted_values():
    secret_note = "private-health-note-xyz"
    response = client.post(
        "/api/v1/assessment/validate",
        json={"full_name": secret_note, "height_cm": "not-a-number"},
    )
    assert response.status_code == 422
    assert secret_note not in response.text
    assert "not-a-number" not in response.text


def test_cors_wildcard_origin_is_not_reflected():
    response = client.get("/health", headers={"Origin": "https://evil.example"})
    assert response.headers.get("access-control-allow-origin") != "*"
    assert response.headers.get("access-control-allow-origin") != "https://evil.example"


def test_chat_message_length_capped():
    response = client.post(
        "/api/v1/assistant/chat", json={"message": "a" * 2001, "context": {}}
    )
    assert response.status_code == 422


# --- Calculation boundaries --------------------------------------------------

@pytest.mark.parametrize("age", [13, 17])
def test_under_18_gets_no_deficit(age):
    result = calc(age_years=age, current_weight_kg=70)
    assert result["calorie_target_kcal_per_day"] >= result["maintenance_calories_kcal_per_day"]


def test_age_18_boundary_allows_capped_deficit():
    result = calc(age_years=18, current_weight_kg=92)
    assert result["calorie_target_kcal_per_day"] < result["maintenance_calories_kcal_per_day"]
    deficit = result["maintenance_calories_kcal_per_day"] - result["calorie_target_kcal_per_day"]
    assert deficit <= 500  # standard cap


def test_older_adult_uses_conservative_deficit():
    young = calc(age_years=35)
    older = calc(age_years=65)
    young_deficit = young["maintenance_calories_kcal_per_day"] - young["calorie_target_kcal_per_day"]
    older_deficit = older["maintenance_calories_kcal_per_day"] - older["calorie_target_kcal_per_day"]
    assert older_deficit <= 300  # conservative cap
    assert older_deficit < young_deficit or older["maintenance_calories_kcal_per_day"] < young["maintenance_calories_kcal_per_day"]


@pytest.mark.parametrize(
    "sex,floor", [("female", 1200), ("male", 1500), (None, 1400)]
)
def test_calorie_floors_respected_for_small_users(sex, floor):
    result = calc(
        sex=sex, age_years=45, height_cm=150, current_weight_kg=55,
        activity_level="sedentary",
    )
    assert result["calorie_target_kcal_per_day"] >= floor


@pytest.mark.parametrize("goal", ["lose_fat", "gain_muscle", "maintain", "general_fitness"])
def test_macro_calories_approximately_match_target(goal):
    result = calc(goal=goal)
    macro_kcal = (
        result["protein_g_per_day"] * 4
        + result["carbohydrate_g_per_day"] * 4
        + result["fat_g_per_day"] * 9
    )
    assert abs(macro_kcal - result["calorie_target_kcal_per_day"]) <= 30


def test_missing_inputs_return_missing_data_not_zeros():
    result = calculate_fitness_targets(CalculationInput())
    assert result["status"] == "missing_data"
    assert result["calorie_target_kcal_per_day"] is None
    assert result["missing_fields"]
