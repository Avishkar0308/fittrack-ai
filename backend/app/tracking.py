"""Phase 5 workout tracking analytics.

Stateless analysis over workout-session payloads. Persistence lives in the
frontend (localStorage demo mode) or Supabase (`workout_sessions`,
`exercise_sets`, `personal_records`) under Row Level Security; this module
only validates/computes so the same rules can run anywhere.

Canonical units: weight kg, distance km, duration seconds.

PR definitions (completed, non-warm-up sets only; ties keep the earliest):
- max_weight: heaviest single set
- max_reps_at_weight: most reps in a set at the max weight (weight kept as context)
- max_reps: most reps in any single set (bodyweight-friendly)
- estimated_1rm: Epley estimate, only for sets of 1-12 reps
- max_volume_set: highest weight x reps in one set
- max_session_volume: highest summed weight x reps for the exercise in one session
- longest_duration / longest_distance: cardio & mobility
"""
from __future__ import annotations

from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from typing import Any

from .workouts import EXERCISES_BY_ID, progression_recommendation

TRACKING_SOURCE_NOTE = (
    "PRs and progression are computed from your own logged history. "
    "Estimated 1RM uses the Epley formula for sets of 1-12 reps and is an "
    "estimate, not a tested maximum. Pain stops progression."
)

LB_PER_KG = 2.2046226218
EST_1RM_MAX_REPS = 12


def kg_to_lb(kg: float) -> float:
    return round(kg * LB_PER_KG, 2)


def lb_to_kg(lb: float) -> float:
    return round(lb / LB_PER_KG, 3)


def estimated_1rm(weight_kg: float | None, reps: int | None) -> float | None:
    """Epley: weight * (1 + reps/30). Only reliable up to ~12 reps."""
    if not weight_kg or not reps or reps < 1 or reps > EST_1RM_MAX_REPS:
        return None
    if reps == 1:
        return round(float(weight_kg), 2)
    return round(weight_kg * (1 + reps / 30), 2)


def _parse_dt(value: Any) -> datetime:
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    if isinstance(value, date):
        return datetime(value.year, value.month, value.day, tzinfo=timezone.utc)
    text = str(value).replace("Z", "+00:00")
    parsed = datetime.fromisoformat(text)
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)


def _is_working_set(s: dict[str, Any]) -> bool:
    return bool(s.get("completed", True)) and not bool(s.get("is_warmup", False))


def set_volume(s: dict[str, Any]) -> float:
    if not _is_working_set(s):
        return 0.0
    weight = s.get("weight_kg") or 0
    reps = s.get("reps") or 0
    return round(float(weight) * int(reps), 2)


def exercise_key(entry: dict[str, Any]) -> str:
    return entry.get("exercise_id") or (entry.get("exercise_name") or "unknown").strip().lower()


def _sorted_sessions(sessions: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return sorted(sessions, key=lambda s: _parse_dt(s["started_at"]))


def flatten_sets(sessions: list[dict[str, Any]]) -> list[dict[str, Any]]:
    rows = []
    for session in _sorted_sessions(sessions):
        started = _parse_dt(session["started_at"])
        for entry in session.get("exercises", []):
            for s in entry.get("sets", []):
                rows.append({
                    "session_id": session.get("id"),
                    "session_title": session.get("title"),
                    "started_at": started.isoformat(),
                    "exercise_key": exercise_key(entry),
                    "exercise_id": entry.get("exercise_id"),
                    "exercise_name": entry.get("exercise_name")
                        or EXERCISES_BY_ID.get(entry.get("exercise_id") or "", {}).get("name")
                        or entry.get("exercise_id") or "Unknown exercise",
                    **s,
                })
    return rows


def session_summary(session: dict[str, Any]) -> dict[str, Any]:
    working = [s for e in session.get("exercises", []) for s in e.get("sets", []) if _is_working_set(s)]
    volume = round(sum(set_volume(s) for s in working), 2)
    return {
        "id": session.get("id"),
        "title": session.get("title"),
        "started_at": _parse_dt(session["started_at"]).isoformat(),
        "duration_minutes": session.get("duration_minutes"),
        "exercise_count": len(session.get("exercises", [])),
        "working_sets": len(working),
        "total_reps": sum(int(s.get("reps") or 0) for s in working),
        "total_volume_kg": volume,
        "pain": bool(session.get("pain", False)),
        "recovery_score": session.get("recovery_score"),
        "energy_score": session.get("energy_score"),
        "sleep_score": session.get("sleep_score"),
    }


def _record(record_type: str, value: float, unit: str, row: dict[str, Any],
            first_session_id: Any, **context: Any) -> dict[str, Any]:
    return {
        "record_type": record_type,
        "value": round(float(value), 2),
        "unit": unit,
        "achieved_at": row["started_at"],
        "session_id": row.get("session_id"),
        "is_baseline": row.get("session_id") == first_session_id,
        **context,
    }


def compute_prs(sessions: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Recompute all PRs from scratch — edits/deletes can never leave stale PRs."""
    rows = [r for r in flatten_sets(sessions) if _is_working_set(r)]
    by_exercise: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for row in rows:
        by_exercise[row["exercise_key"]].append(row)

    results = []
    for key in sorted(by_exercise):
        ex_rows = by_exercise[key]  # already chronological
        first_session_id = ex_rows[0].get("session_id")
        records: dict[str, dict[str, Any]] = {}

        def consider(record_type: str, value: float | None, unit: str,
                     row: dict[str, Any], **context: Any) -> None:
            if value is None or value <= 0:
                return
            current = records.get(record_type)
            if current is None or value > current["value"]:  # strict: ties keep earliest
                records[record_type] = _record(record_type, value, unit, row, first_session_id, **context)

        session_volumes: dict[Any, float] = defaultdict(float)
        session_rows: dict[Any, dict[str, Any]] = {}
        for row in ex_rows:
            weight, reps = row.get("weight_kg"), row.get("reps")
            consider("max_weight", weight, "kg", row, reps=reps)
            consider("max_reps", reps, "repetitions", row, weight_kg=weight)
            consider("estimated_1rm", estimated_1rm(weight, reps), "kg", row,
                     weight_kg=weight, reps=reps)
            consider("max_volume_set", set_volume(row) or None, "kg_repetitions", row,
                     weight_kg=weight, reps=reps)
            consider("longest_duration", row.get("duration_seconds"), "seconds", row)
            consider("longest_distance", row.get("distance_km"), "km", row,
                     duration_seconds=row.get("duration_seconds"))
            session_volumes[row.get("session_id")] += set_volume(row)
            session_rows[row.get("session_id")] = row
        for session_id, volume in session_volumes.items():
            consider("max_session_volume", volume or None, "kg_repetitions",
                     session_rows[session_id])

        max_weight = records.get("max_weight")
        if max_weight:
            at_weight = [r for r in ex_rows
                         if r.get("weight_kg") == max_weight["value"] and r.get("reps")]
            if at_weight:
                best = max(at_weight, key=lambda r: r["reps"])
                # earliest among ties at that rep count
                best = next(r for r in at_weight if r["reps"] == best["reps"])
                records["max_reps_at_weight"] = _record(
                    "max_reps_at_weight", best["reps"], "repetitions", best,
                    first_session_id, weight_kg=max_weight["value"])

        session_ids = {r.get("session_id") for r in ex_rows}
        results.append({
            "exercise_key": key,
            "exercise_id": ex_rows[0].get("exercise_id"),
            "exercise_name": ex_rows[0]["exercise_name"],
            "sessions_logged": len(session_ids),
            "is_baseline_only": len(session_ids) == 1,
            "records": [records[k] for k in sorted(records)],
        })
    return results


def detect_new_prs(history: list[dict[str, Any]],
                   candidate: dict[str, Any]) -> dict[str, Any]:
    """Compare PRs before/after adding candidate. First-ever log = baseline."""
    before = {p["exercise_key"]: {r["record_type"]: r for r in p["records"]}
              for p in compute_prs(history)}
    after = compute_prs([*history, candidate])
    new_prs, baselines = [], []
    for entry in after:
        prior = before.get(entry["exercise_key"])
        for record in entry["records"]:
            if record.get("session_id") != candidate.get("id"):
                continue
            if prior is None:
                baselines.append({**record, "exercise_name": entry["exercise_name"],
                                  "exercise_key": entry["exercise_key"]})
            elif record["record_type"] not in prior or \
                    record["value"] > prior[record["record_type"]]["value"]:
                new_prs.append({**record, "exercise_name": entry["exercise_name"],
                                "exercise_key": entry["exercise_key"],
                                "previous_value": prior.get(record["record_type"], {}).get("value")})
    return {"new_prs": new_prs, "baselines": baselines, "is_first_log": not history}


def exercise_series(sessions: list[dict[str, Any]], key: str) -> dict[str, Any]:
    points = []
    name = None
    for session in _sorted_sessions(sessions):
        for entry in session.get("exercises", []):
            if exercise_key(entry) != key:
                continue
            name = entry.get("exercise_name") or name
            working = [s for s in entry.get("sets", []) if _is_working_set(s)]
            if not working:
                continue
            weights = [s["weight_kg"] for s in working if s.get("weight_kg")]
            estimates = [estimated_1rm(s.get("weight_kg"), s.get("reps")) for s in working]
            points.append({
                "session_id": session.get("id"),
                "started_at": _parse_dt(session["started_at"]).isoformat(),
                "date": _parse_dt(session["started_at"]).date().isoformat(),
                "best_weight_kg": max(weights) if weights else None,
                "best_reps": max((s.get("reps") or 0) for s in working) or None,
                "best_estimated_1rm_kg": max([e for e in estimates if e], default=None),
                "volume_kg": round(sum(set_volume(s) for s in working), 2),
                "working_sets": len(working),
                "total_reps": sum(int(s.get("reps") or 0) for s in working),
                "longest_duration_seconds": max((s.get("duration_seconds") or 0) for s in working) or None,
                "longest_distance_km": max((s.get("distance_km") or 0) for s in working) or None,
            })
    return {"exercise_key": key, "exercise_name": name, "points": points}


def _week_start(day: date) -> date:
    return day - timedelta(days=day.weekday())


def weekly_summary(sessions: list[dict[str, Any]], *,
                   planned_days_per_week: int | None = None,
                   weeks: int = 8,
                   reference_date: date | None = None) -> dict[str, Any]:
    ordered = _sorted_sessions(sessions)
    ref = reference_date or (ordered[-1] and _parse_dt(ordered[-1]["started_at"]).date()
                             if ordered else date.today())
    current_start = _week_start(ref)
    starts = [current_start - timedelta(weeks=i) for i in range(weeks - 1, -1, -1)]

    buckets: dict[date, dict[str, Any]] = {}
    for start in starts:
        buckets[start] = {
            "week_start": start.isoformat(),
            "sessions": 0, "total_volume_kg": 0.0, "duration_minutes": 0,
            "working_sets": 0, "total_reps": 0,
            "muscle_group_volume_kg": defaultdict(float),
            "planned_sessions": planned_days_per_week,
            "adherence_percent": None,
        }
    for session in ordered:
        start = _week_start(_parse_dt(session["started_at"]).date())
        bucket = buckets.get(start)
        if bucket is None:
            continue
        summary = session_summary(session)
        bucket["sessions"] += 1
        bucket["total_volume_kg"] = round(bucket["total_volume_kg"] + summary["total_volume_kg"], 2)
        bucket["duration_minutes"] += int(session.get("duration_minutes") or 0)
        bucket["working_sets"] += summary["working_sets"]
        bucket["total_reps"] += summary["total_reps"]
        for entry in session.get("exercises", []):
            volume = sum(set_volume(s) for s in entry.get("sets", []))
            if not volume:
                continue
            exercise = EXERCISES_BY_ID.get(entry.get("exercise_id") or "")
            muscles = exercise["primary_muscles"] if exercise else ["unknown"]
            share = volume / len(muscles)  # split evenly; no double counting
            for muscle in muscles:
                bucket["muscle_group_volume_kg"][muscle] = round(
                    bucket["muscle_group_volume_kg"][muscle] + share, 2)

    week_rows = []
    for start in starts:
        bucket = buckets[start]
        if planned_days_per_week:
            bucket["adherence_percent"] = min(
                100, round(bucket["sessions"] / planned_days_per_week * 100))
        bucket["muscle_group_volume_kg"] = dict(sorted(bucket["muscle_group_volume_kg"].items()))
        week_rows.append(bucket)

    threshold = planned_days_per_week or 1
    # Streaks count completed weeks; current week counts if already met.
    met = [row["sessions"] >= threshold for row in week_rows]
    current_streak = 0
    for flag in reversed(met):
        if flag:
            current_streak += 1
        elif current_streak == 0 and flag is met[-1]:
            continue  # current week still in progress
        else:
            break
    longest_streak = run = 0
    for flag in met:
        run = run + 1 if flag else 0
        longest_streak = max(longest_streak, run)

    last4 = week_rows[-4:]
    consistency = None
    if planned_days_per_week and last4:
        consistency = min(100, round(
            sum(r["sessions"] for r in last4) / (planned_days_per_week * len(last4)) * 100))
    return {
        "weeks": week_rows,
        "planned_days_per_week": planned_days_per_week,
        "current_week_streak": current_streak,
        "longest_week_streak": longest_streak,
        "consistency_last_4_weeks_percent": consistency,
        "total_sessions": len(ordered),
        "note": TRACKING_SOURCE_NOTE,
    }


def last_performance(sessions: list[dict[str, Any]], key: str) -> dict[str, Any] | None:
    for session in reversed(_sorted_sessions(sessions)):
        for entry in session.get("exercises", []):
            if exercise_key(entry) == key and entry.get("sets"):
                return {"session_id": session.get("id"),
                        "started_at": _parse_dt(session["started_at"]).isoformat(),
                        "exercise_id": entry.get("exercise_id"),
                        "exercise_name": entry.get("exercise_name"),
                        "sets": entry["sets"]}
    return None


def next_session_recommendation(sessions: list[dict[str, Any]], key: str, *,
                                target_reps: int | None = None,
                                target_sets: int | None = None,
                                recovery_score: int | None = None,
                                pain: bool = False) -> dict[str, Any]:
    last = last_performance(sessions, key)
    if last is None:
        return {"exercise_key": key, "action": "no_history",
                "suggested_load_kg": None, "suggested_sets": target_sets or 3,
                "suggested_reps": target_reps or 10,
                "rationale": "No logged history for this exercise yet; start light and log a baseline.",
                "warnings": [], "based_on": None}
    working = [s for s in last["sets"] if _is_working_set(s)]
    weighted = [s for s in working if s.get("weight_kg")]
    top_load = max((s["weight_kg"] for s in weighted), default=None)
    top_sets = [s for s in weighted if s["weight_kg"] == top_load] if top_load else working
    completed_reps = [int(s.get("reps") or 0) for s in top_sets if s.get("reps")]
    rpes = [float(s["rpe"]) for s in working if s.get("rpe")]
    rpe = max(rpes) if rpes else 7.0
    session_pain = pain
    recovery = recovery_score if recovery_score is not None else 7
    for session in sessions:
        if session.get("id") == last["session_id"]:
            session_pain = session_pain or bool(session.get("pain"))
            if recovery_score is None and session.get("recovery_score"):
                recovery = int(session["recovery_score"])
    reps_target = target_reps or (max(completed_reps) if completed_reps else 10)
    sets_target = target_sets or max(len(top_sets), 1)
    try:
        result = progression_recommendation(
            exercise_id=last.get("exercise_id") if last.get("exercise_id") in EXERCISES_BY_ID else None,
            current_load_kg=top_load, target_reps=reps_target,
            completed_reps=completed_reps, target_sets=sets_target,
            completed_sets=len(top_sets), rpe=rpe,
            recovery_score=max(1, min(10, recovery)), pain=session_pain)
    except (KeyError, ValueError) as exc:
        raise ValueError(str(exc)) from exc
    return {
        "exercise_key": key,
        "exercise_name": last.get("exercise_name"),
        **result,
        "suggested_sets": sets_target,
        "suggested_reps": reps_target,
        "based_on": {"session_id": last["session_id"], "started_at": last["started_at"],
                     "top_load_kg": top_load, "completed_reps": completed_reps,
                     "max_rpe": rpe, "recovery_score": recovery, "pain": session_pain},
        "requires_confirmation": True,
    }
