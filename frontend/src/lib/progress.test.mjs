// Phase 6 body-progress frontend tests (mirrors backend test_progress.py).
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyseProgress, cmToIn, currentRollingAverage, entryWarnings, inToCm,
  kgToLb, lbToKg, loadEntries, periodComparison, progressSeries,
  rollingAverageSeries, sampleEntries, saveEntries, weightTrend,
} from './progress.js';

const entry = (day, weight, extra = {}) => ({
  id: `e-${day}-${weight}`, measured_on: day, weight_kg: weight, ...extra,
});
const WEEKLY = [
  entry('2026-11-22', 80.0, { waist_cm: 92 }),
  entry('2026-11-29', 79.4, { waist_cm: 91 }),
  entry('2026-12-06', 79.0, { waist_cm: 90.5 }),
  entry('2026-12-13', 78.5, { waist_cm: 90 }),
  entry('2026-12-20', 78.0, { waist_cm: 89 }),
];

test('unit conversion round-trips', () => {
  assert.equal(lbToKg(kgToLb(80)), 80);
  assert.equal(cmToIn(2.54), 1);
  assert.ok(Math.abs(inToCm(cmToIn(90)) - 90) <= 0.02);
});

test('rolling average smooths daily fluctuation', () => {
  const daily = [80.0, 80.8, 79.6, 80.2, 79.8, 80.4, 79.9]
    .map((w, i) => entry(`2026-12-${14 + i}`, w));
  const series = rollingAverageSeries(daily, 'weight_kg', 7);
  assert.equal(series.at(-1).entries_in_window, 7);
  assert.equal(series.at(-1).average, 80.1);
  assert.equal(currentRollingAverage(WEEKLY, 'weight_kg', 7).sufficient, false);
  assert.equal(currentRollingAverage([], 'weight_kg', 7), null);
});

test('weekly and monthly comparisons', () => {
  const week = periodComparison(WEEKLY, 7);
  assert.equal(week.status, 'ok');
  assert.equal(week.weight_change_kg, -0.5);
  assert.equal(week.measurement_changes_cm.waist_cm, -1);
  const month = periodComparison(WEEKLY, 28);
  assert.equal(month.weight_change_kg, -2);
  assert.equal(month.rate_kg_per_week, -0.5);
});

test('sparse data returns insufficient_data, not a stretched comparison', () => {
  assert.equal(periodComparison([], 28).status, 'insufficient_data');
  const sparse = [entry('2026-10-01', 82), entry('2026-12-20', 78)];
  assert.equal(periodComparison(sparse, 28).status, 'insufficient_data');
  assert.equal(weightTrend(WEEKLY.slice(0, 2)).status, 'insufficient_data');
});

test('trend direction with uncertainty', () => {
  const trend = weightTrend(WEEKLY);
  assert.equal(trend.status, 'ok');
  assert.equal(trend.direction, 'losing');
  assert.ok(trend.slope_kg_per_week < -0.4);
  assert.ok(trend.residual_sd_kg !== null);
});

test('goal interpretation and missing context', () => {
  const result = analyseProgress(WEEKLY, { goal: 'lose_fat', heightCm: 172 });
  const codes = result.insights.map((i) => i.code);
  assert.ok(codes.includes('on_track_loss'));
  assert.ok(codes.includes('strength_missing'));
  assert.ok(codes.includes('nutrition_missing'));
  assert.equal(result.waist_to_height.ratio, Math.round((89 / 172) * 1000) / 1000);
});

test('rapid loss is flagged with professional guidance', () => {
  const crashing = [90, 88.5, 87, 85.5, 84].map(
    (w, i) => entry(['2026-11-22', '2026-11-29', '2026-12-06', '2026-12-13', '2026-12-20'][i], w));
  const codes = analyseProgress(crashing, { goal: 'lose_fat' }).insights.map((i) => i.code);
  assert.ok(codes.includes('rapid_loss'));
});

test('implausible jumps warn but normal entries do not', () => {
  assert.deepEqual(
    entryWarnings(entry('2026-12-21', 74), WEEKLY).map((w) => w.code),
    ['large_weight_jump']);
  assert.deepEqual(entryWarnings(entry('2026-12-27', 77.6, { waist_cm: 88.5 }), WEEKLY), []);
});

test('duplicate dates and delete recompute', () => {
  const withDuplicate = [...WEEKLY, entry('2026-12-20', 78.3, { waist_cm: 89.2 })];
  const result = analyseProgress(withDuplicate, { goal: 'lose_fat' });
  assert.deepEqual(result.duplicate_dates, ['2026-12-20']);
  assert.equal(result.latest.weight_kg, 78.3);
  const trimmed = analyseProgress(WEEKLY.slice(0, -1), { goal: 'lose_fat' });
  assert.equal(trimmed.latest.weight_kg, 78.5);
});

test('series shape, sample labelling and storage round-trip', () => {
  const series = progressSeries(WEEKLY);
  assert.equal(series.weight_points.length, 5);
  assert.equal(series.measurements.waist_cm.length, 5);
  assert.deepEqual(series.measurements.neck_cm, []);
  const sample = sampleEntries();
  assert.ok(sample.every((e) => e.sample && e.notes === 'Sample entry'));
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
  };
  saveEntries('user-1', WEEKLY);
  assert.deepEqual(loadEntries('user-1'), WEEKLY);
  assert.deepEqual(loadEntries('nobody'), []);
});
