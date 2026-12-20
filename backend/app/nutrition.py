from __future__ import annotations

import json
import math
import re
from pathlib import Path
from typing import Any, Iterable

from .data import shared_data_path

FOODS_PATH = shared_data_path("indian-foods.json")
_DATA = json.loads(FOODS_PATH.read_text(encoding="utf-8"))
FOODS: list[dict[str, Any]] = _DATA["foods"]
FOOD_SOURCE_NOTE = _DATA["source_note"]
FOODS_BY_ID = {food["id"]: food for food in FOODS}

MEAL_SHARES = {"breakfast": 0.25, "lunch": 0.35, "snack": 0.10, "dinner": 0.30}
MEAL_SLOTS = {
    "breakfast": [("protein", 0.42), ("mixed_or_carb", 0.38), ("produce_or_drink", 0.20)],
    "lunch": [("carb", 0.38), ("protein", 0.38), ("produce", 0.16), ("fat", 0.08)],
    "snack": [("protein", 0.55), ("produce_or_fat_or_carb", 0.45)],
    "dinner": [("carb", 0.36), ("protein", 0.40), ("produce", 0.16), ("fat", 0.08)],
}
SERVING_BOUNDS = {
    "protein": (0.5, 3.5), "carb": (0.5, 4.0), "mixed": (0.5, 3.0),
    "produce": (0.5, 3.0), "fat": (0.25, 2.0), "drink": (0.5, 2.0),
}
ALLERGY_SYNONYMS = {
    "dairy": "milk", "lactose": "milk", "milk": "milk", "egg": "egg", "eggs": "egg",
    "peanut": "peanut", "peanuts": "peanut", "soy": "soy", "soya": "soy",
    "wheat": "wheat", "gluten": "gluten", "fish": "fish", "shellfish": "shellfish",
    "prawn": "shellfish", "prawns": "shellfish", "shrimp": "shellfish",
    "tree nut": "tree_nut", "tree nuts": "tree_nut", "nut": "tree_nut", "nuts": "tree_nut",
    "almond": "tree_nut", "walnut": "tree_nut", "cashew": "tree_nut",
    "sesame": "sesame", "mustard": "mustard",
}

def _hash32(text: str) -> int:
    value = 2166136261
    for char in text:
        value ^= ord(char)
        value = (value * 16777619) & 0xFFFFFFFF
    return value

def normalise_allergies(allergies: Iterable[str] | None) -> set[str]:
    result: set[str] = set()
    for raw in allergies or []:
        term = re.sub(r"[^a-z ]", " ", str(raw).casefold()).strip()
        term = re.sub(r"\s+", " ", term)
        if not term:
            continue
        result.add(ALLERGY_SYNONYMS.get(term, term.replace(" ", "_")))
        for phrase, canonical in ALLERGY_SYNONYMS.items():
            if re.search(rf"\b{re.escape(phrase)}\b", term):
                result.add(canonical)
    return result

def _budget_mode(budget_inr_per_day: float | None, affordable_only: bool = False) -> str:
    if affordable_only or (budget_inr_per_day is not None and budget_inr_per_day <= 250):
        return "affordable"
    if budget_inr_per_day is not None and budget_inr_per_day <= 450:
        return "balanced"
    return "flexible"

def _budget_penalty(food: dict[str, Any], mode: str) -> float:
    tier = {"low": 0, "medium": 1, "high": 2}[food["budget_tier"]]
    if mode == "affordable":
        return tier * 18 + food["estimated_cost_inr"] / 8
    if mode == "balanced":
        return tier * 6 + food["estimated_cost_inr"] / 25
    return tier * 1.5

def food_is_allowed(food, dietary_preference=None, allergies=None) -> bool:
    if dietary_preference and dietary_preference not in food["dietary_tags"]:
        return False
    blocked = normalise_allergies(allergies)
    if blocked.intersection(food["allergens"]):
        return False
    searchable = f"{food['id']} {food['name']} {food['category']}".casefold().replace("_", " ")
    return not any(term.replace("_", " ") in searchable for term in blocked)

def filter_foods(*, query=None, category=None, dietary_preference=None, allergies=None,
                 budget_tier=None, meal_type=None, max_cost_inr=None) -> list[dict[str, Any]]:
    result = []
    q = query.casefold().strip() if query else ""
    for food in FOODS:
        if q and q not in f"{food['name']} {food['category']} {food['id']}".casefold():
            continue
        if category and food["category"] != category:
            continue
        if budget_tier and food["budget_tier"] != budget_tier:
            continue
        if meal_type and meal_type not in food["meal_types"]:
            continue
        if max_cost_inr is not None and food["estimated_cost_inr"] > max_cost_inr:
            continue
        if not food_is_allowed(food, dietary_preference, allergies):
            continue
        result.append(food)
    return sorted(result, key=lambda f: (f["category"], f["name"]))

def _role_matches(food, slot: str) -> bool:
    if slot == "mixed_or_carb":
        return food["role"] in {"mixed", "carb"}
    if slot == "produce_or_drink":
        return food["role"] in {"produce", "drink"}
    if slot == "produce_or_fat_or_carb":
        return food["role"] in {"produce", "fat", "carb", "mixed"}
    return food["role"] == slot

def _round_quarter(value: float) -> float:
    return round(value * 4) / 4

def _item(food, servings: float) -> dict[str, Any]:
    servings = _round_quarter(servings)
    return {
        **food,
        "food_id": food["id"],
        "servings": servings,
        "quantity_grams": round(food["serving_grams"] * servings, 1),
        "calories_kcal": round(food["calories_kcal"] * servings, 1),
        "protein_g": round(food["protein_g"] * servings, 1),
        "carbohydrate_g": round(food["carbohydrate_g"] * servings, 1),
        "fat_g": round(food["fat_g"] * servings, 1),
        "fibre_g": round(food["fibre_g"] * servings, 1),
        "estimated_cost_inr": round(food["estimated_cost_inr"] * servings, 1),
    }

def _totals(items: list[dict[str, Any]]) -> dict[str, float]:
    keys = ["calories_kcal", "protein_g", "carbohydrate_g", "fat_g", "fibre_g", "estimated_cost_inr"]
    return {key: round(sum(item[key] for item in items), 1) for key in keys}

def generate_meal_plan(*, calorie_target_kcal: float, protein_target_g: float,
                       carbohydrate_target_g: float | None = None, fat_target_g: float | None = None,
                       dietary_preference: str = "vegetarian", allergies=None,
                       budget_inr_per_day: float | None = None, affordable_only: bool = False,
                       goal: str | None = None, seed: int = 1) -> dict[str, Any]:
    if calorie_target_kcal <= 0 or protein_target_g <= 0:
        raise ValueError("Calorie and protein targets must be positive.")
    mode = _budget_mode(budget_inr_per_day, affordable_only)
    allowed = [f for f in FOODS if food_is_allowed(f, dietary_preference, allergies)]
    if not allowed:
        raise ValueError("No foods match the selected dietary preference and allergies.")
    used: set[str] = set()
    flat: list[dict[str, Any]] = []
    meal_items: dict[str, list[dict[str, Any]]] = {}

    for meal_type, share in MEAL_SHARES.items():
        meal_items[meal_type] = []
        for slot, fraction in MEAL_SLOTS[meal_type]:
            candidates = [f for f in allowed if meal_type in f["meal_types"] and _role_matches(f, slot)]
            if not candidates:
                candidates = [f for f in allowed if meal_type in f["meal_types"]]
            def score(food):
                jitter = (_hash32(f"{seed}:{meal_type}:{slot}:{food['id']}") % 1000) / 1000
                protein_density = food["protein_g"] / max(food["calories_kcal"], 1) * 100
                protein_bonus = -protein_density * (1.6 if slot == "protein" else 0.25)
                repeat_penalty = 35 if food["id"] in used else 0
                goal_bonus = -4 if goal == "gain_muscle" and slot == "protein" and protein_density > 8 else 0
                return _budget_penalty(food, mode) + protein_bonus + repeat_penalty + goal_bonus + jitter * 7
            food = sorted(candidates, key=lambda f: (score(f), f["id"]))[0]
            used.add(food["id"])
            low, high = SERVING_BOUNDS[food["role"]]
            servings = min(high, max(low, _round_quarter(calorie_target_kcal * share * fraction / food["calories_kcal"])))
            item = _item(food, servings)
            item["meal_type"] = meal_type
            meal_items[meal_type].append(item)
            flat.append(item)

    def objective(items):
        totals = _totals(items)
        calorie_error = (totals["calories_kcal"] - calorie_target_kcal) / calorie_target_kcal * 100
        protein_error = (totals["protein_g"] - protein_target_g) / protein_target_g * 100
        protein_penalty = protein_error**2 * (2.2 if protein_error < 0 else 0.7)
        cost_penalty = 0.0
        if budget_inr_per_day:
            over = max(0, totals["estimated_cost_inr"] - budget_inr_per_day) / budget_inr_per_day * 100
            cost_penalty = over**2 * (1.5 if mode == "affordable" else 0.5)
        portion_penalty = sum(0.35 * (item["servings"] - 1) ** 2 + 3 * max(0, item["servings"] - 2) ** 2 for item in items)
        return calorie_error**2 * 1.8 + protein_penalty + cost_penalty + portion_penalty

    # Deterministic greedy portion adjustment in quarter-serving steps.
    for _ in range(400):
        current = objective(flat)
        best = None
        for index, item in enumerate(flat):
            low, high = SERVING_BOUNDS[item["role"]]
            for delta in (-0.25, 0.25):
                servings = _round_quarter(item["servings"] + delta)
                if servings < low or servings > high:
                    continue
                trial = list(flat)
                replacement = _item(FOODS_BY_ID[item["food_id"]], servings)
                replacement["meal_type"] = item["meal_type"]
                trial[index] = replacement
                value = objective(trial)
                if best is None or value < best[0]:
                    best = (value, index, replacement)
        if best is None or best[0] >= current - 1e-9:
            break
        flat[best[1]] = best[2]

    meals = []
    for meal_type in MEAL_SHARES:
        items = [item for item in flat if item["meal_type"] == meal_type]
        meals.append({"meal_type": meal_type, "items": items, "totals": _totals(items)})
    totals = _totals(flat)
    warnings = [
        "Nutrition and cost values are rounded estimates; recipes and portions vary.",
        "Check ingredient labels and recipes yourself, especially for allergies.",
    ]
    if budget_inr_per_day and totals["estimated_cost_inr"] > budget_inr_per_day:
        warnings.append("Estimated plan cost is above the stated daily food budget; use substitutions or affordable mode.")
    return {
        "seed": seed,
        "budget_mode": mode,
        "targets": {
            "calories_kcal": calorie_target_kcal,
            "protein_g": protein_target_g,
            "carbohydrate_g": carbohydrate_target_g,
            "fat_g": fat_target_g,
        },
        "meals": meals,
        "totals": totals,
        "tolerance": {"calories_percent": 8, "protein_min_percent_of_target": 90},
        "warnings": warnings,
        "source_note": FOOD_SOURCE_NOTE,
    }

def find_substitutions(*, food_id: str, servings: float = 1, meal_type: str | None = None,
                       dietary_preference: str = "vegetarian", allergies=None,
                       budget_inr_per_day: float | None = None, affordable_only: bool = False,
                       limit: int = 5) -> list[dict[str, Any]]:
    original = FOODS_BY_ID.get(food_id)
    if original is None:
        raise KeyError(food_id)
    mode = _budget_mode(budget_inr_per_day, affordable_only)
    target_calories = original["calories_kcal"] * servings
    target_protein = original["protein_g"] * servings
    results = []
    for food in FOODS:
        if food["id"] == food_id or not food_is_allowed(food, dietary_preference, allergies):
            continue
        if meal_type and meal_type not in food["meal_types"]:
            continue
        low, high = SERVING_BOUNDS[food["role"]]
        suggested = min(high, max(low, _round_quarter(target_calories / food["calories_kcal"])))
        item = _item(food, suggested)
        calorie_error = abs(item["calories_kcal"] - target_calories) / max(target_calories, 1) * 100
        protein_error = abs(item["protein_g"] - target_protein) / max(target_protein, 1) * 100
        role_penalty = 0 if food["role"] == original["role"] else 18
        category_penalty = 0 if food["category"] == original["category"] else 6
        score = calorie_error * 1.4 + protein_error + role_penalty + category_penalty + _budget_penalty(food, mode) * 0.35
        results.append({**item, "similarity_score": round(score, 2)})
    return sorted(results, key=lambda item: (item["similarity_score"], item["name"]))[:limit]

def build_grocery_list(plan: dict[str, Any], days: int = 7) -> dict[str, Any]:
    if days < 1 or days > 31:
        raise ValueError("days must be between 1 and 31")
    grouped: dict[str, dict[str, Any]] = {}
    for meal in plan.get("meals", []):
        for item in meal.get("items", []):
            food = FOODS_BY_ID.get(item.get("food_id") or item.get("id"))
            if food is None:
                continue
            servings = float(item.get("servings", 1))
            key = food["grocery_name"]
            entry = grouped.setdefault(key, {
                "name": key, "unit": food["grocery_unit"], "quantity": 0.0,
                "estimated_cost_inr": 0.0, "foods": [],
            })
            entry["quantity"] += food["serving_grams"] * servings * days
            entry["estimated_cost_inr"] += food["estimated_cost_inr"] * servings * days
            if food["name"] not in entry["foods"]:
                entry["foods"].append(food["name"])
    items = []
    for entry in grouped.values():
        quantity = entry["quantity"]
        # Round shopping quantities up to a practical 10 g/ml increment.
        entry["quantity"] = int(math.ceil(quantity / 10) * 10)
        entry["estimated_cost_inr"] = round(entry["estimated_cost_inr"], 1)
        items.append(entry)
    items.sort(key=lambda item: item["name"])
    return {
        "days": days,
        "items": items,
        "estimated_total_cost_inr": round(sum(i["estimated_cost_inr"] for i in items), 1),
        "note": "Quantities aggregate the selected day plan across the requested days and are rounded up to the nearest 10 g/ml. Costs are estimates.",
    }
