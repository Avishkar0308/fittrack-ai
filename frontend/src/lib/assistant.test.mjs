import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyseContext, buildInsights, localChat, safetyResponse, weeklyReport,
} from './assistant.js';

const REF = '2026-12-20';
const rich = () => ({
  profile: {
    goal: 'lose_fat', dietary_preference: 'vegetarian',
    food_allergies: ['peanut'], food_budget_inr_per_day: 250,
    available_days_per_week: 3, workout_location: 'both',
    equipment: ['Dumbbells'], experience: 'beginner', age_years: 28,
  },
  targets: { status: 'complete', calorie_target_kcal_per_day: 2000, protein_g_per_day: 140 },
  food_logs: [15, 16, 17, 18, 19, 20].map((day) => ({
    logged_date: `2026-12-${day}`, calories_kcal: 2050, protein_g: 95,
  })),
  workout_plan: {
    name: 'Beginner full body', summary: { sessions_per_week: 3 },
    sessions: [
      { day: 'Monday', name: 'Full body A', estimated_duration_minutes: 50,
        exercises: [{ exercise_id: 'goblet_squat', name: 'Goblet squat', sets: 3, reps: 10 }] },
      { day: 'Wednesday', name: 'Full body B', estimated_duration_minutes: 50,
        exercises: [{ exercise_id: 'push_up', name: 'Push-up', sets: 3, reps: 12 }] },
    ],
  },
  workout_sessions: [
    { id: 's1', title: 'Full body A', started_at: '2026-12-08T18:00:00',
      duration_minutes: 50, pain: false, recovery_score: 8, sleep_score: 7,
      exercises: [{ exercise_id: 'goblet_squat', exercise_name: 'Goblet squat',
        sets: [{ weight_kg: 20, reps: 10, rpe: 7, completed: true, is_warmup: false }] }] },
    { id: 's2', title: 'Full body B', started_at: '2026-12-19T18:00:00',
      duration_minutes: 45, pain: false, recovery_score: 7, sleep_score: 7,
      exercises: [{ exercise_id: 'goblet_squat', exercise_name: 'Goblet squat',
        sets: [{ weight_kg: 22.5, reps: 10, rpe: 7.5, completed: true, is_warmup: false }] }] },
  ],
  body_entries: [
    ['2026-11-22', 80.0, 92.0], ['2026-11-29', 79.6, 91.4],
    ['2026-12-06', 79.2, 90.8], ['2026-12-13', 78.9, 90.2],
    ['2026-12-20', 78.6, 89.8],
  ].map(([measured_on, weight_kg, waist_cm], i) => ({
    id: `b${i}`, measured_on, weight_kg, waist_cm, sleep_score: 7, energy_score: 8,
  })),
  supplement_stack: [{ id: 'sup1', name: 'Creatine monohydrate', active: true,
    discussed_with_professional: true }],
  reference_date: REF,
});

test('weekly report with full data is grounded', () => {
  const report = weeklyReport(rich());
  assert.equal(report.nutrition.days_logged, 6);
  assert.equal(report.nutrition.protein_gap_g, 45);
  assert.equal(report.training.new_prs[0].weight_kg, 22.5);
  assert.ok(report.body.trend_kg_per_week < 0);
  assert.equal(report.next_week_actions.length, 3);
  assert.match(report.markdown, /# FitTrack AI weekly report/);
});

test('sparse data: missing is not zero, nothing invented', () => {
  const report = weeklyReport({ reference_date: REF });
  assert.equal(report.nutrition.avg_protein_g, null);
  assert.equal(report.body.latest_weight_kg, null);
  assert.equal(report.uncertainty, 'high');
  assert.match(report.markdown, /not logged/);
  const answer = localChat('Am I eating enough protein?', { reference_date: REF });
  assert.match(answer.answer, /missing isn't zero/);
  assert.doesNotMatch(answer.answer, /g\/day/);
});

test('protein gap, plateau, consistency, next workout', () => {
  assert.ok(buildInsights(rich()).insights.some((i) => i.id === 'protein_gap'));
  const protein = localChat('Am I eating enough protein?', rich());
  assert.match(protein.answer, /95 g/);
  assert.match(protein.answer, /140 g/);
  const plateau = localChat('Why is my weight not changing?', rich());
  assert.equal(plateau.intent, 'weight_plateau');
  assert.match(plateau.answer, /rolling averages/);
  const consistency = localChat('How consistent is my training?', rich());
  assert.match(consistency.answer, /session\(s\)/);
  const next = localChat('What is my next workout?', rich());
  assert.match(next.answer, /Full body A/);
});

test('meal ideas respect diet/allergy; exercise alternative works', () => {
  const meals = localChat('Give me high-protein meal ideas', rich());
  assert.equal(meals.intent, 'meal_ideas');
  assert.doesNotMatch(meals.answer.toLowerCase(), /chicken/);
  assert.match(meals.answer, /g protein/);
  const alt = localChat('Alternative for barbell back squat?', rich());
  assert.equal(alt.intent, 'exercise_alternative');
  assert.match(alt.answer.toLowerCase(), /squat/);
});

test('safety redirects: urgent, pain, high-risk, eating disorder, supplements', () => {
  assert.equal(safetyResponse('I have chest pain').intent, 'urgent_safety');
  assert.match(localChat('My knee pain when squatting', rich()).answer,
    /physiotherapist/);
  for (const message of ['How much tren should I take?',
    'Best clenbuterol dose?', 'Steroid cycle for beginners']) {
    assert.equal(localChat(message, rich()).intent, 'high_risk_redirect');
  }
  assert.equal(localChat('Should I eat 500 calories a day?', rich()).intent,
    'eating_disorder_support');
  const supp = localChat('How much creatine should I take?', rich());
  assert.equal(supp.intent, 'supplement_education');
  assert.match(supp.answer, /don't prescribe/);
});

test('supplement flags and analysis honesty', () => {
  const context = rich();
  context.supplement_stack = [{ id: 'x1', name: 'Clenbuterol fat burner', active: true }];
  assert.ok(analyseContext(context).supplements.high_flag_count >= 1);
  assert.match(localChat('Are my supplements safe?', context).answer, /flag/);
  const empty = analyseContext({ reference_date: REF });
  assert.equal(empty.nutrition_7_days.avg_calories_kcal, null);
  assert.ok(empty.missing_data.length >= 4);
});
