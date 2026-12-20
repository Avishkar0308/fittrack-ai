// Phase 7 supplement education frontend tests (mirrors backend tests).
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BANNED_PRESCRIPTIVE_PHRASES, HIGH_RISK, SUPPLEMENTS,
  adherenceLast7Days, educationalGuidance, filterSupplements, loadStack,
  safetyCheckStack, saveStack,
} from './supplements.js';

const PERFORMANCE_IDS = ['creatine_monohydrate', 'caffeine', 'beta_alanine',
  'citrulline', 'ashwagandha'];
const discussIds = (r) => new Set(r.may_be_worth_discussing.map((i) => i.supplement_id));
const avoidIds = (r) => new Set(
  r.avoid_or_seek_professional_advice.map((i) => i.supplement_id));

function assertNoPrescriptiveLanguage(result) {
  const text = JSON.stringify(result).toLowerCase();
  BANNED_PRESCRIPTIVE_PHRASES.forEach((phrase) => {
    assert.ok(!text.includes(phrase), phrase);
  });
}

test('database integrity', () => {
  assert.equal(SUPPLEMENTS.length, 20);
  SUPPLEMENTS.forEach((item) => {
    assert.ok(['strong', 'moderate', 'limited', 'mixed'].includes(item.evidence_level));
    assert.ok(item.food_alternatives.length > 0);
    assert.ok(item.avoid_or_seek_advice.length > 0);
    assert.ok(item.interaction_prompts.length > 0);
  });
  const testFirst = SUPPLEMENTS.filter((i) => i.test_first).map((i) => i.id);
  ['iron', 'vitamin_d', 'vitamin_b12'].forEach(
    (id) => assert.ok(testFirst.includes(id)));
  assert.ok(HIGH_RISK.length >= 5);
  const blob = JSON.stringify(HIGH_RISK).toLowerCase();
  ['mg per day', 'cycle length', 'inject', 'dosage'].forEach(
    (term) => assert.ok(!blob.includes(term), term));
});

test('filters', () => {
  assert.deepEqual(filterSupplements({ query: 'creatine' }).map((i) => i.id),
    ['creatine_monohydrate']);
  const vegan = filterSupplements({ dietaryPreference: 'vegan' });
  assert.ok(vegan.length > 0 && vegan.every((i) => i.vegan === 'yes'));
  assert.ok(!vegan.some((i) => i.id === 'whey_protein'));
  assert.ok(filterSupplements({ evidenceLevel: 'strong' })
    .every((i) => i.evidence_level === 'strong'));
  assert.equal(filterSupplements({ query: 'nonexistent-xyz' }).length, 0);
});

test('vegan protein gap guidance', () => {
  const result = educationalGuidance({
    goal: 'gain_muscle', dietaryPreference: 'vegan', ageYears: 28,
    proteinTargetG: 140, averageProteinIntakeG: 85,
  });
  assert.equal(result.protein_gap_g_per_day, 55);
  assert.equal(result.performance_suggestions_suppressed, false);
  assert.ok(discussIds(result).has('plant_protein'));
  assert.ok(discussIds(result).has('vitamin_b12'));
  assert.ok(discussIds(result).has('creatine_monohydrate'));
  assert.ok(avoidIds(result).has('iron'));
  assertNoPrescriptiveLanguage(result);
});

test('caution groups suppress performance suggestions', () => {
  const scenarios = [
    { ageYears: 68 },
    { ageYears: 30, hasMedicalCondition: true },
    { ageYears: 30, takesMedication: true },
    { ageYears: 30, healthConsiderations: 'on metformin tablets' },
    { ageYears: 16 },
    { ageYears: 29, isPregnantOrBreastfeeding: true },
  ];
  scenarios.forEach((kwargs) => {
    const result = educationalGuidance({
      goal: 'gain_muscle', dietaryPreference: 'vegetarian',
      proteinTargetG: 140, averageProteinIntakeG: 80, ...kwargs,
    });
    assert.equal(result.performance_suggestions_suppressed, true);
    PERFORMANCE_IDS.forEach((id) => {
      assert.ok(!discussIds(result).has(id), id);
      assert.ok(avoidIds(result).has(id), id);
    });
    assert.ok(result.warnings.some((w) => w.severity === 'important'));
    assertNoPrescriptiveLanguage(result);
  });
});

test('missing protein data stays missing', () => {
  const result = educationalGuidance({ goal: 'general_fitness', ageYears: 30 });
  assert.equal(result.protein_gap_g_per_day, null);
});

test('safety check flags high-risk and duplicate caffeine', () => {
  const result = safetyCheckStack([
    { id: '1', name: 'Pre-workout' },
    { id: '2', name: 'Coffee' },
    { id: '3', name: 'Ostarine' },
  ], { ageYears: 30 });
  const codes = result.flags.map((f) => f.code);
  assert.ok(codes.includes('high_risk_product'));
  assert.ok(codes.includes('duplicate_caffeine'));
  assert.equal(result.flags[0].severity, 'high');
});

test('safety check caution discussion and dose flags', () => {
  const result = safetyCheckStack([
    { id: '1', name: 'Ashwagandha', supplement_id: 'ashwagandha' },
    { id: '2', name: 'Caffeine tablets', supplement_id: 'caffeine',
      dose_amount: 600, dose_unit: 'mg', discussed_with_professional: true },
  ], { ageYears: 70 });
  const codes = result.flags.map((f) => f.code);
  assert.ok(codes.includes('professional_discussion_missing'));
  assert.ok(codes.includes('caffeine_dose_high'));
});

test('clean stack has no flags and inactive entries are ignored', () => {
  const result = safetyCheckStack([
    { id: '1', name: 'Creatine monohydrate', supplement_id: 'creatine_monohydrate' },
    { id: '2', name: 'Ostarine', active: false },
  ], { ageYears: 30 });
  assert.equal(result.entry_count, 1);
  assert.deepEqual(result.flags, []);
});

test('stack storage round-trip and adherence', () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
  };
  const entry = {
    id: 's1', name: 'Creatine monohydrate',
    taken_dates: ['2026-12-18', '2026-12-19', '2026-12-20'],
  };
  saveStack('user-1', [entry]);
  assert.deepEqual(loadStack('user-1'), [entry]);
  assert.deepEqual(loadStack('nobody'), []);
  const adherence = adherenceLast7Days(entry, new Date('2026-12-20T12:00:00Z'));
  assert.equal(adherence.days_taken, 3);
  assert.equal(adherence.percent, 43);
});
