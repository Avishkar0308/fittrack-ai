import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.workouts import (
    EXERCISES,
    EXERCISES_BY_ID,
    filter_exercises,
    find_exercise_substitutions,
    generate_workout_plan,
    progression_recommendation,
)

client = TestClient(app)
GYM_ONLY_EQUIPMENT = {
    "barbell", "cable_machine", "leg_press_machine", "lat_pulldown_machine",
    "chest_press_machine", "shoulder_press_machine", "hamstring_curl_machine",
    "leg_extension_machine", "treadmill", "elliptical",
}


def plan_exercises(plan):
    return [item for session in plan["sessions"] for item in session["exercises"]]


def test_library_integrity_and_coverage() -> None:
    assert len(EXERCISES) >= 60
    categories = {exercise["category"] for exercise in EXERCISES}
    assert categories == {"push", "pull", "legs", "core", "cardio", "mobility", "balance"}
    assert {exercise["difficulty"] for exercise in EXERCISES} == {
        "beginner", "intermediate", "advanced",
    }
    assert sum(exercise["older_adult_friendly"] for exercise in EXERCISES) >= 30
    assert any("home" in exercise["locations"] for exercise in EXERCISES)
    assert any("gym" in exercise["locations"] for exercise in EXERCISES)
    ids = [exercise["id"] for exercise in EXERCISES]
    assert len(ids) == len(set(ids))
    for exercise in EXERCISES:
        assert exercise["slug"] and exercise["name"]
        assert exercise["primary_muscles"] and exercise["movement_pattern"]
        assert exercise["equipment"] and exercise["locations"]
        assert exercise["instructions"] and exercise["form_cues"]
        assert exercise["common_mistakes"]
        assert exercise["default_sets"] >= 1
        assert exercise["default_reps"] or exercise["default_duration_seconds"]
        assert exercise["rest_seconds"] >= 0
        assert exercise["demonstration"]["type"] == "planned"
        assert exercise["demonstration"]["media_url"] is None
        assert exercise["demonstration"]["demo_cues"]
        for field in ("alternatives", "progressions", "regressions"):
            for referenced in exercise[field]:
                assert referenced in EXERCISES_BY_ID, (exercise["id"], field, referenced)


def test_exercise_filters() -> None:
    home_push = filter_exercises(category="push", location="home")
    assert home_push
    assert all(exercise["category"] == "push" for exercise in home_push)
    assert all("home" in exercise["locations"] for exercise in home_push)
    bands = filter_exercises(equipment="resistance_band")
    assert bands and all("resistance_band" in exercise["equipment"] for exercise in bands)
    older = filter_exercises(older_adult_friendly=True, impact_level="low")
    assert older
    assert all(exercise["older_adult_friendly"] for exercise in older)
    assert all(exercise["impact_level"] == "low" for exercise in older)
    assert filter_exercises(query="push-up")
    assert filter_exercises(muscle="chest")
    assert filter_exercises(query="definitely-not-an-exercise") == []


def test_home_no_equipment_plan_never_requires_gym() -> None:
    plan = generate_workout_plan(
        goal="general_fitness", experience="beginner", workout_location="home",
        available_days_per_week=3, equipment=[],
    )
    assert len(plan["sessions"]) == 3
    for item in plan_exercises(plan):
        equipment = set(item["exercise"]["equipment"])
        assert not equipment & GYM_ONLY_EQUIPMENT
        assert equipment <= {"bodyweight", "chair", "wall", "step", "yoga_mat"}
        assert "home" in item["exercise"]["locations"]


def test_gym_advanced_muscle_plan_is_push_pull_legs() -> None:
    plan = generate_workout_plan(
        goal="gain_muscle", experience="advanced", workout_location="gym",
        available_days_per_week=6,
    )
    assert plan["split"] == "Push / pull / legs ×2"
    assert [session["name"] for session in plan["sessions"]] == [
        "Push A", "Pull A", "Legs A", "Push B", "Pull B", "Legs B",
    ]
    assert plan["rest_days"] == ["Sunday"]
    main_sets = [item["sets"] for item in plan_exercises(plan) if item["role"] == "main"]
    assert max(main_sets) == 4
    assert plan["summary"]["primary_muscle_weekly_sets"]["chest"] > 0


def test_beginner_plan_is_conservative_full_body() -> None:
    plan = generate_workout_plan(
        goal="lose_fat", experience="beginner", workout_location="home",
        available_days_per_week=3, equipment=["Dumbbells"],
    )
    assert plan["split"].startswith("Beginner full body")
    assert all(
        item["exercise"]["difficulty"] == "beginner" for item in plan_exercises(plan)
    )
    assert all(session["warm_up"] and session["cool_down"] for session in plan["sessions"])


def test_older_adult_plan_is_low_impact_and_conservative() -> None:
    plan = generate_workout_plan(
        goal="general_fitness", experience="intermediate", age_years=72,
        workout_location="home", available_days_per_week=3,
        equipment=["Resistance bands"], health_considerations="knee pain",
    )
    assert plan["inputs"]["older_adult_mode"] is True
    assert plan["inputs"]["conservative_mode"] is True
    assert "knee" in plan["inputs"]["caution_areas"]
    categories = {item["exercise"]["category"] for item in plan_exercises(plan)}
    assert "balance" in categories and "mobility" in categories
    for item in plan_exercises(plan):
        assert item["exercise"]["older_adult_friendly"] is True
        assert item["exercise"]["impact_level"] == "low"
        assert item["sets"] <= 3
        assert int(item["effort_rpe"].split("-")[-1]) <= 6
    assert any("Older-adult mode" in warning for warning in plan["warnings"])


@pytest.mark.parametrize(
    ("days", "experience", "goal", "expected_sessions"),
    [
        (1, "intermediate", "strength", 1),
        (3, "intermediate", "strength", 3),
        (5, "advanced", "gain_muscle", 5),
        (6, "advanced", "gain_muscle", 6),
        (7, "advanced", "general_fitness", 7),
    ],
)
def test_schedules_by_days(days, experience, goal, expected_sessions) -> None:
    plan = generate_workout_plan(
        goal=goal, experience=experience, workout_location="gym",
        available_days_per_week=days,
    )
    assert len(plan["sessions"]) == expected_sessions
    assert len(plan["rest_days"]) == 7 - days
    assert all(session["exercises"] for session in plan["sessions"])
    assert all(session["estimated_duration_minutes"] > 0 for session in plan["sessions"])


def test_inputs_materially_change_plan() -> None:
    beginner = generate_workout_plan(
        goal="general_fitness", experience="beginner", workout_location="home",
        available_days_per_week=3, equipment=[],
    )
    advanced = generate_workout_plan(
        goal="strength", experience="advanced", workout_location="gym",
        available_days_per_week=5,
    )
    assert beginner["split"] != advanced["split"]
    beginner_ids = {item["exercise"]["id"] for item in plan_exercises(beginner)}
    advanced_ids = {item["exercise"]["id"] for item in plan_exercises(advanced)}
    assert beginner_ids != advanced_ids
    variation = generate_workout_plan(
        goal="general_fitness", experience="beginner", workout_location="home",
        available_days_per_week=3, equipment=[], seed=9,
    )
    variation_ids = [item["exercise"]["id"] for item in plan_exercises(variation)]
    assert variation_ids != [item["exercise"]["id"] for item in plan_exercises(beginner)]


def test_substitutions_respect_equipment_location_difficulty_cautions() -> None:
    alternatives = find_exercise_substitutions(
        exercise_id="barbell_bench_press", location="home",
        equipment=["Dumbbells", "Resistance bands"],
        experience="beginner", cautions=["wrist"],
    )
    assert alternatives
    for alternative in alternatives:
        assert alternative["category"] == "push"
        assert "home" in alternative["locations"]
        assert alternative["difficulty"] == "beginner"
        assert "wrist" not in alternative["caution_tags"]
        assert not set(alternative["equipment"]) & GYM_ONLY_EQUIPMENT
    with pytest.raises(KeyError):
        find_exercise_substitutions(exercise_id="nope")


def test_progression_rules_including_pain_stop() -> None:
    pain = progression_recommendation(
        current_load_kg=60, target_reps=10, completed_reps=[10, 10, 10],
        rpe=6, recovery_score=9, pain=True,
    )
    assert pain["action"] == "stop_and_seek_guidance"
    assert pain["suggested_load_kg"] is None

    deload = progression_recommendation(
        current_load_kg=60, target_reps=10, completed_reps=[7, 6, 6],
        rpe=9.5, recovery_score=4,
    )
    assert deload["action"] == "deload"
    assert deload["suggested_load_kg"] < 60

    increase = progression_recommendation(
        exercise_id="barbell_back_squat", current_load_kg=100, target_reps=5,
        completed_reps=[5, 5, 5], rpe=7, recovery_score=8,
    )
    assert increase["action"] == "consider_small_load_increase"
    assert increase["load_change_percent"] == 5.0
    assert increase["suggested_load_kg"] == 105.0

    add_reps = progression_recommendation(
        current_load_kg=40, target_reps=10, completed_reps=[10, 10, 10],
        rpe=8.5, recovery_score=7,
    )
    assert add_reps["action"] == "add_reps"
    assert add_reps["suggested_load_kg"] == 40

    maintain = progression_recommendation(
        current_load_kg=40, target_reps=10, completed_reps=[9, 8, 8],
        rpe=8, recovery_score=6,
    )
    assert maintain["action"] == "maintain"


def test_invalid_generator_inputs_raise() -> None:
    with pytest.raises(ValueError):
        generate_workout_plan(available_days_per_week=8)
    with pytest.raises(ValueError):
        generate_workout_plan(goal="fly")
    with pytest.raises(ValueError):
        progression_recommendation(rpe=11)


def test_workout_api_endpoints() -> None:
    response = client.get(
        "/api/v1/workouts/exercises",
        params={"category": "legs", "location": "home", "difficulty": "beginner"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["count"] > 0
    assert all(exercise["category"] == "legs" for exercise in body["exercises"])

    response = client.post("/api/v1/workouts/plan", json={
        "goal": "strength", "experience": "intermediate",
        "workout_location": "gym", "available_days_per_week": 4,
    })
    assert response.status_code == 200
    assert response.json()["split"] == "Upper / lower ×2"

    response = client.post("/api/v1/workouts/substitutions", json={
        "exercise_id": "barbell_bench_press", "workout_location": "home",
        "equipment": [], "experience": "beginner",
    })
    assert response.status_code == 200
    assert response.json()["alternatives"]

    response = client.post("/api/v1/workouts/progression", json={"pain": True})
    assert response.status_code == 200
    assert response.json()["action"] == "stop_and_seek_guidance"


def test_workout_api_invalid_inputs() -> None:
    assert client.post(
        "/api/v1/workouts/plan", json={"available_days_per_week": 9}
    ).status_code == 422
    assert client.post(
        "/api/v1/workouts/plan", json={"goal": "fly"}
    ).status_code == 422
    assert client.post(
        "/api/v1/workouts/substitutions", json={"exercise_id": "nope"}
    ).status_code == 404
    assert client.post(
        "/api/v1/workouts/progression", json={"rpe": 20}
    ).status_code == 422
    assert client.get(
        "/api/v1/workouts/exercises", params={"category": "wings"}
    ).status_code == 422
