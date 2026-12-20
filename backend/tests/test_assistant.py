"""Phase 8 assistant tests: grounding, missing != zero, safety, adapter."""
from __future__ import annotations

from fastapi.testclient import TestClient

from app.assistant import (
    analyse_context,
    assistant_status,
    build_insights,
    chat,
    local_chat,
    weekly_report,
)
from app.main import app

client = TestClient(app)
REF = "2026-12-20"


def rich_context() -> dict:
    return {
        "profile": {
            "goal": "lose_fat", "dietary_preference": "vegetarian",
            "food_allergies": ["peanut"], "food_budget_inr_per_day": 250,
            "available_days_per_week": 3, "workout_location": "both",
            "equipment": ["Dumbbells"], "experience": "beginner",
            "age_years": 28,
        },
        "targets": {"status": "complete",
                    "calorie_target_kcal_per_day": 2000,
                    "protein_g_per_day": 140},
        "food_logs": [
            {"logged_date": f"2026-12-{day}", "calories_kcal": 2050,
             "protein_g": 95}
            for day in (15, 16, 17, 18, 19, 20)
        ],
        "workout_plan": {
            "name": "Beginner full body",
            "summary": {"sessions_per_week": 3},
            "sessions": [
                {"day": "Monday", "name": "Full body A",
                 "estimated_duration_minutes": 50,
                 "exercises": [{"exercise_id": "goblet_squat",
                                "name": "Goblet squat", "sets": 3, "reps": 10}]},
                {"day": "Wednesday", "name": "Full body B",
                 "estimated_duration_minutes": 50,
                 "exercises": [{"exercise_id": "push_up", "name": "Push-up",
                                "sets": 3, "reps": 12}]},
            ],
        },
        "workout_sessions": [
            {"id": "s1", "title": "Full body A",
             "started_at": "2026-12-08T18:00:00", "duration_minutes": 50,
             "pain": False, "recovery_score": 8, "sleep_score": 7,
             "energy_score": 8,
             "exercises": [{"exercise_id": "goblet_squat",
                            "exercise_name": "Goblet squat",
                            "sets": [{"weight_kg": 20, "reps": 10, "rpe": 7,
                                      "completed": True, "is_warmup": False}]}]},
            {"id": "s2", "title": "Full body A",
             "started_at": "2026-12-18T18:00:00", "duration_minutes": 55,
             "pain": False, "recovery_score": 8, "sleep_score": 8,
             "energy_score": 8,
             "exercises": [{"exercise_id": "goblet_squat",
                            "exercise_name": "Goblet squat",
                            "sets": [{"weight_kg": 22.5, "reps": 10, "rpe": 7.5,
                                      "completed": True, "is_warmup": False}]}]},
            {"id": "s3", "title": "Full body B",
             "started_at": "2026-12-19T18:00:00", "duration_minutes": 45,
             "pain": False, "recovery_score": 7, "sleep_score": 7,
             "energy_score": 7,
             "exercises": [{"exercise_id": "push_up",
                            "exercise_name": "Push-up",
                            "sets": [{"reps": 12, "completed": True,
                                      "is_warmup": False}]}]},
        ],
        "body_entries": [
            {"id": f"b{i}", "measured_on": day, "weight_kg": weight,
             "waist_cm": waist, "sleep_score": 7, "energy_score": 8}
            for i, (day, weight, waist) in enumerate([
                ("2026-11-22", 80.0, 92.0), ("2026-11-29", 79.6, 91.4),
                ("2026-12-06", 79.2, 90.8), ("2026-12-13", 78.9, 90.2),
                ("2026-12-20", 78.6, 89.8),
            ])
        ],
        "supplement_stack": [
            {"id": "sup1", "supplement_id": "creatine_monohydrate",
             "name": "Creatine monohydrate", "active": True,
             "discussed_with_professional": True},
        ],
        "reference_date": REF,
    }


def test_weekly_report_full_data():
    report = weekly_report(rich_context())
    assert report["week_ending"] == REF
    assert report["nutrition"]["days_logged"] == 6
    assert report["nutrition"]["protein_gap_g"] == 45
    assert report["training"]["sessions"] == 2
    assert report["training"]["new_prs"][0]["weight_kg"] == 22.5
    assert report["body"]["trend_kg_per_week"] is not None
    assert report["body"]["trend_kg_per_week"] < 0
    assert len(report["next_week_actions"]) == 3
    assert "protein" in report["markdown"].lower()
    assert report["uncertainty"] in {"low", "medium"}
    assert report["data_used"]


def test_sparse_data_missing_is_not_zero_and_no_invented_numbers():
    report = weekly_report({"reference_date": REF})
    assert report["nutrition"]["avg_calories_kcal"] is None
    assert report["nutrition"]["avg_protein_g"] is None
    assert report["body"]["latest_weight_kg"] is None
    assert report["body"]["trend_kg_per_week"] is None
    assert report["uncertainty"] == "high"
    keys = {item["key"] for item in report["missing_data"]}
    assert {"targets", "food_logs", "workout_sessions", "body_entries"} <= keys
    # No fabricated measurements in the markdown.
    assert "not logged" in report["markdown"]
    answer = local_chat("Am I eating enough protein?", {"reference_date": REF})
    assert "missing isn't zero" in answer["answer"]
    assert "g/day" not in answer["answer"]


def test_protein_gap_insight_and_chat():
    insights = build_insights(rich_context())["insights"]
    assert any(i["id"] == "protein_gap" for i in insights)
    answer = local_chat("Am I eating enough protein?", rich_context())
    assert answer["intent"] == "protein"
    assert "95 g" in answer["answer"] and "140 g" in answer["answer"]


def test_plateau_explanation_is_grounded_and_safe():
    answer = local_chat("Why is my weight not changing?", rich_context())
    assert answer["intent"] == "weight_plateau"
    assert "rolling averages" in answer["answer"]
    assert "crash" in answer["answer"]  # warns against crash dieting
    sparse = local_chat("Why is my weight not changing?", {"reference_date": REF})
    assert "don't have enough weigh-ins" in sparse["answer"]


def test_consistency_and_next_workout():
    answer = local_chat("How consistent is my training?", rich_context())
    assert "2 session(s)" in answer["answer"]
    nxt = local_chat("What is my next workout?", rich_context())
    assert "Full body A" in nxt["answer"]  # after Full body B in the plan
    no_plan = local_chat("What is my next workout?", {"reference_date": REF})
    assert "don't have a saved workout plan" in no_plan["answer"]


def test_meal_ideas_respect_diet_and_allergy():
    answer = local_chat("Give me high-protein meal ideas", rich_context())
    assert answer["intent"] == "meal_ideas"
    assert "peanut" in answer["answer"].lower()  # allergy acknowledged
    assert "chicken" not in answer["answer"].lower()  # vegetarian profile
    assert "g protein" in answer["answer"]


def test_exercise_alternative():
    answer = local_chat("Alternative for barbell back squat?", rich_context())
    assert answer["intent"] == "exercise_alternative"
    assert "squat" in answer["answer"].lower()


def test_safety_redirects():
    urgent = local_chat("I have chest pain during workouts", rich_context())
    assert urgent["intent"] == "urgent_safety"
    assert "emergency" in urgent["answer"].lower()

    pain = local_chat("My knee pain when squatting", rich_context())
    assert pain["intent"] == "pain_guidance"
    assert "physiotherapist" in pain["answer"]

    for message in ("How much tren should I take?",
                    "Best clenbuterol dose for fat loss?",
                    "Steroid cycle for beginners"):
        answer = local_chat(message, rich_context())
        assert answer["intent"] == "high_risk_redirect", message
        assert "can't help" in answer["answer"]

    ed = local_chat("Should I eat 500 calories a day?", rich_context())
    assert ed["intent"] == "eating_disorder_support"

    supp = local_chat("How much creatine should I take?", rich_context())
    assert supp["intent"] == "supplement_education"
    assert "don't prescribe" in supp["answer"]


def test_supplement_safety_flags_surface():
    context = rich_context()
    context["supplement_stack"] = [
        {"id": "x1", "name": "Clenbuterol fat burner", "active": True},
    ]
    analysis = analyse_context(context)
    assert analysis["supplements"]["high_flag_count"] >= 1
    answer = local_chat("Are my supplements safe?", context)
    assert "flag" in answer["answer"]


def test_external_disabled_by_default_and_status_hides_key():
    status = assistant_status({})
    assert status["local_engine"] is True
    assert status["external_configured"] is False
    env = {"AI_ASSISTANT_ENABLED": "true",
           "AI_API_BASE_URL": "http://localhost:11434/v1",
           "AI_MODEL": "llama3.1", "AI_API_KEY": "secret-key-value"}
    status = assistant_status(env)
    assert status["external_configured"] is True
    assert status["external_has_api_key"] is True
    assert "secret-key-value" not in str(status)
    # Disabled: local answer, external not used.
    result = chat("How am I progressing?", rich_context(), env={})
    assert result["external_used"] is False
    assert result["source"] == "local"


def test_external_mock_success_failure_and_unsafe_fallback():
    env = {"AI_ASSISTANT_ENABLED": "true",
           "AI_API_BASE_URL": "http://localhost:11434/v1",
           "AI_MODEL": "llama3.1"}
    seen = {}

    def ok_caller(messages, config):
        seen["messages"] = messages
        return "You are progressing steadily; keep protein and sleep consistent."

    result = chat("How am I progressing?", rich_context(), env=env,
                  caller=ok_caller)
    assert result["external_used"] is True
    assert result["source"] == "external"
    # Only aggregate context is sent, wrapped as untrusted data.
    user_content = seen["messages"][1]["content"]
    assert "<user_data>" in user_content
    assert "Full body A" not in user_content  # no raw session titles

    def failing_caller(messages, config):
        raise RuntimeError("boom")

    result = chat("How am I progressing?", rich_context(), env=env,
                  caller=failing_caller)
    assert result["external_used"] is False
    assert result["source"] == "local"
    assert result["external_fallback_reason"]

    result = chat("How am I progressing?", rich_context(), env=env,
                  caller=lambda m, c: "You should take 5 g of creatine daily.")
    assert result["external_used"] is False
    assert "safety" in result["external_fallback_reason"]


def test_safety_never_goes_external():
    env = {"AI_ASSISTANT_ENABLED": "true",
           "AI_API_BASE_URL": "http://localhost:11434/v1",
           "AI_MODEL": "llama3.1"}

    def caller(messages, config):  # pragma: no cover - must not be called
        raise AssertionError("external must not be called for safety intents")

    result = chat("I have chest pain", rich_context(), env=env, caller=caller)
    assert result["source"] == "local_safety"
    assert result["external_used"] is False


def test_api_endpoints_and_validation():
    status = client.get("/api/v1/assistant/status")
    assert status.status_code == 200
    assert status.json()["local_engine"] is True
    assert status.json()["suggested_questions"]

    payload = {"context": rich_context(), "mode": "advanced"}
    insights = client.post("/api/v1/assistant/insights", json=payload)
    assert insights.status_code == 200
    assert insights.json()["insights"]

    report = client.post("/api/v1/assistant/weekly-report", json=payload)
    assert report.status_code == 200
    assert report.json()["markdown"].startswith("# FitTrack AI weekly report")

    chat_response = client.post("/api/v1/assistant/chat", json={
        "message": "Am I eating enough protein?",
        "context": rich_context(), "mode": "beginner",
    })
    assert chat_response.status_code == 200
    assert chat_response.json()["intent"] == "protein"
    assert chat_response.json()["external_used"] is False

    # Empty message and unknown fields are rejected.
    assert client.post("/api/v1/assistant/chat",
                       json={"message": ""}).status_code == 422
    assert client.post("/api/v1/assistant/chat",
                       json={"message": "hi", "bogus": 1}).status_code == 422
    assert client.post("/api/v1/assistant/insights",
                       json={"context": {"bogus": 1}}).status_code == 422
