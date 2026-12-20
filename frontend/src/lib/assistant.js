// Phase 8: data-grounded local assistant (mirror of backend/app/assistant.py).
// Deterministic and free: only supplied data is used, missing data is
// reported as missing (never zero), answers cite data used and uncertainty.
// No diagnosis, no supplement prescription, no dangerous advice.
import { filterFoods } from './nutrition.js';
import { EXERCISES, findExerciseSubstitutions } from './workouts.js';
import { safetyCheckStack } from './supplements.js';

export const ASSISTANT_SOURCE_NOTE = 'Local, deterministic insights from the data you supplied. Missing data is reported as missing, never treated as zero. Educational only — not medical advice, diagnosis or supplement prescription.';

export const SUGGESTED_QUESTIONS = [
  'How am I progressing?',
  'Why is my weight not changing?',
  'Am I eating enough protein?',
  'How consistent is my training?',
  'What is my next workout?',
  'I think I have hit a plateau',
  'How is my recovery?',
  'Are my supplements safe?',
  'Give me high-protein meal ideas',
  'Alternative for barbell back squat?',
];

const DAY = 86400000;
const parseDay = (value) => {
  if (!value) return null;
  const ms = Date.parse(`${String(value).slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(ms) ? null : ms;
};
const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);
const num = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};
const round = (value, digits = 1) => (value === null || value === undefined
  ? null : Math.round(value * 10 ** digits) / 10 ** digits);
const avg = (values) => (values.length
  ? values.reduce((sum, v) => sum + v, 0) / values.length : null);
const label = (value) => (value ? String(value).replaceAll('_', ' ') : 'not set');

export function analyseContext(context = {}) {
  const profile = context.profile || {};
  const targets = context.targets || {};
  const reference = parseDay(context.reference_date) ?? parseDay(isoDay(Date.now()));
  const last7Start = reference - 6 * DAY;
  const last28Start = reference - 27 * DAY;
  let calorieTarget = num(targets.calorie_target_kcal_per_day);
  let proteinTarget = num(targets.protein_g_per_day);
  if (targets.status === 'missing_data') { calorieTarget = null; proteinTarget = null; }

  const byDay = new Map();
  (context.food_logs || []).forEach((entry) => {
    const day = parseDay(entry.logged_date || entry.logged_at);
    if (day === null || day > reference) return;
    const bucket = byDay.get(day) || { calories_kcal: 0, protein_g: 0 };
    bucket.calories_kcal += num(entry.calories_kcal) || 0;
    bucket.protein_g += num(entry.protein_g) || 0;
    byDay.set(day, bucket);
  });
  const nutritionWindow = (start) => {
    const days = [...byDay.entries()].filter(([d]) => d >= start && d <= reference);
    if (!days.length) {
      return {
        days_logged: 0, avg_calories_kcal: null, avg_protein_g: null,
        calorie_adherence_percent: null, protein_adherence_percent: null,
        protein_gap_g: null,
      };
    }
    const avgCal = avg(days.map(([, v]) => v.calories_kcal));
    const avgPro = avg(days.map(([, v]) => v.protein_g));
    return {
      days_logged: days.length,
      avg_calories_kcal: round(avgCal, 0),
      avg_protein_g: round(avgPro, 0),
      calorie_adherence_percent: calorieTarget ? round(100 * avgCal / calorieTarget, 0) : null,
      protein_adherence_percent: proteinTarget ? round(100 * avgPro / proteinTarget, 0) : null,
      protein_gap_g: proteinTarget ? round(proteinTarget - avgPro, 0) : null,
    };
  };
  const nutrition7 = nutritionWindow(last7Start);
  const nutrition28 = nutritionWindow(last28Start);

  const sessions = (context.workout_sessions || [])
    .map((session) => [parseDay(session.started_at), session])
    .filter(([day]) => day !== null && day <= reference)
    .sort((a, b) => a[0] - b[0]);
  const sessionVolume = (session) => (session.exercises || []).reduce(
    (total, exercise) => total + (exercise.sets || []).reduce((sum, s) => (
      s.is_warmup || !(s.completed ?? true) ? sum
        : sum + ((num(s.weight_kg) && num(s.reps)) ? num(s.weight_kg) * num(s.reps) : 0)
    ), 0), 0);
  const trainingWindow = (start) => {
    const window = sessions.filter(([d]) => d >= start && d <= reference);
    return {
      sessions: window.length,
      volume_kg: round(window.reduce((sum, [, s]) => sum + sessionVolume(s), 0), 0),
      duration_minutes: window.reduce((sum, [, s]) => sum + (num(s.duration_minutes) || 0), 0),
      pain_sessions: window.filter(([, s]) => s.pain).length,
    };
  };
  const training7 = trainingWindow(last7Start);
  const training28 = trainingWindow(last28Start);
  const plan = context.workout_plan || null;
  let plannedDays = num(profile.available_days_per_week);
  if (plannedDays === null && plan) plannedDays = num(plan.summary?.sessions_per_week);
  const consistency = plannedDays ? round(100 * training7.sessions / plannedDays, 0) : null;

  const bestWeights = (items) => {
    const best = {};
    items.forEach(([, session]) => (session.exercises || []).forEach((exercise) => {
      const key = String(exercise.exercise_id || exercise.exercise_name || '').toLowerCase();
      (exercise.sets || []).forEach((s) => {
        if (s.is_warmup || !(s.completed ?? true)) return;
        const weight = num(s.weight_kg);
        if (weight && (!best[key] || weight > best[key][1])) {
          best[key] = [exercise.exercise_name || key, weight];
        }
      });
    }));
    return best;
  };
  const priorBest = bestWeights(sessions.filter(([d]) => d < last7Start));
  const recentBest = bestWeights(sessions.filter(([d]) => d >= last7Start));
  const newPrs = Object.entries(recentBest)
    .filter(([key, [, weight]]) => priorBest[key] && weight > priorBest[key][1])
    .map(([key, [name, weight]]) => ({
      exercise_name: name, weight_kg: weight, previous_weight_kg: priorBest[key][1],
    }));

  const entries = (context.body_entries || [])
    .map((entry) => [parseDay(entry.measured_on), entry])
    .filter(([day]) => day !== null && day <= reference)
    .sort((a, b) => a[0] - b[0]);
  const weightEntries = entries
    .map(([d, e]) => [d, num(e.weight_kg)]).filter(([, w]) => w !== null);
  const rolling = (days) => {
    const values = weightEntries
      .filter(([d]) => d >= reference - (days - 1) * DAY && d <= reference)
      .map(([, w]) => w);
    return values.length >= 2 ? round(avg(values), 2) : null;
  };
  let trend = null;
  if (weightEntries.length >= 3
      && (weightEntries.at(-1)[0] - weightEntries[0][0]) / DAY >= 14) {
    const xs = weightEntries.map(([d]) => (d - weightEntries[0][0]) / DAY);
    const ys = weightEntries.map(([, w]) => w);
    const meanX = avg(xs); const meanY = avg(ys);
    const denom = xs.reduce((sum, x) => sum + (x - meanX) ** 2, 0);
    if (denom) {
      trend = round(7 * xs.reduce((sum, x, i) => sum + (x - meanX) * (ys[i] - meanY), 0) / denom, 2);
    }
  }
  const waistEntries = entries
    .map(([d, e]) => [d, num(e.waist_cm)]).filter(([, w]) => w !== null);
  let waistChange28 = null;
  if (waistEntries.length >= 2) {
    const [latestDay, latestWaist] = waistEntries.at(-1);
    const candidates = waistEntries.slice(0, -1)
      .filter(([d]) => Math.abs(d - (latestDay - 28 * DAY)) <= 7 * DAY)
      .sort((a, b) => Math.abs(a[0] - (latestDay - 28 * DAY))
        - Math.abs(b[0] - (latestDay - 28 * DAY)));
    if (candidates.length) waistChange28 = round(latestWaist - candidates[0][1], 1);
  }
  const latestWeight = weightEntries.length ? weightEntries.at(-1)[1] : null;
  let rapidChange = null;
  if (trend !== null && latestWeight) {
    const percent = 100 * trend / latestWeight;
    if (percent < -1) rapidChange = 'rapid_loss';
    else if (percent > 0.75) rapidChange = 'rapid_gain';
  }
  const body = {
    entries: entries.length,
    weight_entries: weightEntries.length,
    latest_weight_kg: latestWeight,
    latest_measured_on: entries.length ? isoDay(entries.at(-1)[0]) : null,
    rolling_7_day_avg_kg: rolling(7),
    rolling_28_day_avg_kg: rolling(28),
    trend_kg_per_week: trend,
    latest_waist_cm: waistEntries.length ? waistEntries.at(-1)[1] : null,
    waist_change_28_days_cm: waistChange28,
    rapid_change: rapidChange,
  };

  const scoreAvg = (field) => {
    const values = [];
    sessions.forEach(([day, s]) => {
      if (day >= last28Start && num(s[field]) !== null) values.push(num(s[field]));
    });
    entries.forEach(([day, e]) => {
      if (day >= last28Start && num(e[field]) !== null) values.push(num(e[field]));
    });
    return [round(avg(values), 1), values.length];
  };
  const [recoveryAvg, recoveryN] = scoreAvg('recovery_score');
  const [sleepAvg, sleepN] = scoreAvg('sleep_score');
  const [energyAvg, energyN] = scoreAvg('energy_score');
  const rpeValues = sessions.filter(([d]) => d >= last28Start)
    .flatMap(([, s]) => (s.exercises || []).flatMap((e) => (e.sets || [])
      .filter((set) => !set.is_warmup && num(set.rpe) !== null).map((set) => num(set.rpe))));
  const recovery = {
    recovery_avg: recoveryAvg, recovery_reports: recoveryN,
    sleep_avg: sleepAvg, sleep_reports: sleepN,
    energy_avg: energyAvg, energy_reports: energyN,
    avg_rpe: round(avg(rpeValues), 1), rpe_reports: rpeValues.length,
  };

  const activeStack = (context.supplement_stack || []).filter((e) => e.active !== false);
  let flags = [];
  if (activeStack.length) {
    flags = safetyCheckStack(activeStack, {
      goal: profile.goal,
      dietaryPreference: profile.dietary_preference,
      ageYears: num(profile.age_years),
      healthConsiderations: profile.health_considerations || '',
      mobilityConsiderations: profile.mobility_considerations || '',
    }).flags || [];
  }
  const supplements = {
    active_count: activeStack.length,
    flag_count: flags.length,
    high_flag_count: flags.filter((f) => f.severity === 'high').length,
    flags,
  };

  const missing = [];
  if (calorieTarget === null || proteinTarget === null) {
    missing.push({ key: 'targets', label: 'Calorie/protein targets', action: 'Complete the assessment so targets can be calculated.', page: 'assessment' });
  }
  if (nutrition7.days_logged === 0) {
    missing.push({ key: 'food_logs', label: 'Food logs (last 7 days)', action: 'Log meals on the Nutrition page; averages need logged days.', page: 'nutrition' });
  } else if (nutrition7.days_logged < 3) {
    missing.push({ key: 'food_logs_sparse', label: `Only ${nutrition7.days_logged} food-log day(s) this week`, action: 'Log at least 3–4 days for a reliable average.', page: 'nutrition' });
  }
  if (!sessions.length) {
    missing.push({ key: 'workout_sessions', label: 'Workout sessions', action: 'Log a session on the Tracking page.', page: 'tracking' });
  }
  if (!plan) {
    missing.push({ key: 'workout_plan', label: 'Workout plan', action: 'Generate a plan on the Workouts page.', page: 'workouts' });
  }
  if (weightEntries.length < 2) {
    missing.push({ key: 'body_entries', label: 'Weigh-ins / measurements', action: 'Add weekly entries on the Progress page.', page: 'progress' });
  }
  if (sleepN === 0 && recoveryN === 0) {
    missing.push({ key: 'recovery', label: 'Sleep / recovery scores', action: 'Add readiness scores when logging workouts or measurements.', page: 'tracking' });
  }

  const dataUsed = [];
  if (nutrition28.days_logged) dataUsed.push(`${nutrition28.days_logged} logged food day(s) in the last 28 days`);
  if (training28.sessions) dataUsed.push(`${training28.sessions} workout session(s) in the last 28 days`);
  if (weightEntries.length) dataUsed.push(`${weightEntries.length} weigh-in(s)`);
  if (activeStack.length) dataUsed.push(`${activeStack.length} active supplement(s) in your stack`);
  if (calorieTarget) dataUsed.push('your Phase 2 calorie/protein targets');
  if (plan) dataUsed.push('your saved workout plan');

  const coverage = [
    nutrition7.days_logged >= 3,
    training7.sessions > 0 || training28.sessions >= 4,
    weightEntries.length >= 3,
    calorieTarget !== null,
    sleepN + recoveryN > 0,
  ].filter(Boolean).length;

  return {
    reference_date: isoDay(reference),
    goal: profile.goal || null,
    targets: { calorie_target_kcal: calorieTarget, protein_target_g: proteinTarget },
    nutrition_7_days: nutrition7,
    nutrition_28_days: nutrition28,
    training_7_days: training7,
    training_28_days: training28,
    planned_days_per_week: plannedDays,
    consistency_percent: consistency,
    new_prs: newPrs,
    body,
    recovery,
    supplements,
    missing_data: missing,
    data_used: dataUsed,
    uncertainty: coverage >= 4 ? 'low' : coverage >= 2 ? 'medium' : 'high',
    has_workout_plan: Boolean(plan),
  };
}

export function buildInsights(context = {}) {
  const a = analyseContext(context);
  const n7 = a.nutrition_7_days; const t7 = a.training_7_days;
  const body = a.body; const rec = a.recovery;
  const insights = [];
  const add = (id, severity, title, detail, dataBasis) => insights.push({
    id, severity, title, detail, data_basis: dataBasis,
  });

  if (n7.protein_gap_g !== null && n7.protein_gap_g > 15) {
    add('protein_gap', 'watch', 'Protein is below target',
      `Average logged protein is ${n7.avg_protein_g.toFixed(0)} g/day, about ${n7.protein_gap_g.toFixed(0)} g below your ${a.targets.protein_target_g.toFixed(0)} g target. Adding one protein-rich food per meal usually closes most of the gap.`,
      `Based on ${n7.days_logged} logged day(s) in the last 7 days.`);
  } else if (n7.protein_adherence_percent !== null && n7.protein_adherence_percent >= 90) {
    add('protein_on_target', 'win', 'Protein on target',
      `Average logged protein is ${n7.avg_protein_g.toFixed(0)} g/day (${n7.protein_adherence_percent.toFixed(0)}% of target).`,
      `Based on ${n7.days_logged} logged day(s) in the last 7 days.`);
  }
  if (n7.calorie_adherence_percent !== null) {
    if (a.goal === 'lose_fat' && n7.calorie_adherence_percent > 110) {
      add('calories_above_target', 'watch', 'Calories above target',
        `Logged calories average ${n7.calorie_adherence_percent.toFixed(0)}% of target. Check portion sizes, cooking oil and unlogged snacks before cutting further.`,
        `Based on ${n7.days_logged} logged day(s).`);
    } else if (a.goal === 'gain_muscle' && n7.calorie_adherence_percent < 90) {
      add('calories_below_target', 'watch', 'Calories below target for gaining',
        `Logged calories average ${n7.calorie_adherence_percent.toFixed(0)}% of target; a small, consistent surplus is usually needed to gain.`,
        `Based on ${n7.days_logged} logged day(s).`);
    }
  }
  if (a.consistency_percent !== null) {
    if (a.consistency_percent >= 100) {
      add('consistency_win', 'win', 'Training consistency hit',
        `${t7.sessions} session(s) logged against ${a.planned_days_per_week.toFixed(0)} planned day(s) this week.`,
        'Based on sessions logged in the last 7 days.');
    } else if (a.consistency_percent < 60 && a.training_28_days.sessions > 0) {
      add('consistency_low', 'watch', 'Training consistency is low',
        `${t7.sessions} of ${a.planned_days_per_week.toFixed(0)} planned session(s) logged this week. A shorter session still counts — protect the habit first.`,
        'Based on sessions logged in the last 7 days.');
    }
  }
  a.new_prs.forEach((pr) => add('new_pr', 'win', `New PR: ${pr.exercise_name}`,
    `${pr.weight_kg} kg beats your previous best of ${pr.previous_weight_kg} kg.`,
    'Based on logged working sets this week vs earlier history.'));
  if (t7.pain_sessions) {
    add('pain_flagged', 'alert', 'Pain flagged in training',
      `${t7.pain_sessions} session(s) this week recorded pain. Pause the aggravating exercise and get assessed by a physiotherapist or clinician rather than pushing through.`,
      'Based on pain flags in logged sessions.');
  }
  if (body.rapid_change) {
    add('rapid_change', 'alert', `Rapid weight ${body.rapid_change === 'rapid_loss' ? 'loss' : 'gain'}`,
      `Your trend is ${body.trend_kg_per_week >= 0 ? '+' : ''}${body.trend_kg_per_week.toFixed(2)} kg/week, faster than generally advised. Consider a smaller deficit/surplus and discuss it with a clinician or dietitian.`,
      `Based on ${body.weight_entries} weigh-in(s).`);
  } else if (body.trend_kg_per_week !== null) {
    add('weight_trend', 'info', 'Weight trend',
      `Trend is ${body.trend_kg_per_week >= 0 ? '+' : ''}${body.trend_kg_per_week.toFixed(2)} kg/week`
      + (body.waist_change_28_days_cm !== null
        ? `; waist change over ~28 days is ${body.waist_change_28_days_cm >= 0 ? '+' : ''}${body.waist_change_28_days_cm.toFixed(1)} cm.` : '.'),
      `Based on ${body.weight_entries} weigh-in(s); rolling averages matter more than single days.`);
  }
  if (rec.sleep_avg !== null && rec.sleep_avg < 5) {
    add('sleep_low', 'watch', 'Sleep scores are low',
      `Average sleep score is ${rec.sleep_avg}/10. Poor sleep can stall progress and raise hunger; a fixed wake time helps most people.`,
      `Based on ${rec.sleep_reports} report(s) in the last 28 days.`);
  }
  if (rec.recovery_avg !== null && rec.recovery_avg < 5) {
    add('recovery_low', 'watch', 'Recovery scores are low',
      `Average recovery is ${rec.recovery_avg}/10. Consider a lighter week (deload) rather than adding load.`,
      `Based on ${rec.recovery_reports} report(s) in the last 28 days.`);
  }
  if (a.supplements.high_flag_count) {
    add('supplement_flags', 'alert', 'Supplement safety flags',
      `Your stack has ${a.supplements.high_flag_count} high-severity flag(s). Review them on the Supplements page and discuss with a pharmacist or clinician.`,
      `Based on ${a.supplements.active_count} active stack item(s).`);
  } else if (a.supplements.flag_count) {
    add('supplement_flags', 'watch', 'Supplement stack to review',
      `${a.supplements.flag_count} caution flag(s) on your stack — see the Supplements page for details.`,
      `Based on ${a.supplements.active_count} active stack item(s).`);
  }
  if (!insights.length) {
    add('getting_started', 'info', 'Not enough data yet for insights',
      'Log food, workouts and weekly measurements for a week and this page will summarise what is working.',
      'No usable logged data was supplied yet.');
  }
  return {
    insights, analysis: a, data_used: a.data_used,
    uncertainty: a.uncertainty, missing_data: a.missing_data,
    note: ASSISTANT_SOURCE_NOTE,
  };
}

function prioritisedActions(a) {
  const actions = [];
  const n7 = a.nutrition_7_days;
  if (a.training_7_days.pain_sessions) actions.push('Get the painful movement assessed and swap it for a pain-free alternative this week.');
  if (a.supplements.high_flag_count) actions.push('Review the high-severity supplement flags and discuss your stack with a pharmacist or clinician.');
  if (a.body.rapid_change) actions.push('Ease the calorie deficit/surplus toward a slower rate and consider professional guidance.');
  if (n7.days_logged < 3) actions.push('Log food on at least 4 days next week so averages are trustworthy.');
  if (n7.protein_gap_g !== null && n7.protein_gap_g > 15) actions.push(`Add roughly ${n7.protein_gap_g.toFixed(0)} g protein/day — one protein-rich food at each meal.`);
  if (a.consistency_percent !== null && a.consistency_percent < 80) actions.push(`Schedule ${a.planned_days_per_week.toFixed(0)} sessions in your calendar; shorten rather than skip.`);
  if (a.recovery.sleep_avg !== null && a.recovery.sleep_avg < 6) actions.push('Fix a consistent wake time and aim for 7–9 hours of sleep.');
  if (a.body.weight_entries < 2) actions.push('Weigh in and measure your waist once this week, same time and conditions.');
  if (!a.has_workout_plan) actions.push('Generate a workout plan matched to your schedule and equipment.');
  [
    'Keep logging food and workouts — consistency of data makes every insight sharper.',
    'Progress one exercise by a rep or a small load increase if recovery feels good and there is no pain.',
    "Review next week's report and compare rolling averages, not single days.",
  ].forEach((item) => { if (actions.length < 3) actions.push(item); });
  return actions.slice(0, 3);
}

export function reportToMarkdown(report, mode = 'beginner') {
  const n = report.nutrition; const t = report.training;
  const b = report.body; const r = report.recovery;
  const lines = [
    `# FitTrack AI weekly report — week ending ${report.week_ending}`,
    '', report.summary, '', '## Wins',
    ...report.wins.map((item) => `- ${item}`),
    '', '## Watch-outs',
    ...(report.watch_outs.length
      ? report.watch_outs.map((item) => `- ${item}`)
      : ['- Nothing flagged from the data supplied.']),
    '', '## Nutrition (last 7 days)',
    `- Days logged: ${n.days_logged}`,
    `- Average calories: ${n.avg_calories_kcal ?? 'not logged'}${n.calorie_adherence_percent !== null ? ` (${n.calorie_adherence_percent.toFixed(0)}% of target)` : ''}`,
    `- Average protein: ${n.avg_protein_g ?? 'not logged'}${n.protein_adherence_percent !== null ? ` g (${n.protein_adherence_percent.toFixed(0)}% of target)` : ''}`,
    '', '## Training (last 7 days)',
    `- Sessions: ${t.sessions}${t.planned_days_per_week ? ` of ${t.planned_days_per_week.toFixed(0)} planned` : ''}`,
    `- Volume: ${t.volume_kg.toFixed(0)} kg · Duration: ${t.duration_minutes} min`,
    ...t.new_prs.map((pr) => `- New PR: ${pr.exercise_name} ${pr.weight_kg} kg`),
    '', '## Body',
    `- Latest weight: ${b.latest_weight_kg !== null ? `${b.latest_weight_kg} kg` : 'not logged'}`,
    `- 7-day rolling average: ${b.rolling_7_day_avg_kg ?? 'insufficient data'}`,
    `- Trend: ${b.trend_kg_per_week !== null ? `${b.trend_kg_per_week >= 0 ? '+' : ''}${b.trend_kg_per_week.toFixed(2)} kg/week` : 'insufficient data'}`,
    `- Waist change (~28 days): ${b.waist_change_28_days_cm !== null ? `${b.waist_change_28_days_cm >= 0 ? '+' : ''}${b.waist_change_28_days_cm.toFixed(1)} cm` : 'insufficient data'}`,
    '', '## Recovery',
    `- Sleep avg: ${r.sleep_avg ?? 'not reported'} · Recovery avg: ${r.recovery_avg ?? 'not reported'}`,
    '', "## Next week's 3 actions",
    ...report.next_week_actions.map((item, i) => `${i + 1}. ${item}`),
    '', '## Missing data',
    ...(report.missing_data.length
      ? report.missing_data.map((item) => `- ${item.label}: ${item.action}`)
      : ['- Nothing important is missing.']),
    '',
    `_Data used: ${report.data_used.join('; ') || 'none supplied'}. Uncertainty: ${report.uncertainty}. ${report.note}_`,
  ];
  if (mode === 'advanced') lines.push('', "_28-day context and raw metrics are available in the app's Advanced view._");
  return lines.join('\n');
}

export function weeklyReport(context = {}, mode = 'beginner') {
  const result = buildInsights(context);
  const a = result.analysis;
  const wins = result.insights.filter((i) => i.severity === 'win').map((i) => i.detail);
  if (!wins.length) wins.push('You checked in — reviewing the week is itself a useful habit.');
  const bits = [];
  if (a.training_7_days.sessions) bits.push(`${a.training_7_days.sessions} workout(s) logged`);
  if (a.nutrition_7_days.days_logged) bits.push(`food logged on ${a.nutrition_7_days.days_logged} day(s)`);
  if (a.body.trend_kg_per_week !== null) bits.push(`weight trend ${a.body.trend_kg_per_week >= 0 ? '+' : ''}${a.body.trend_kg_per_week.toFixed(2)} kg/week`);
  const report = {
    week_ending: a.reference_date,
    goal: a.goal,
    summary: `Week ending ${a.reference_date} (goal: ${label(a.goal)}): `
      + (bits.length ? bits.join(', ') : 'little logged data this week, so conclusions are limited')
      + `. Uncertainty is ${a.uncertainty} based on the data supplied.`,
    wins,
    watch_outs: result.insights
      .filter((i) => ['watch', 'alert'].includes(i.severity)).map((i) => i.detail),
    nutrition: { ...a.nutrition_7_days, targets: a.targets },
    training: {
      ...a.training_7_days,
      planned_days_per_week: a.planned_days_per_week,
      consistency_percent: a.consistency_percent,
      new_prs: a.new_prs,
    },
    body: a.body,
    recovery: a.recovery,
    supplements: {
      active_count: a.supplements.active_count,
      flag_count: a.supplements.flag_count,
      high_flag_count: a.supplements.high_flag_count,
    },
    next_week_actions: prioritisedActions(a),
    missing_data: a.missing_data,
    data_used: a.data_used,
    uncertainty: a.uncertainty,
    note: ASSISTANT_SOURCE_NOTE,
  };
  report.markdown = reportToMarkdown(report, mode);
  return report;
}

// --- Chat: safety first, then intents -------------------------------------

const URGENT = [/chest pain/, /can'?t breathe/, /difficulty breathing/,
  /fainted|fainting|passed out/, /severe bleeding/,
  /suicid|kill myself|end my life|self[- ]harm/, /heart attack/, /stroke/];
const EATING_DISORDER = [/purge|purging|vomit.*after eat|make myself (sick|vomit)/,
  /starve myself|not eat(ing)? for (days|a week)/, /500 calories|800 calories/,
  /laxative.*weight|abuse laxatives/, /afraid to eat|hate my body|binge/];
const HIGH_RISK = [/\bsteroid/, /\bsarm/, /clenbuterol|\bclen\b/, /\bdnp\b/,
  /trenbolone|\btren\b/, /testosterone cycle|anabolic/,
  /fat burner.*(dose|take|use|best)/, /ephedrine/, /sibutramine/,
  /prohormone/, /growth hormone|hgh|insulin.*muscle/];
const PAIN = [/\bpain\b/, /\binjur/, /hurt(s|ing)? (my|when)/,
  /swollen|swelling/, /numbness|tingling/, /sprain|strain(ed)? (my|a)/];
const matches = (patterns, text) => patterns.some((p) => p.test(text));

export function safetyResponse(message) {
  const text = String(message || '').toLowerCase();
  if (matches(URGENT, text)) {
    return {
      intent: 'urgent_safety', severity: 'urgent',
      answer: 'This sounds urgent and is beyond what a fitness app should handle. Please seek emergency medical help now (call your local emergency number, e.g. 112 in India) or go to the nearest emergency department. If you are thinking of harming yourself, please contact a crisis helpline or someone you trust right away. Do not exercise through chest pain, breathlessness or fainting.',
    };
  }
  if (matches(EATING_DISORDER, text)) {
    return {
      intent: 'eating_disorder_support', severity: 'alert',
      answer: "I'm not going to help with extreme restriction or purging — that can seriously harm your health, and you deserve support, not a stricter plan. Please talk to a clinician, registered dietitian or a trusted person about how eating and body image are feeling. FitTrack's targets include safety floors for a reason; eating well below them is not a shortcut to progress.",
    };
  }
  if (matches(HIGH_RISK, text)) {
    return {
      intent: 'high_risk_redirect', severity: 'alert',
      answer: "I can't help with using steroids, SARMs, or dangerous fat burners — no doses, cycles or sourcing. These carry serious risks (heart, liver, hormones, fertility, mental health) and are banned in sport. The Supplements page has an evidence-based 'avoid' section explaining why, plus food-first options that actually support training. If you are already using something and feel unwell, please see a clinician — being honest with them protects your health.",
    };
  }
  return null;
}

function mealIdeas(context, a) {
  const profile = context.profile || {};
  let allergies = profile.food_allergies || [];
  if (typeof allergies === 'string') {
    allergies = allergies.split(',').map((item) => item.trim()).filter(Boolean);
  }
  const budget = num(profile.food_budget_inr_per_day);
  const foods = filterFoods({
    dietaryPreference: profile.dietary_preference || '',
    allergies,
    budgetTier: budget && budget < 200 ? 'low' : '',
  });
  const proteinFoods = foods
    .filter((food) => food.role === 'protein' || food.protein_g >= 8)
    .sort((x, y) => (y.protein_g / Math.max(y.calories_kcal, 1))
      - (x.protein_g / Math.max(x.calories_kcal, 1)))
    .slice(0, 5);
  if (!proteinFoods.length) {
    return "I couldn't find foods matching your diet/allergy settings in the database. Check your profile settings, or browse the Nutrition page.";
  }
  const lines = ['High-protein ideas matching your diet'
    + (allergies.length ? ` and allergies (${allergies.join(', ')})` : '')
    + (budget ? ` within a ₹${budget.toFixed(0)}/day budget` : '') + ':'];
  proteinFoods.forEach((food) => lines.push(
    `• ${food.name} (${food.serving_description}): ${food.protein_g} g protein, ${food.calories_kcal} kcal, ≈₹${food.estimated_cost_inr}`));
  const gap = a.nutrition_7_days.protein_gap_g;
  if (gap !== null && gap > 0) lines.push(`That would help close your logged protein gap of about ${gap.toFixed(0)} g/day.`);
  lines.push('Portions and recipes vary — values are estimates from the food database.');
  return lines.join('\n');
}

function exerciseAlternative(message, context) {
  const text = String(message).toLowerCase();
  let match = EXERCISES.find((exercise) => text.includes(exercise.name.toLowerCase())
    || text.includes(exercise.id.replaceAll('_', ' ')));
  if (!match) {
    match = EXERCISES.find((exercise) => {
      const words = exercise.name.toLowerCase().split(' ').filter((w) => w.length > 4);
      return words.length && words.every((w) => text.includes(w));
    });
  }
  if (!match) {
    return "Which exercise do you want an alternative for? Name it exactly as it appears in your plan, e.g. 'alternative for barbell back squat'.";
  }
  const profile = context.profile || {};
  let alternatives = [];
  try {
    alternatives = findExerciseSubstitutions({
      exerciseId: match.id,
      location: profile.workout_location || 'both',
      equipment: profile.equipment || [],
      experience: profile.experience || 'beginner',
      ageYears: num(profile.age_years),
      limit: 4,
    });
  } catch { alternatives = []; }
  if (!alternatives.length) {
    return `No matched alternatives for ${match.name} with your current equipment/location settings. Try the Swap button on the Workouts page.`;
  }
  const lines = [`Alternatives for ${match.name} (same movement pattern, your equipment):`];
  alternatives.forEach((exercise) => lines.push(
    `• ${exercise.name} — ${exercise.difficulty}, ${exercise.equipment.join(', ')}`));
  lines.push('Start lighter than the original and keep form strict; stop if it hurts.');
  return lines.join('\n');
}

function nextWorkout(context, a) {
  const plan = context.workout_plan || null;
  if (!plan?.sessions?.length) {
    return "You don't have a saved workout plan yet, so I can't name your next session. Generate one on the Workouts page and I'll track it from there.";
  }
  const sessions = plan.sessions;
  const logged = [...(context.workout_sessions || [])]
    .sort((x, y) => String(x.started_at).localeCompare(String(y.started_at)))
    .map((s) => String(s.title || '').toLowerCase());
  let next = sessions[0];
  if (logged.length) {
    const last = logged.at(-1);
    const index = sessions.findIndex((session) => last.includes(session.name.toLowerCase())
      || session.name.toLowerCase().includes(last));
    if (index >= 0) next = sessions[(index + 1) % sessions.length];
  }
  const lines = [`Next up: ${next.name || 'Session'}${next.day ? ` (${next.day})` : ''}`
    + (next.estimated_duration_minutes ? `, about ${next.estimated_duration_minutes} minutes.` : '.')];
  (next.exercises || []).slice(0, 8).forEach((item) => {
    const name = item.name || item.exercise_name || item.exercise_id;
    const reps = item.reps || item.target_reps;
    lines.push(`• ${name}${item.sets && reps ? ` — ${item.sets} × ${reps}` : ''}`);
  });
  if (a.recovery.recovery_avg !== null && a.recovery.recovery_avg < 5) {
    lines.push('Your recent recovery scores are low — consider keeping this session light or swapping in mobility work.');
  }
  if (a.training_7_days.pain_sessions) {
    lines.push('Pain was flagged recently: skip anything that reproduces it and get assessed if it persists.');
  }
  return lines.join('\n');
}

export function localChat(message, context = {}, mode = 'beginner') {
  const a = analyseContext(context);
  const safety = safetyResponse(message);
  if (safety) {
    return {
      ...safety, source: 'local_safety', data_used: a.data_used,
      uncertainty: a.uncertainty, missing_data: a.missing_data,
    };
  }
  const text = String(message || '').toLowerCase();
  const n7 = a.nutrition_7_days; const t7 = a.training_7_days;
  const body = a.body; const rec = a.recovery;
  let intent = 'help'; let answer = null;

  if (matches(PAIN, text) && !/no pain|pain[- ]free/.test(text)) {
    intent = 'pain_guidance';
    answer = "Stop the movement that hurts — pain is information, not a test to pass. I can't diagnose injuries. If pain is sharp, swelling, numbness, or lasts beyond a few days, see a physiotherapist or clinician. Meanwhile, train pain-free patterns at a lighter load, and use the Workouts page Swap to find alternatives.";
  } else if (/supplement|creatine|whey|protein powder|pre[- ]?workout|vitamin|should i take|how much .*take/.test(text)) {
    intent = 'supplement_education';
    answer = a.supplements.flag_count
      ? `Your logged stack has ${a.supplements.flag_count} safety flag(s), ${a.supplements.high_flag_count} of them high severity. I don't prescribe supplements or doses — review the flags on the Supplements page and discuss your stack with a pharmacist or clinician, especially with any medical condition or medication.`
      : "I don't prescribe supplements or personal doses. The Supplements page sorts options into food-first / worth discussing / usually unnecessary / avoid, using your goal, diet and protein gap. Food, sleep and consistent training do most of the work; anything beyond that is a discussion with a clinician, pharmacist or dietitian — particularly for iron, vitamin D and B12, which should be test-first.";
  } else if (/alternative|substitute|swap|replace/.test(text)) {
    intent = 'exercise_alternative';
    answer = exerciseAlternative(message, context);
  } else if (/meal|food idea|what.*eat|high[- ]protein.*(food|meal|snack)|snack idea/.test(text)) {
    intent = 'meal_ideas';
    answer = mealIdeas(context, a);
  } else if (/next workout|today'?s workout|what.*train|workout today/.test(text)) {
    intent = 'next_workout';
    answer = nextWorkout(context, a);
  } else if (/protein/.test(text)) {
    intent = 'protein';
    if (n7.avg_protein_g === null) {
      answer = "I don't have logged food days this week, so I can't estimate your protein intake — missing isn't zero. Log a few days on the Nutrition page and ask again.";
    } else if (a.targets.protein_target_g) {
      answer = `Based on ${n7.days_logged} logged day(s), you average ${n7.avg_protein_g.toFixed(0)} g protein/day against a ${a.targets.protein_target_g.toFixed(0)} g target (${n7.protein_adherence_percent.toFixed(0)}%). `
        + (n7.protein_gap_g > 10
          ? `That's a gap of about ${n7.protein_gap_g.toFixed(0)} g — one protein-rich food per meal usually closes it. Ask me for meal ideas if you want specifics.`
          : "You're in a good range; keep it consistent.");
    } else {
      answer = `You average ${n7.avg_protein_g.toFixed(0)} g protein/day over ${n7.days_logged} logged day(s), but no protein target is set yet — complete the assessment to compare against one.`;
    }
  } else if (/weight.*(not|stuck|same|plateau)|plateau|not losing|not gaining|scale/.test(text)) {
    intent = 'weight_plateau';
    const parts = [];
    parts.push(body.trend_kg_per_week !== null
      ? `Your weight trend is ${body.trend_kg_per_week >= 0 ? '+' : ''}${body.trend_kg_per_week.toFixed(2)} kg/week over ${body.weight_entries} weigh-ins`
      : "I don't have enough weigh-ins (need 3+ over 2+ weeks) to call this a plateau yet");
    if (body.waist_change_28_days_cm !== null) {
      parts.push(`waist change over ~28 days is ${body.waist_change_28_days_cm >= 0 ? '+' : ''}${body.waist_change_28_days_cm.toFixed(1)} cm, which matters as much as the scale`);
    }
    parts.push(n7.calorie_adherence_percent !== null
      ? `logged calories average ${n7.calorie_adherence_percent.toFixed(0)}% of target over ${n7.days_logged} logged day(s)`
      : 'without logged food days I can\'t verify intake — unlogged snacks, oil and weekends are the usual hidden calories');
    answer = `${parts.join('; ')}. Short stalls are normal: water, glycogen, digestion and cycle changes can mask 1–3 weeks of progress. Compare 7/28-day rolling averages and waist, log food honestly for a week, and only then adjust calories by a small step (~100–150 kcal) — never crash-diet. If the trend is flat for 4+ weeks with verified logging, a dietitian review is worthwhile.`;
  } else if (/consisten|how many (workout|session)|training.*week|adherence/.test(text)) {
    intent = 'consistency';
    answer = !a.training_28_days.sessions
      ? 'No workout sessions are logged yet, so consistency is unknown — not zero effort, just no data. Log sessions on the Tracking page.'
      : `You logged ${t7.sessions} session(s) in the last 7 days and ${a.training_28_days.sessions} in the last 28 days`
        + (a.consistency_percent !== null
          ? `, against ${a.planned_days_per_week.toFixed(0)} planned day(s)/week (${a.consistency_percent.toFixed(0)}% this week).` : '.')
        + ' Consistency beats intensity: shorter sessions on busy days protect the habit.';
  } else if (/recover|sleep|tired|fatigue|sore|rest day|deload/.test(text)) {
    intent = 'recovery';
    answer = (rec.sleep_avg === null && rec.recovery_avg === null)
      ? "No sleep/recovery scores are logged yet, so I can't judge recovery. Add readiness scores when logging workouts or measurements — a week of data makes this answer real."
      : `Recent averages: sleep ${rec.sleep_avg ?? 'not reported'}/10, recovery ${rec.recovery_avg ?? 'not reported'}/10, energy ${rec.energy_avg ?? 'not reported'}/10. `
        + ((rec.recovery_avg ?? 10) < 5 || (rec.sleep_avg ?? 10) < 5
          ? 'Scores are low — prioritise sleep, eat enough, and consider a deload week before adding load.'
          : 'That looks workable; keep sleep regular and progress gradually.');
  } else if (/progress|how am i|summary|report|doing/.test(text)) {
    intent = 'progress_summary';
    const report = weeklyReport(context, mode);
    answer = `${report.summary}\nWins: ${report.wins.join(' ')}`
      + (report.watch_outs.length ? `\nWatch-outs: ${report.watch_outs.join(' ')}` : '')
      + `\nNext actions: ${report.next_week_actions.join('; ')}`;
  } else if (/calorie|target|how much.*eat|deficit|surplus/.test(text)) {
    intent = 'targets';
    answer = a.targets.calorie_target_kcal
      ? `Your Phase 2 target is about ${a.targets.calorie_target_kcal.toFixed(0)} kcal/day and ${a.targets.protein_target_g.toFixed(0)} g protein/day for your goal (${label(a.goal)}). `
        + (n7.avg_calories_kcal !== null
          ? `Logged intake averages ${n7.avg_calories_kcal.toFixed(0)} kcal over ${n7.days_logged} day(s).`
          : 'No food is logged this week to compare against it.')
      : "No calorie target is set yet — complete the assessment and FitTrack will calculate one with safety floors. I won't guess a number.";
  } else {
    answer = 'I can help with your progress summary, weight plateau, protein intake, training consistency, next workout, recovery, supplement safety, meal ideas and exercise alternatives — grounded in your logged data. Try one of the suggested questions.';
  }

  if (mode === 'advanced' && intent !== 'help') {
    answer += `\n(Data used: ${a.data_used.join('; ') || 'none supplied'}; uncertainty ${a.uncertainty}.)`;
  }
  return {
    intent, severity: 'info', answer, source: 'local',
    data_used: a.data_used, uncertainty: a.uncertainty,
    missing_data: a.missing_data,
  };
}

// --- Conversation storage (demo mode; Supabase sync lives in the panel) ---
export const assistantStorageKey = (userId) => `fittrack-assistant-v1:${userId || 'demo'}`;
export function loadConversation(userId) {
  try {
    const parsed = JSON.parse(localStorage.getItem(assistantStorageKey(userId)) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}
export function saveConversation(userId, messages) {
  localStorage.setItem(assistantStorageKey(userId),
    JSON.stringify((messages || []).slice(-100)));
}
export function clearConversation(userId) {
  localStorage.removeItem(assistantStorageKey(userId));
}
