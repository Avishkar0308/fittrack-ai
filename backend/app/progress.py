"""Phase 6 body-progress analytics.

Stateless analysis over body-measurement entries. Persistence lives in the
frontend (localStorage demo mode) or Supabase (`body_measurements`,
`progress_photos` metadata) under Row Level Security; this module only
validates/computes so the same rules can run anywhere. Mirrored by
frontend/src/lib/progress.js.

Canonical units: weight kg, circumferences cm.

Progress is never judged by weight alone: rolling averages smooth daily
fluctuation, comparisons include waist/measurements, and strength/nutrition
context is reported alongside — with missing data distinguished from zero.
Interpretation is goal-aware and supportive; it is not a medical diagnosis.
"""
from __future__ import annotations

import math
from datetime import date, timedelta
from typing import Any

PROGRESS_SOURCE_NOTE = (
    "Body weight fluctuates day to day with water, food and timing; rolling "
    "averages and measurement trends are more meaningful than single "
    "weigh-ins. This summary is educational, not a medical diagnosis."
)

LB_PER_KG = 2.2046226218
CM_PER_INCH = 2.54

MEASUREMENT_FIELDS = [
    "waist_cm", "chest_cm", "arm_cm", "thigh_cm", "hip_cm", "neck_cm",
]
# field -> (min, max) plausible hard ranges; outside = validation error.
FIELD_RANGES: dict[str, tuple[float, float]] = {
    "weight_kg": (25, 450),
    "waist_cm": (30, 300),
    "chest_cm": (30, 300),
    "arm_cm": (10, 120),
    "thigh_cm": (20, 200),
    "hip_cm": (30, 300),
    "neck_cm": (15, 100),
    "body_fat_percent": (2, 75),
    "resting_heart_rate_bpm": (30, 220),
    "sleep_score": (1, 10),
    "energy_score": (1, 10),
}

GOALS = {"lose_fat", "gain_muscle", "maintain", "general_fitness",
         "strength", "mobility"}


def kg_to_lb(kg: float) -> float:
    return round(kg * LB_PER_KG, 2)


def lb_to_kg(lb: float) -> float:
    return round(lb / LB_PER_KG, 3)


def cm_to_in(cm: float) -> float:
    return round(cm / CM_PER_INCH, 2)


def in_to_cm(inches: float) -> float:
    return round(inches * CM_PER_INCH, 2)


def _parse_day(value: Any) -> date:
    if isinstance(value, date):
        return value
    return date.fromisoformat(str(value)[:10])


def sorted_entries(entries: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Chronological; same-date entries keep input order (later = newer)."""
    return [e for _, e in sorted(
        enumerate(entries), key=lambda pair: (_parse_day(pair[1]["measured_on"]), pair[0]))]


def _points(entries: list[dict[str, Any]], field: str) -> list[dict[str, Any]]:
    return [{"date": _parse_day(e["measured_on"]), "value": float(e[field]),
             "entry_id": e.get("id")}
            for e in sorted_entries(entries) if e.get(field) is not None]


def rolling_average_series(entries: list[dict[str, Any]], field: str = "weight_kg",
                           window_days: int = 7) -> list[dict[str, Any]]:
    """Trailing average ending on each entry date (window inclusive)."""
    points = _points(entries, field)
    series = []
    for point in points:
        start = point["date"] - timedelta(days=window_days - 1)
        window = [p["value"] for p in points if start <= p["date"] <= point["date"]]
        series.append({
            "date": point["date"].isoformat(),
            "value": round(point["value"], 2),
            "average": round(sum(window) / len(window), 2),
            "entries_in_window": len(window),
            "window_days": window_days,
        })
    return series


def current_rolling_average(entries: list[dict[str, Any]], field: str = "weight_kg",
                            window_days: int = 7) -> dict[str, Any] | None:
    series = rolling_average_series(entries, field, window_days)
    if not series:
        return None
    last = series[-1]
    return {"average": last["average"], "as_of": last["date"],
            "entries_in_window": last["entries_in_window"],
            "window_days": window_days,
            "sufficient": last["entries_in_window"] >= 2}


def _comparison_between(earlier: dict[str, Any], later: dict[str, Any],
                        label: str) -> dict[str, Any]:
    days = (_parse_day(later["measured_on"]) - _parse_day(earlier["measured_on"])).days
    result: dict[str, Any] = {
        "label": label, "status": "ok",
        "from_date": _parse_day(earlier["measured_on"]).isoformat(),
        "to_date": _parse_day(later["measured_on"]).isoformat(),
        "days_between": days,
        "weight_change_kg": None, "weight_change_percent": None,
        "rate_kg_per_week": None, "measurement_changes_cm": {},
        "body_fat_change_percent_points": None,
    }
    if earlier.get("weight_kg") is not None and later.get("weight_kg") is not None:
        delta = round(float(later["weight_kg"]) - float(earlier["weight_kg"]), 2)
        result["weight_change_kg"] = delta
        result["weight_change_percent"] = round(delta / float(earlier["weight_kg"]) * 100, 2)
        if days > 0:
            result["rate_kg_per_week"] = round(delta / days * 7, 3)
    for field in MEASUREMENT_FIELDS:
        if earlier.get(field) is not None and later.get(field) is not None:
            result["measurement_changes_cm"][field] = round(
                float(later[field]) - float(earlier[field]), 2)
    if earlier.get("body_fat_percent") is not None and later.get("body_fat_percent") is not None:
        result["body_fat_change_percent_points"] = round(
            float(later["body_fat_percent"]) - float(earlier["body_fat_percent"]), 2)
    return result


def period_comparison(entries: list[dict[str, Any]], days_ago: int) -> dict[str, Any]:
    """Latest weigh-in vs the entry closest to `days_ago` before it.

    Tolerance is ±3 days for a week, ±7 days for a month; outside that the
    honest answer is insufficient_data rather than a stretched comparison.
    """
    ordered = [e for e in sorted_entries(entries) if e.get("weight_kg") is not None]
    label = f"last_{days_ago}_days"
    if len(ordered) < 2:
        return {"label": label, "status": "insufficient_data",
                "reason": "At least two weigh-ins are needed for a comparison."}
    latest = ordered[-1]
    target = _parse_day(latest["measured_on"]) - timedelta(days=days_ago)
    tolerance = 3 if days_ago <= 10 else 7
    candidates = [e for e in ordered[:-1]
                  if abs((_parse_day(e["measured_on"]) - target).days) <= tolerance]
    if not candidates:
        return {"label": label, "status": "insufficient_data",
                "reason": f"No weigh-in within {tolerance} days of "
                          f"{target.isoformat()} to compare against."}
    earlier = min(candidates,
                  key=lambda e: abs((_parse_day(e["measured_on"]) - target).days))
    return _comparison_between(earlier, latest, label)


def start_comparison(entries: list[dict[str, Any]]) -> dict[str, Any]:
    ordered = sorted_entries(entries)
    if len(ordered) < 2:
        return {"label": "since_start", "status": "insufficient_data",
                "reason": "At least two entries are needed."}
    return _comparison_between(ordered[0], ordered[-1], "since_start")


def weight_trend(entries: list[dict[str, Any]]) -> dict[str, Any]:
    """Least-squares slope of weight over time, with honest uncertainty."""
    points = _points(entries, "weight_kg")
    if len(points) < 3:
        return {"status": "insufficient_data",
                "reason": "At least three weigh-ins are needed for a trend.",
                "points": len(points)}
    span = (points[-1]["date"] - points[0]["date"]).days
    if span < 14:
        return {"status": "insufficient_data",
                "reason": "Weigh-ins span under two weeks; daily fluctuation "
                          "would dominate any trend.",
                "points": len(points), "span_days": span}
    xs = [(p["date"] - points[0]["date"]).days for p in points]
    ys = [p["value"] for p in points]
    n = len(xs)
    mean_x, mean_y = sum(xs) / n, sum(ys) / n
    sxx = sum((x - mean_x) ** 2 for x in xs)
    slope_per_day = sum((x - mean_x) * (y - mean_y) for x, y in zip(xs, ys)) / sxx
    intercept = mean_y - slope_per_day * mean_x
    residuals = [y - (intercept + slope_per_day * x) for x, y in zip(xs, ys)]
    ss_res = sum(r * r for r in residuals)
    ss_tot = sum((y - mean_y) ** 2 for y in ys)
    r_squared = round(1 - ss_res / ss_tot, 3) if ss_tot > 0 else None
    residual_sd = round(math.sqrt(ss_res / max(n - 2, 1)), 2)
    slope_week = round(slope_per_day * 7, 3)
    direction = ("losing" if slope_week < -0.05
                 else "gaining" if slope_week > 0.05 else "stable")
    confidence = ("moderate" if n >= 6 and span >= 42 and (r_squared or 0) >= 0.5
                  else "low")
    return {
        "status": "ok", "direction": direction,
        "slope_kg_per_week": slope_week,
        "points": n, "span_days": span,
        "r_squared": r_squared, "residual_sd_kg": residual_sd,
        "confidence": confidence,
        "note": "Slope from least-squares fit; residual SD shows typical "
                "deviation from the trend line (water/food fluctuation).",
    }


def waist_to_height(entries: list[dict[str, Any]],
                    height_cm: float | None) -> dict[str, Any] | None:
    if not height_cm:
        return None
    for entry in reversed(sorted_entries(entries)):
        if entry.get("waist_cm") is not None:
            ratio = round(float(entry["waist_cm"]) / float(height_cm), 3)
            return {"ratio": ratio, "waist_cm": float(entry["waist_cm"]),
                    "height_cm": float(height_cm),
                    "measured_on": _parse_day(entry["measured_on"]).isoformat(),
                    "note": "A ratio under 0.5 is a commonly used general "
                            "screening reference, not a diagnosis."}
    return None


def entry_warnings(entry: dict[str, Any],
                   history: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Implausible-jump warnings vs the nearest prior entry. Warn, never block."""
    warnings = []
    day = _parse_day(entry["measured_on"])
    prior = [e for e in sorted_entries(history)
             if e.get("id") != entry.get("id")
             and _parse_day(e["measured_on"]) <= day]
    if not prior:
        return warnings
    previous = prior[-1]
    days = (day - _parse_day(previous["measured_on"])).days
    if entry.get("weight_kg") is not None and previous.get("weight_kg") is not None:
        delta = float(entry["weight_kg"]) - float(previous["weight_kg"])
        percent = abs(delta) / float(previous["weight_kg"]) * 100
        if (days <= 2 and abs(delta) > 2) or (days <= 7 and percent > 5):
            warnings.append({
                "code": "large_weight_jump", "field": "weight_kg",
                "message": f"Weight changed by {delta:+.1f} kg in {days} day(s) "
                           f"since {previous['measured_on']}. That can happen "
                           "(water, timing, different scale) — please confirm "
                           "the value and units before saving.",
            })
    for field in MEASUREMENT_FIELDS:
        if entry.get(field) is not None and previous.get(field) is not None and days <= 7:
            delta = float(entry[field]) - float(previous[field])
            if abs(delta) > 10:
                warnings.append({
                    "code": "large_measurement_jump", "field": field,
                    "message": f"{field.replace('_cm', '').title()} changed by "
                               f"{delta:+.1f} cm in {days} day(s). Check the "
                               "measurement site and units before saving.",
                })
    return warnings


def _rate_context(analysis: dict[str, Any]) -> tuple[float | None, float | None]:
    """Best available weekly rate and latest weight for interpretation."""
    for key in ("last_28_days", "last_7_days"):
        comparison = analysis["comparisons"].get(key) or {}
        if comparison.get("rate_kg_per_week") is not None:
            return comparison["rate_kg_per_week"], analysis["latest"]["weight_kg"]
    trend = analysis["trend"]
    if trend.get("status") == "ok":
        return trend["slope_kg_per_week"], analysis["latest"]["weight_kg"]
    return None, analysis["latest"]["weight_kg"] if analysis["latest"] else None


def interpret(analysis: dict[str, Any], goal: str | None) -> list[dict[str, Any]]:
    """Goal-aware, non-shaming insights. Missing context stays missing."""
    insights: list[dict[str, Any]] = []
    goal = goal if goal in GOALS else "general_fitness"
    rate, latest_weight = _rate_context(analysis)
    waist_change = (analysis["comparisons"].get("last_28_days") or {}) \
        .get("measurement_changes_cm", {}).get("waist_cm")
    context = analysis.get("context") or {}
    strength = context.get("strength")
    nutrition = context.get("nutrition")

    if rate is None or not latest_weight:
        insights.append({
            "code": "insufficient_data", "severity": "info",
            "message": "Not enough weigh-ins yet to describe a trend. A weekly "
                       "weigh-in under similar conditions (morning, after the "
                       "bathroom, before food) builds a reliable picture in "
                       "3–4 weeks.",
        })
    else:
        percent_per_week = rate / latest_weight * 100
        if percent_per_week < -1.0:
            insights.append({
                "code": "rapid_loss", "severity": "important",
                "message": f"Weight is falling quickly ({rate:+.2f} kg/week, "
                           f"over 1% of body weight per week). Very rapid loss "
                           "can cost muscle and energy; consider a smaller "
                           "deficit and speak with a clinician or dietitian, "
                           "especially if you feel unwell, dizzy or unusually "
                           "tired.",
            })
        elif percent_per_week > 0.75:
            insights.append({
                "code": "rapid_gain", "severity": "important",
                "message": f"Weight is rising quickly ({rate:+.2f} kg/week). "
                           "Muscle gain is usually slower than this, so much "
                           "of the gain may not be muscle. A smaller surplus "
                           "often works better; seek professional guidance if "
                           "the gain is unintentional.",
            })
        elif goal == "lose_fat":
            if rate < -0.05:
                insights.append({
                    "code": "on_track_loss", "severity": "positive",
                    "message": f"Trend is {rate:+.2f} kg/week, in line with a "
                               "fat-loss goal. Waist and strength trends "
                               "matter as much as the scale.",
                })
            elif rate <= 0.05:
                insights.append({
                    "code": "plateau_loss", "severity": "info",
                    "message": "Weight trend is roughly flat. If waist is "
                               "shrinking or strength is rising, progress may "
                               "still be happening; otherwise a small calorie "
                               "or activity adjustment may help.",
                })
            else:
                insights.append({
                    "code": "gaining_on_loss_goal", "severity": "info",
                    "message": f"Trend is {rate:+.2f} kg/week against a "
                               "fat-loss goal. Check food-log consistency and "
                               "portion estimates before making big changes.",
                })
        elif goal == "gain_muscle":
            if 0.05 < rate:
                insights.append({
                    "code": "on_track_gain", "severity": "positive",
                    "message": f"Trend is {rate:+.2f} kg/week, consistent with "
                               "a muscle-gain goal. Rising strength alongside "
                               "it is the confirming signal.",
                })
            elif rate >= -0.05:
                insights.append({
                    "code": "flat_on_gain_goal", "severity": "info",
                    "message": "Weight trend is roughly flat. For muscle gain, "
                               "a small consistent surplus plus progressive "
                               "training is usually needed.",
                })
            else:
                insights.append({
                    "code": "losing_on_gain_goal", "severity": "info",
                    "message": f"Trend is {rate:+.2f} kg/week against a "
                               "muscle-gain goal. Check whether logged intake "
                               "matches your calorie target.",
                })
        elif goal == "maintain":
            stable = abs(rate) <= 0.1
            insights.append({
                "code": "maintenance", "severity": "positive" if stable else "info",
                "message": (f"Trend is {rate:+.2f} kg/week — "
                            + ("stable, as intended for maintenance."
                               if stable else
                               "drifting from maintenance; small adjustments "
                               "usually correct this.")),
            })
        else:
            insights.append({
                "code": "general_trend", "severity": "info",
                "message": f"Weight trend is {rate:+.2f} kg/week. For general "
                           "fitness, energy, sleep, strength and waist trend "
                           "are equally useful signals.",
            })

    if waist_change is not None and abs(waist_change) >= 1:
        insights.append({
            "code": "waist_trend", "severity": "info",
            "message": f"Waist changed {waist_change:+.1f} cm over the last "
                       "comparison period — often a clearer fat-change signal "
                       "than weight alone.",
        })
    if strength:
        insights.append({
            "code": "strength_context", "severity": "info",
            "message": f"Training: {strength.get('sessions_last_28_days', '—')} "
                       "sessions in the last 28 days"
                       + (f", {strength['consistency_percent']}% consistency"
                          if strength.get("consistency_percent") is not None else "")
                       + (f", {strength['pr_count']} personal records on file."
                          if strength.get("pr_count") is not None else "."),
        })
    else:
        insights.append({
            "code": "strength_missing", "severity": "info",
            "message": "No workout-tracking data yet, so strength progress "
                       "cannot be factored in (missing, not zero).",
        })
    if nutrition:
        insights.append({
            "code": "nutrition_context", "severity": "info",
            "message": f"Nutrition: food logged on "
                       f"{nutrition.get('days_logged_last_28_days', '—')} of the "
                       "last 28 days"
                       + (f", averaging {nutrition['avg_protein_g']} g protein "
                          "on logged days."
                          if nutrition.get("avg_protein_g") is not None else "."),
        })
    else:
        insights.append({
            "code": "nutrition_missing", "severity": "info",
            "message": "No food-log data yet, so nutrition adherence cannot be "
                       "factored in (missing, not zero).",
        })
    return insights


def analyse_progress(entries: list[dict[str, Any]], *, goal: str | None = None,
                     height_cm: float | None = None,
                     context: dict[str, Any] | None = None) -> dict[str, Any]:
    ordered = sorted_entries(entries)
    weight_points = _points(entries, "weight_kg")
    latest = None
    if ordered:
        last = ordered[-1]
        latest = {"measured_on": _parse_day(last["measured_on"]).isoformat(),
                  "weight_kg": last.get("weight_kg"),
                  **{f: last.get(f) for f in MEASUREMENT_FIELDS},
                  "body_fat_percent": last.get("body_fat_percent"),
                  "resting_heart_rate_bpm": last.get("resting_heart_rate_bpm"),
                  "sleep_score": last.get("sleep_score"),
                  "energy_score": last.get("energy_score")}
    dates = [_parse_day(e["measured_on"]) for e in ordered]
    duplicates = sorted({d.isoformat() for d in dates if dates.count(d) > 1})
    analysis: dict[str, Any] = {
        "entry_count": len(ordered),
        "weight_entry_count": len(weight_points),
        "span_days": (dates[-1] - dates[0]).days if len(dates) > 1 else 0,
        "duplicate_dates": duplicates,
        "latest": latest,
        "rolling_averages": {
            "weight_7_day": current_rolling_average(entries, "weight_kg", 7),
            "weight_28_day": current_rolling_average(entries, "weight_kg", 28),
        },
        "comparisons": {
            "last_7_days": period_comparison(entries, 7),
            "last_28_days": period_comparison(entries, 28),
            "since_start": start_comparison(entries),
        },
        "trend": weight_trend(entries),
        "waist_to_height": waist_to_height(entries, height_cm),
        "context": context,
        "goal": goal,
        "note": PROGRESS_SOURCE_NOTE,
    }
    analysis["insights"] = interpret(analysis, goal)
    return analysis


def progress_series(entries: list[dict[str, Any]]) -> dict[str, Any]:
    """Chart-ready series: weight with 7/28-day averages + measurements."""
    weight7 = {p["date"]: p for p in rolling_average_series(entries, "weight_kg", 7)}
    weight28 = {p["date"]: p for p in rolling_average_series(entries, "weight_kg", 28)}
    weight_points = [{
        "date": day,
        "weight_kg": point["value"],
        "average_7_day_kg": point["average"],
        "average_28_day_kg": weight28[day]["average"] if day in weight28 else None,
        "entries_in_7_day_window": point["entries_in_window"],
    } for day, point in sorted(weight7.items())]
    measurements = {
        field: [{"date": p["date"].isoformat(), "value_cm": p["value"]}
                for p in _points(entries, field)]
        for field in MEASUREMENT_FIELDS
    }
    return {"weight_points": weight_points, "measurements": measurements,
            "trend": weight_trend(entries), "note": PROGRESS_SOURCE_NOTE}
