// Phase 5 workout tracking logic — mirrors backend/app/tracking.py.
// Canonical units: weight kg, distance km, duration seconds.
import { EXERCISES_BY_ID, progressionRecommendation } from './workouts.js';

export const TRACKING_SOURCE_NOTE =
  'PRs and progression are computed from your own logged history. Estimated 1RM uses the Epley formula for sets of 1–12 reps and is an estimate, not a tested maximum. Pain stops progression.';
export const LB_PER_KG = 2.2046226218;
export const EST_1RM_MAX_REPS = 12;

export const kgToLb = (kg) => Math.round(kg * LB_PER_KG * 100) / 100;
export const lbToKg = (lb) => Math.round((lb / LB_PER_KG) * 1000) / 1000;
const round2 = (value) => Math.round(value * 100) / 100;

export function estimated1rm(weightKg, reps) {
  if (!weightKg || !reps || reps < 1 || reps > EST_1RM_MAX_REPS) return null;
  if (reps === 1) return round2(weightKg);
  return round2(weightKg * (1 + reps / 30)); // Epley
}

export const isWorkingSet = (set) => Boolean(set.completed ?? true) && !set.is_warmup;
export function setVolume(set) {
  if (!isWorkingSet(set)) return 0;
  return round2((set.weight_kg || 0) * (set.reps || 0));
}
export const exerciseKey = (entry) =>
  entry.exercise_id || (entry.exercise_name || 'unknown').trim().toLowerCase();
export const sortedSessions = (sessions) =>
  [...sessions].sort((a, b) => new Date(a.started_at) - new Date(b.started_at));

export function flattenSets(sessions) {
  const rows = [];
  for (const session of sortedSessions(sessions)) {
    for (const entry of session.exercises || []) {
      for (const set of entry.sets || []) {
        rows.push({
          session_id: session.id,
          session_title: session.title,
          started_at: session.started_at,
          exercise_key: exerciseKey(entry),
          exercise_id: entry.exercise_id || null,
          exercise_name: entry.exercise_name
            || EXERCISES_BY_ID[entry.exercise_id]?.name || entry.exercise_id || 'Unknown exercise',
          ...set,
        });
      }
    }
  }
  return rows;
}

export function sessionSummary(session) {
  const working = (session.exercises || [])
    .flatMap((entry) => entry.sets || []).filter(isWorkingSet);
  return {
    id: session.id,
    title: session.title,
    started_at: session.started_at,
    duration_minutes: session.duration_minutes ?? null,
    exercise_count: (session.exercises || []).length,
    working_sets: working.length,
    total_reps: working.reduce((sum, s) => sum + (s.reps || 0), 0),
    total_volume_kg: round2(working.reduce((sum, s) => sum + setVolume(s), 0)),
    pain: Boolean(session.pain),
    recovery_score: session.recovery_score ?? null,
    energy_score: session.energy_score ?? null,
    sleep_score: session.sleep_score ?? null,
  };
}

const makeRecord = (recordType, value, unit, row, firstSessionId, context = {}) => ({
  record_type: recordType,
  value: round2(value),
  unit,
  achieved_at: row.started_at,
  session_id: row.session_id,
  is_baseline: row.session_id === firstSessionId,
  ...context,
});

// Recomputed from scratch every time — edits/deletes never leave stale PRs.
export function computePrs(sessions) {
  const rows = flattenSets(sessions).filter(isWorkingSet);
  const byExercise = new Map();
  for (const row of rows) {
    if (!byExercise.has(row.exercise_key)) byExercise.set(row.exercise_key, []);
    byExercise.get(row.exercise_key).push(row);
  }
  const results = [];
  for (const key of [...byExercise.keys()].sort()) {
    const exRows = byExercise.get(key);
    const firstSessionId = exRows[0].session_id;
    const records = {};
    const consider = (type, value, unit, row, context) => {
      if (!value || value <= 0) return;
      if (!records[type] || value > records[type].value) { // strict: ties keep earliest
        records[type] = makeRecord(type, value, unit, row, firstSessionId, context);
      }
    };
    const sessionVolumes = new Map();
    const sessionRows = new Map();
    for (const row of exRows) {
      consider('max_weight', row.weight_kg, 'kg', row, { reps: row.reps ?? null });
      consider('max_reps', row.reps, 'repetitions', row, { weight_kg: row.weight_kg ?? null });
      consider('estimated_1rm', estimated1rm(row.weight_kg, row.reps), 'kg', row,
        { weight_kg: row.weight_kg ?? null, reps: row.reps ?? null });
      consider('max_volume_set', setVolume(row) || null, 'kg_repetitions', row,
        { weight_kg: row.weight_kg ?? null, reps: row.reps ?? null });
      consider('longest_duration', row.duration_seconds, 'seconds', row);
      consider('longest_distance', row.distance_km, 'km', row,
        { duration_seconds: row.duration_seconds ?? null });
      sessionVolumes.set(row.session_id, (sessionVolumes.get(row.session_id) || 0) + setVolume(row));
      sessionRows.set(row.session_id, row);
    }
    for (const [sessionId, volume] of sessionVolumes) {
      consider('max_session_volume', volume || null, 'kg_repetitions', sessionRows.get(sessionId));
    }
    if (records.max_weight) {
      const atWeight = exRows.filter(
        (r) => r.weight_kg === records.max_weight.value && r.reps);
      if (atWeight.length) {
        const bestReps = Math.max(...atWeight.map((r) => r.reps));
        const best = atWeight.find((r) => r.reps === bestReps);
        records.max_reps_at_weight = makeRecord(
          'max_reps_at_weight', bestReps, 'repetitions', best, firstSessionId,
          { weight_kg: records.max_weight.value });
      }
    }
    const sessionIds = new Set(exRows.map((r) => r.session_id));
    results.push({
      exercise_key: key,
      exercise_id: exRows[0].exercise_id,
      exercise_name: exRows[0].exercise_name,
      sessions_logged: sessionIds.size,
      is_baseline_only: sessionIds.size === 1,
      records: Object.keys(records).sort().map((k) => records[k]),
    });
  }
  return results;
}

export function detectNewPrs(history, candidate) {
  const before = new Map(computePrs(history).map((p) => [
    p.exercise_key, Object.fromEntries(p.records.map((r) => [r.record_type, r])),
  ]));
  const newPrs = [];
  const baselines = [];
  for (const entry of computePrs([...history, candidate])) {
    const prior = before.get(entry.exercise_key);
    for (const record of entry.records) {
      if (record.session_id !== candidate.id) continue;
      if (!prior) {
        baselines.push({ ...record, exercise_name: entry.exercise_name, exercise_key: entry.exercise_key });
      } else if (!prior[record.record_type] || record.value > prior[record.record_type].value) {
        newPrs.push({
          ...record, exercise_name: entry.exercise_name, exercise_key: entry.exercise_key,
          previous_value: prior[record.record_type]?.value ?? null,
        });
      }
    }
  }
  return { new_prs: newPrs, baselines, is_first_log: history.length === 0 };
}

export function exerciseSeries(sessions, key) {
  const points = [];
  let name = null;
  for (const session of sortedSessions(sessions)) {
    for (const entry of session.exercises || []) {
      if (exerciseKey(entry) !== key) continue;
      name = entry.exercise_name || name;
      const working = (entry.sets || []).filter(isWorkingSet);
      if (!working.length) continue;
      const weights = working.map((s) => s.weight_kg).filter(Boolean);
      const estimates = working.map((s) => estimated1rm(s.weight_kg, s.reps)).filter(Boolean);
      points.push({
        session_id: session.id,
        started_at: session.started_at,
        date: String(session.started_at).slice(0, 10),
        best_weight_kg: weights.length ? Math.max(...weights) : null,
        best_reps: Math.max(...working.map((s) => s.reps || 0)) || null,
        best_estimated_1rm_kg: estimates.length ? Math.max(...estimates) : null,
        volume_kg: round2(working.reduce((sum, s) => sum + setVolume(s), 0)),
        working_sets: working.length,
        total_reps: working.reduce((sum, s) => sum + (s.reps || 0), 0),
        longest_duration_seconds: Math.max(...working.map((s) => s.duration_seconds || 0)) || null,
        longest_distance_km: Math.max(...working.map((s) => s.distance_km || 0)) || null,
      });
    }
  }
  return { exercise_key: key, exercise_name: name, points };
}

function weekStart(date) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const offset = (d.getUTCDay() + 6) % 7; // Monday start
  d.setUTCDate(d.getUTCDate() - offset);
  return d;
}
const isoDay = (d) => d.toISOString().slice(0, 10);

export function weeklySummary(sessions, { plannedDaysPerWeek = null, weeks = 8, referenceDate = null } = {}) {
  const ordered = sortedSessions(sessions);
  const ref = referenceDate ? new Date(referenceDate)
    : ordered.length ? new Date(ordered[ordered.length - 1].started_at) : new Date();
  const currentStart = weekStart(ref);
  const starts = Array.from({ length: weeks }, (_, i) => {
    const d = new Date(currentStart);
    d.setUTCDate(d.getUTCDate() - (weeks - 1 - i) * 7);
    return d;
  });
  const buckets = new Map(starts.map((start) => [isoDay(start), {
    week_start: isoDay(start), sessions: 0, total_volume_kg: 0, duration_minutes: 0,
    working_sets: 0, total_reps: 0, muscle_group_volume_kg: {},
    planned_sessions: plannedDaysPerWeek, adherence_percent: null,
  }]));
  for (const session of ordered) {
    const bucket = buckets.get(isoDay(weekStart(new Date(session.started_at))));
    if (!bucket) continue;
    const summary = sessionSummary(session);
    bucket.sessions += 1;
    bucket.total_volume_kg = round2(bucket.total_volume_kg + summary.total_volume_kg);
    bucket.duration_minutes += session.duration_minutes || 0;
    bucket.working_sets += summary.working_sets;
    bucket.total_reps += summary.total_reps;
    for (const entry of session.exercises || []) {
      const volume = (entry.sets || []).reduce((sum, s) => sum + setVolume(s), 0);
      if (!volume) continue;
      const muscles = EXERCISES_BY_ID[entry.exercise_id]?.primary_muscles || ['unknown'];
      const share = volume / muscles.length; // split evenly; no double counting
      for (const muscle of muscles) {
        bucket.muscle_group_volume_kg[muscle] = round2(
          (bucket.muscle_group_volume_kg[muscle] || 0) + share);
      }
    }
  }
  const weekRows = starts.map((start) => {
    const bucket = buckets.get(isoDay(start));
    if (plannedDaysPerWeek) {
      bucket.adherence_percent = Math.min(100, Math.round((bucket.sessions / plannedDaysPerWeek) * 100));
    }
    return bucket;
  });
  const threshold = plannedDaysPerWeek || 1;
  const met = weekRows.map((row) => row.sessions >= threshold);
  let currentStreak = 0;
  for (let i = met.length - 1; i >= 0; i -= 1) {
    if (met[i]) currentStreak += 1;
    else if (i === met.length - 1 && currentStreak === 0) continue; // current week in progress
    else break;
  }
  let longestStreak = 0;
  let run = 0;
  for (const flag of met) { run = flag ? run + 1 : 0; longestStreak = Math.max(longestStreak, run); }
  const last4 = weekRows.slice(-4);
  const consistency = plannedDaysPerWeek && last4.length
    ? Math.min(100, Math.round(
      last4.reduce((sum, r) => sum + r.sessions, 0) / (plannedDaysPerWeek * last4.length) * 100))
    : null;
  return {
    weeks: weekRows,
    planned_days_per_week: plannedDaysPerWeek,
    current_week_streak: currentStreak,
    longest_week_streak: longestStreak,
    consistency_last_4_weeks_percent: consistency,
    total_sessions: ordered.length,
    note: TRACKING_SOURCE_NOTE,
  };
}

export function lastPerformance(sessions, key) {
  for (const session of [...sortedSessions(sessions)].reverse()) {
    for (const entry of session.exercises || []) {
      if (exerciseKey(entry) === key && (entry.sets || []).length) {
        return {
          session_id: session.id, started_at: session.started_at,
          exercise_id: entry.exercise_id || null,
          exercise_name: entry.exercise_name, sets: entry.sets,
        };
      }
    }
  }
  return null;
}

export function nextSessionRecommendation(sessions, key, {
  targetReps = null, targetSets = null, recoveryScore = null, pain = false,
} = {}) {
  const last = lastPerformance(sessions, key);
  if (!last) {
    return {
      exercise_key: key, action: 'no_history', suggested_load_kg: null,
      suggested_sets: targetSets || 3, suggested_reps: targetReps || 10,
      rationale: 'No logged history for this exercise yet; start light and log a baseline.',
      warnings: [], based_on: null, requires_confirmation: true,
    };
  }
  const working = last.sets.filter(isWorkingSet);
  const weighted = working.filter((s) => s.weight_kg);
  const topLoad = weighted.length ? Math.max(...weighted.map((s) => s.weight_kg)) : null;
  const topSets = topLoad ? weighted.filter((s) => s.weight_kg === topLoad) : working;
  const completedReps = topSets.map((s) => s.reps).filter(Boolean);
  const rpes = working.map((s) => s.rpe).filter(Boolean);
  const rpe = rpes.length ? Math.max(...rpes) : 7;
  let sessionPain = pain;
  let recovery = recoveryScore ?? 7;
  const source = sessions.find((s) => s.id === last.session_id);
  if (source) {
    sessionPain = sessionPain || Boolean(source.pain);
    if (recoveryScore === null && source.recovery_score) recovery = source.recovery_score;
  }
  const repsTarget = targetReps || (completedReps.length ? Math.max(...completedReps) : 10);
  const setsTarget = targetSets || Math.max(topSets.length, 1);
  const result = progressionRecommendation({
    exerciseId: EXERCISES_BY_ID[last.exercise_id] ? last.exercise_id : null,
    currentLoadKg: topLoad, targetReps: repsTarget, completedReps,
    targetSets: setsTarget, completedSets: topSets.length, rpe,
    recoveryScore: Math.max(1, Math.min(10, recovery)), pain: sessionPain,
  });
  return {
    exercise_key: key, exercise_name: last.exercise_name, ...result,
    suggested_sets: setsTarget, suggested_reps: repsTarget,
    based_on: {
      session_id: last.session_id, started_at: last.started_at, top_load_kg: topLoad,
      completed_reps: completedReps, max_rpe: rpe, recovery_score: recovery, pain: sessionPain,
    },
    requires_confirmation: true,
  };
}

// --- storage helpers (demo mode; Supabase sync lives in the panel) ---
export const trackingStorageKey = (userId) => `fittrack-tracking-v1:${userId || 'demo'}`;
export function loadSessions(userId) {
  try {
    const parsed = JSON.parse(localStorage.getItem(trackingStorageKey(userId)) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}
export function saveSessions(userId, sessions) {
  localStorage.setItem(trackingStorageKey(userId), JSON.stringify(sessions));
}
export const newId = (prefix = 'session') =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

// Clearly-labelled sample data — only loaded when the user explicitly clicks.
export function sampleSessions() {
  const day = (offset) => {
    const d = new Date(); d.setDate(d.getDate() - offset); d.setHours(18, 0, 0, 0);
    return d.toISOString();
  };
  const squat = (kg, reps) => ({
    exercise_id: 'barbell_back_squat', exercise_name: 'Barbell back squat',
    sets: reps.map((r) => ({ weight_kg: kg, reps: r, rpe: 7.5, completed: true, is_warmup: false })),
  });
  const bench = (kg, reps) => ({
    exercise_id: 'barbell_bench_press', exercise_name: 'Barbell bench press',
    sets: reps.map((r) => ({ weight_kg: kg, reps: r, rpe: 7, completed: true, is_warmup: false })),
  });
  return [
    { id: newId('sample'), sample: true, title: 'Sample — Lower body', started_at: day(14), duration_minutes: 55, pain: false, recovery_score: 8, energy_score: 8, sleep_score: 7, exercises: [squat(60, [8, 8, 7])] },
    { id: newId('sample'), sample: true, title: 'Sample — Upper body', started_at: day(11), duration_minutes: 50, pain: false, recovery_score: 8, energy_score: 7, sleep_score: 8, exercises: [bench(50, [8, 8, 8])] },
    { id: newId('sample'), sample: true, title: 'Sample — Lower body', started_at: day(7), duration_minutes: 58, pain: false, recovery_score: 7, energy_score: 8, sleep_score: 7, exercises: [squat(62.5, [8, 8, 8])] },
    { id: newId('sample'), sample: true, title: 'Sample — Upper body', started_at: day(4), duration_minutes: 52, pain: false, recovery_score: 8, energy_score: 8, sleep_score: 8, exercises: [bench(52.5, [8, 7, 7])] },
    { id: newId('sample'), sample: true, title: 'Sample — Lower body', started_at: day(1), duration_minutes: 60, pain: false, recovery_score: 9, energy_score: 9, sleep_score: 8, exercises: [squat(65, [8, 8, 6])] },
  ];
}
