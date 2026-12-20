import exercisesData from '../../../shared/exercises.json' with { type: 'json' };

export const EXERCISES = exercisesData.exercises;
export const EXERCISE_SOURCE_NOTE = exercisesData.source_note;
export const EXERCISES_BY_ID = Object.fromEntries(EXERCISES.map((exercise) => [exercise.id, exercise]));

const DIFFICULTY_RANK = { beginner: 0, intermediate: 1, advanced: 2 };
const HOUSEHOLD_EQUIPMENT = new Set(['bodyweight', 'chair', 'wall', 'step']);
const ALL_EQUIPMENT = new Set(EXERCISES.flatMap((exercise) => exercise.equipment));
const EQUIPMENT_SYNONYMS = {
  dumbbell: 'dumbbells', dumbbells: 'dumbbells',
  'resistance band': 'resistance_band', 'resistance bands': 'resistance_band',
  band: 'resistance_band', bands: 'resistance_band',
  'pull up bar': 'pull_up_bar', 'pull-up bar': 'pull_up_bar', 'pullup bar': 'pull_up_bar',
  bench: 'bench', kettlebell: 'kettlebell', 'yoga mat': 'yoga_mat',
  'stationary cycle': 'stationary_cycle', 'exercise bike': 'stationary_cycle',
  'full gym access': 'full_gym', gym: 'full_gym', barbell: 'barbell',
  'cable machine': 'cable_machine', chair: 'chair', step: 'step',
};
const CAUTION_KEYWORDS = {
  knee: ['knee', 'knees', 'acl', 'meniscus'],
  back: ['back pain', 'lower back', 'spine', 'spinal', 'disc', 'sciatica'],
  shoulder: ['shoulder', 'rotator cuff'],
  wrist: ['wrist', 'carpal'],
  elbow: ['elbow', 'tennis elbow', 'golfer'],
  ankle: ['ankle'],
  hip: ['hip pain', 'hip replacement'],
  neck: ['neck'],
  balance: ['balance', 'falls', 'falling', 'dizziness', 'vertigo'],
  hamstring: ['hamstring'],
};
const MEDICAL_KEYWORDS = [
  'heart', 'cardiac', 'blood pressure', 'hypertension', 'diabetes', 'asthma',
  'arthritis', 'osteoporosis', 'pregnan', 'surgery', 'joint replacement',
  'doctor', 'medical', 'condition', 'injury', 'pain',
];
const WEEKDAYS = {
  1: ['Monday'], 2: ['Monday', 'Thursday'],
  3: ['Monday', 'Wednesday', 'Friday'],
  4: ['Monday', 'Tuesday', 'Thursday', 'Friday'],
  5: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
  6: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  7: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
};
const ALL_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const SESSION_SLOTS = {
  full_body: [
    ['Squat pattern', ['legs'], ['squat'], [], 'main'],
    ['Push', ['push'], ['horizontal_push'], [], 'main'],
    ['Pull', ['pull'], ['horizontal_pull', 'vertical_pull'], [], 'main'],
    ['Hinge / glutes', ['legs'], ['hinge'], [], 'accessory'],
    ['Core', ['core'], [], [], 'accessory'],
    ['Conditioning or mobility', ['cardio', 'mobility'], [], [], 'finisher'],
  ],
  upper: [
    ['Horizontal push', ['push'], ['horizontal_push'], [], 'main'],
    ['Horizontal pull', ['pull'], ['horizontal_pull'], [], 'main'],
    ['Vertical push', ['push'], ['vertical_push'], [], 'accessory'],
    ['Vertical pull', ['pull'], ['vertical_pull'], [], 'accessory'],
    ['Arms', ['push', 'pull'], ['isolation_push', 'isolation_pull'], [], 'accessory'],
    ['Core', ['core'], [], [], 'accessory'],
  ],
  lower: [
    ['Squat pattern', ['legs'], ['squat'], [], 'main'],
    ['Hinge pattern', ['legs'], ['hinge'], [], 'main'],
    ['Single-leg strength', ['legs'], ['lunge'], [], 'accessory'],
    ['Hamstrings / glutes', ['legs'], ['knee_flexion', 'hinge'], [], 'accessory'],
    ['Calves', ['legs'], ['calf_raise'], [], 'accessory'],
    ['Core', ['core'], [], [], 'accessory'],
  ],
  push: [
    ['Chest press', ['push'], ['horizontal_push'], ['chest'], 'main'],
    ['Shoulder press', ['push'], ['vertical_push'], ['shoulders'], 'main'],
    ['Chest / shoulder isolation', ['push'], ['isolation_push'], [], 'accessory'],
    ['Triceps', ['push'], ['isolation_push'], ['triceps'], 'accessory'],
    ['Core', ['core'], [], [], 'accessory'],
  ],
  pull: [
    ['Vertical pull', ['pull'], ['vertical_pull'], ['back'], 'main'],
    ['Horizontal pull', ['pull'], ['horizontal_pull'], ['back'], 'main'],
    ['Rear delts / upper back', ['pull'], ['horizontal_pull', 'isolation_pull'], ['shoulders'], 'accessory'],
    ['Biceps', ['pull'], ['isolation_pull'], ['biceps'], 'accessory'],
    ['Core / carry', ['core'], ['carry', 'core_anti_rotation', 'core_anti_extension'], [], 'accessory'],
  ],
  legs: [
    ['Squat pattern', ['legs'], ['squat'], [], 'main'],
    ['Hinge pattern', ['legs'], ['hinge'], [], 'main'],
    ['Single-leg strength', ['legs'], ['lunge'], [], 'accessory'],
    ['Hamstrings', ['legs'], ['knee_flexion', 'hinge'], ['hamstrings'], 'accessory'],
    ['Calves', ['legs'], ['calf_raise'], ['calves'], 'accessory'],
    ['Core', ['core'], [], [], 'accessory'],
  ],
  mobility: [
    ['Spine mobility', ['mobility'], ['mobility'], ['spine', 'upper_back'], 'mobility'],
    ['Shoulder mobility', ['mobility'], ['mobility'], ['shoulders', 'chest'], 'mobility'],
    ['Hip mobility', ['mobility'], ['mobility'], ['hips', 'hamstrings'], 'mobility'],
    ['Ankle / calf mobility', ['mobility'], ['mobility'], ['ankles', 'calves'], 'mobility'],
    ['Balance', ['balance'], ['balance', 'hinge'], [], 'mobility'],
    ['Gentle core', ['core'], ['core_anti_extension'], [], 'mobility'],
  ],
  cardio_mobility: [
    ['Low-impact cardio', ['cardio'], ['cardio_steady', 'cardio_interval'], [], 'finisher'],
    ['Balance', ['balance'], ['balance', 'hinge'], [], 'mobility'],
    ['Mobility', ['mobility'], ['mobility'], [], 'mobility'],
    ['Gentle core', ['core'], [], [], 'mobility'],
  ],
  older_full_body: [
    ['Sit-to-stand / legs', ['legs'], ['squat'], [], 'main'],
    ['Push', ['push'], ['horizontal_push'], [], 'main'],
    ['Pull', ['pull'], ['horizontal_pull', 'vertical_pull'], [], 'main'],
    ['Hinge / glutes', ['legs'], ['hinge'], [], 'accessory'],
    ['Balance', ['balance'], ['balance', 'hinge'], [], 'mobility'],
    ['Mobility', ['mobility'], ['mobility'], [], 'mobility'],
  ],
};

function hash32(text) {
  let value = 2166136261;
  for (const char of text) {
    value ^= char.codePointAt(0);
    value = Math.imul(value, 16777619) >>> 0;
  }
  return value;
}

export function normaliseEquipment(equipment = []) {
  const result = new Set();
  const list = Array.isArray(equipment) ? equipment : String(equipment || '').split(',');
  for (const raw of list) {
    const term = String(raw).trim().toLowerCase().replace(/\s+/g, ' ');
    if (term) result.add(EQUIPMENT_SYNONYMS[term] || term.replaceAll(' ', '_').replaceAll('-', '_'));
  }
  return result;
}

export function availableEquipment(location, equipment = []) {
  const owned = normaliseEquipment(equipment);
  if (location === 'gym' || location === 'both' || owned.has('full_gym')) {
    return new Set([...ALL_EQUIPMENT, ...owned]);
  }
  return new Set([...HOUSEHOLD_EQUIPMENT, ...owned]);
}

export function extractCautions(...texts) {
  const combined = texts.filter(Boolean).join(' ').toLowerCase();
  return new Set(Object.entries(CAUTION_KEYWORDS)
    .filter(([, keywords]) => keywords.some((keyword) => combined.includes(keyword)))
    .map(([caution]) => caution));
}

function hasMedicalFlag(texts, flags) {
  if (flags.some(Boolean)) return true;
  const combined = texts.filter(Boolean).join(' ').toLowerCase();
  return MEDICAL_KEYWORDS.some((keyword) => combined.includes(keyword));
}

export function exerciseIsAllowed(exercise, {
  location = 'both', equipment = [], maxDifficulty = 'advanced',
  conservative = false, olderAdult = false, cautions = [], strictCautions = false,
} = {}) {
  if (location !== 'both' && !exercise.locations.includes(location)) return false;
  const available = availableEquipment(location, equipment);
  const required = exercise.equipment.filter((item) => item !== 'yoga_mat');
  if (!required.every((item) => available.has(item))) return false;
  if (DIFFICULTY_RANK[exercise.difficulty] > DIFFICULTY_RANK[maxDifficulty]) return false;
  if (conservative && exercise.impact_level === 'high') return false;
  if (olderAdult && !exercise.older_adult_friendly) return false;
  const cautionSet = new Set(cautions);
  if (exercise.caution_tags.some((tag) => cautionSet.has(tag))) {
    if (strictCautions) return false;
    if (exercise.impact_level === 'high' || exercise.difficulty === 'advanced') return false;
  }
  return true;
}

export function filterExercises({
  query = '', category = '', muscle = '', equipment = '', location = '',
  difficulty = '', impactLevel = '', olderAdultFriendly = null, movementPattern = '',
} = {}) {
  const q = String(query || '').toLowerCase().trim();
  return EXERCISES.filter((exercise) => {
    const searchable = [
      exercise.name, exercise.category, exercise.movement_pattern,
      ...exercise.primary_muscles, ...exercise.secondary_muscles, ...exercise.equipment,
    ].join(' ').toLowerCase();
    if (q && !searchable.includes(q)) return false;
    if (category && exercise.category !== category) return false;
    if (muscle && ![...exercise.primary_muscles, ...exercise.secondary_muscles].includes(muscle)) return false;
    if (equipment && !exercise.equipment.includes(equipment)) return false;
    if (location && location !== 'both' && !exercise.locations.includes(location)) return false;
    if (difficulty && exercise.difficulty !== difficulty) return false;
    if (impactLevel && exercise.impact_level !== impactLevel) return false;
    if (olderAdultFriendly !== null && exercise.older_adult_friendly !== olderAdultFriendly) return false;
    if (movementPattern && exercise.movement_pattern !== movementPattern) return false;
    return true;
  }).sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
}

export function findExerciseSubstitutions({
  exerciseId, location = 'both', equipment = [], experience = 'beginner',
  cautions = [], ageYears = null, limit = 5,
} = {}) {
  const original = EXERCISES_BY_ID[exerciseId];
  if (!original) throw new Error(`Unknown exercise_id: ${exerciseId}`);
  const maxDifficulty = DIFFICULTY_RANK[experience] === undefined ? 'beginner' : experience;
  const older = Boolean(ageYears && ageYears >= 60);
  const allowed = (exercise) => exerciseIsAllowed(exercise, {
      location, equipment, maxDifficulty, conservative: older,
      olderAdult: older, cautions, strictCautions: true,
    });
  const sameCategory = EXERCISES.filter(
    (exercise) => exercise.category === original.category && allowed(exercise),
  );
  const pool = sameCategory.length ? sameCategory : EXERCISES;
  return pool
    .filter((exercise) => exercise.id !== exerciseId && exerciseIsAllowed(exercise, {
      location, equipment, maxDifficulty, conservative: older,
      olderAdult: older, cautions, strictCautions: true,
    }))
    .map((exercise) => {
      let score = 0;
      if (exercise.movement_pattern !== original.movement_pattern) score += 30;
      if (exercise.category !== original.category) score += 20;
      score -= exercise.primary_muscles.filter((muscle) => original.primary_muscles.includes(muscle)).length * 12;
      score += Math.abs(DIFFICULTY_RANK[exercise.difficulty] - DIFFICULTY_RANK[original.difficulty]) * 4;
      if (original.alternatives.includes(exercise.id)) score -= 8;
      if (exercise.impact_level === 'high') score += 6;
      return { ...exercise, similarity_score: Math.round(score * 100) / 100 };
    })
    .sort((a, b) => a.similarity_score - b.similarity_score || a.name.localeCompare(b.name))
    .slice(0, limit);
}

function splitFor({ goal, experience, days, conservative, olderAdult }) {
  if (goal === 'mobility') {
    const types = ['mobility', olderAdult ? 'older_full_body' : 'full_body', 'cardio_mobility'];
    const names = ['Mobility & balance', 'Gentle full body', 'Cardio & mobility'];
    return ['Mobility-focused week', Array.from({ length: days }, (_, i) => [types[i % 3], names[i % 3]])];
  }
  if (olderAdult || conservative) {
    if (days === 1) return ['Conservative full body', [['older_full_body', 'Full body foundations']]];
    if (days === 2) return ['Conservative full body ×2', [['older_full_body', 'Full body A'], ['older_full_body', 'Full body B']]];
    if (days === 3) return ['Conservative full body + mobility', [
      ['older_full_body', 'Full body A'], ['cardio_mobility', 'Cardio, balance & mobility'], ['older_full_body', 'Full body B'],
    ]];
    const pattern = [
      ['older_full_body', 'Full body A'], ['cardio_mobility', 'Cardio, balance & mobility'],
      ['older_full_body', 'Full body B'], ['mobility', 'Mobility & balance'],
    ];
    return ['Conservative strength + mobility', Array.from({ length: days }, (_, i) => pattern[i % pattern.length])];
  }
  if (experience === 'beginner') {
    if (days <= 3) {
      const names = ['Full body A', 'Full body B', 'Full body C'];
      return [`Beginner full body ×${days}`, Array.from({ length: days }, (_, i) => ['full_body', names[i]])];
    }
    const pattern = [
      ['full_body', 'Full body A'], ['cardio_mobility', 'Cardio & mobility'],
      ['full_body', 'Full body B'], ['mobility', 'Mobility & balance'],
      ['full_body', 'Full body C'], ['cardio_mobility', 'Cardio & mobility'],
      ['mobility', 'Recovery mobility'],
    ];
    return ['Beginner full body + conditioning', pattern.slice(0, days)];
  }
  if (days === 1) return ['Full body', [['full_body', 'Full body']]];
  if (days === 2) {
    return ['gain_muscle', 'strength'].includes(goal)
      ? ['Upper / lower', [['upper', 'Upper body'], ['lower', 'Lower body']]]
      : ['Full body ×2', [['full_body', 'Full body A'], ['full_body', 'Full body B']]];
  }
  if (days === 3) {
    return ['gain_muscle', 'strength'].includes(goal)
      ? ['Push / pull / legs', [['push', 'Push'], ['pull', 'Pull'], ['legs', 'Legs']]]
      : ['Full body ×3', [0, 1, 2].map((i) => ['full_body', `Full body ${String.fromCharCode(65 + i)}`])];
  }
  if (days === 4) return ['Upper / lower ×2', [
    ['upper', 'Upper body A'], ['lower', 'Lower body A'], ['upper', 'Upper body B'], ['lower', 'Lower body B'],
  ]];
  if (days === 5) return ['Push / pull / legs + upper / lower', [
    ['push', 'Push'], ['pull', 'Pull'], ['legs', 'Legs'], ['upper', 'Upper body'], ['lower', 'Lower body'],
  ]];
  if (days === 6) return ['Push / pull / legs ×2', [
    ['push', 'Push A'], ['pull', 'Pull A'], ['legs', 'Legs A'],
    ['push', 'Push B'], ['pull', 'Pull B'], ['legs', 'Legs B'],
  ]];
  return ['Push / pull / legs ×2 + recovery', [
    ['push', 'Push A'], ['pull', 'Pull A'], ['legs', 'Legs A'], ['mobility', 'Recovery mobility'],
    ['push', 'Push B'], ['pull', 'Pull B'], ['legs', 'Legs B'],
  ]];
}

function prescription(exercise, { role, goal, experience, conservative }) {
  const category = exercise.category;
  if (['mobility', 'balance'].includes(category) || role === 'mobility') {
    return {
      sets: 2, reps: exercise.default_reps, duration_seconds: exercise.default_duration_seconds,
      rest_seconds: 30, effort_rpe: '3-4',
      effort_guidance: 'Gentle effort; mild stretch or balance challenge only, never sharp pain.',
    };
  }
  if (category === 'cardio' || role === 'finisher') {
    if (exercise.movement_pattern === 'cardio_steady') {
      let minutes = conservative ? 15 : 20;
      if (goal === 'lose_fat' && !conservative) minutes = 25;
      return {
        sets: 1, reps: null, duration_seconds: minutes * 60, rest_seconds: 0, effort_rpe: '5-6',
        effort_guidance: 'Steady pace using the talk test: short sentences should be possible.',
      };
    }
    return {
      sets: conservative ? 3 : 4, reps: exercise.default_reps,
      duration_seconds: exercise.default_duration_seconds || 40,
      rest_seconds: 45, effort_rpe: conservative ? '5-6' : '6-7',
      effort_guidance: 'Challenging but controlled intervals; recover fully between rounds.',
    };
  }
  let sets; let reps; let rest; let rpe;
  if (conservative) {
    sets = 2; reps = '8-12'; rest = 90; rpe = '5-6';
  } else if (goal === 'strength') {
    if (experience === 'beginner') {
      sets = role === 'main' ? 3 : 2;
      reps = role === 'main' ? '5-8' : '8-10'; rest = role === 'main' ? 120 : 75; rpe = '6-7';
    } else {
      sets = role === 'main' ? 4 : 3;
      reps = role === 'main' ? '4-6' : '8-10'; rest = role === 'main' ? 150 : 90; rpe = '7-8';
    }
  } else if (goal === 'gain_muscle') {
    sets = role === 'main' && experience === 'advanced' ? 4 : 3;
    reps = '8-12'; rest = 75; rpe = '7-8';
  } else if (goal === 'lose_fat') {
    sets = role === 'main' ? 3 : 2; reps = '10-15'; rest = 60; rpe = '6-7';
  } else {
    sets = role === 'main' ? 3 : 2; reps = '8-12'; rest = 75; rpe = '6-7';
  }
  if (exercise.default_reps?.includes('each side')) reps = `${reps} each side`;
  let duration = null;
  if (exercise.default_duration_seconds && category === 'core') {
    reps = null; duration = exercise.default_duration_seconds;
  }
  return {
    sets, reps, duration_seconds: duration, rest_seconds: rest, effort_rpe: rpe,
    effort_guidance: `Finish most sets feeling you could do about ${Math.max(1, 10 - Number(rpe.split('-').at(-1)))} more good reps. Stop a set if form breaks down or pain appears.`,
  };
}

export function generateWorkoutPlan({
  goal = 'general_fitness', experience = 'beginner', ageYears = null,
  workoutLocation = 'both', availableDaysPerWeek = 3, equipment = [],
  healthConsiderations = '', mobilityConsiderations = '',
  hasMedicalCondition = null, hasMobilityLimitation = null, seed = 1,
} = {}) {
  if (!['lose_fat', 'gain_muscle', 'maintain', 'general_fitness', 'strength', 'mobility'].includes(goal)) {
    throw new Error('Unsupported goal.');
  }
  if (DIFFICULTY_RANK[experience] === undefined) throw new Error('Unsupported experience level.');
  if (!['gym', 'home', 'both'].includes(workoutLocation)) throw new Error('Unsupported workout location.');
  if (!Number.isInteger(availableDaysPerWeek) || availableDaysPerWeek < 1 || availableDaysPerWeek > 7) {
    throw new Error('availableDaysPerWeek must be between 1 and 7.');
  }
  if (ageYears !== null && ageYears !== '' && (Number(ageYears) < 13 || Number(ageYears) > 110)) {
    throw new Error('ageYears must be between 13 and 110.');
  }
  const age = ageYears === null || ageYears === '' ? null : Number(ageYears);
  const olderAdult = Boolean(age && age >= 60);
  const medical = hasMedicalFlag(
    [healthConsiderations, mobilityConsiderations],
    [hasMedicalCondition, hasMobilityLimitation],
  );
  const conservative = olderAdult || medical || goal === 'mobility';
  const cautions = extractCautions(healthConsiderations, mobilityConsiderations);
  let maxDifficulty = experience;
  if (conservative && DIFFICULTY_RANK[maxDifficulty] > 1) maxDifficulty = 'intermediate';
  if (olderAdult) maxDifficulty = experience === 'beginner' ? 'beginner' : 'intermediate';

  const [splitName, sessionSpecs] = splitFor({
    goal, experience, days: availableDaysPerWeek, conservative, olderAdult,
  });
  const weekdays = WEEKDAYS[availableDaysPerWeek];
  let usedRecently = new Set();
  const sessions = sessionSpecs.map(([sessionType, sessionName], sessionIndex) => {
    const usedInSession = new Set();
    const planned = [];
    SESSION_SLOTS[sessionType].forEach(([slotLabel, categories, patterns, muscles, role], slotIndex) => {
      const candidatesFor = (cap, strict) => EXERCISES.filter((exercise) => {
        if (usedInSession.has(exercise.id)) return false;
        if (categories.length && !categories.includes(exercise.category)) return false;
        if (patterns.length && !patterns.includes(exercise.movement_pattern)) return false;
        if (muscles.length && !muscles.some((muscle) => exercise.primary_muscles.includes(muscle))) return false;
        return exerciseIsAllowed(exercise, {
          location: workoutLocation, equipment, maxDifficulty: cap,
          conservative, olderAdult, cautions, strictCautions: strict,
        });
      });
      let candidates = candidatesFor(maxDifficulty, false);
      if (!candidates.length && DIFFICULTY_RANK[maxDifficulty] < 2) candidates = candidatesFor('advanced', false);
      if (!candidates.length) {
        candidates = EXERCISES.filter((exercise) => !usedInSession.has(exercise.id)
          && (!categories.length || categories.includes(exercise.category))
          && exerciseIsAllowed(exercise, {
            location: workoutLocation, equipment, maxDifficulty: 'advanced',
            conservative, olderAdult: false, cautions, strictCautions: false,
          }));
      }
      if (!candidates.length) return;
      const score = (exercise) => {
        let value = (hash32(`${seed}:${sessionIndex}:${slotIndex}:${exercise.id}`) % 1000) / 100;
        if (usedRecently.has(exercise.id)) value += 25;
        if (exercise.caution_tags.some((tag) => cautions.has(tag))) value += 15;
        if (experience === 'beginner' && exercise.difficulty !== 'beginner') value += 8;
        if (experience === 'advanced' && role === 'main' && exercise.difficulty === 'beginner') value += 6;
        if (goal === 'strength' && role === 'main' && exercise.equipment.includes('barbell')) value -= 5;
        if (workoutLocation === 'home'
          && exercise.equipment.every((item) => HOUSEHOLD_EQUIPMENT.has(item) || item === 'yoga_mat')) value -= 2;
        if (olderAdult && exercise.older_adult_friendly) value -= 4;
        return value;
      };
      const chosen = [...candidates].sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name))[0];
      usedInSession.add(chosen.id);
      planned.push({
        slot: slotLabel, role, exercise: chosen,
        ...prescription(chosen, { role, goal, experience, conservative }),
        notes: chosen.caution_tags.some((tag) => cautions.has(tag)) || conservative
          ? 'Use support and a comfortable range; stop if pain appears.'
          : 'Keep 1-3 good reps in reserve on most sets.',
      });
    });
    usedRecently = usedInSession;
    let minutes = 10;
    planned.forEach((item) => {
      minutes += item.sets * ((item.duration_seconds || 45) / 60 + item.rest_seconds / 60);
    });
    return {
      day: weekdays[sessionIndex], name: sessionName, session_type: sessionType,
      focus: sessionName, estimated_duration_minutes: Math.round(minutes),
      warm_up: conservative
        ? ['2-3 minutes easy marching or cycling', 'Shoulder circles and gentle neck mobility',
          'Sit-to-stand practice x 5', 'Ankle rocks x 8 each side']
        : ['3-5 minutes easy cardio', 'Dynamic mobility for today\'s joints',
          '1-2 light warm-up sets of the first exercise'],
      exercises: planned,
      cool_down: ['2-3 minutes easy walking and breathing', 'Gentle stretches for the muscles trained today'],
    };
  });

  const setsByCategory = {};
  const muscleCoverage = {};
  sessions.forEach((session) => session.exercises.forEach((item) => {
    setsByCategory[item.exercise.category] = (setsByCategory[item.exercise.category] || 0) + item.sets;
    item.exercise.primary_muscles.forEach((muscle) => {
      muscleCoverage[muscle] = (muscleCoverage[muscle] || 0) + item.sets;
    });
  }));

  const warnings = [
    'This is an educational starting plan, not a medical or rehabilitation prescription.',
    'Stop and seek professional advice for sharp pain, chest pain, dizziness or unusual breathlessness.',
    'Demonstration media is planned; follow the written instructions and form cues.',
  ];
  if (olderAdult) {
    warnings.push('Older-adult mode: low-impact, balance and mobility emphasis with conservative volume. Consider clinician/physiotherapist guidance before starting.');
  } else if (medical) {
    warnings.push('Health/mobility considerations were recorded, so volume and impact are conservative. This does not replace professional guidance.');
  }
  if (experience === 'beginner' && availableDaysPerWeek >= 6) {
    warnings.push('Six or more days is ambitious for a beginner; several days are deliberately light mobility/conditioning and rest remains essential.');
  }
  if (availableDaysPerWeek === 7) {
    warnings.push('Seven available days does not mean seven hard sessions; recovery and mobility days are built in.');
  }
  if (cautions.size) {
    warnings.push(`Exercises were screened/penalised for recorded caution areas: ${[...cautions].sort().join(', ')}. This keyword screen is not a medical assessment.`);
  }

  return {
    name: `${splitName} — ${goal.replaceAll('_', ' ')}`,
    seed, split: splitName,
    inputs: {
      goal, experience, age_years: age, workout_location: workoutLocation,
      available_days_per_week: availableDaysPerWeek,
      equipment: [...normaliseEquipment(equipment)].sort(),
      conservative_mode: conservative, older_adult_mode: olderAdult,
      caution_areas: [...cautions].sort(),
    },
    sessions,
    rest_days: ALL_DAYS.filter((day) => !weekdays.includes(day)),
    summary: {
      sessions_per_week: sessions.length,
      estimated_weekly_minutes: sessions.reduce((sum, session) => sum + session.estimated_duration_minutes, 0),
      sets_by_category: setsByCategory,
      primary_muscle_weekly_sets: muscleCoverage,
    },
    progression_guidance: [
      'Add reps first within the prescribed range while form stays clean.',
      'When every set reaches the top of the range at RPE 7 or below with good recovery, consider a small load increase next time — never automatically.',
      'If RPE is 9+, recovery is poor, or pain appears, maintain or deload instead of progressing.',
    ],
    warnings,
    source_note: EXERCISE_SOURCE_NOTE,
  };
}

export function progressionRecommendation({
  exerciseId = null, currentLoadKg = null, targetReps = 10, completedReps = [],
  targetSets = 3, completedSets = null, rpe = 7, recoveryScore = 7,
  pain = false, painSeverity = null,
} = {}) {
  if (targetReps < 1 || targetSets < 1) throw new Error('targetReps and targetSets must be positive.');
  if (rpe < 1 || rpe > 10) throw new Error('rpe must be between 1 and 10.');
  if (recoveryScore < 1 || recoveryScore > 10) throw new Error('recoveryScore must be between 1 and 10.');
  const exercise = exerciseId ? EXERCISES_BY_ID[exerciseId] : null;
  if (exerciseId && !exercise) throw new Error(`Unknown exercise_id: ${exerciseId}`);
  const reps = completedReps || [];
  const setsDone = completedSets ?? (reps.length || targetSets);
  const minReps = reps.length ? Math.min(...reps) : targetReps;
  const allTop = reps.length > 0 && reps.every((value) => value >= targetReps) && setsDone >= targetSets;

  if (pain || (painSeverity !== null && painSeverity > 0)) {
    return {
      action: 'stop_and_seek_guidance', load_change_percent: null, suggested_load_kg: null,
      rep_guidance: 'Do not progress this exercise. Stop the movement that causes pain.',
      rationale: 'Pain overrides performance and recovery signals.',
      warnings: [
        'This is not a diagnosis. Seek qualified medical/physiotherapy guidance, especially for sharp, worsening or persistent pain.',
        'Use a pain-free alternative only if a professional advises it is appropriate.',
      ],
    };
  }
  if (recoveryScore <= 4 || rpe >= 9.5 || minReps <= targetReps - 3) {
    const change = recoveryScore <= 3 || rpe >= 9.5 ? -10 : -5;
    return {
      action: 'deload', load_change_percent: change,
      suggested_load_kg: currentLoadKg ? Math.round(currentLoadKg * (1 + change / 100) * 10) / 10 : null,
      rep_guidance: 'Reduce load or reps next session and prioritise sleep, food and recovery.',
      rationale: 'Effort/recovery signals suggest accumulated fatigue or a load that is currently too demanding.',
      warnings: ['Do not chase personal records while recovery is poor.'],
    };
  }
  if (allTop && rpe <= 7 && recoveryScore >= 7) {
    const change = exercise?.category === 'legs' ? 5 : 2.5;
    if (currentLoadKg) {
      return {
        action: 'consider_small_load_increase', load_change_percent: change,
        suggested_load_kg: Math.round(currentLoadKg * (1 + change / 100) * 2) / 2,
        rep_guidance: `Consider increasing load by about ${change}% next session only if form was clean.`,
        rationale: 'All sets reached the top of the range at manageable effort with good recovery.',
        warnings: ['Progression is a suggestion based on your feedback, never an automatic weight increase.'],
      };
    }
    return {
      action: 'consider_rep_or_variation_progression', load_change_percent: null, suggested_load_kg: null,
      rep_guidance: 'Consider adding 1-2 reps per set, slowing the tempo, or using the listed progression variation.',
      rationale: 'All sets reached the top of the range at manageable effort with good recovery.',
      warnings: ['Progression is a suggestion based on your feedback, never an automatic weight increase.'],
    };
  }
  if (allTop && rpe <= 8.5 && recoveryScore >= 6) {
    return {
      action: 'add_reps', load_change_percent: 0, suggested_load_kg: currentLoadKg,
      rep_guidance: 'Keep the same load and aim for 1 extra good rep on one or more sets.',
      rationale: 'Target reps were completed, but effort was high enough that rep progression is safer than load progression.',
      warnings: [],
    };
  }
  return {
    action: 'maintain', load_change_percent: 0, suggested_load_kg: currentLoadKg,
    rep_guidance: 'Repeat the same load and rep target until performance is consistent.',
    rationale: 'Performance, effort or recovery does not yet support progression.',
    warnings: [],
  };
}
