from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any, Iterable

from .data import shared_data_path

EXERCISES_PATH = shared_data_path("exercises.json")
_DATA = json.loads(EXERCISES_PATH.read_text(encoding="utf-8"))
EXERCISES: list[dict[str, Any]] = _DATA["exercises"]
EXERCISE_SOURCE_NOTE = _DATA["source_note"]
EXERCISES_BY_ID = {exercise["id"]: exercise for exercise in EXERCISES}

DIFFICULTY_RANK = {"beginner": 0, "intermediate": 1, "advanced": 2}
HOUSEHOLD_EQUIPMENT = {"bodyweight", "chair", "wall", "step"}
ALL_EQUIPMENT = {item for exercise in EXERCISES for item in exercise["equipment"]}
EQUIPMENT_SYNONYMS = {
    "dumbbell": "dumbbells", "dumbbells": "dumbbells",
    "resistance band": "resistance_band", "resistance bands": "resistance_band",
    "band": "resistance_band", "bands": "resistance_band",
    "pull up bar": "pull_up_bar", "pull-up bar": "pull_up_bar", "pullup bar": "pull_up_bar",
    "bench": "bench", "kettlebell": "kettlebell", "yoga mat": "yoga_mat",
    "stationary cycle": "stationary_cycle", "exercise bike": "stationary_cycle",
    "full gym access": "full_gym", "gym": "full_gym", "barbell": "barbell",
    "cable machine": "cable_machine", "chair": "chair", "step": "step",
}
CAUTION_KEYWORDS = {
    "knee": ["knee", "knees", "acl", "meniscus"],
    "back": ["back pain", "lower back", "spine", "spinal", "disc", "sciatica"],
    "shoulder": ["shoulder", "rotator cuff"],
    "wrist": ["wrist", "carpal"],
    "elbow": ["elbow", "tennis elbow", "golfer"],
    "ankle": ["ankle"],
    "hip": ["hip pain", "hip replacement"],
    "neck": ["neck"],
    "balance": ["balance", "falls", "falling", "dizziness", "vertigo"],
    "hamstring": ["hamstring"],
}
MEDICAL_KEYWORDS = [
    "heart", "cardiac", "blood pressure", "hypertension", "diabetes", "asthma",
    "arthritis", "osteoporosis", "pregnan", "surgery", "joint replacement",
    "doctor", "medical", "condition", "injury", "pain",
]

WEEKDAYS = {
    1: ["Monday"],
    2: ["Monday", "Thursday"],
    3: ["Monday", "Wednesday", "Friday"],
    4: ["Monday", "Tuesday", "Thursday", "Friday"],
    5: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
    6: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    7: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
}
ALL_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]

# Each slot: (label, categories, movement patterns, primary muscles, role)
SESSION_SLOTS: dict[str, list[tuple[str, list[str], list[str], list[str], str]]] = {
    "full_body": [
        ("Squat pattern", ["legs"], ["squat"], [], "main"),
        ("Push", ["push"], ["horizontal_push"], [], "main"),
        ("Pull", ["pull"], ["horizontal_pull", "vertical_pull"], [], "main"),
        ("Hinge / glutes", ["legs"], ["hinge"], [], "accessory"),
        ("Core", ["core"], [], [], "accessory"),
        ("Conditioning or mobility", ["cardio", "mobility"], [], [], "finisher"),
    ],
    "upper": [
        ("Horizontal push", ["push"], ["horizontal_push"], [], "main"),
        ("Horizontal pull", ["pull"], ["horizontal_pull"], [], "main"),
        ("Vertical push", ["push"], ["vertical_push"], [], "accessory"),
        ("Vertical pull", ["pull"], ["vertical_pull"], [], "accessory"),
        ("Arms", ["push", "pull"], ["isolation_push", "isolation_pull"], [], "accessory"),
        ("Core", ["core"], [], [], "accessory"),
    ],
    "lower": [
        ("Squat pattern", ["legs"], ["squat"], [], "main"),
        ("Hinge pattern", ["legs"], ["hinge"], [], "main"),
        ("Single-leg strength", ["legs"], ["lunge"], [], "accessory"),
        ("Hamstrings / glutes", ["legs"], ["knee_flexion", "hinge"], [], "accessory"),
        ("Calves", ["legs"], ["calf_raise"], [], "accessory"),
        ("Core", ["core"], [], [], "accessory"),
    ],
    "push": [
        ("Chest press", ["push"], ["horizontal_push"], ["chest"], "main"),
        ("Shoulder press", ["push"], ["vertical_push"], ["shoulders"], "main"),
        ("Chest / shoulder isolation", ["push"], ["isolation_push"], [], "accessory"),
        ("Triceps", ["push"], ["isolation_push"], ["triceps"], "accessory"),
        ("Core", ["core"], [], [], "accessory"),
    ],
    "pull": [
        ("Vertical pull", ["pull"], ["vertical_pull"], ["back"], "main"),
        ("Horizontal pull", ["pull"], ["horizontal_pull"], ["back"], "main"),
        ("Rear delts / upper back", ["pull"], ["horizontal_pull", "isolation_pull"], ["shoulders"], "accessory"),
        ("Biceps", ["pull"], ["isolation_pull"], ["biceps"], "accessory"),
        ("Core / carry", ["core"], ["carry", "core_anti_rotation", "core_anti_extension"], [], "accessory"),
    ],
    "legs": [
        ("Squat pattern", ["legs"], ["squat"], [], "main"),
        ("Hinge pattern", ["legs"], ["hinge"], [], "main"),
        ("Single-leg strength", ["legs"], ["lunge"], [], "accessory"),
        ("Hamstrings", ["legs"], ["knee_flexion", "hinge"], ["hamstrings"], "accessory"),
        ("Calves", ["legs"], ["calf_raise"], ["calves"], "accessory"),
        ("Core", ["core"], [], [], "accessory"),
    ],
    "mobility": [
        ("Spine mobility", ["mobility"], ["mobility"], ["spine", "upper_back"], "mobility"),
        ("Shoulder mobility", ["mobility"], ["mobility"], ["shoulders", "chest"], "mobility"),
        ("Hip mobility", ["mobility"], ["mobility"], ["hips", "hamstrings"], "mobility"),
        ("Ankle / calf mobility", ["mobility"], ["mobility"], ["ankles", "calves"], "mobility"),
        ("Balance", ["balance"], ["balance", "hinge"], [], "mobility"),
        ("Gentle core", ["core"], ["core_anti_extension"], [], "mobility"),
    ],
    "cardio_mobility": [
        ("Low-impact cardio", ["cardio"], ["cardio_steady", "cardio_interval"], [], "finisher"),
        ("Balance", ["balance"], ["balance", "hinge"], [], "mobility"),
        ("Mobility", ["mobility"], ["mobility"], [], "mobility"),
        ("Gentle core", ["core"], [], [], "mobility"),
    ],
    "older_full_body": [
        ("Sit-to-stand / legs", ["legs"], ["squat"], [], "main"),
        ("Push", ["push"], ["horizontal_push"], [], "main"),
        ("Pull", ["pull"], ["horizontal_pull", "vertical_pull"], [], "main"),
        ("Hinge / glutes", ["legs"], ["hinge"], [], "accessory"),
        ("Balance", ["balance"], ["balance", "hinge"], [], "mobility"),
        ("Mobility", ["mobility"], ["mobility"], [], "mobility"),
    ],
}


def _hash32(text: str) -> int:
    value = 2166136261
    for char in text:
        value ^= ord(char)
        value = (value * 16777619) & 0xFFFFFFFF
    return value


def normalise_equipment(equipment: Iterable[str] | None) -> set[str]:
    result: set[str] = set()
    for raw in equipment or []:
        term = re.sub(r"\s+", " ", str(raw).strip().casefold())
        if not term:
            continue
        result.add(EQUIPMENT_SYNONYMS.get(term, term.replace(" ", "_").replace("-", "_")))
    return result


def available_equipment(location: str, equipment: Iterable[str] | None) -> set[str]:
    owned = normalise_equipment(equipment)
    if location in {"gym", "both"} or "full_gym" in owned:
        return set(ALL_EQUIPMENT) | owned
    return set(HOUSEHOLD_EQUIPMENT) | owned


def extract_cautions(*texts: str | None) -> set[str]:
    combined = " ".join(text or "" for text in texts).casefold()
    return {
        caution
        for caution, keywords in CAUTION_KEYWORDS.items()
        if any(keyword in combined for keyword in keywords)
    }


def _has_medical_flag(texts: Iterable[str | None], flags: Iterable[bool | None]) -> bool:
    if any(flags):
        return True
    combined = " ".join(text or "" for text in texts).casefold()
    return any(keyword in combined for keyword in MEDICAL_KEYWORDS)


def exercise_is_allowed(
    exercise: dict[str, Any],
    *,
    location: str = "both",
    equipment: Iterable[str] | None = None,
    max_difficulty: str = "advanced",
    conservative: bool = False,
    older_adult: bool = False,
    cautions: Iterable[str] | None = None,
    strict_cautions: bool = False,
) -> bool:
    if location != "both" and location not in exercise["locations"]:
        return False
    available = available_equipment(location, equipment)
    required = {item for item in exercise["equipment"] if item != "yoga_mat"}
    if not required.issubset(available):
        return False
    if DIFFICULTY_RANK[exercise["difficulty"]] > DIFFICULTY_RANK[max_difficulty]:
        return False
    if conservative and exercise["impact_level"] == "high":
        return False
    if older_adult and not exercise["older_adult_friendly"]:
        return False
    caution_set = set(cautions or [])
    if caution_set.intersection(exercise["caution_tags"]):
        if strict_cautions:
            return False
        if exercise["impact_level"] == "high" or exercise["difficulty"] == "advanced":
            return False
    return True


def filter_exercises(
    *,
    query: str | None = None,
    category: str | None = None,
    muscle: str | None = None,
    equipment: str | None = None,
    location: str | None = None,
    difficulty: str | None = None,
    impact_level: str | None = None,
    older_adult_friendly: bool | None = None,
    movement_pattern: str | None = None,
) -> list[dict[str, Any]]:
    result = []
    q = (query or "").casefold().strip()
    for exercise in EXERCISES:
        searchable = " ".join([
            exercise["name"], exercise["category"], exercise["movement_pattern"],
            " ".join(exercise["primary_muscles"]), " ".join(exercise["secondary_muscles"]),
            " ".join(exercise["equipment"]),
        ]).casefold()
        if q and q not in searchable:
            continue
        if category and exercise["category"] != category:
            continue
        if muscle and muscle not in exercise["primary_muscles"] + exercise["secondary_muscles"]:
            continue
        if equipment and equipment not in exercise["equipment"]:
            continue
        if location and location != "both" and location not in exercise["locations"]:
            continue
        if difficulty and exercise["difficulty"] != difficulty:
            continue
        if impact_level and exercise["impact_level"] != impact_level:
            continue
        if older_adult_friendly is not None and exercise["older_adult_friendly"] != older_adult_friendly:
            continue
        if movement_pattern and exercise["movement_pattern"] != movement_pattern:
            continue
        result.append(exercise)
    return sorted(result, key=lambda item: (item["category"], item["name"]))


def find_exercise_substitutions(
    *,
    exercise_id: str,
    location: str = "both",
    equipment: Iterable[str] | None = None,
    experience: str = "beginner",
    cautions: Iterable[str] | None = None,
    age_years: int | None = None,
    limit: int = 5,
) -> list[dict[str, Any]]:
    original = EXERCISES_BY_ID.get(exercise_id)
    if original is None:
        raise KeyError(exercise_id)
    max_difficulty = experience if experience in DIFFICULTY_RANK else "beginner"
    older = bool(age_years and age_years >= 60)
    same_category = [
        exercise for exercise in EXERCISES
        if exercise["category"] == original["category"]
        and exercise_is_allowed(
            exercise, location=location, equipment=equipment,
            max_difficulty=max_difficulty, conservative=older,
            older_adult=older, cautions=cautions, strict_cautions=True,
        )
    ]
    pool = same_category if same_category else EXERCISES
    results = []
    for exercise in pool:
        if exercise["id"] == exercise_id:
            continue
        if not exercise_is_allowed(
            exercise, location=location, equipment=equipment,
            max_difficulty=max_difficulty, conservative=older,
            older_adult=older, cautions=cautions, strict_cautions=True,
        ):
            continue
        score = 0.0
        if exercise["movement_pattern"] != original["movement_pattern"]:
            score += 30
        if exercise["category"] != original["category"]:
            score += 20
        shared_muscles = len(set(exercise["primary_muscles"]) & set(original["primary_muscles"]))
        score -= shared_muscles * 12
        score += abs(DIFFICULTY_RANK[exercise["difficulty"]] - DIFFICULTY_RANK[original["difficulty"]]) * 4
        if exercise["id"] in original["alternatives"]:
            score -= 8
        if exercise["impact_level"] == "high":
            score += 6
        results.append({**exercise, "similarity_score": round(score, 2)})
    return sorted(results, key=lambda item: (item["similarity_score"], item["name"]))[:limit]


def _split_for(*, goal: str, experience: str, days: int, conservative: bool, older_adult: bool) -> tuple[str, list[tuple[str, str]]]:
    """Return (split name, [(session_type, session name), ...])."""
    if goal == "mobility":
        types = ["mobility", "older_full_body" if older_adult else "full_body", "cardio_mobility"]
        sessions = [(types[i % len(types)], ["Mobility & balance", "Gentle full body", "Cardio & mobility"][i % 3]) for i in range(days)]
        return "Mobility-focused week", sessions
    if older_adult or conservative:
        if days == 1:
            return "Conservative full body", [("older_full_body", "Full body foundations")]
        if days == 2:
            return "Conservative full body ×2", [("older_full_body", "Full body A"), ("older_full_body", "Full body B")]
        if days == 3:
            return "Conservative full body + mobility", [
                ("older_full_body", "Full body A"), ("cardio_mobility", "Cardio, balance & mobility"),
                ("older_full_body", "Full body B"),
            ]
        pattern = [
            ("older_full_body", "Full body A"), ("cardio_mobility", "Cardio, balance & mobility"),
            ("older_full_body", "Full body B"), ("mobility", "Mobility & balance"),
        ]
        return "Conservative strength + mobility", [pattern[i % len(pattern)] for i in range(days)]
    if experience == "beginner":
        if days <= 3:
            names = ["Full body A", "Full body B", "Full body C"]
            return f"Beginner full body ×{days}", [("full_body", names[i]) for i in range(days)]
        pattern = [
            ("full_body", "Full body A"), ("cardio_mobility", "Cardio & mobility"),
            ("full_body", "Full body B"), ("mobility", "Mobility & balance"),
            ("full_body", "Full body C"), ("cardio_mobility", "Cardio & mobility"),
            ("mobility", "Recovery mobility"),
        ]
        return "Beginner full body + conditioning", pattern[:days]
    if days == 1:
        return "Full body", [("full_body", "Full body")]
    if days == 2:
        if goal in {"gain_muscle", "strength"}:
            return "Upper / lower", [("upper", "Upper body"), ("lower", "Lower body")]
        return "Full body ×2", [("full_body", "Full body A"), ("full_body", "Full body B")]
    if days == 3:
        if goal in {"gain_muscle", "strength"}:
            return "Push / pull / legs", [("push", "Push"), ("pull", "Pull"), ("legs", "Legs")]
        return "Full body ×3", [("full_body", f"Full body {chr(65 + i)}") for i in range(3)]
    if days == 4:
        return "Upper / lower ×2", [
            ("upper", "Upper body A"), ("lower", "Lower body A"),
            ("upper", "Upper body B"), ("lower", "Lower body B"),
        ]
    if days == 5:
        return "Push / pull / legs + upper / lower", [
            ("push", "Push"), ("pull", "Pull"), ("legs", "Legs"),
            ("upper", "Upper body"), ("lower", "Lower body"),
        ]
    if days == 6:
        return "Push / pull / legs ×2", [
            ("push", "Push A"), ("pull", "Pull A"), ("legs", "Legs A"),
            ("push", "Push B"), ("pull", "Pull B"), ("legs", "Legs B"),
        ]
    return "Push / pull / legs ×2 + recovery", [
        ("push", "Push A"), ("pull", "Pull A"), ("legs", "Legs A"),
        ("mobility", "Recovery mobility"), ("push", "Push B"),
        ("pull", "Pull B"), ("legs", "Legs B"),
    ]


def _prescription(exercise: dict[str, Any], *, role: str, goal: str, experience: str, conservative: bool) -> dict[str, Any]:
    category = exercise["category"]
    if category in {"mobility", "balance"} or role == "mobility":
        return {
            "sets": 2,
            "reps": exercise["default_reps"],
            "duration_seconds": exercise["default_duration_seconds"],
            "rest_seconds": 30,
            "effort_rpe": "3-4",
            "effort_guidance": "Gentle effort; mild stretch or balance challenge only, never sharp pain.",
        }
    if category == "cardio" or role == "finisher":
        if exercise["movement_pattern"] == "cardio_steady":
            minutes = 15 if conservative else 20
            if goal == "lose_fat" and not conservative:
                minutes = 25
            return {
                "sets": 1, "reps": None, "duration_seconds": minutes * 60,
                "rest_seconds": 0, "effort_rpe": "5-6",
                "effort_guidance": "Steady pace using the talk test: short sentences should be possible.",
            }
        return {
            "sets": 4 if not conservative else 3,
            "reps": exercise["default_reps"],
            "duration_seconds": exercise["default_duration_seconds"] or 40,
            "rest_seconds": 45, "effort_rpe": "5-6" if conservative else "6-7",
            "effort_guidance": "Challenging but controlled intervals; recover fully between rounds.",
        }
    if conservative:
        sets = 2 if role == "main" else 2
        reps, rest, rpe = "8-12", 90, "5-6"
    elif goal == "strength":
        if experience == "beginner":
            sets = 3 if role == "main" else 2
            reps, rest, rpe = ("5-8" if role == "main" else "8-10"), (120 if role == "main" else 75), "6-7"
        else:
            sets = 4 if role == "main" else 3
            reps, rest, rpe = ("4-6" if role == "main" else "8-10"), (150 if role == "main" else 90), "7-8"
    elif goal == "gain_muscle":
        sets = 4 if role == "main" and experience == "advanced" else 3
        reps, rest, rpe = "8-12", 75, "7-8"
    elif goal == "lose_fat":
        sets = 3 if role == "main" else 2
        reps, rest, rpe = "10-15", 60, "6-7"
    else:  # maintain / general fitness
        sets = 3 if role == "main" else 2
        reps, rest, rpe = "8-12", 75, "6-7"
    if exercise["default_reps"] and "each side" in exercise["default_reps"]:
        reps = f"{reps} each side"
    duration = None
    if exercise["default_duration_seconds"] and category == "core":
        reps, duration = None, exercise["default_duration_seconds"]
    return {
        "sets": sets, "reps": reps, "duration_seconds": duration,
        "rest_seconds": rest, "effort_rpe": rpe,
        "effort_guidance": (
            f"Finish most sets feeling you could do about {max(1, 10 - int(rpe.split('-')[-1]))} more good reps. "
            "Stop a set if form breaks down or pain appears."
        ),
    }


def generate_workout_plan(
    *,
    goal: str = "general_fitness",
    experience: str = "beginner",
    age_years: int | None = None,
    workout_location: str = "both",
    available_days_per_week: int = 3,
    equipment: Iterable[str] | None = None,
    health_considerations: str | None = None,
    mobility_considerations: str | None = None,
    has_medical_condition: bool | None = None,
    has_mobility_limitation: bool | None = None,
    seed: int = 1,
) -> dict[str, Any]:
    if goal not in {"lose_fat", "gain_muscle", "maintain", "general_fitness", "strength", "mobility"}:
        raise ValueError("Unsupported goal.")
    if experience not in DIFFICULTY_RANK:
        raise ValueError("Unsupported experience level.")
    if workout_location not in {"gym", "home", "both"}:
        raise ValueError("Unsupported workout location.")
    if not 1 <= available_days_per_week <= 7:
        raise ValueError("available_days_per_week must be between 1 and 7.")
    if age_years is not None and not 13 <= age_years <= 110:
        raise ValueError("age_years must be between 13 and 110.")

    older_adult = bool(age_years and age_years >= 60)
    medical = _has_medical_flag(
        [health_considerations, mobility_considerations],
        [has_medical_condition, has_mobility_limitation],
    )
    conservative = older_adult or medical or goal == "mobility"
    cautions = extract_cautions(health_considerations, mobility_considerations)
    max_difficulty = experience
    if conservative and DIFFICULTY_RANK[max_difficulty] > 1:
        max_difficulty = "intermediate"
    if older_adult:
        max_difficulty = "beginner" if experience == "beginner" else "intermediate"

    split_name, session_specs = _split_for(
        goal=goal, experience=experience, days=available_days_per_week,
        conservative=conservative, older_adult=older_adult,
    )
    weekdays = WEEKDAYS[available_days_per_week]
    used_recently: set[str] = set()
    sessions: list[dict[str, Any]] = []

    for session_index, (session_type, session_name) in enumerate(session_specs):
        used_in_session: set[str] = set()
        planned: list[dict[str, Any]] = []
        for slot_index, (slot_label, categories, patterns, muscles, role) in enumerate(SESSION_SLOTS[session_type]):
            def candidates_for(cap: str, strict: bool) -> list[dict[str, Any]]:
                result = []
                for exercise in EXERCISES:
                    if exercise["id"] in used_in_session:
                        continue
                    if categories and exercise["category"] not in categories:
                        continue
                    if patterns and exercise["movement_pattern"] not in patterns:
                        continue
                    if muscles and not set(muscles) & set(exercise["primary_muscles"]):
                        continue
                    if not exercise_is_allowed(
                        exercise, location=workout_location, equipment=equipment,
                        max_difficulty=cap, conservative=conservative,
                        older_adult=older_adult, cautions=cautions,
                        strict_cautions=strict,
                    ):
                        continue
                    result.append(exercise)
                return result

            candidates = candidates_for(max_difficulty, False)
            if not candidates and DIFFICULTY_RANK[max_difficulty] < 2:
                candidates = candidates_for("advanced", False)
            if not candidates:
                # Last resort: any allowed exercise in the slot categories.
                candidates = [
                    exercise for exercise in EXERCISES
                    if exercise["id"] not in used_in_session
                    and (not categories or exercise["category"] in categories)
                    and exercise_is_allowed(
                        exercise, location=workout_location, equipment=equipment,
                        max_difficulty="advanced", conservative=conservative,
                        older_adult=False, cautions=cautions, strict_cautions=False,
                    )
                ]
            if not candidates:
                continue

            def score(exercise: dict[str, Any]) -> float:
                jitter = (_hash32(f"{seed}:{session_index}:{slot_index}:{exercise['id']}") % 1000) / 1000
                value = jitter * 10
                if exercise["id"] in used_recently:
                    value += 25
                if cautions.intersection(exercise["caution_tags"]):
                    value += 15
                if experience == "beginner" and exercise["difficulty"] != "beginner":
                    value += 8
                if experience == "advanced" and role == "main" and exercise["difficulty"] == "beginner":
                    value += 6
                if goal == "strength" and role == "main" and "barbell" in exercise["equipment"]:
                    value -= 5
                if workout_location == "home" and set(exercise["equipment"]) <= HOUSEHOLD_EQUIPMENT | {"yoga_mat"}:
                    value -= 2
                if older_adult and exercise["older_adult_friendly"]:
                    value -= 4
                return value

            chosen = sorted(candidates, key=lambda item: (score(item), item["name"]))[0]
            used_in_session.add(chosen["id"])
            prescription = _prescription(
                chosen, role=role, goal=goal, experience=experience, conservative=conservative,
            )
            planned.append({
                "slot": slot_label,
                "role": role,
                "exercise": chosen,
                **prescription,
                "notes": (
                    "Use support and a comfortable range; stop if pain appears."
                    if cautions.intersection(chosen["caution_tags"]) or conservative
                    else "Keep 1-3 good reps in reserve on most sets."
                ),
            })
        used_recently = used_in_session
        work_minutes = 10.0  # warm-up + cool-down
        for item in planned:
            per_set = (item["duration_seconds"] or 45) / 60 + item["rest_seconds"] / 60
            work_minutes += item["sets"] * per_set
        warm_up = (
            ["2-3 minutes easy marching or cycling", "Shoulder circles and gentle neck mobility",
             "Sit-to-stand practice x 5", "Ankle rocks x 8 each side"]
            if conservative else
            ["3-5 minutes easy cardio", "Dynamic mobility for today's joints",
             "1-2 light warm-up sets of the first exercise"]
        )
        cool_down = [
            "2-3 minutes easy walking and breathing",
            "Gentle stretches for the muscles trained today",
        ]
        sessions.append({
            "day": weekdays[session_index],
            "name": session_name,
            "session_type": session_type,
            "focus": session_name,
            "estimated_duration_minutes": int(round(work_minutes)),
            "warm_up": warm_up,
            "exercises": planned,
            "cool_down": cool_down,
        })

    rest_days = [day for day in ALL_DAYS if day not in weekdays]
    sets_by_category: dict[str, int] = {}
    muscle_coverage: dict[str, int] = {}
    for session in sessions:
        for item in session["exercises"]:
            sets_by_category[item["exercise"]["category"]] = (
                sets_by_category.get(item["exercise"]["category"], 0) + item["sets"]
            )
            for muscle in item["exercise"]["primary_muscles"]:
                muscle_coverage[muscle] = muscle_coverage.get(muscle, 0) + item["sets"]

    warnings = [
        "This is an educational starting plan, not a medical or rehabilitation prescription.",
        "Stop and seek professional advice for sharp pain, chest pain, dizziness or unusual breathlessness.",
        "Demonstration media is planned; follow the written instructions and form cues.",
    ]
    if older_adult:
        warnings.append("Older-adult mode: low-impact, balance and mobility emphasis with conservative volume. Consider clinician/physiotherapist guidance before starting.")
    elif medical:
        warnings.append("Health/mobility considerations were recorded, so volume and impact are conservative. This does not replace professional guidance.")
    if experience == "beginner" and available_days_per_week >= 6:
        warnings.append("Six or more days is ambitious for a beginner; several days are deliberately light mobility/conditioning and rest remains essential.")
    if available_days_per_week == 7:
        warnings.append("Seven available days does not mean seven hard sessions; recovery and mobility days are built in.")
    if cautions:
        warnings.append(f"Exercises were screened/penalised for recorded caution areas: {', '.join(sorted(cautions))}. This keyword screen is not a medical assessment.")

    return {
        "name": f"{split_name} — {goal.replace('_', ' ')}",
        "seed": seed,
        "split": split_name,
        "inputs": {
            "goal": goal,
            "experience": experience,
            "age_years": age_years,
            "workout_location": workout_location,
            "available_days_per_week": available_days_per_week,
            "equipment": sorted(normalise_equipment(equipment)),
            "conservative_mode": conservative,
            "older_adult_mode": older_adult,
            "caution_areas": sorted(cautions),
        },
        "sessions": sessions,
        "rest_days": rest_days,
        "summary": {
            "sessions_per_week": len(sessions),
            "estimated_weekly_minutes": sum(s["estimated_duration_minutes"] for s in sessions),
            "sets_by_category": sets_by_category,
            "primary_muscle_weekly_sets": muscle_coverage,
        },
        "progression_guidance": [
            "Add reps first within the prescribed range while form stays clean.",
            "When every set reaches the top of the range at RPE 7 or below with good recovery, consider a small load increase next time — never automatically.",
            "If RPE is 9+, recovery is poor, or pain appears, maintain or deload instead of progressing.",
        ],
        "warnings": warnings,
        "source_note": EXERCISE_SOURCE_NOTE,
    }


def progression_recommendation(
    *,
    exercise_id: str | None = None,
    current_load_kg: float | None = None,
    target_reps: int = 10,
    completed_reps: Iterable[int] | None = None,
    target_sets: int = 3,
    completed_sets: int | None = None,
    rpe: float = 7,
    recovery_score: int = 7,
    pain: bool = False,
    pain_severity: int | None = None,
) -> dict[str, Any]:
    if target_reps < 1 or target_sets < 1:
        raise ValueError("target_reps and target_sets must be positive.")
    if not 1 <= rpe <= 10:
        raise ValueError("rpe must be between 1 and 10.")
    if not 1 <= recovery_score <= 10:
        raise ValueError("recovery_score must be between 1 and 10.")
    exercise = EXERCISES_BY_ID.get(exercise_id) if exercise_id else None
    if exercise_id and exercise is None:
        raise KeyError(exercise_id)
    reps = list(completed_reps or [])
    sets_done = completed_sets if completed_sets is not None else (len(reps) or target_sets)
    min_reps = min(reps) if reps else target_reps
    all_top = bool(reps) and all(value >= target_reps for value in reps) and sets_done >= target_sets

    if pain or (pain_severity is not None and pain_severity > 0):
        return {
            "action": "stop_and_seek_guidance",
            "load_change_percent": None,
            "suggested_load_kg": None,
            "rep_guidance": "Do not progress this exercise. Stop the movement that causes pain.",
            "rationale": "Pain overrides performance and recovery signals.",
            "warnings": [
                "This is not a diagnosis. Seek qualified medical/physiotherapy guidance, especially for sharp, worsening or persistent pain.",
                "Use a pain-free alternative only if a professional advises it is appropriate.",
            ],
        }
    if recovery_score <= 4 or rpe >= 9.5 or min_reps <= target_reps - 3:
        change = -10.0 if recovery_score <= 3 or rpe >= 9.5 else -5.0
        suggested = round(current_load_kg * (1 + change / 100), 1) if current_load_kg else None
        return {
            "action": "deload",
            "load_change_percent": change,
            "suggested_load_kg": suggested,
            "rep_guidance": "Reduce load or reps next session and prioritise sleep, food and recovery.",
            "rationale": "Effort/recovery signals suggest accumulated fatigue or a load that is currently too demanding.",
            "warnings": ["Do not chase personal records while recovery is poor."],
        }
    if all_top and rpe <= 7 and recovery_score >= 7:
        is_lower = bool(exercise and exercise["category"] == "legs")
        change = 5.0 if is_lower else 2.5
        if current_load_kg:
            suggested = round(current_load_kg * (1 + change / 100) * 2) / 2
            guidance = f"Consider increasing load by about {change:g}% next session only if form was clean."
            action = "consider_small_load_increase"
        else:
            suggested = None
            guidance = "Consider adding 1-2 reps per set, slowing the tempo, or using the listed progression variation."
            action = "consider_rep_or_variation_progression"
        return {
            "action": action,
            "load_change_percent": change if current_load_kg else None,
            "suggested_load_kg": suggested,
            "rep_guidance": guidance,
            "rationale": "All sets reached the top of the range at manageable effort with good recovery.",
            "warnings": ["Progression is a suggestion based on your feedback, never an automatic weight increase."],
        }
    if all_top and rpe <= 8.5 and recovery_score >= 6:
        return {
            "action": "add_reps",
            "load_change_percent": 0.0,
            "suggested_load_kg": current_load_kg,
            "rep_guidance": "Keep the same load and aim for 1 extra good rep on one or more sets.",
            "rationale": "Target reps were completed, but effort was high enough that rep progression is safer than load progression.",
            "warnings": [],
        }
    return {
        "action": "maintain",
        "load_change_percent": 0.0,
        "suggested_load_kg": current_load_kg,
        "rep_guidance": "Repeat the same load and rep target until performance is consistent.",
        "rationale": "Performance, effort or recovery does not yet support progression.",
        "warnings": [],
    }
