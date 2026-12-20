import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FOODS, buildGroceryList, filterFoods, findSubstitutions, generateMealPlan, summariseFoodLog,
} from './nutrition.js';

test('shared Indian food database is complete enough', () => {
  assert.ok(FOODS.length >= 50);
  for (const id of ['whole_wheat_roti', 'cooked_white_rice', 'dal_tadka', 'paneer_bhurji',
    'boiled_egg', 'grilled_chicken_breast', 'grilled_fish', 'soy_chunks_curry', 'chana_curry',
    'vegetable_poha', 'idli', 'plain_dosa', 'oats', 'banana', 'mixed_vegetable_sabzi',
    'almonds', 'whole_milk', 'curd']) {
    assert.ok(FOODS.some((food) => food.id === id), id);
  }
});

test('filters respect vegan, allergy, budget and meal constraints', () => {
  const foods = filterFoods({
    dietaryPreference: 'vegan', allergies: ['peanut', 'soy'], budgetTier: 'low', mealType: 'lunch',
  });
  assert.ok(foods.length > 0);
  assert.ok(foods.every((food) => food.dietary_tags.includes('vegan')));
  assert.ok(foods.every((food) => !food.allergens.includes('peanut') && !food.allergens.includes('soy')));
});

test('meal plan lands within stated calorie and protein tolerance', () => {
  for (const seed of [1, 2, 3]) {
    const plan = generateMealPlan({
      calorieTargetKcal: 2200, proteinTargetG: 140, dietaryPreference: 'vegan',
      allergies: ['peanut', 'soy'], budgetInrPerDay: 300, goal: 'gain_muscle', seed,
    });
    assert.ok(Math.abs(plan.totals.calories_kcal / 2200 - 1) <= 0.08);
    assert.ok(plan.totals.protein_g >= 126);
    assert.deepEqual(plan.meals.map((meal) => meal.meal_type), ['breakfast', 'lunch', 'snack', 'dinner']);
  }
});

test('substitutions, grocery aggregation and log summary work', () => {
  const alternatives = findSubstitutions({
    foodId: 'paneer_bhurji', mealType: 'lunch', dietaryPreference: 'vegan', allergies: ['soy'],
  });
  assert.ok(alternatives.length > 0);
  assert.ok(alternatives.every((item) => item.dietary_tags.includes('vegan')));

  const grocery = buildGroceryList({ meals: [{ items: [
    { food_id: 'whole_wheat_roti', servings: 2 },
    { food_id: 'whole_wheat_roti', servings: 1 },
  ] }] }, 7);
  assert.equal(grocery.items[0].quantity, 630);

  const log = summariseFoodLog([
    { food_id: 'boiled_egg', servings: 2 },
    { food_id: 'whole_wheat_roti', servings: 1 },
  ]);
  assert.equal(log.calories_kcal, 249);
  assert.equal(log.protein_g, 15);
});
