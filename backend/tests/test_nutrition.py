import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.nutrition import FOODS, build_grocery_list, filter_foods, find_substitutions, generate_meal_plan

client = TestClient(app)


def test_food_database_covers_required_indian_foods() -> None:
    names = " ".join(food["name"].casefold() for food in FOODS)
    for term in ["roti", "rice", "dal", "paneer", "egg", "chicken", "fish", "soy chunks",
                 "chana", "poha", "idli", "dosa", "oats", "banana", "vegetable",
                 "almonds", "milk", "curd"]:
        assert term in names
    assert len(FOODS) >= 50
    for food in FOODS:
        assert food["serving_grams"] > 0
        assert food["calories_kcal"] >= 0
        assert food["dietary_tags"] and food["meal_types"] and food["budget_tier"]


def test_food_filtering_respects_diet_allergy_budget_and_meal() -> None:
    foods = filter_foods(
        dietary_preference="vegan", allergies=["peanut", "soy"], budget_tier="low", meal_type="lunch"
    )
    assert foods
    assert all("vegan" in food["dietary_tags"] for food in foods)
    assert all(not {"peanut", "soy"}.intersection(food["allergens"]) for food in foods)
    assert all(food["budget_tier"] == "low" and "lunch" in food["meal_types"] for food in foods)
    assert filter_foods(query="paneer", dietary_preference="vegan") == []


@pytest.mark.parametrize(
    ("calories", "protein", "diet", "allergies", "budget", "goal"),
    [
        (1600, 110, "vegetarian", [], 250, "lose_fat"),
        (2200, 140, "vegan", ["peanut", "soy"], 300, "gain_muscle"),
        (2800, 170, "non_vegetarian", [], 600, "gain_muscle"),
        (1900, 120, "eggetarian", ["milk"], 220, "maintain"),
        (1400, 90, "vegan", ["peanut"], 200, "lose_fat"),
        (3200, 190, "vegetarian", ["wheat"], 800, "gain_muscle"),
    ],
)
def test_meal_plan_totals_within_tolerance(calories, protein, diet, allergies, budget, goal) -> None:
    for seed in (1, 2, 3):
        plan = generate_meal_plan(
            calorie_target_kcal=calories, protein_target_g=protein,
            dietary_preference=diet, allergies=allergies,
            budget_inr_per_day=budget, goal=goal, seed=seed,
        )
        assert [meal["meal_type"] for meal in plan["meals"]] == ["breakfast", "lunch", "snack", "dinner"]
        assert abs(plan["totals"]["calories_kcal"] / calories - 1) <= 0.08
        assert plan["totals"]["protein_g"] >= protein * 0.90
        items = [item for meal in plan["meals"] for item in meal["items"]]
        assert all(diet in item["dietary_tags"] for item in items)


def test_plan_changes_with_targets_and_seed() -> None:
    low = generate_meal_plan(calorie_target_kcal=1500, protein_target_g=95, seed=1)
    high = generate_meal_plan(calorie_target_kcal=3000, protein_target_g=180, seed=1)
    other = generate_meal_plan(calorie_target_kcal=1500, protein_target_g=95, seed=2)
    assert high["totals"]["calories_kcal"] > low["totals"]["calories_kcal"] + 1000
    low_names = {item["food_id"] for meal in low["meals"] for item in meal["items"]}
    other_names = {item["food_id"] for meal in other["meals"] for item in meal["items"]}
    assert low_names != other_names


def test_affordable_plan_prefers_lower_cost_foods() -> None:
    affordable = generate_meal_plan(
        calorie_target_kcal=2000, protein_target_g=130, dietary_preference="non_vegetarian",
        budget_inr_per_day=220, affordable_only=True, seed=1,
    )
    flexible = generate_meal_plan(
        calorie_target_kcal=2000, protein_target_g=130, dietary_preference="non_vegetarian",
        budget_inr_per_day=1000, seed=1,
    )
    assert affordable["budget_mode"] == "affordable"
    assert affordable["totals"]["estimated_cost_inr"] < flexible["totals"]["estimated_cost_inr"]


def test_substitutions_respect_constraints_and_are_similar() -> None:
    alternatives = find_substitutions(
        food_id="paneer_bhurji", servings=1, meal_type="lunch",
        dietary_preference="vegan", allergies=["soy"], affordable_only=True,
    )
    assert alternatives
    assert all("vegan" in item["dietary_tags"] and "soy" not in item["allergens"] for item in alternatives)
    assert all(abs(item["calories_kcal"] - 280) <= 90 for item in alternatives)


def test_grocery_list_aggregates_quantities() -> None:
    plan = {"meals": [
        {"meal_type": "lunch", "items": [{"food_id": "whole_wheat_roti", "servings": 2}]},
        {"meal_type": "dinner", "items": [{"food_id": "whole_wheat_roti", "servings": 1},
                                           {"food_id": "dal_tadka", "servings": 1}]},
    ]}
    result = build_grocery_list(plan, days=7)
    atta = next(item for item in result["items"] if item["name"] == "Whole wheat atta")
    assert atta["quantity"] == 630  # 30 g x 3 servings x 7 days
    assert result["estimated_total_cost_inr"] > 0


def test_nutrition_api_endpoints() -> None:
    foods = client.get("/api/v1/nutrition/foods", params={"query": "dal", "dietary_preference": "vegan"})
    assert foods.status_code == 200 and foods.json()["count"] >= 2

    plan = client.post("/api/v1/nutrition/meal-plan", json={
        "calorie_target_kcal": 2100, "protein_target_g": 135,
        "dietary_preference": "vegetarian", "food_allergies": ["peanut"],
        "food_budget_inr_per_day": 320, "goal": "gain_muscle", "seed": 4,
    })
    assert plan.status_code == 200
    assert abs(plan.json()["totals"]["calories_kcal"] / 2100 - 1) <= 0.08

    subs = client.post("/api/v1/nutrition/substitutions", json={
        "food_id": "grilled_chicken_breast", "meal_type": "lunch",
        "dietary_preference": "vegetarian",
    })
    assert subs.status_code == 200 and subs.json()["alternatives"]

    grocery = client.post("/api/v1/nutrition/grocery-list", json={
        "meals": plan.json()["meals"], "days": 7,
    })
    assert grocery.status_code == 200 and grocery.json()["items"]


def test_nutrition_api_rejects_invalid_inputs() -> None:
    assert client.post("/api/v1/nutrition/meal-plan", json={
        "calorie_target_kcal": 100, "protein_target_g": 100,
    }).status_code == 422
    assert client.post("/api/v1/nutrition/substitutions", json={
        "food_id": "not_a_food",
    }).status_code == 404
    assert client.post("/api/v1/nutrition/grocery-list", json={
        "meals": [{"items": [{"food_id": "unknown", "servings": 1}]}], "days": 7,
    }).status_code == 422
