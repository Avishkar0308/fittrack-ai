from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)

VALID_ASSESSMENT = {
    "full_name": "Test User",
    "age_years": 30,
    "height_cm": 172,
    "current_weight_kg": 74.5,
    "sex": "female",
    "goal": "gain_muscle",
    "activity_level": "moderately_active",
    "experience": "beginner",
    "workout_location": "both",
    "available_days_per_week": 4,
    "dietary_preference": "vegetarian",
    "food_allergies": ["Peanut", " peanut ", "Soy"],
    "food_budget_inr_per_day": 350,
    "equipment": ["Dumbbells", "Resistance bands"],
    "measurements": {"waist_cm": 82},
    "experience_mode": "beginner",
    "unit_system": "metric",
}


def test_health() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "service": "fittrack-ai-api",
        "version": "1.0.0",
        "phase": 10,
    }


def test_meta_is_honest_about_phase_scope() -> None:
    response = client.get("/api/v1/meta")
    assert response.status_code == 200
    body = response.json()
    assert body["phase"] == 10
    assert any("assessment" in item.lower() for item in body["implemented"])
    assert any("calculation engine" in item.lower() for item in body["implemented"])
    assert any("meal-plan generator" in item.lower() for item in body["implemented"])
    assert any("workout generator" in item.lower() for item in body["implemented"])
    assert any("personal records" in item.lower() for item in body["implemented"])
    assert any("body-progress" in item.lower() for item in body["implemented"])
    assert any("supplement" in item.lower() for item in body["implemented"])
    assert any("ai assistant" in item.lower() for item in body["implemented"])
    assert any("quality" in item.lower() for item in body["implemented"])
    assert any("deployment" in item.lower() for item in body["implemented"])
    assert body["upcoming"] == []


def test_validate_assessment_normalises_lists() -> None:
    response = client.post("/api/v1/assessment/validate", json=VALID_ASSESSMENT)
    assert response.status_code == 200
    body = response.json()
    assert body["valid"] is True
    assert body["completeness_percent"] >= 70
    assert body["assessment"]["food_allergies"] == ["Peanut", "Soy"]
    assert "chest_cm" in body["missing_optional_fields"]


def test_validate_assessment_rejects_missing_age() -> None:
    payload = {**VALID_ASSESSMENT}
    payload.pop("age_years")
    response = client.post("/api/v1/assessment/validate", json=payload)
    assert response.status_code == 422


def test_validate_assessment_rejects_implausible_height() -> None:
    payload = {**VALID_ASSESSMENT, "height_cm": 40}
    response = client.post("/api/v1/assessment/validate", json=payload)
    assert response.status_code == 422
