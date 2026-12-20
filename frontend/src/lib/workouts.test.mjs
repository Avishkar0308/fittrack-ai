import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EXERCISES, EXERCISES_BY_ID, filterExercises, findExerciseSubstitutions,
  generateWorkoutPlan, progressionRecommendation,
} from './workouts.js';

const GYM_ONLY = new Set([
  'barbell', 'cable_machine', 'leg_press_machine', 'lat_pulldown_machine',
  'chest_press_machine', 'shoulder_press_machine', 'hamstring_curl_machine',
  'leg_extension_machine', 'treadmill', 'elliptical',
]);
const items = (plan) => plan.sessions.flatMap((session) => session.exercises);

test('shared exercise library is substantial and internally consistent', () => {
  assert.ok(EXERCISES.length >= 60);
  assert.deepEqual(
    [...new Set(EXERCISES.map((exercise) => exercise.category))].sort(),
    ['balance', 'cardio', 'core', 'legs', 'mobility', 'pull', 'push'],
  );
  assert.ok(EXERCISES.filter((exercise) => exercise.older_adult_friendly).length >= 30);
  for (const exercise of EXERCISES) {
    assert.ok(exercise.instructions.length && exercise.form_cues.length);
    assert.ok(exercise.common_mistakes.length);
    assert.equal(exercise.demonstration.type, 'planned');
    assert.equal(exercise.demonstration.media_url, null);
    for (const field of ['alternatives', 'progressions', 'regressions']) {
      for (const id of exercise[field]) assert.ok(EXERCISES_BY_ID[id], `${exercise.id} ${field} ${id}`);
    }
  }
});

test('library filters respect category, location and older-adult flag', () => {
  const results = filterExercises({ category: 'mobility', location: 'home', olderAdultFriendly: true });
  assert.ok(results.length > 0);
  assert.ok(results.every((exercise) => exercise.category === 'mobility'));
  assert.ok(results.every((exercise) => exercise.locations.includes('home')));
  assert.ok(filterExercises({ query: 'squat' }).length > 0);
});

test('home no-equipment beginner plan needs no gym equipment', () => {
  const plan = generateWorkoutPlan({
    goal: 'general_fitness', experience: 'beginner', workoutLocation: 'home',
    availableDaysPerWeek: 3, equipment: [],
  });
  assert.equal(plan.sessions.length, 3);
  assert.ok(plan.split.startsWith('Beginner full body'));
  for (const item of items(plan)) {
    assert.ok(!item.exercise.equipment.some((equipment) => GYM_ONLY.has(equipment)));
    assert.equal(item.exercise.difficulty, 'beginner');
    assert.ok(item.exercise.locations.includes('home'));
  }
});

test('gym advanced six-day plan is push pull legs twice', () => {
  const plan = generateWorkoutPlan({
    goal: 'gain_muscle', experience: 'advanced', workoutLocation: 'gym',
    availableDaysPerWeek: 6,
  });
  assert.equal(plan.split, 'Push / pull / legs ×2');
  assert.deepEqual(plan.rest_days, ['Sunday']);
  assert.ok(items(plan).some((item) => item.role === 'main' && item.sets === 4));
});

test('older-adult plan is low impact with balance and mobility', () => {
  const plan = generateWorkoutPlan({
    goal: 'general_fitness', experience: 'intermediate', ageYears: 72,
    workoutLocation: 'home', availableDaysPerWeek: 3,
    equipment: ['Resistance bands'], healthConsiderations: 'knee pain',
  });
  assert.equal(plan.inputs.older_adult_mode, true);
  const categories = new Set(items(plan).map((item) => item.exercise.category));
  assert.ok(categories.has('balance') && categories.has('mobility'));
  for (const item of items(plan)) {
    assert.equal(item.exercise.older_adult_friendly, true);
    assert.equal(item.exercise.impact_level, 'low');
    assert.ok(Number(item.effort_rpe.split('-').at(-1)) <= 6);
  }
});

test('schedules cover 1, 3, 5 and 6 days with rest days', () => {
  for (const days of [1, 3, 5, 6]) {
    const plan = generateWorkoutPlan({
      goal: 'strength', experience: 'intermediate', workoutLocation: 'gym',
      availableDaysPerWeek: days,
    });
    assert.equal(plan.sessions.length, days);
    assert.equal(plan.rest_days.length, 7 - days);
    assert.ok(plan.sessions.every((session) => session.exercises.length > 0));
    assert.ok(plan.sessions.every((session) => session.warm_up.length && session.cool_down.length));
  }
});

test('regeneration seed changes exercise selection', () => {
  const base = {
    goal: 'general_fitness', experience: 'beginner', workoutLocation: 'home',
    availableDaysPerWeek: 3, equipment: [],
  };
  const first = items(generateWorkoutPlan({ ...base, seed: 1 })).map((item) => item.exercise.id);
  const second = items(generateWorkoutPlan({ ...base, seed: 9 })).map((item) => item.exercise.id);
  assert.notDeepEqual(first, second);
});

test('substitutions respect home equipment, difficulty and cautions', () => {
  const alternatives = findExerciseSubstitutions({
    exerciseId: 'barbell_bench_press', location: 'home', equipment: ['Dumbbells', 'Resistance bands'],
    experience: 'beginner', cautions: ['wrist'],
  });
  assert.ok(alternatives.length > 0);
  for (const alternative of alternatives) {
    assert.equal(alternative.category, 'push');
    assert.equal(alternative.difficulty, 'beginner');
    assert.ok(!alternative.caution_tags.includes('wrist'));
    assert.ok(!alternative.equipment.some((equipment) => GYM_ONLY.has(equipment)));
  }
});

test('progression rules: pain stops, fatigue deloads, easy top sets progress', () => {
  assert.equal(progressionRecommendation({
    currentLoadKg: 60, targetReps: 10, completedReps: [10, 10, 10],
    rpe: 6, recoveryScore: 9, pain: true,
  }).action, 'stop_and_seek_guidance');
  assert.equal(progressionRecommendation({
    currentLoadKg: 60, targetReps: 10, completedReps: [7, 6, 6],
    rpe: 9.5, recoveryScore: 4,
  }).action, 'deload');
  const increase = progressionRecommendation({
    exerciseId: 'barbell_back_squat', currentLoadKg: 100, targetReps: 5,
    completedReps: [5, 5, 5], rpe: 7, recoveryScore: 8,
  });
  assert.equal(increase.action, 'consider_small_load_increase');
  assert.equal(increase.suggested_load_kg, 105);
  assert.equal(progressionRecommendation({
    currentLoadKg: 40, targetReps: 10, completedReps: [10, 10, 10],
    rpe: 8.5, recoveryScore: 7,
  }).action, 'add_reps');
});

test('invalid inputs throw', () => {
  assert.throws(() => generateWorkoutPlan({ availableDaysPerWeek: 8 }));
  assert.throws(() => generateWorkoutPlan({ goal: 'fly' }));
  assert.throws(() => progressionRecommendation({ rpe: 11 }));
});
