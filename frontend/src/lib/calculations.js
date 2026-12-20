/**
 * Frontend mirror of backend/app/calculations.py.
 *
 * This exists so local demo mode can show Phase 2 targets without the API or
 * Supabase.  Shared expected values live in shared/calculation-fixtures.json
 * and are tested by both implementations.  Keep formulas, caps, floors and
 * rounding in sync with the backend and docs/CALCULATIONS.md.
 */

export const ACTIVITY_MULTIPLIERS = {
  sedentary: 1.2,
  lightly_active: 1.375,
  moderately_active: 1.55,
  very_active: 1.725,
  athlete: 1.9,
};

const GOALS = new Set(['lose_fat', 'gain_muscle', 'maintain', 'general_fitness']);
const CALORIE_FLOORS = { female: 1200, male: 1500, unknown: 1400 };
const PREGNANCY_TERMS = ['pregnant', 'pregnancy', 'breastfeeding', 'breast feeding', 'lactating', 'lactation'];
const MEDICAL_TERMS = [
  'diabetes', 'thyroid', 'kidney', 'renal', 'heart disease', 'cardiac',
  'hypertension', 'high blood pressure', 'eating disorder', 'anorexia',
  'bulimia', 'cancer', 'epilepsy', 'asthma', 'pcos', 'medication', 'medicine',
];
const MOBILITY_TERMS = [
  'wheelchair', 'mobility', 'arthritis', 'balance', 'disability', 'disabled',
  'injury', 'injured', 'chronic pain', 'joint pain', 'back pain', 'knee pain',
];

function round(value, digits = 0) {
  const factor = 10 ** digits;
  return Math.round((value + 1e-9) * factor) / factor;
}

function roundTo10(value) {
  return Math.round(value / 10) * 10;
}

function numberOrNull(value) {
  if (value === '' || value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function deriveAge(ageYears, dateOfBirth, today = new Date()) {
  if (!dateOfBirth) return numberOrNull(ageYears);
  const dob = new Date(`${dateOfBirth}T00:00:00`);
  if (Number.isNaN(dob.getTime())) return numberOrNull(ageYears);
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) age -= 1;
  return age;
}

export function calculateBmi(weightKg, heightCm) {
  const heightM = heightCm / 100;
  return round(weightKg / (heightM * heightM), 1);
}

export function bmiCategory(bmi, ageYears) {
  if (ageYears !== null && ageYears < 18) return 'not_classified_under_18';
  if (bmi < 18.5) return 'underweight';
  if (bmi < 25) return 'healthy_weight';
  if (bmi < 30) return 'overweight';
  if (bmi < 35) return 'obesity_class_1';
  if (bmi < 40) return 'obesity_class_2';
  return 'obesity_class_3';
}

function calculateBmr(weightKg, heightCm, ageYears, sex) {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * ageYears;
  const female = base - 161;
  const male = base + 5;
  if (sex === 'female') {
    return {
      bmr_kcal_per_day: round(female),
      bmr_range_kcal_per_day: [round(female), round(female)],
      bmr_basis: 'mifflin_st_jeor_female',
      rawBmr: female,
      rawLow: female,
      rawHigh: female,
    };
  }
  if (sex === 'male') {
    return {
      bmr_kcal_per_day: round(male),
      bmr_range_kcal_per_day: [round(male), round(male)],
      bmr_basis: 'mifflin_st_jeor_male',
      rawBmr: male,
      rawLow: male,
      rawHigh: male,
    };
  }
  const midpoint = (female + male) / 2;
  return {
    bmr_kcal_per_day: round(midpoint),
    bmr_range_kcal_per_day: [round(female), round(male)],
    bmr_basis: 'mifflin_st_jeor_range_midpoint_sex_not_provided',
    rawBmr: midpoint,
    rawLow: female,
    rawHigh: male,
  };
}

function containsTerm(text, terms) {
  if (!text) return false;
  const lowered = String(text).toLowerCase();
  return terms.some((term) => new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(lowered));
}

function warning(code, severity, message) {
  return { code, severity, message };
}

function proteinReferenceWeight(weightKg, heightCm, bmi) {
  if (bmi <= 30) return weightKg;
  const heightM = heightCm / 100;
  const weightAtBmi25 = 25 * heightM * heightM;
  return weightAtBmi25 + 0.4 * (weightKg - weightAtBmi25);
}

export function calculateFitnessTargets(profile = {}) {
  const age = deriveAge(profile.age_years, profile.date_of_birth);
  const heightCm = numberOrNull(profile.height_cm);
  const weightKg = numberOrNull(profile.current_weight_kg);
  const sex = ['female', 'male', 'intersex', 'prefer_not_to_say'].includes(profile.sex)
    ? profile.sex
    : null;
  const activity = ACTIVITY_MULTIPLIERS[profile.activity_level] ? profile.activity_level : null;
  const goal = GOALS.has(profile.goal) ? profile.goal : null;

  const missing = [];
  if (age === null) missing.push('age_years_or_date_of_birth');
  if (heightCm === null) missing.push('height_cm');
  if (weightKg === null) missing.push('current_weight_kg');
  if (!activity) missing.push('activity_level');
  if (!goal) missing.push('goal');

  const bmi = heightCm !== null && weightKg !== null ? calculateBmi(weightKg, heightCm) : null;
  const category = bmi === null ? null : bmiCategory(bmi, age);

  const result = {
    status: missing.length ? 'missing_data' : 'complete',
    missing_fields: missing,
    inputs: {
      age_years: age,
      height_cm: heightCm,
      current_weight_kg: weightKg,
      sex,
      activity_level: activity,
      activity_multiplier: activity ? ACTIVITY_MULTIPLIERS[activity] : null,
      goal,
    },
    bmi,
    bmi_category: category,
    bmi_limitations:
      'BMI is a screening estimate. It does not distinguish muscle from fat, ' +
      'does not show fat distribution, and adult categories do not apply directly ' +
      'to under-18s, pregnancy, some older adults, or very muscular people.',
    bmr_kcal_per_day: null,
    bmr_range_kcal_per_day: null,
    bmr_basis: null,
    tdee_kcal_per_day: null,
    maintenance_calories_kcal_per_day: null,
    maintenance_range_kcal_per_day: null,
    calorie_target_kcal_per_day: null,
    calorie_adjustment_kcal_per_day: null,
    protein_g_per_day: null,
    carbohydrate_g_per_day: null,
    fat_g_per_day: null,
    macro_percentages: null,
    protein_g_per_kg_reference_weight: null,
    estimated_weekly_weight_change_kg: null,
    safety: {
      conservative_mode: false,
      deficit_applied: false,
      surplus_applied: false,
      calorie_floor_kcal_per_day: null,
      adjustment_cap_percent: null,
      adjustment_cap_kcal_per_day: null,
    },
    warnings: [],
    estimate_notes: [
      'BMR, TDEE, calorie and macro values are estimates, not measurements.',
      'Actual needs vary with body composition, medication, health, sleep, ' +
        'training, daily movement and measurement error.',
    ],
  };

  if (missing.length) {
    result.warnings.push(warning(
      'missing_data',
      'info',
      'Complete the missing assessment fields to calculate personal targets. Missing values are not treated as zero.',
    ));
    return result;
  }

  const warnings = [];
  const pregnant = Boolean(profile.is_pregnant_or_breastfeeding)
    || containsTerm(profile.health_considerations, PREGNANCY_TERMS);
  const medical = Boolean(profile.has_medical_condition)
    || containsTerm(profile.health_considerations, MEDICAL_TERMS);
  const mobility = Boolean(profile.has_mobility_limitation)
    || containsTerm(profile.mobility_considerations, MOBILITY_TERMS)
    || containsTerm(profile.health_considerations, MOBILITY_TERMS);
  const olderAdult = age >= 65;
  const minor = age < 18;
  const underweight = bmi < 18.5 && !minor;
  const veryLowBmi = bmi < 16 && !minor;
  const sexUnknown = sex !== 'female' && sex !== 'male';
  const conservative = olderAdult || minor || underweight || pregnant || medical || mobility;
  const noDeficit = minor || underweight || pregnant;

  if (sexUnknown) {
    warnings.push(warning('sex_not_provided', 'info',
      'Sex was not provided for the metabolic equation, so BMR and maintenance are shown as a range and the midpoint is used for targets.'));
  }
  if (minor) {
    warnings.push(warning('under_18', 'caution',
      'Adult BMI categories and calorie-deficit targets are not applied under 18. Use maintenance as a starting estimate and seek clinician or dietitian guidance.'));
  }
  if (olderAdult) {
    warnings.push(warning('older_adult_conservative', 'caution',
      'A conservative adjustment is used for older adults to reduce risk of under-fuelling and muscle loss. Consider clinician or dietitian guidance.'));
  }
  if (veryLowBmi) {
    warnings.push(warning('very_low_bmi', 'important',
      'BMI is very low. No calorie deficit is applied. Please seek prompt guidance from a qualified clinician or registered dietitian.'));
  } else if (underweight) {
    warnings.push(warning('underweight_no_deficit', 'caution',
      'BMI is in the underweight range, so no calorie deficit is applied even if fat loss was selected. Consider clinician or dietitian guidance.'));
  }
  if (pregnant) {
    warnings.push(warning('pregnancy_or_breastfeeding', 'important',
      'Pregnancy or breastfeeding was indicated. No deficit is applied and no pregnancy calorie addition is guessed; seek clinician or dietitian guidance.'));
  }
  if (medical) {
    warnings.push(warning('medical_consideration', 'caution',
      'A medical consideration was indicated. Targets are conservative estimates, not medical advice; check them with your clinician or dietitian.'));
  }
  if (mobility) {
    warnings.push(warning('mobility_consideration', 'caution',
      'A mobility consideration was indicated, so activity and calorie adjustments are conservative. Adjust activity level if it does not reflect daily movement.'));
  }

  const bmr = calculateBmr(weightKg, heightCm, age, sex);
  const multiplier = ACTIVITY_MULTIPLIERS[activity];
  const rawTdee = bmr.rawBmr * multiplier;
  const maintenanceLow = bmr.rawLow * multiplier * 0.9;
  const maintenanceHigh = bmr.rawHigh * multiplier * 1.1;
  const maintenance = roundTo10(rawTdee);
  const floor = CALORIE_FLOORS[sex] || CALORIE_FLOORS.unknown;

  let adjustment = 0;
  let capPercent = null;
  let capKcal = null;
  if (goal === 'lose_fat' && !noDeficit) {
    capPercent = conservative ? 10 : 20;
    capKcal = conservative ? 300 : 500;
    adjustment = -round(Math.min(capKcal, rawTdee * capPercent / 100));
  } else if (goal === 'gain_muscle' && !minor && !pregnant) {
    capPercent = conservative ? 5 : 10;
    capKcal = conservative ? 200 : 300;
    adjustment = round(Math.min(capKcal, rawTdee * capPercent / 100));
  } else if ((goal === 'lose_fat' || goal === 'gain_muscle')
    && (minor || pregnant || (goal === 'lose_fat' && underweight))) {
    warnings.push(warning('goal_adjustment_not_applied', 'caution',
      'The selected goal adjustment was not applied for safety; the target is set at estimated maintenance instead.'));
  }

  let rawTarget = rawTdee + adjustment;
  if (adjustment < 0 && rawTarget < floor) {
    rawTarget = floor;
    adjustment = round(rawTarget - rawTdee);
    warnings.push(warning('calorie_floor_applied', 'caution',
      `The calorie floor of ${floor} kcal/day limited the deficit. Do not go below this target without qualified professional guidance.`));
    if (adjustment >= 0) {
      warnings.push(warning('maintenance_below_floor', 'caution',
        'Estimated maintenance is below the safety floor, so the target is raised to the floor instead of applying a deficit.'));
    }
  }

  const calorieTarget = roundTo10(rawTarget);
  const publicAdjustment = calorieTarget - maintenance;

  let proteinPerKg;
  if (goal === 'lose_fat') proteinPerKg = olderAdult ? 2.0 : 1.8;
  else if (goal === 'gain_muscle') proteinPerKg = 1.8;
  else proteinPerKg = olderAdult ? 1.6 : 1.4;

  const referenceWeight = proteinReferenceWeight(weightKg, heightCm, bmi);
  let proteinG = round(referenceWeight * proteinPerKg);
  const maxProteinG = Math.floor((calorieTarget * 0.35) / 4);
  if (proteinG > maxProteinG) {
    proteinG = maxProteinG;
    warnings.push(warning('protein_capped_for_calories', 'info',
      'Protein was capped at 35% of the calorie target so the macro split remains practical.'));
  }

  let fatG = round((calorieTarget * 0.25) / 9);
  const minFatG = round((calorieTarget * 0.20) / 9);
  if (fatG < minFatG) fatG = minFatG;
  let remainingKcal = calorieTarget - proteinG * 4 - fatG * 9;
  if (remainingKcal < 0) {
    fatG = minFatG;
    remainingKcal = calorieTarget - proteinG * 4 - fatG * 9;
  }
  if (remainingKcal < 0) {
    proteinG = Math.max(0, Math.floor((calorieTarget - fatG * 9) / 4));
    remainingKcal = calorieTarget - proteinG * 4 - fatG * 9;
  }
  const carbohydrateG = Math.max(0, round(remainingKcal / 4));
  const macroPercentages = {
    protein: round((proteinG * 4 / calorieTarget) * 100, 1),
    carbohydrate: round((carbohydrateG * 4 / calorieTarget) * 100, 1),
    fat: round((fatG * 9 / calorieTarget) * 100, 1),
  };

  const weeklyMid = publicAdjustment * 7 / 7700;
  let weeklyRange;
  if (publicAdjustment < 0) {
    weeklyRange = [round(publicAdjustment * 7 / 7000, 2), round(publicAdjustment * 7 / 8500, 2)];
  } else if (publicAdjustment > 0) {
    weeklyRange = [round(publicAdjustment * 7 / 8500, 2), round(publicAdjustment * 7 / 7000, 2)];
  } else {
    weeklyRange = [0, 0];
  }

  return {
    ...result,
    status: warnings.length ? 'complete_with_warnings' : 'complete',
    bmr_kcal_per_day: bmr.bmr_kcal_per_day,
    bmr_range_kcal_per_day: bmr.bmr_range_kcal_per_day,
    bmr_basis: bmr.bmr_basis,
    tdee_kcal_per_day: maintenance,
    maintenance_calories_kcal_per_day: maintenance,
    maintenance_range_kcal_per_day: [roundTo10(maintenanceLow), roundTo10(maintenanceHigh)],
    calorie_target_kcal_per_day: calorieTarget,
    calorie_adjustment_kcal_per_day: publicAdjustment,
    protein_g_per_day: proteinG,
    carbohydrate_g_per_day: carbohydrateG,
    fat_g_per_day: fatG,
    macro_percentages: macroPercentages,
    protein_g_per_kg_reference_weight: proteinPerKg,
    estimated_weekly_weight_change_kg: {
      midpoint: round(weeklyMid, 2),
      range: weeklyRange,
      note:
        'Rough estimate from the calorie adjustment only. Real change varies ' +
        'with water, glycogen, adherence, activity and adaptation; use rolling ' +
        'averages rather than reacting to single weigh-ins.',
    },
    safety: {
      conservative_mode: conservative,
      deficit_applied: publicAdjustment < 0,
      surplus_applied: publicAdjustment > 0,
      calorie_floor_kcal_per_day: floor,
      adjustment_cap_percent: capPercent,
      adjustment_cap_kcal_per_day: capKcal,
    },
    warnings,
  };
}
