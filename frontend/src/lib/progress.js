// Phase 6 body-progress logic — mirrors backend/app/progress.py.
// Canonical units: weight kg, circumferences cm. Progress is never judged
// by weight alone; missing strength/nutrition context stays missing.
export const PROGRESS_SOURCE_NOTE =
  'Body weight fluctuates day to day with water, food and timing; rolling averages and measurement trends are more meaningful than single weigh-ins. This summary is educational, not a medical diagnosis.';
export const LB_PER_KG = 2.2046226218;
export const CM_PER_INCH = 2.54;
export const MEASUREMENT_FIELDS = [
  'waist_cm', 'chest_cm', 'arm_cm', 'thigh_cm', 'hip_cm', 'neck_cm',
];
export const FIELD_RANGES = {
  weight_kg: [25, 450], waist_cm: [30, 300], chest_cm: [30, 300],
  arm_cm: [10, 120], thigh_cm: [20, 200], hip_cm: [30, 300],
  neck_cm: [15, 100], body_fat_percent: [2, 75],
  resting_heart_rate_bpm: [30, 220], sleep_score: [1, 10], energy_score: [1, 10],
};

export const kgToLb = (kg) => Math.round(kg * LB_PER_KG * 100) / 100;
export const lbToKg = (lb) => Math.round((lb / LB_PER_KG) * 1000) / 1000;
export const cmToIn = (cm) => Math.round((cm / CM_PER_INCH) * 100) / 100;
export const inToCm = (inches) => Math.round(inches * CM_PER_INCH * 100) / 100;
const round2 = (v) => Math.round(v * 100) / 100;
const round3 = (v) => Math.round(v * 1000) / 1000;

const DAY_MS = 86400000;
export const parseDay = (value) => {
  const [y, m, d] = String(value).slice(0, 10).split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};
export const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((parseDay(b) - parseDay(a)) / DAY_MS);

export function sortedEntries(entries) {
  return entries
    .map((entry, index) => [parseDay(entry.measured_on), index, entry])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])
    .map(([, , entry]) => entry);
}

const points = (entries, field) => sortedEntries(entries)
  .filter((e) => e[field] !== null && e[field] !== undefined)
  .map((e) => ({ date: e.measured_on, ms: parseDay(e.measured_on), value: Number(e[field]), entry_id: e.id }));

export function rollingAverageSeries(entries, field = 'weight_kg', windowDays = 7) {
  const pts = points(entries, field);
  return pts.map((point) => {
    const start = point.ms - (windowDays - 1) * DAY_MS;
    const window = pts.filter((p) => p.ms >= start && p.ms <= point.ms);
    return {
      date: point.date,
      value: round2(point.value),
      average: round2(window.reduce((sum, p) => sum + p.value, 0) / window.length),
      entries_in_window: window.length,
      window_days: windowDays,
    };
  });
}

export function currentRollingAverage(entries, field = 'weight_kg', windowDays = 7) {
  const series = rollingAverageSeries(entries, field, windowDays);
  if (!series.length) return null;
  const last = series[series.length - 1];
  return {
    average: last.average, as_of: last.date,
    entries_in_window: last.entries_in_window, window_days: windowDays,
    sufficient: last.entries_in_window >= 2,
  };
}

function comparisonBetween(earlier, later, label) {
  const days = daysBetween(earlier.measured_on, later.measured_on);
  const result = {
    label, status: 'ok', from_date: earlier.measured_on, to_date: later.measured_on,
    days_between: days, weight_change_kg: null, weight_change_percent: null,
    rate_kg_per_week: null, measurement_changes_cm: {},
    body_fat_change_percent_points: null,
  };
  if (earlier.weight_kg != null && later.weight_kg != null) {
    const delta = round2(later.weight_kg - earlier.weight_kg);
    result.weight_change_kg = delta;
    result.weight_change_percent = round2((delta / earlier.weight_kg) * 100);
    if (days > 0) result.rate_kg_per_week = round3((delta / days) * 7);
  }
  for (const field of MEASUREMENT_FIELDS) {
    if (earlier[field] != null && later[field] != null) {
      result.measurement_changes_cm[field] = round2(later[field] - earlier[field]);
    }
  }
  if (earlier.body_fat_percent != null && later.body_fat_percent != null) {
    result.body_fat_change_percent_points = round2(
      later.body_fat_percent - earlier.body_fat_percent);
  }
  return result;
}

export function periodComparison(entries, daysAgo) {
  const ordered = sortedEntries(entries).filter((e) => e.weight_kg != null);
  const label = `last_${daysAgo}_days`;
  if (ordered.length < 2) {
    return { label, status: 'insufficient_data', reason: 'At least two weigh-ins are needed for a comparison.' };
  }
  const latest = ordered[ordered.length - 1];
  const targetMs = parseDay(latest.measured_on) - daysAgo * DAY_MS;
  const tolerance = daysAgo <= 10 ? 3 : 7;
  const candidates = ordered.slice(0, -1)
    .filter((e) => Math.abs(parseDay(e.measured_on) - targetMs) <= tolerance * DAY_MS);
  if (!candidates.length) {
    return {
      label, status: 'insufficient_data',
      reason: `No weigh-in within ${tolerance} days of ${isoDay(targetMs)} to compare against.`,
    };
  }
  const earlier = candidates.reduce((best, e) => (
    Math.abs(parseDay(e.measured_on) - targetMs) < Math.abs(parseDay(best.measured_on) - targetMs)
      ? e : best));
  return comparisonBetween(earlier, latest, label);
}

export function startComparison(entries) {
  const ordered = sortedEntries(entries);
  if (ordered.length < 2) {
    return { label: 'since_start', status: 'insufficient_data', reason: 'At least two entries are needed.' };
  }
  return comparisonBetween(ordered[0], ordered[ordered.length - 1], 'since_start');
}

export function weightTrend(entries) {
  const pts = points(entries, 'weight_kg');
  if (pts.length < 3) {
    return { status: 'insufficient_data', reason: 'At least three weigh-ins are needed for a trend.', points: pts.length };
  }
  const span = Math.round((pts[pts.length - 1].ms - pts[0].ms) / DAY_MS);
  if (span < 14) {
    return {
      status: 'insufficient_data', points: pts.length, span_days: span,
      reason: 'Weigh-ins span under two weeks; daily fluctuation would dominate any trend.',
    };
  }
  const xs = pts.map((p) => (p.ms - pts[0].ms) / DAY_MS);
  const ys = pts.map((p) => p.value);
  const n = xs.length;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  const sxx = xs.reduce((sum, x) => sum + (x - meanX) ** 2, 0);
  const slopePerDay = xs.reduce((sum, x, i) => sum + (x - meanX) * (ys[i] - meanY), 0) / sxx;
  const intercept = meanY - slopePerDay * meanX;
  const residuals = ys.map((y, i) => y - (intercept + slopePerDay * xs[i]));
  const ssRes = residuals.reduce((sum, r) => sum + r * r, 0);
  const ssTot = ys.reduce((sum, y) => sum + (y - meanY) ** 2, 0);
  const rSquared = ssTot > 0 ? round3(1 - ssRes / ssTot) : null;
  const slopeWeek = round3(slopePerDay * 7);
  return {
    status: 'ok',
    direction: slopeWeek < -0.05 ? 'losing' : slopeWeek > 0.05 ? 'gaining' : 'stable',
    slope_kg_per_week: slopeWeek,
    points: n, span_days: span, r_squared: rSquared,
    residual_sd_kg: round2(Math.sqrt(ssRes / Math.max(n - 2, 1))),
    confidence: n >= 6 && span >= 42 && (rSquared || 0) >= 0.5 ? 'moderate' : 'low',
    note: 'Slope from least-squares fit; residual SD shows typical deviation from the trend line (water/food fluctuation).',
  };
}

export function waistToHeight(entries, heightCm) {
  if (!heightCm) return null;
  const withWaist = sortedEntries(entries).filter((e) => e.waist_cm != null);
  if (!withWaist.length) return null;
  const last = withWaist[withWaist.length - 1];
  return {
    ratio: round3(last.waist_cm / heightCm), waist_cm: Number(last.waist_cm),
    height_cm: Number(heightCm), measured_on: last.measured_on,
    note: 'A ratio under 0.5 is a commonly used general screening reference, not a diagnosis.',
  };
}

// Warn on implausible jumps; never block saving a confirmed value.
export function entryWarnings(entry, history) {
  const warnings = [];
  const prior = sortedEntries(history).filter(
    (e) => e.id !== entry.id && parseDay(e.measured_on) <= parseDay(entry.measured_on));
  if (!prior.length) return warnings;
  const previous = prior[prior.length - 1];
  const days = daysBetween(previous.measured_on, entry.measured_on);
  if (entry.weight_kg != null && previous.weight_kg != null) {
    const delta = entry.weight_kg - previous.weight_kg;
    const percent = (Math.abs(delta) / previous.weight_kg) * 100;
    if ((days <= 2 && Math.abs(delta) > 2) || (days <= 7 && percent > 5)) {
      warnings.push({
        code: 'large_weight_jump', field: 'weight_kg',
        message: `Weight changed by ${delta >= 0 ? '+' : ''}${delta.toFixed(1)} kg in ${days} day(s) since ${previous.measured_on}. That can happen (water, timing, different scale) — please confirm the value and units before saving.`,
      });
    }
  }
  for (const field of MEASUREMENT_FIELDS) {
    if (entry[field] != null && previous[field] != null && days <= 7) {
      const delta = entry[field] - previous[field];
      if (Math.abs(delta) > 10) {
        warnings.push({
          code: 'large_measurement_jump', field,
          message: `${field.replace('_cm', '').replace(/^\w/, (c) => c.toUpperCase())} changed by ${delta >= 0 ? '+' : ''}${delta.toFixed(1)} cm in ${days} day(s). Check the measurement site and units before saving.`,
        });
      }
    }
  }
  return warnings;
}

const GOALS = new Set(['lose_fat', 'gain_muscle', 'maintain', 'general_fitness', 'strength', 'mobility']);
const signed = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}`;

export function interpret(analysis, goal) {
  const insights = [];
  const safeGoal = GOALS.has(goal) ? goal : 'general_fitness';
  let rate = null;
  for (const key of ['last_28_days', 'last_7_days']) {
    if (analysis.comparisons[key]?.rate_kg_per_week != null) {
      rate = analysis.comparisons[key].rate_kg_per_week;
      break;
    }
  }
  if (rate === null && analysis.trend.status === 'ok') rate = analysis.trend.slope_kg_per_week;
  const latestWeight = analysis.latest?.weight_kg ?? null;
  const waistChange = analysis.comparisons.last_28_days?.measurement_changes_cm?.waist_cm;
  const strength = analysis.context?.strength;
  const nutrition = analysis.context?.nutrition;

  if (rate === null || !latestWeight) {
    insights.push({
      code: 'insufficient_data', severity: 'info',
      message: 'Not enough weigh-ins yet to describe a trend. A weekly weigh-in under similar conditions (morning, after the bathroom, before food) builds a reliable picture in 3–4 weeks.',
    });
  } else {
    const percentPerWeek = (rate / latestWeight) * 100;
    if (percentPerWeek < -1.0) {
      insights.push({
        code: 'rapid_loss', severity: 'important',
        message: `Weight is falling quickly (${signed(rate)} kg/week, over 1% of body weight per week). Very rapid loss can cost muscle and energy; consider a smaller deficit and speak with a clinician or dietitian, especially if you feel unwell, dizzy or unusually tired.`,
      });
    } else if (percentPerWeek > 0.75) {
      insights.push({
        code: 'rapid_gain', severity: 'important',
        message: `Weight is rising quickly (${signed(rate)} kg/week). Muscle gain is usually slower than this, so much of the gain may not be muscle. A smaller surplus often works better; seek professional guidance if the gain is unintentional.`,
      });
    } else if (safeGoal === 'lose_fat') {
      if (rate < -0.05) insights.push({ code: 'on_track_loss', severity: 'positive', message: `Trend is ${signed(rate)} kg/week, in line with a fat-loss goal. Waist and strength trends matter as much as the scale.` });
      else if (rate <= 0.05) insights.push({ code: 'plateau_loss', severity: 'info', message: 'Weight trend is roughly flat. If waist is shrinking or strength is rising, progress may still be happening; otherwise a small calorie or activity adjustment may help.' });
      else insights.push({ code: 'gaining_on_loss_goal', severity: 'info', message: `Trend is ${signed(rate)} kg/week against a fat-loss goal. Check food-log consistency and portion estimates before making big changes.` });
    } else if (safeGoal === 'gain_muscle') {
      if (rate > 0.05) insights.push({ code: 'on_track_gain', severity: 'positive', message: `Trend is ${signed(rate)} kg/week, consistent with a muscle-gain goal. Rising strength alongside it is the confirming signal.` });
      else if (rate >= -0.05) insights.push({ code: 'flat_on_gain_goal', severity: 'info', message: 'Weight trend is roughly flat. For muscle gain, a small consistent surplus plus progressive training is usually needed.' });
      else insights.push({ code: 'losing_on_gain_goal', severity: 'info', message: `Trend is ${signed(rate)} kg/week against a muscle-gain goal. Check whether logged intake matches your calorie target.` });
    } else if (safeGoal === 'maintain') {
      const stable = Math.abs(rate) <= 0.1;
      insights.push({
        code: 'maintenance', severity: stable ? 'positive' : 'info',
        message: `Trend is ${signed(rate)} kg/week — ${stable ? 'stable, as intended for maintenance.' : 'drifting from maintenance; small adjustments usually correct this.'}`,
      });
    } else {
      insights.push({ code: 'general_trend', severity: 'info', message: `Weight trend is ${signed(rate)} kg/week. For general fitness, energy, sleep, strength and waist trend are equally useful signals.` });
    }
  }

  if (waistChange != null && Math.abs(waistChange) >= 1) {
    insights.push({
      code: 'waist_trend', severity: 'info',
      message: `Waist changed ${waistChange >= 0 ? '+' : ''}${waistChange.toFixed(1)} cm over the last comparison period — often a clearer fat-change signal than weight alone.`,
    });
  }
  insights.push(strength ? {
    code: 'strength_context', severity: 'info',
    message: `Training: ${strength.sessions_last_28_days ?? '—'} sessions in the last 28 days`
      + (strength.consistency_percent != null ? `, ${strength.consistency_percent}% consistency` : '')
      + (strength.pr_count != null ? `, ${strength.pr_count} personal records on file.` : '.'),
  } : {
    code: 'strength_missing', severity: 'info',
    message: 'No workout-tracking data yet, so strength progress cannot be factored in (missing, not zero).',
  });
  insights.push(nutrition ? {
    code: 'nutrition_context', severity: 'info',
    message: `Nutrition: food logged on ${nutrition.days_logged_last_28_days ?? '—'} of the last 28 days`
      + (nutrition.avg_protein_g != null ? `, averaging ${nutrition.avg_protein_g} g protein on logged days.` : '.'),
  } : {
    code: 'nutrition_missing', severity: 'info',
    message: 'No food-log data yet, so nutrition adherence cannot be factored in (missing, not zero).',
  });
  return insights;
}

export function analyseProgress(entries, { goal = null, heightCm = null, context = null } = {}) {
  const ordered = sortedEntries(entries);
  const last = ordered[ordered.length - 1] || null;
  const dates = ordered.map((e) => e.measured_on);
  const analysis = {
    entry_count: ordered.length,
    weight_entry_count: points(entries, 'weight_kg').length,
    span_days: dates.length > 1 ? daysBetween(dates[0], dates[dates.length - 1]) : 0,
    duplicate_dates: [...new Set(dates.filter((d, i) => dates.indexOf(d) !== i))].sort(),
    latest: last ? {
      measured_on: last.measured_on, weight_kg: last.weight_kg ?? null,
      ...Object.fromEntries(MEASUREMENT_FIELDS.map((f) => [f, last[f] ?? null])),
      body_fat_percent: last.body_fat_percent ?? null,
      resting_heart_rate_bpm: last.resting_heart_rate_bpm ?? null,
      sleep_score: last.sleep_score ?? null, energy_score: last.energy_score ?? null,
    } : null,
    rolling_averages: {
      weight_7_day: currentRollingAverage(entries, 'weight_kg', 7),
      weight_28_day: currentRollingAverage(entries, 'weight_kg', 28),
    },
    comparisons: {
      last_7_days: periodComparison(entries, 7),
      last_28_days: periodComparison(entries, 28),
      since_start: startComparison(entries),
    },
    trend: weightTrend(entries),
    waist_to_height: waistToHeight(entries, heightCm),
    context, goal, note: PROGRESS_SOURCE_NOTE,
  };
  analysis.insights = interpret(analysis, goal);
  return analysis;
}

export function progressSeries(entries) {
  const avg28 = new Map(rollingAverageSeries(entries, 'weight_kg', 28).map((p) => [p.date, p]));
  return {
    weight_points: rollingAverageSeries(entries, 'weight_kg', 7).map((p) => ({
      date: p.date, weight_kg: p.value, average_7_day_kg: p.average,
      average_28_day_kg: avg28.get(p.date)?.average ?? null,
      entries_in_7_day_window: p.entries_in_window,
    })),
    measurements: Object.fromEntries(MEASUREMENT_FIELDS.map((field) => [
      field, points(entries, field).map((p) => ({ date: p.date, value_cm: p.value })),
    ])),
    trend: weightTrend(entries),
    note: PROGRESS_SOURCE_NOTE,
  };
}

// --- storage helpers (demo mode; Supabase sync lives in the panel) ---
export const progressStorageKey = (userId) => `fittrack-progress-v1:${userId || 'demo'}`;
export const photoStorageKey = (userId) => `fittrack-progress-photos-v1:${userId || 'demo'}`;
function loadList(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}
export const loadEntries = (userId) => loadList(progressStorageKey(userId));
export const saveEntries = (userId, entries) =>
  localStorage.setItem(progressStorageKey(userId), JSON.stringify(entries));
// Photo *metadata* only — image bytes are never persisted in the browser.
export const loadPhotoMeta = (userId) => loadList(photoStorageKey(userId));
export const savePhotoMeta = (userId, photos) =>
  localStorage.setItem(photoStorageKey(userId), JSON.stringify(photos));
export const newId = (prefix = 'entry') =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

// Clearly-labelled sample data — only loaded when the user explicitly clicks.
export function sampleEntries() {
  const rows = [
    [49, 80.4, 92.5], [42, 80.1, 92], [35, 79.6, 91.2], [28, 79.2, 90.6],
    [21, 78.9, 90.1], [14, 78.5, 89.6], [7, 78.2, 89.2], [0, 77.9, 88.8],
  ];
  return rows.map(([offset, weight, waist]) => ({
    id: newId('sample'), sample: true,
    measured_on: isoDay(Date.now() - offset * DAY_MS),
    weight_kg: weight, waist_cm: waist,
    chest_cm: null, arm_cm: null, thigh_cm: null, hip_cm: null, neck_cm: null,
    body_fat_percent: null, body_fat_method: null, resting_heart_rate_bpm: null,
    sleep_score: 7, energy_score: 8, notes: 'Sample entry',
  }));
}
