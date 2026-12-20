import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePrs, detectNewPrs, estimated1rm, exerciseSeries, kgToLb, lbToKg,
  loadSessions, nextSessionRecommendation, sampleSessions, saveSessions,
  sessionSummary, setVolume, weeklySummary,
} from './tracking.js';

const wset = (weight, reps, extra = {}) => ({
  weight_kg: weight, reps, completed: true, is_warmup: false, ...extra,
});
const session = (id, day, sets, extra = {}) => ({
  id, title: `Session ${id}`, started_at: `2026-12-${String(day).padStart(2, '0')}T18:00:00.000Z`,
  duration_minutes: 60,
  exercises: [{ exercise_id: 'barbell_back_squat', exercise_name: 'Barbell back squat', sets }],
  ...extra,
});
const HISTORY = [
  session('s1', 1, [wset(40, 5, { is_warmup: true }), wset(60, 8), wset(60, 8), wset(60, 7)]),
  session('s2', 4, [wset(62.5, 8), wset(62.5, 8), wset(62.5, 6)]),
  session('s3', 8, [wset(65, 8), wset(65, 8), wset(65, 6)]),
];
const records = (sessions) => Object.fromEntries(
  computePrs(sessions)[0].records.map((r) => [r.record_type, r]));

test('estimated 1RM uses Epley with a 12-rep cap', () => {
  assert.equal(estimated1rm(100, 1), 100);
  assert.equal(estimated1rm(60, 10), 80);
  assert.equal(estimated1rm(60, 13), null);
  assert.equal(estimated1rm(null, 8), null);
});

test('kg/lb conversion round-trips', () => {
  assert.ok(Math.abs(lbToKg(kgToLb(60)) - 60) < 0.01);
});

test('volume excludes warm-up and incomplete sets', () => {
  assert.equal(setVolume(wset(60, 8)), 480);
  assert.equal(setVolume(wset(60, 8, { is_warmup: true })), 0);
  assert.equal(setVolume(wset(60, 8, { completed: false })), 0);
});

test('PRs computed from history', () => {
  const r = records(HISTORY);
  assert.equal(r.max_weight.value, 65);
  assert.equal(r.max_reps_at_weight.value, 8);
  assert.equal(r.max_reps_at_weight.weight_kg, 65);
  assert.equal(r.max_volume_set.value, 520);
  assert.equal(r.max_session_volume.value, 65 * 22);
  assert.equal(computePrs(HISTORY)[0].is_baseline_only, false);
});

test('first log is a baseline, ties are not PRs', () => {
  const first = detectNewPrs([], HISTORY[0]);
  assert.equal(first.is_first_log, true);
  assert.equal(first.new_prs.length, 0);
  assert.ok(first.baselines.length > 0);
  const tie = detectNewPrs(HISTORY, session('s4', 11, [wset(65, 8)]));
  assert.equal(tie.new_prs.length, 0);
  const pr = detectNewPrs(HISTORY, session('s5', 11, [wset(70, 5)]));
  assert.ok(pr.new_prs.some((r) => r.record_type === 'max_weight' && r.previous_value === 65));
});

test('edit/delete recomputes PRs with no stale records', () => {
  assert.equal(records(HISTORY.slice(0, 2)).max_weight.value, 62.5);
  const edited = [HISTORY[0], HISTORY[1], session('s3', 8, [wset(50, 8)])];
  assert.equal(records(edited).max_weight.value, 62.5);
});

test('series and session summary', () => {
  const series = exerciseSeries(HISTORY, 'barbell_back_squat');
  assert.equal(series.points.length, 3);
  assert.equal(series.points[0].volume_kg, 60 * 23);
  assert.ok(series.points[2].best_estimated_1rm_kg > series.points[0].best_estimated_1rm_kg);
  assert.equal(sessionSummary(HISTORY[0]).working_sets, 3);
});

test('weekly summary adherence and muscle split', () => {
  const result = weeklySummary(HISTORY, {
    plannedDaysPerWeek: 2, weeks: 3, referenceDate: '2026-12-13',
  });
  const byWeek = Object.fromEntries(result.weeks.map((w) => [w.week_start, w]));
  assert.equal(byWeek['2026-11-30'].sessions, 2);
  assert.equal(byWeek['2026-11-30'].adherence_percent, 100);
  assert.equal(byWeek['2026-12-07'].adherence_percent, 50);
  const muscleTotal = Object.values(byWeek['2026-11-30'].muscle_group_volume_kg)
    .reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(muscleTotal - byWeek['2026-11-30'].total_volume_kg) < 0.1);
});

test('next-session recommendation: progress, pain stop, deload', () => {
  const easy = [session('s1', 1, [wset(60, 8, { rpe: 6.5 }), wset(60, 8, { rpe: 7 }), wset(60, 8, { rpe: 7 })], { recovery_score: 8 })];
  const rec = nextSessionRecommendation(easy, 'barbell_back_squat');
  assert.equal(rec.action, 'consider_small_load_increase');
  assert.equal(rec.suggested_load_kg, 63);
  assert.equal(rec.requires_confirmation, true);
  const painful = [session('s1', 1, [wset(60, 8, { rpe: 6 })], { pain: true })];
  assert.equal(nextSessionRecommendation(painful, 'barbell_back_squat').action,
    'stop_and_seek_guidance');
  const tired = [session('s1', 1, [wset(60, 8, { rpe: 8 })], { recovery_score: 3 })];
  assert.equal(nextSessionRecommendation(tired, 'barbell_back_squat').action, 'deload');
  assert.equal(nextSessionRecommendation([], 'barbell_back_squat').action, 'no_history');
});

test('storage round-trip and labelled sample data', () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
  };
  saveSessions('user-1', HISTORY);
  assert.equal(loadSessions('user-1').length, 3);
  assert.equal(loadSessions('nobody').length, 0);
  const samples = sampleSessions();
  assert.ok(samples.every((s) => s.sample && s.title.startsWith('Sample')));
  assert.ok(computePrs(samples).length >= 2);
});
