from datetime import date

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.tracking import (
    compute_prs,
    detect_new_prs,
    estimated_1rm,
    exercise_series,
    lb_to_kg,
    next_session_recommendation,
    session_summary,
    set_volume,
    weekly_summary,
)

client = TestClient(app)


def session(sid, day, sets, exercise_id="barbell_back_squat", name="Barbell back squat", **extra):
    return {
        "id": sid, "title": f"Session {sid}",
        "started_at": f"2026-12-{day:02d}T18:00:00+05:30",
        "duration_minutes": 60,
        "exercises": [{"exercise_id": exercise_id, "exercise_name": name, "sets": sets}],
        **extra,
    }


def wset(weight, reps, **extra):
    return {"weight_kg": weight, "reps": reps, "completed": True, "is_warmup": False, **extra}


HISTORY = [
    session("s1", 1, [wset(40, 5, is_warmup=True), wset(60, 8), wset(60, 8), wset(60, 7)]),
    session("s2", 4, [wset(62.5, 8), wset(62.5, 8), wset(62.5, 6)]),
    session("s3", 8, [wset(65, 8), wset(65, 8), wset(65, 6)]),
]


def records_for(sessions, key="barbell_back_squat"):
    entry = next(p for p in compute_prs(sessions) if p["exercise_key"] == key)
    return entry, {r["record_type"]: r for r in entry["records"]}


def test_estimated_1rm_epley_and_rep_cap():
    assert estimated_1rm(100, 1) == 100
    assert estimated_1rm(60, 10) == 80.0
    assert estimated_1rm(60, 12) == 84.0
    assert estimated_1rm(60, 13) is None
    assert estimated_1rm(None, 8) is None
    assert estimated_1rm(60, 0) is None


def test_lb_conversion():
    assert lb_to_kg(220.46226218) == pytest.approx(100, abs=0.01)


def test_set_volume_excludes_warmup_and_incomplete():
    assert set_volume(wset(60, 8)) == 480
    assert set_volume(wset(60, 8, is_warmup=True)) == 0
    assert set_volume(wset(60, 8, completed=False)) == 0


def test_prs_from_history():
    entry, records = records_for(HISTORY)
    assert entry["sessions_logged"] == 3
    assert entry["is_baseline_only"] is False
    assert records["max_weight"]["value"] == 65
    assert records["max_reps_at_weight"]["value"] == 8
    assert records["max_reps_at_weight"]["weight_kg"] == 65
    assert records["estimated_1rm"]["value"] == pytest.approx(65 * (1 + 8 / 30), abs=0.01)
    assert records["max_volume_set"]["value"] == 520
    assert records["max_session_volume"]["value"] == 65 * 22
    assert records["max_weight"]["is_baseline"] is False


def test_first_log_is_baseline_not_pr():
    result = detect_new_prs([], HISTORY[0])
    assert result["is_first_log"] is True
    assert result["new_prs"] == []
    assert result["baselines"]
    entry, records = records_for([HISTORY[0]])
    assert entry["is_baseline_only"] is True
    assert records["max_weight"]["value"] == 60  # warm-up 40 ignored
    assert records["max_weight"]["is_baseline"] is True


def test_new_pr_detection_and_ties():
    candidate = session("s4", 11, [wset(67.5, 8), wset(67.5, 8), wset(67.5, 8)])
    result = detect_new_prs(HISTORY, candidate)
    types = {r["record_type"] for r in result["new_prs"]}
    assert "max_weight" in types and "estimated_1rm" in types
    tie = session("s5", 11, [wset(65, 8)])
    tie_result = detect_new_prs(HISTORY, tie)
    assert tie_result["new_prs"] == []  # equal values are not new PRs


def test_edit_and_delete_recompute_no_stale_prs():
    _, before = records_for(HISTORY)
    assert before["max_weight"]["value"] == 65
    _, after_delete = records_for(HISTORY[:2])
    assert after_delete["max_weight"]["value"] == 62.5
    edited = [HISTORY[0], HISTORY[1], session("s3", 8, [wset(50, 8)])]
    _, after_edit = records_for(edited)
    assert after_edit["max_weight"]["value"] == 62.5


def test_cardio_duration_distance_prs():
    run = session("r1", 2, [{"duration_seconds": 1800, "distance_km": 5.0,
                              "completed": True, "is_warmup": False}],
                  exercise_id="brisk_walking", name="Brisk walking")
    _, records = records_for([run], key="brisk_walking")
    assert records["longest_duration"]["value"] == 1800
    assert records["longest_distance"]["value"] == 5.0
    assert "max_weight" not in records


def test_exercise_series():
    result = exercise_series(HISTORY, "barbell_back_squat")
    assert len(result["points"]) == 3
    assert result["points"][0]["volume_kg"] == 60 * 23
    assert result["points"][-1]["best_weight_kg"] == 65
    assert result["points"][-1]["best_estimated_1rm_kg"] > result["points"][0]["best_estimated_1rm_kg"]


def test_session_summary():
    summary = session_summary(HISTORY[0])
    assert summary["working_sets"] == 3
    assert summary["total_volume_kg"] == 60 * 23
    assert summary["total_reps"] == 23


def test_weekly_summary_adherence_streaks_muscles():
    # Dec 2026: 1st Tue, 4th Fri (week of Nov 30); 8th Tue (week of Dec 7)
    result = weekly_summary(HISTORY, planned_days_per_week=2, weeks=3,
                            reference_date=date(2026, 12, 13))
    weeks = {w["week_start"]: w for w in result["weeks"]}
    assert weeks["2026-11-30"]["sessions"] == 2
    assert weeks["2026-11-30"]["adherence_percent"] == 100
    assert weeks["2026-12-07"]["sessions"] == 1
    assert weeks["2026-12-07"]["adherence_percent"] == 50
    assert result["total_sessions"] == 3
    muscle = weeks["2026-11-30"]["muscle_group_volume_kg"]
    assert muscle  # squat primary muscles credited, split not double-counted
    assert sum(muscle.values()) == pytest.approx(weeks["2026-11-30"]["total_volume_kg"], abs=0.1)


def test_next_session_progression_from_history():
    easy = [session("s1", 1, [wset(60, 8, rpe=6.5), wset(60, 8, rpe=7), wset(60, 8, rpe=7)],
                    recovery_score=8)]
    rec = next_session_recommendation(easy, "barbell_back_squat")
    assert rec["action"] == "consider_small_load_increase"
    assert rec["suggested_load_kg"] == 63.0  # legs +5%
    assert rec["requires_confirmation"] is True


def test_next_session_pain_stops_and_poor_recovery_deloads():
    painful = [session("s1", 1, [wset(60, 8, rpe=6)], pain=True, recovery_score=9)]
    rec = next_session_recommendation(painful, "barbell_back_squat")
    assert rec["action"] == "stop_and_seek_guidance"
    assert rec["suggested_load_kg"] is None
    tired = [session("s1", 1, [wset(60, 8, rpe=8)], recovery_score=3)]
    rec2 = next_session_recommendation(tired, "barbell_back_squat")
    assert rec2["action"] == "deload"
    assert rec2["suggested_load_kg"] == 54.0


def test_next_session_no_history():
    rec = next_session_recommendation([], "barbell_back_squat")
    assert rec["action"] == "no_history"


def test_api_tracking_endpoints():
    analyse = client.post("/api/v1/tracking/sessions/analyse", json={
        "session": session("s4", 11, [wset(70, 5)]), "history": HISTORY})
    assert analyse.status_code == 200
    body = analyse.json()
    assert body["valid"] is True
    assert any(r["record_type"] == "max_weight" for r in body["new_prs"])

    prs = client.post("/api/v1/tracking/personal-records", json={"sessions": HISTORY})
    assert prs.status_code == 200
    assert prs.json()["exercises"][0]["exercise_name"] == "Barbell back squat"

    series = client.post("/api/v1/tracking/exercise-series", json={
        "exercise_key": "barbell_back_squat", "sessions": HISTORY})
    assert series.status_code == 200
    assert len(series.json()["points"]) == 3

    weekly = client.post("/api/v1/tracking/weekly-summary", json={
        "sessions": HISTORY, "planned_days_per_week": 3, "weeks": 4,
        "reference_date": "2026-12-13"})
    assert weekly.status_code == 200
    assert weekly.json()["total_sessions"] == 3

    nxt = client.post("/api/v1/tracking/next-session", json={
        "exercise_key": "barbell_back_squat", "sessions": HISTORY, "pain": True})
    assert nxt.status_code == 200
    assert nxt.json()["action"] == "stop_and_seek_guidance"


def test_api_invalid_payloads_422():
    bad_set = client.post("/api/v1/tracking/sessions/analyse", json={
        "session": session("x", 1, [{"completed": True}]), "history": []})
    assert bad_set.status_code == 422
    bad_date = session("x", 1, [wset(60, 8)])
    bad_date["started_at"] = "not-a-date"
    assert client.post("/api/v1/tracking/personal-records",
                       json={"sessions": [bad_date]}).status_code == 422
    too_heavy = client.post("/api/v1/tracking/personal-records",
                            json={"sessions": [session("x", 1, [wset(5000, 1)])]})
    assert too_heavy.status_code == 422
    bad_rpe = client.post("/api/v1/tracking/personal-records",
                          json={"sessions": [session("x", 1, [wset(60, 8, rpe=11)])]})
    assert bad_rpe.status_code == 422
