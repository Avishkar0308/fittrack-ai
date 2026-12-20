import { useEffect, useMemo, useState } from 'react';
import {
  Apple, ClipboardCopy, Download, Plus, RefreshCw, Salad, Search,
  ShoppingBasket, Trash2, TriangleAlert,
} from 'lucide-react';
import { calculateFitnessTargets } from '../lib/calculations.js';
import {
  FOODS, FOOD_SOURCE_NOTE, buildGroceryList, filterFoods, findSubstitutions,
  generateMealPlan, makePlanItem, summariseFoodLog, totalsForItems,
} from '../lib/nutrition.js';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';
import { MEAL_IMAGES, foodImage } from '../lib/images.js';

const MEALS = ['breakfast', 'lunch', 'snack', 'dinner'];
const label = (value) => (!value ? 'Not set' : String(value).replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase()));
const readJson = (key, fallback) => {
  try { const value = localStorage.getItem(key); return value ? JSON.parse(value) : fallback; }
  catch { return fallback; }
};
const todayKey = () => new Date().toLocaleDateString('en-CA');
const allergiesFromProfile = (profile) => (Array.isArray(profile?.food_allergies)
  ? profile.food_allergies
  : String(profile?.food_allergies || '').split(',').map((item) => item.trim()).filter(Boolean));

export default function NutritionPanel({ profile, mode, user, onCompleteAssessment }) {
  const targets = useMemo(() => calculateFitnessTargets(profile || {}), [profile]);
  const allergies = useMemo(() => allergiesFromProfile(profile), [profile]);
  const budget = profile?.food_budget_inr_per_day ? Number(profile.food_budget_inr_per_day) : null;
  const signature = targets.status !== 'missing_data'
    ? [targets.calorie_target_kcal_per_day, targets.protein_g_per_day, profile?.dietary_preference,
      allergies.join('|'), budget, profile?.goal].join(':')
    : 'missing';
  const planKey = `fittrack-nutrition-plan-v1:${user?.id || 'demo'}`;
  const logKey = `fittrack-food-log-v1:${user?.id || 'demo'}`;
  const [seed, setSeed] = useState(() => readJson(planKey, {}).seed || 1);
  const [plan, setPlan] = useState(() => {
    const saved = readJson(planKey, null);
    return saved?.signature === signature ? saved.plan : null;
  });
  const [planError, setPlanError] = useState('');
  const [swap, setSwap] = useState(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [budgetTier, setBudgetTier] = useState('');
  const [mealFilter, setMealFilter] = useState('');
  const [logMeal, setLogMeal] = useState('breakfast');
  const [logServings, setLogServings] = useState('1');
  const [logDate, setLogDate] = useState(todayKey());
  const [logs, setLogs] = useState(() => readJson(logKey, []));
  const [groceryDays, setGroceryDays] = useState(7);
  const [syncNote, setSyncNote] = useState('');
  const [copyNote, setCopyNote] = useState('');
  const categories = useMemo(() => [...new Set(FOODS.map((food) => food.category))].sort(), []);
  const searchResults = useMemo(() => filterFoods({
    query, category, dietaryPreference: profile?.dietary_preference, allergies,
    budgetTier, mealType: mealFilter,
  }).slice(0, 24), [query, category, profile?.dietary_preference, allergies, budgetTier, mealFilter]);
  const dayLogs = logs.filter((entry) => entry.logged_date === logDate);
  const logTotals = summariseFoodLog(dayLogs);
  const grocery = useMemo(() => (plan ? buildGroceryList(plan, groceryDays) : null), [plan, groceryDays]);

  function createPlan(nextSeed) {
    if (targets.status === 'missing_data') return null;
    try {
      const nextPlan = generateMealPlan({
        calorieTargetKcal: targets.calorie_target_kcal_per_day,
        proteinTargetG: targets.protein_g_per_day,
        carbohydrateTargetG: targets.carbohydrate_g_per_day,
        fatTargetG: targets.fat_g_per_day,
        dietaryPreference: profile.dietary_preference,
        allergies, budgetInrPerDay: budget, goal: profile.goal, seed: nextSeed,
      });
      setPlan(nextPlan); setSeed(nextSeed); setSwap(null); setPlanError('');
      localStorage.setItem(planKey, JSON.stringify({ seed: nextSeed, signature, plan: nextPlan }));
      return nextPlan;
    } catch (error) {
      setPlanError(error.message || 'Could not generate a meal plan.');
      return null;
    }
  }

  useEffect(() => {
    if (targets.status !== 'missing_data' && (!plan || readJson(planKey, {}).signature !== signature)) createPlan(seed);
    // Regenerate only when personalisation inputs change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);
  useEffect(() => { localStorage.setItem(logKey, JSON.stringify(logs)); }, [logKey, logs]);
  useEffect(() => {
    let cancelled = false;
    async function loadRemoteLogs() {
      if (!isSupabaseConfigured || !user?.id) return;
      const { data, error } = await supabase.from('meal_logs')
        .select('id, custom_food_name, meal_type, servings, calories_kcal, protein_g, carbohydrates_g, fat_g, logged_at')
        .eq('user_id', user.id).gte('logged_at', `${logDate}T00:00:00`).lte('logged_at', `${logDate}T23:59:59`)
        .order('logged_at', { ascending: true });
      if (cancelled) return;
      if (error) {
        setSyncNote('Food log is saved on this device; cloud sync could not load right now.');
        return;
      }
      const remote = (data || []).map((row) => {
        const food = FOODS.find((item) => item.name === row.custom_food_name);
        return {
          id: row.id, remote_id: row.id, food_id: food?.id || null, name: row.custom_food_name,
          meal_type: row.meal_type, servings: Number(row.servings), logged_date: logDate,
          calories_kcal: Number(row.calories_kcal || 0), protein_g: Number(row.protein_g || 0),
          carbohydrate_g: Number(row.carbohydrates_g || 0), fat_g: Number(row.fat_g || 0),
          fibre_g: 0, estimated_cost_inr: 0,
        };
      });
      setLogs((current) => [...current.filter((entry) => entry.logged_date !== logDate), ...remote]);
      setSyncNote('Food log saved to your account.');
    }
    loadRemoteLogs();
    return () => { cancelled = true; };
  }, [logDate, user?.id]);

  if (targets.status === 'missing_data') {
    return (
      <article className="card nutrition-card">
        <div className="card-heading"><Salad aria-hidden="true" /><div>
          <h2>Nutrition needs your targets first</h2>
          <p>Complete the assessment so FitTrack can calculate calories and protein before generating meals. Missing values are not guessed.</p>
        </div></div>
        <button className="primary-button compact" type="button" onClick={onCompleteAssessment}>Complete assessment</button>
      </article>
    );
  }

  function openSwap(mealType, index, item) {
    try {
      setSwap({
        mealType, index,
        alternatives: findSubstitutions({
          foodId: item.food_id, servings: item.servings, mealType,
          dietaryPreference: profile.dietary_preference, allergies, budgetInrPerDay: budget, limit: 5,
        }),
      });
      setPlanError('');
    } catch (error) { setPlanError(error.message || 'Could not find substitutions.'); }
  }

  function applySwap(alternative) {
    if (!swap || !plan) return;
    const meals = plan.meals.map((meal) => {
      if (meal.meal_type !== swap.mealType) return meal;
      const items = meal.items.map((item, index) => (index === swap.index
        ? { ...alternative, meal_type: swap.mealType } : item));
      return { ...meal, items, totals: totalsForItems(items) };
    });
    const nextPlan = { ...plan, meals, totals: totalsForItems(meals.flatMap((meal) => meal.items)) };
    setPlan(nextPlan); setSwap(null);
    localStorage.setItem(planKey, JSON.stringify({ seed, signature, plan: nextPlan }));
  }

  async function addLog(food) {
    const servings = Math.min(20, Math.max(0.25, Number(logServings) || 1));
    const item = makePlanItem(food, servings);
    const entry = {
      id: crypto.randomUUID(), food_id: food.id, name: food.name, meal_type: logMeal,
      servings, logged_date: logDate, calories_kcal: item.calories_kcal,
      protein_g: item.protein_g, carbohydrate_g: item.carbohydrate_g, fat_g: item.fat_g,
      fibre_g: item.fibre_g, estimated_cost_inr: item.estimated_cost_inr,
    };
    setLogs((current) => [...current, entry]);
    if (isSupabaseConfigured && user?.id) {
      const { data, error } = await supabase.from('meal_logs').insert({
        user_id: user.id, custom_food_name: food.name, meal_type: logMeal, servings,
        calories_kcal: item.calories_kcal, protein_g: item.protein_g,
        carbohydrates_g: item.carbohydrate_g, fat_g: item.fat_g, logged_at: `${logDate}T12:00:00`,
      }).select('id').single();
      if (error) setSyncNote('Saved on this device; cloud sync did not complete.');
      else {
        setLogs((current) => current.map((row) => (row.id === entry.id ? { ...row, id: data.id, remote_id: data.id } : row)));
        setSyncNote('Food log saved to your account.');
      }
    }
  }

  async function removeLog(entry) {
    setLogs((current) => current.filter((row) => row.id !== entry.id));
    if (isSupabaseConfigured && entry.remote_id) {
      const { error } = await supabase.from('meal_logs').delete().eq('id', entry.remote_id);
      if (error) setSyncNote('Removed on this device; cloud sync did not complete.');
    }
  }

  const groceryText = () => (!grocery ? '' : [
    `FitTrack AI grocery list (${grocery.days} days)`,
    ...grocery.items.map((item) => `- ${item.name}: ${item.quantity} ${item.unit} (est. ₹${item.estimated_cost_inr})`),
    `Estimated total: ₹${grocery.estimated_total_cost_inr}`, grocery.note,
  ].join('\n'));

  async function copyGrocery() {
    try { await navigator.clipboard.writeText(groceryText()); setCopyNote('Grocery list copied.'); }
    catch { setCopyNote('Copy was blocked by the browser; use Download instead.'); }
  }

  function downloadGrocery() {
    const url = URL.createObjectURL(new Blob([groceryText()], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url; link.download = 'fittrack-grocery-list.txt'; link.click();
    URL.revokeObjectURL(url);
  }

  const progress = [
    ['Calories', logTotals.calories_kcal, targets.calorie_target_kcal_per_day, 'kcal'],
    ['Protein', logTotals.protein_g, targets.protein_g_per_day, 'g'],
    ['Carbohydrate', logTotals.carbohydrate_g, targets.carbohydrate_g_per_day, 'g'],
    ['Fat', logTotals.fat_g, targets.fat_g_per_day, 'g'],
  ];

  return (
    <section className="nutrition-stack" aria-labelledby="nutrition-heading">
      <div className="section-heading">
        <div>
          <p className="eyebrow"><Salad aria-hidden="true" /> Nutrition</p>
          <h1 id="nutrition-heading">Indian meal planner</h1>
          <p>Personalised for {label(profile.dietary_preference)}
            {allergies.length ? `, avoiding ${allergies.join(', ')}` : ''}
            {budget ? `, with a ₹${budget}/day budget` : ''}. Values are estimates.</p>
        </div>
        <button className="primary-button compact" type="button" onClick={() => createPlan(seed + 1)}>
          <RefreshCw aria-hidden="true" /> Regenerate plan
        </button>
      </div>
      {planError ? <div className="alert error" role="alert">{planError}</div> : null}

      <article className="card nutrition-summary">
        <div><span>Daily target</span>
          <strong>{targets.calorie_target_kcal_per_day.toLocaleString('en-IN')} kcal</strong>
          <small>{targets.protein_g_per_day} g protein · {targets.carbohydrate_g_per_day} g carbs · {targets.fat_g_per_day} g fat</small>
        </div>
        {plan ? <div><span>Generated plan</span>
          <strong>{Math.round(plan.totals.calories_kcal).toLocaleString('en-IN')} kcal</strong>
          <small>{Math.round(plan.totals.protein_g)} g protein · est. ₹{Math.round(plan.totals.estimated_cost_inr)}
            {mode === 'advanced' ? ` · ${plan.budget_mode} budget mode · seed ${seed}` : ''}</small>
        </div> : <p className="muted">Generating your plan…</p>}
      </article>

      {plan ? (
        <div className="meal-grid">
          {plan.meals.map((meal) => (
            <article className="card meal-card" key={meal.meal_type}>
              <img className="meal-photo" src={(MEAL_IMAGES[meal.meal_type] || MEAL_IMAGES.lunch).src}
                alt={(MEAL_IMAGES[meal.meal_type] || MEAL_IMAGES.lunch).alt} loading="lazy" />
              <div className="meal-card-heading"><h2>{label(meal.meal_type)}</h2>
                <strong>{Math.round(meal.totals.calories_kcal)} kcal</strong></div>
              <p className="muted">{Math.round(meal.totals.protein_g)} g protein
                {mode === 'advanced' ? ` · ${Math.round(meal.totals.carbohydrate_g)} g carbs · ${Math.round(meal.totals.fat_g)} g fat · est. ₹${Math.round(meal.totals.estimated_cost_inr)}` : ''}</p>
              <ul className="food-list">
                {meal.items.map((item, index) => (
                  <li key={`${meal.meal_type}-${item.food_id}-${index}`}>
                    <div><strong>{item.name}</strong>
                      <span>{item.servings} × {item.serving_description} ({item.quantity_grams} g)</span>
                      <small>{Math.round(item.calories_kcal)} kcal · {Math.round(item.protein_g)} g protein
                        {mode === 'advanced' ? ` · ${item.budget_tier} budget · est. ₹${Math.round(item.estimated_cost_inr)}${item.allergens.length ? ` · allergens: ${item.allergens.join(', ')}` : ''}` : ''}</small>
                    </div>
                    <button className="secondary-button small" type="button" onClick={() => openSwap(meal.meal_type, index, item)}>Swap</button>
                  </li>
                ))}
              </ul>
              {swap?.mealType === meal.meal_type ? (
                <div className="swap-box" aria-label={`Substitutions for ${label(meal.meal_type)}`}>
                  <h3>Similar alternatives</h3>
                  {swap.alternatives.length ? swap.alternatives.map((alternative) => (
                    <button key={alternative.food_id} type="button" onClick={() => applySwap(alternative)}>
                      <span>{alternative.name} — {alternative.servings} serving(s)</span>
                      <small>{Math.round(alternative.calories_kcal)} kcal · {Math.round(alternative.protein_g)} g protein</small>
                    </button>
                  )) : <p className="muted">No alternatives match your diet, allergies and meal.</p>}
                  <button className="text-button" type="button" onClick={() => setSwap(null)}>Cancel swap</button>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      ) : null}

      <article className="card nutrition-card">
        <div className="card-heading"><Apple aria-hidden="true" /><div>
          <h2>Daily food log</h2>
          <p>Search the Indian food database, choose a meal and servings, then add what you ate.</p>
        </div></div>
        <div className="nutrition-controls">
          <label>Date<input type="date" value={logDate} onChange={(e) => setLogDate(e.target.value)} /></label>
          <label>Meal<select value={logMeal} onChange={(e) => setLogMeal(e.target.value)}>
            {MEALS.map((meal) => <option key={meal} value={meal}>{label(meal)}</option>)}</select></label>
          <label>Servings<input type="number" min="0.25" max="20" step="0.25" value={logServings} onChange={(e) => setLogServings(e.target.value)} /></label>
          <label className="search-field"><Search aria-hidden="true" /> Search foods
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Dal, paneer, idli…" /></label>
          <label>Category<select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {categories.map((item) => <option key={item} value={item}>{label(item)}</option>)}</select></label>
          <label>Budget<select value={budgetTier} onChange={(e) => setBudgetTier(e.target.value)}>
            <option value="">Any budget</option><option value="low">Low</option>
            <option value="medium">Medium</option><option value="high">High</option></select></label>
          <label>Meal suitability<select value={mealFilter} onChange={(e) => setMealFilter(e.target.value)}>
            <option value="">Any meal</option>
            {MEALS.map((meal) => <option key={meal} value={meal}>{label(meal)}</option>)}</select></label>
        </div>

        <div className="food-results" aria-live="polite">
          {searchResults.length ? searchResults.map((food) => (
            <div className="food-result" key={food.id}>
              <img className="food-thumb" src={foodImage(food).src} alt="" loading="lazy" />
              <div><strong>{food.name}</strong>
                <span>{food.serving_description} · {food.calories_kcal} kcal · {food.protein_g} g protein</span>
                {mode === 'advanced' ? <small>{food.carbohydrate_g} g carbs · {food.fat_g} g fat · {food.budget_tier} budget · est. ₹{food.estimated_cost_inr}
                  {food.allergens.length ? ` · allergens: ${food.allergens.join(', ')}` : ''}</small> : null}
              </div>
              <button className="secondary-button small" type="button" onClick={() => addLog(food)}>
                <Plus aria-hidden="true" /> Add</button>
            </div>
          )) : <p className="muted">No foods match those filters and your diet/allergy settings.</p>}
        </div>

        <div className="log-progress">
          {progress.map(([name, value, target, unit]) => (
            <div className="macro-row" key={name}><span>{name}</span>
              <div className="progress" aria-hidden="true">
                <span style={{ width: `${Math.min(100, target ? value / target * 100 : 0)}%` }} /></div>
              <strong>{Math.round(value)} / {target} {unit}</strong>
            </div>
          ))}
        </div>

        {dayLogs.length ? (
          <ul className="food-list log-list">
            {dayLogs.map((entry) => (
              <li key={entry.id}>
                <div><strong>{entry.name || 'Logged food'}</strong>
                  <span>{label(entry.meal_type)} · {entry.servings} serving(s)</span>
                  <small>{Math.round(entry.calories_kcal || 0)} kcal · {Math.round(entry.protein_g || 0)} g protein</small></div>
                <button className="icon-button" type="button" onClick={() => removeLog(entry)}
                  aria-label={`Remove ${entry.name || 'food'} from log`}><Trash2 aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
        ) : <p className="muted">Nothing logged for this date yet.</p>}
        {syncNote ? <p className="muted">{syncNote}</p> : null}
        {!isSupabaseConfigured ? <p className="muted">Your plan choices and food logs are saved on this device.</p> : null}
      </article>

      {grocery ? (
        <article className="card nutrition-card">
          <div className="card-heading"><ShoppingBasket aria-hidden="true" /><div>
            <h2>Grocery list</h2>
            <p>Aggregated from the current day plan. Estimated total ₹{Math.round(grocery.estimated_total_cost_inr)}.</p>
          </div></div>
          <div className="grocery-actions">
            <label>Days<select value={groceryDays} onChange={(e) => setGroceryDays(Number(e.target.value))}>
              {[1, 3, 7, 14].map((days) => <option key={days} value={days}>{days} day{days > 1 ? 's' : ''}</option>)}
            </select></label>
            <button className="secondary-button" type="button" onClick={copyGrocery}><ClipboardCopy aria-hidden="true" /> Copy</button>
            <button className="secondary-button" type="button" onClick={downloadGrocery}><Download aria-hidden="true" /> Download</button>
          </div>
          {copyNote ? <p className="muted" role="status">{copyNote}</p> : null}
          <ul className="grocery-list">
            {grocery.items.map((item) => (
              <li key={item.name}><span>{item.name}</span><strong>{item.quantity} {item.unit}</strong>
                {mode === 'advanced' ? <small>est. ₹{Math.round(item.estimated_cost_inr)} · for {item.foods.join(', ')}</small> : null}
              </li>
            ))}
          </ul>
          <p className="muted">{grocery.note}</p>
        </article>
      ) : null}

      <div className="target-warnings" role="note">
        <h3><TriangleAlert aria-hidden="true" /> Nutrition safety note</h3>
        <p>This is an educational starting plan, not a medical diet prescription. {FOOD_SOURCE_NOTE}
          {' '}If you have allergies, a medical condition, are pregnant/breastfeeding, or take medication,
          verify ingredients and seek qualified professional guidance.</p>
        {plan?.warnings?.map((warning) => <p key={warning}>{warning}</p>)}
      </div>
    </section>
  );
}
