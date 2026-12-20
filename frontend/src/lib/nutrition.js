import foodsData from '../../../shared/indian-foods.json' with { type: 'json' };

export const FOODS = foodsData.foods;
export const FOOD_SOURCE_NOTE = foodsData.source_note;
export const FOODS_BY_ID = Object.fromEntries(FOODS.map((food) => [food.id, food]));

const MEAL_SHARES = { breakfast: 0.25, lunch: 0.35, snack: 0.10, dinner: 0.30 };
const MEAL_SLOTS = {
  breakfast: [['protein', 0.42], ['mixed_or_carb', 0.38], ['produce_or_drink', 0.20]],
  lunch: [['carb', 0.38], ['protein', 0.38], ['produce', 0.16], ['fat', 0.08]],
  snack: [['protein', 0.55], ['produce_or_fat_or_carb', 0.45]],
  dinner: [['carb', 0.36], ['protein', 0.40], ['produce', 0.16], ['fat', 0.08]],
};
const SERVING_BOUNDS = {
  protein: [0.5, 3.5], carb: [0.5, 4], mixed: [0.5, 3],
  produce: [0.5, 3], fat: [0.25, 2], drink: [0.5, 2],
};
const ALLERGY_SYNONYMS = {
  dairy: 'milk', lactose: 'milk', milk: 'milk', egg: 'egg', eggs: 'egg',
  peanut: 'peanut', peanuts: 'peanut', soy: 'soy', soya: 'soy', wheat: 'wheat',
  gluten: 'gluten', fish: 'fish', shellfish: 'shellfish', prawn: 'shellfish',
  prawns: 'shellfish', shrimp: 'shellfish', 'tree nut': 'tree_nut',
  'tree nuts': 'tree_nut', nut: 'tree_nut', nuts: 'tree_nut', almond: 'tree_nut',
  walnut: 'tree_nut', cashew: 'tree_nut', sesame: 'sesame', mustard: 'mustard',
};

function hash32(text) {
  let value = 2166136261;
  for (const char of text) {
    value ^= char.codePointAt(0);
    value = Math.imul(value, 16777619) >>> 0;
  }
  return value;
}

export function normaliseAllergies(allergies = []) {
  const result = new Set();
  const list = Array.isArray(allergies) ? allergies : String(allergies || '').split(',');
  for (const raw of list) {
    const term = String(raw).toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!term) continue;
    result.add(ALLERGY_SYNONYMS[term] || term.replaceAll(' ', '_'));
    for (const [phrase, canonical] of Object.entries(ALLERGY_SYNONYMS)) {
      if (new RegExp(`\\b${phrase}\\b`).test(term)) result.add(canonical);
    }
  }
  return result;
}

function budgetMode(budget, affordableOnly = false) {
  if (affordableOnly || (budget !== null && budget !== undefined && budget !== '' && Number(budget) <= 250)) return 'affordable';
  if (budget !== null && budget !== undefined && budget !== '' && Number(budget) <= 450) return 'balanced';
  return 'flexible';
}

function budgetPenalty(food, mode) {
  const tier = { low: 0, medium: 1, high: 2 }[food.budget_tier];
  if (mode === 'affordable') return tier * 18 + food.estimated_cost_inr / 8;
  if (mode === 'balanced') return tier * 6 + food.estimated_cost_inr / 25;
  return tier * 1.5;
}

export function foodIsAllowed(food, dietaryPreference, allergies = []) {
  if (dietaryPreference && !food.dietary_tags.includes(dietaryPreference)) return false;
  const blocked = normaliseAllergies(allergies);
  if (food.allergens.some((allergen) => blocked.has(allergen))) return false;
  const searchable = `${food.id} ${food.name} ${food.category}`.toLowerCase().replaceAll('_', ' ');
  return ![...blocked].some((term) => searchable.includes(term.replaceAll('_', ' ')));
}

export function filterFoods({ query = '', category = '', dietaryPreference = '', allergies = [], budgetTier = '', mealType = '', maxCostInr = null } = {}) {
  const q = query.toLowerCase().trim();
  return FOODS.filter((food) => {
    if (q && !`${food.name} ${food.category} ${food.id}`.toLowerCase().includes(q)) return false;
    if (category && food.category !== category) return false;
    if (budgetTier && food.budget_tier !== budgetTier) return false;
    if (mealType && !food.meal_types.includes(mealType)) return false;
    if (maxCostInr !== null && maxCostInr !== '' && food.estimated_cost_inr > Number(maxCostInr)) return false;
    return foodIsAllowed(food, dietaryPreference, allergies);
  }).sort((a, b) => `${a.category}${a.name}`.localeCompare(`${b.category}${b.name}`));
}

function roleMatches(food, slot) {
  if (slot === 'mixed_or_carb') return ['mixed', 'carb'].includes(food.role);
  if (slot === 'produce_or_drink') return ['produce', 'drink'].includes(food.role);
  if (slot === 'produce_or_fat_or_carb') return ['produce', 'fat', 'carb', 'mixed'].includes(food.role);
  return food.role === slot;
}

const roundQuarter = (value) => Math.round(value * 4) / 4;
const round1 = (value) => Math.round(value * 10) / 10;

export function makePlanItem(food, servings) {
  const rounded = roundQuarter(servings);
  return {
    ...food,
    food_id: food.id,
    servings: rounded,
    quantity_grams: round1(food.serving_grams * rounded),
    calories_kcal: round1(food.calories_kcal * rounded),
    protein_g: round1(food.protein_g * rounded),
    carbohydrate_g: round1(food.carbohydrate_g * rounded),
    fat_g: round1(food.fat_g * rounded),
    fibre_g: round1(food.fibre_g * rounded),
    estimated_cost_inr: round1(food.estimated_cost_inr * rounded),
  };
}

export function totalsForItems(items) {
  const keys = ['calories_kcal', 'protein_g', 'carbohydrate_g', 'fat_g', 'fibre_g', 'estimated_cost_inr'];
  return Object.fromEntries(keys.map((key) => [key, round1(items.reduce((sum, item) => sum + Number(item[key] || 0), 0))]));
}

export function generateMealPlan({
  calorieTargetKcal, proteinTargetG, carbohydrateTargetG = null, fatTargetG = null,
  dietaryPreference = 'vegetarian', allergies = [], budgetInrPerDay = null,
  affordableOnly = false, goal = null, seed = 1,
}) {
  if (!(calorieTargetKcal > 0) || !(proteinTargetG > 0)) throw new Error('Calorie and protein targets must be positive.');
  const budget = budgetInrPerDay === '' ? null : budgetInrPerDay;
  const mode = budgetMode(budget, affordableOnly);
  const allowed = FOODS.filter((food) => foodIsAllowed(food, dietaryPreference, allergies));
  if (!allowed.length) throw new Error('No foods match the selected dietary preference and allergies.');
  const used = new Set();
  const flat = [];

  for (const [mealType, share] of Object.entries(MEAL_SHARES)) {
    for (const [slot, fraction] of MEAL_SLOTS[mealType]) {
      let candidates = allowed.filter((food) => food.meal_types.includes(mealType) && roleMatches(food, slot));
      if (!candidates.length) candidates = allowed.filter((food) => food.meal_types.includes(mealType));
      const score = (food) => {
        const jitter = (hash32(`${seed}:${mealType}:${slot}:${food.id}`) % 1000) / 1000;
        const proteinDensity = food.protein_g / Math.max(food.calories_kcal, 1) * 100;
        const proteinBonus = -proteinDensity * (slot === 'protein' ? 1.6 : 0.25);
        const repeatPenalty = used.has(food.id) ? 35 : 0;
        const goalBonus = goal === 'gain_muscle' && slot === 'protein' && proteinDensity > 8 ? -4 : 0;
        return budgetPenalty(food, mode) + proteinBonus + repeatPenalty + goalBonus + jitter * 7;
      };
      const food = [...candidates].sort((a, b) => score(a) - score(b) || a.id.localeCompare(b.id))[0];
      used.add(food.id);
      const [low, high] = SERVING_BOUNDS[food.role];
      const servings = Math.min(high, Math.max(low, roundQuarter(calorieTargetKcal * share * fraction / food.calories_kcal)));
      flat.push({ ...makePlanItem(food, servings), meal_type: mealType });
    }
  }

  const objective = (items) => {
    const totals = totalsForItems(items);
    const calorieError = (totals.calories_kcal - calorieTargetKcal) / calorieTargetKcal * 100;
    const proteinError = (totals.protein_g - proteinTargetG) / proteinTargetG * 100;
    const proteinPenalty = proteinError ** 2 * (proteinError < 0 ? 2.2 : 0.7);
    let costPenalty = 0;
    if (budget) {
      const over = Math.max(0, totals.estimated_cost_inr - Number(budget)) / Number(budget) * 100;
      costPenalty = over ** 2 * (mode === 'affordable' ? 1.5 : 0.5);
    }
    const portionPenalty = items.reduce((sum, item) => sum + 0.35 * (item.servings - 1) ** 2 + 3 * Math.max(0, item.servings - 2) ** 2, 0);
    return calorieError ** 2 * 1.8 + proteinPenalty + costPenalty + portionPenalty;
  };

  for (let iteration = 0; iteration < 400; iteration += 1) {
    const current = objective(flat);
    let best = null;
    flat.forEach((item, index) => {
      const [low, high] = SERVING_BOUNDS[item.role];
      for (const delta of [-0.25, 0.25]) {
        const servings = roundQuarter(item.servings + delta);
        if (servings < low || servings > high) continue;
        const replacement = { ...makePlanItem(FOODS_BY_ID[item.food_id], servings), meal_type: item.meal_type };
        const trial = [...flat];
        trial[index] = replacement;
        const value = objective(trial);
        if (!best || value < best.value) best = { value, index, replacement };
      }
    });
    if (!best || best.value >= current - 1e-9) break;
    flat[best.index] = best.replacement;
  }

  const meals = Object.keys(MEAL_SHARES).map((mealType) => {
    const items = flat.filter((item) => item.meal_type === mealType);
    return { meal_type: mealType, items, totals: totalsForItems(items) };
  });
  const totals = totalsForItems(flat);
  const warnings = [
    'Nutrition and cost values are rounded estimates; recipes and portions vary.',
    'Check ingredient labels and recipes yourself, especially for allergies.',
  ];
  if (budget && totals.estimated_cost_inr > Number(budget)) {
    warnings.push('Estimated plan cost is above the stated daily food budget; use substitutions or affordable mode.');
  }
  return {
    seed, budget_mode: mode,
    targets: { calories_kcal: calorieTargetKcal, protein_g: proteinTargetG, carbohydrate_g: carbohydrateTargetG, fat_g: fatTargetG },
    meals, totals,
    tolerance: { calories_percent: 8, protein_min_percent_of_target: 90 },
    warnings, source_note: FOOD_SOURCE_NOTE,
  };
}

export function findSubstitutions({
  foodId, servings = 1, mealType = null, dietaryPreference = 'vegetarian', allergies = [],
  budgetInrPerDay = null, affordableOnly = false, limit = 5,
}) {
  const original = FOODS_BY_ID[foodId];
  if (!original) throw new Error(`Unknown food: ${foodId}`);
  const mode = budgetMode(budgetInrPerDay, affordableOnly);
  const targetCalories = original.calories_kcal * servings;
  const targetProtein = original.protein_g * servings;
  return FOODS.filter((food) => food.id !== foodId
    && foodIsAllowed(food, dietaryPreference, allergies)
    && (!mealType || food.meal_types.includes(mealType)))
    .map((food) => {
      const [low, high] = SERVING_BOUNDS[food.role];
      const suggested = Math.min(high, Math.max(low, roundQuarter(targetCalories / food.calories_kcal)));
      const item = makePlanItem(food, suggested);
      const calorieError = Math.abs(item.calories_kcal - targetCalories) / Math.max(targetCalories, 1) * 100;
      const proteinError = Math.abs(item.protein_g - targetProtein) / Math.max(targetProtein, 1) * 100;
      const score = calorieError * 1.4 + proteinError
        + (food.role === original.role ? 0 : 18)
        + (food.category === original.category ? 0 : 6)
        + budgetPenalty(food, mode) * 0.35;
      return { ...item, similarity_score: Math.round(score * 100) / 100 };
    })
    .sort((a, b) => a.similarity_score - b.similarity_score || a.name.localeCompare(b.name))
    .slice(0, limit);
}

export function buildGroceryList(plan, days = 7) {
  if (days < 1 || days > 31) throw new Error('days must be between 1 and 31');
  const grouped = new Map();
  for (const meal of plan?.meals || []) {
    for (const item of meal.items || []) {
      const food = FOODS_BY_ID[item.food_id || item.id];
      if (!food) continue;
      const entry = grouped.get(food.grocery_name) || {
        name: food.grocery_name, unit: food.grocery_unit, quantity: 0, estimated_cost_inr: 0, foods: [],
      };
      entry.quantity += food.serving_grams * Number(item.servings || 1) * days;
      entry.estimated_cost_inr += food.estimated_cost_inr * Number(item.servings || 1) * days;
      if (!entry.foods.includes(food.name)) entry.foods.push(food.name);
      grouped.set(food.grocery_name, entry);
    }
  }
  const items = [...grouped.values()].map((entry) => ({
    ...entry,
    quantity: Math.ceil(entry.quantity / 10) * 10,
    estimated_cost_inr: round1(entry.estimated_cost_inr),
  })).sort((a, b) => a.name.localeCompare(b.name));
  return {
    days, items,
    estimated_total_cost_inr: round1(items.reduce((sum, item) => sum + item.estimated_cost_inr, 0)),
    note: 'Quantities aggregate the selected day plan across the requested days and are rounded up to the nearest 10 g/ml. Costs are estimates.',
  };
}

export function summariseFoodLog(entries) {
  return totalsForItems(entries.map((entry) => {
    const food = FOODS_BY_ID[entry.food_id];
    return food ? makePlanItem(food, Number(entry.servings || 1)) : entry;
  }));
}
