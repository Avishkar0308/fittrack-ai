"""Phase 6 body-progress tests: rolling averages, comparisons, trend,
goal interpretation, jump warnings and the stateless API."""
from fastapi.testclient import TestClient

from app.main import app
from app.progress import (
    analyse_progress,
    cm_to_in,
    current_rolling_average,
    entry_warnings,
    in_to_cm,
    kg_to_lb,
    lb_to_kg,
    period_comparison,
    progress_series,
    rolling_average_series,
    weight_trend,
)

client = TestClient(app)


def entry(day: str, weight: float | None = None, **extra) -> dict:
    return {"id": f"e-{day}-{weight}", "measured_on": day,
            "weight_kg": weight, **extra}


WEEKLY = [
    entry("2026-11-22", 80.0, waist_cm=92),
    entry("2026-11-29", 79.4, waist_cm=91),
    entry("2026-12-06", 79.0, waist_cm=90.5),
    entry("2026-12-13", 78.5, waist_cm=90),
    entry("2026-12-20", 78.0, waist_cm=89),
]


def test_unit_conversion_round_trips() -> None:
    assert lb_to_kg(kg_to_lb(80)) == 80.0
    assert abs(in_to_cm(cm_to_in(90)) - 90) <= 0.02  # 2dp inch rounding
    assert kg_to_lb(100) == 220.46
    assert cm_to_in(2.54) == 1.0


def test_rolling_average_smooths_daily_fluctuation() -> None:
    daily = [entry(f"2026-12-{day:02d}", w) for day, w in
             [(14, 80.0), (15, 80.8), (16, 79.6), (17, 80.2),
              (18, 79.8), (19, 80.4), (20, 79.9)]]
    series = rolling_average_series(daily, "weight_kg", 7)
    assert series[-1]["entries_in_window"] == 7
    assert series[-1]["average"] == 80.1
    current = current_rolling_average(daily, "weight_kg", 7)
    assert current["sufficient"] is True
    assert current["as_of"] == "2026-12-20"


def test_rolling_average_sparse_data_is_flagged() -> None:
    current = current_rolling_average(WEEKLY, "weight_kg", 7)
    assert current["entries_in_window"] == 1  # weekly weigh-ins
    assert current["sufficient"] is False
    assert current_rolling_average([], "weight_kg", 7) is None


def test_period_comparisons_weekly_and_monthly() -> None:
    week = period_comparison(WEEKLY, 7)
    assert week["status"] == "ok"
    assert week["weight_change_kg"] == -0.5
    assert week["rate_kg_per_week"] == -0.5
    assert week["measurement_changes_cm"]["waist_cm"] == -1.0
    month = period_comparison(WEEKLY, 28)
    assert month["weight_change_kg"] == -2.0
    assert month["measurement_changes_cm"]["waist_cm"] == -3.0


def test_period_comparison_insufficient_data_is_honest() -> None:
    assert period_comparison([], 28)["status"] == "insufficient_data"
    assert period_comparison(WEEKLY[:1], 7)["status"] == "insufficient_data"
    # Latest entry far from any comparison anchor within tolerance.
    sparse = [entry("2026-10-01", 82), entry("2026-12-20", 78)]
    result = period_comparison(sparse, 28)
    assert result["status"] == "insufficient_data"
    assert "No weigh-in within" in result["reason"]


def test_trend_direction_and_uncertainty() -> None:
    trend = weight_trend(WEEKLY)
    assert trend["status"] == "ok"
    assert trend["direction"] == "losing"
    assert trend["slope_kg_per_week"] < -0.4
    assert trend["residual_sd_kg"] is not None
    assert weight_trend(WEEKLY[:2])["status"] == "insufficient_data"
    short_span = [entry("2026-12-18", 80), entry("2026-12-19", 79),
                  entry("2026-12-20", 78)]
    assert weight_trend(short_span)["status"] == "insufficient_data"


def test_analyse_goal_interpretation_and_missing_context() -> None:
    result = analyse_progress(WEEKLY, goal="lose_fat", height_cm=172)
    codes = [i["code"] for i in result["insights"]]
    assert "on_track_loss" in codes
    assert "waist_trend" in codes
    assert "strength_missing" in codes  # missing, not zero
    assert "nutrition_missing" in codes
    assert result["waist_to_height"]["ratio"] == round(89 / 172, 3)
    assert result["comparisons"]["since_start"]["weight_change_kg"] == -2.0


def test_analyse_with_context_reports_strength_and_nutrition() -> None:
    context = {
        "strength": {"sessions_last_28_days": 12, "consistency_percent": 86,
                     "pr_count": 9},
        "nutrition": {"days_logged_last_28_days": 20, "avg_protein_g": 128},
    }
    result = analyse_progress(WEEKLY, goal="gain_muscle", context=context)
    codes = [i["code"] for i in result["insights"]]
    assert "strength_context" in codes
    assert "nutrition_context" in codes
    assert result["context"] == context


def test_rapid_loss_and_gain_flagged() -> None:
    crashing = [entry("2026-11-22", 90), entry("2026-11-29", 88.5),
                entry("2026-12-06", 87), entry("2026-12-13", 85.5),
                entry("2026-12-20", 84)]
    codes = [i["code"] for i in analyse_progress(crashing, goal="lose_fat")["insights"]]
    assert "rapid_loss" in codes
    bulking = [entry("2026-11-22", 60), entry("2026-11-29", 60.8),
               entry("2026-12-06", 61.6), entry("2026-12-13", 62.4),
               entry("2026-12-20", 63.2)]
    codes = [i["code"] for i in analyse_progress(bulking, goal="gain_muscle")["insights"]]
    assert "rapid_gain" in codes


def test_maintenance_and_plateau_interpretation() -> None:
    flat = [entry("2026-11-22", 75.0), entry("2026-11-29", 75.1),
            entry("2026-12-06", 74.9), entry("2026-12-13", 75.0),
            entry("2026-12-20", 75.05)]
    codes = [i["code"] for i in analyse_progress(flat, goal="maintain")["insights"]]
    assert "maintenance" in codes
    codes = [i["code"] for i in analyse_progress(flat, goal="lose_fat")["insights"]]
    assert "plateau_loss" in codes


def test_entry_warnings_for_implausible_jumps() -> None:
    jump = entry("2026-12-21", 74.0)
    warnings = entry_warnings(jump, WEEKLY)
    assert [w["code"] for w in warnings] == ["large_weight_jump"]
    normal = entry("2026-12-27", 77.6, waist_cm=88.5)
    assert entry_warnings(normal, WEEKLY) == []
    waist_jump = entry("2026-12-22", 77.9, waist_cm=75)
    codes = [w["code"] for w in entry_warnings(waist_jump, WEEKLY)]
    assert "large_measurement_jump" in codes


def test_duplicate_dates_and_edit_delete_recompute() -> None:
    with_duplicate = [*WEEKLY, entry("2026-12-20", 78.3, waist_cm=89.2)]
    result = analyse_progress(with_duplicate, goal="lose_fat")
    assert result["duplicate_dates"] == ["2026-12-20"]
    assert result["latest"]["weight_kg"] == 78.3  # later same-day entry wins
    # Deleting the latest entry recomputes everything from what remains.
    trimmed = analyse_progress(WEEKLY[:-1], goal="lose_fat")
    assert trimmed["latest"]["weight_kg"] == 78.5
    assert trimmed["comparisons"]["since_start"]["weight_change_kg"] == -1.5


def test_progress_series_chart_shape() -> None:
    series = progress_series(WEEKLY)
    assert len(series["weight_points"]) == 5
    last = series["weight_points"][-1]
    assert last["weight_kg"] == 78.0
    assert last["average_28_day_kg"] is not None
    assert len(series["measurements"]["waist_cm"]) == 5
    assert series["measurements"]["neck_cm"] == []


def test_api_analyse_comparison_series_validate() -> None:
    payload = {"entries": WEEKLY, "goal": "lose_fat", "height_cm": 172}
    response = client.post("/api/v1/progress/analyse", json=payload)
    assert response.status_code == 200
    body = response.json()
    assert body["entry_count"] == 5
    assert body["comparisons"]["last_28_days"]["weight_change_kg"] == -2.0

    response = client.post("/api/v1/progress/comparison",
                           json={"entries": WEEKLY, "days_ago": 7})
    assert response.status_code == 200
    assert response.json()["comparison"]["rate_kg_per_week"] == -0.5

    response = client.post("/api/v1/progress/series", json={"entries": WEEKLY})
    assert response.status_code == 200
    assert len(response.json()["weight_points"]) == 5

    response = client.post("/api/v1/progress/validate-entry", json={
        "entry": entry("2026-12-20", 78.1), "history": WEEKLY})
    assert response.status_code == 200
    assert response.json()["duplicate_date"] is True
    assert response.json()["valid"] is True


def test_api_validation_rejects_bad_entries() -> None:
    # No measurement at all.
    response = client.post("/api/v1/progress/analyse", json={
        "entries": [{"id": "x", "measured_on": "2026-12-20"}]})
    assert response.status_code == 422
    # Out-of-range weight.
    response = client.post("/api/v1/progress/analyse", json={
        "entries": [entry("2026-12-20", 900)]})
    assert response.status_code == 422
    # Bad date.
    response = client.post("/api/v1/progress/analyse", json={
        "entries": [{"id": "x", "measured_on": "20-12-2026", "weight_kg": 80}]})
    assert response.status_code == 422
    # Unknown field forbidden.
    response = client.post("/api/v1/progress/analyse", json={
        "entries": [{**entry("2026-12-20", 80), "shoe_size": 9}]})
    assert response.status_code == 422
    # Empty history is valid and honest.
    response = client.post("/api/v1/progress/analyse", json={"entries": []})
    assert response.status_code == 200
    assert response.json()["latest"] is None
    assert response.json()["insights"][0]["code"] == "insufficient_data"
