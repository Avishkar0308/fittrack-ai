// Phase 7 supplement education — mirrors backend/app/supplements.py.
// Educational only: guidance is food-first buckets, never a prescription.
// Performance-supplement suggestions are suppressed for under-18s, older
// adults, pregnancy/breastfeeding, medical conditions and medication use.
import supplementsData from '../../../shared/supplements.json' with { type: 'json' };

export const SUPPLEMENTS = supplementsData.supplements;
export const HIGH_RISK = supplementsData.high_risk;
export const SUPPLEMENT_SOURCE_NOTE = supplementsData.source_note;
export const SUPPLEMENT_SAFETY_NOTE = supplementsData.safety_note;
export const HIGH_RISK_INTRO = supplementsData.high_risk_intro;
export const SUPPLEMENTS_BY_ID = Object.fromEntries(
  SUPPLEMENTS.map((item) => [item.id, item]));

export const BANNED_PRESCRIPTIVE_PHRASES = [
  'you should take', 'you must take', 'we recommend', 'i recommend',
  'recommended dose for you', 'start taking', 'prescribed for you',
  'take this supplement', 'you need to take',
];

const PREGNANCY_TERMS = ['pregnant', 'pregnancy', 'breastfeeding',
  'breast feeding', 'lactating', 'lactation'];
const MEDICATION_TERMS = ['medication', 'medicine', 'medicines', 'tablet',
  'tablets', 'insulin', 'metformin', 'warfarin', 'antidepressant',
  'blood thinner', 'bp medicine', 'thyroid medicine', 'levothyroxine',
  'inhaler', 'prescribed'];
const MEDICAL_TERMS = ['diabetes', 'hypertension', 'blood pressure', 'heart',
  'kidney', 'liver', 'thyroid', 'asthma', 'epilepsy', 'cancer', 'pcos',
  'arthritis', 'osteoporosis', 'anaemia', 'anemia', 'depression', 'anxiety',
  'condition', 'disease', 'surgery', 'doctor'];
const KIDNEY_TERMS = ['kidney', 'renal', 'dialysis'];
const ANXIETY_SLEEP_TERMS = ['anxiety', 'panic', 'insomnia', 'sleep problem',
  'poor sleep', 'palpitation'];
const BP_HEART_TERMS = ['blood pressure', 'hypertension', 'heart',
  'palpitation', 'arrhythmia'];

export const INGREDIENT_KEYWORDS = {
  caffeine: ['caffeine', 'coffee', 'pre-workout', 'pre workout',
    'energy drink', 'green tea extract', 'guarana', 'cola'],
  creatine: ['creatine', 'pre-workout', 'pre workout'],
  beta_alanine: ['beta alanine', 'beta-alanine', 'pre-workout', 'pre workout'],
  citrulline: ['citrulline', 'pre-workout', 'pre workout'],
  protein: ['protein powder', 'whey', 'plant protein', 'collagen', 'mass gainer'],
  vitamin_d: ['vitamin d', 'd3', 'cholecalciferol', 'multivitamin'],
  vitamin_b12: ['b12', 'cobalamin', 'multivitamin'],
  iron: ['iron', 'ferrous', 'multivitamin'],
  zinc: ['zinc', 'multivitamin'],
  magnesium: ['magnesium', 'multivitamin', 'sleep blend'],
  calcium: ['calcium', 'multivitamin', 'antacid'],
  omega_3: ['omega', 'fish oil', 'algae oil'],
  melatonin: ['melatonin', 'sleep blend'],
  ashwagandha: ['ashwagandha', 'withania', 'ksm'],
  fibre: ['psyllium', 'isabgol', 'fibre', 'fiber'],
  electrolytes: ['electrolyte', 'ors', 'sports drink'],
  probiotics: ['probiotic', 'lactobacillus', 'bifidobacterium'],
};

export const HIGH_RISK_KEYWORDS = {
  testosterone: 'anabolic steroids / hormones',
  trenbolone: 'anabolic steroids', tren: 'anabolic steroids',
  dianabol: 'anabolic steroids', anavar: 'anabolic steroids',
  winstrol: 'anabolic steroids', deca: 'anabolic steroids',
  sustanon: 'anabolic steroids', steroid: 'anabolic steroids',
  sarm: 'SARMs', ostarine: 'SARMs', ligandrol: 'SARMs',
  'rad-140': 'SARMs', rad140: 'SARMs', 'mk-677': 'grey-market peptides',
  mk677: 'grey-market peptides', prohormone: 'prohormones',
  clenbuterol: 'dangerous fat burners', clen: 'dangerous fat burners',
  dnp: 'dangerous fat burners', ephedrine: 'dangerous stimulants',
  sibutramine: 'withdrawn weight-loss drug',
  'growth hormone': 'prescription hormones', hgh: 'prescription hormones',
  furosemide: 'diuretics', lasix: 'diuretics',
  'test booster': 'proprietary test boosters',
  'fat burner': 'fat-burner blends',
};

const URGENT_SYMPTOM_TERMS = ['chest pain', 'faint', 'fainted', 'jaundice',
  'yellow eyes', 'dark urine', 'difficulty breathing', 'breathless',
  'swelling of lips', 'swollen lips', 'severe palpitation',
  'vomiting blood', 'seizure'];

const contains = (text, terms) => terms.some((term) => text.includes(term));

export function filterSupplements({
  query = '', category = '', evidenceLevel = '', dietaryPreference = '',
  costTier = '', maxCaution = '',
} = {}) {
  const q = query.trim().toLowerCase();
  return SUPPLEMENTS.filter((item) => {
    if (q) {
      const haystack = [item.id.replaceAll('_', ' '), item.name,
        item.category.replaceAll('_', ' '), ...item.aliases]
        .join(' ').toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    if (category && item.category !== category) return false;
    if (evidenceLevel && item.evidence_level !== evidenceLevel) return false;
    if (costTier && item.cost_tier !== costTier) return false;
    if (maxCaution === 'standard' && item.caution_level !== 'standard') return false;
    if (dietaryPreference === 'vegan' && item.vegan !== 'yes') return false;
    if (['vegetarian', 'eggetarian'].includes(dietaryPreference)
        && item.vegetarian !== 'yes') return false;
    return true;
  }).sort((a, b) => `${a.category}${a.name}`.localeCompare(`${b.category}${b.name}`));
}

export function profileGroups({
  goal = null, dietaryPreference = null, ageYears = null,
  healthConsiderations = '', mobilityConsiderations = '',
  isPregnantOrBreastfeeding = false, hasMedicalCondition = false,
  takesMedication = false,
} = {}) {
  const text = `${healthConsiderations || ''} ${mobilityConsiderations || ''}`.toLowerCase();
  const minor = ageYears !== null && ageYears !== undefined && ageYears !== ''
    && Number(ageYears) < 18;
  const older = ageYears !== null && ageYears !== undefined && ageYears !== ''
    && Number(ageYears) >= 60;
  const pregnant = Boolean(isPregnantOrBreastfeeding) || contains(text, PREGNANCY_TERMS);
  const medication = Boolean(takesMedication) || contains(text, MEDICATION_TERMS);
  const medical = Boolean(hasMedicalCondition) || contains(text, MEDICAL_TERMS);
  const cautionReasons = [];
  if (minor) cautionReasons.push('under 18');
  if (older) cautionReasons.push('older adult');
  if (pregnant) cautionReasons.push('pregnant or breastfeeding');
  if (medical) cautionReasons.push('medical condition mentioned');
  if (medication) cautionReasons.push('medication mentioned');
  return {
    minor, older_adult: older, pregnant_or_breastfeeding: pregnant,
    medical_condition: medical, takes_medication: medication,
    caution_group: cautionReasons.length > 0, caution_reasons: cautionReasons,
    kidney_mentioned: contains(text, KIDNEY_TERMS),
    anxiety_or_sleep_mentioned: contains(text, ANXIETY_SLEEP_TERMS),
    bp_or_heart_mentioned: contains(text, BP_HEART_TERMS),
    goal, dietary_preference: dietaryPreference,
    age_years: ageYears === '' ? null : ageYears,
  };
}

function guidanceItem(supplementId, title, reason, nextStep) {
  const supp = supplementId ? SUPPLEMENTS_BY_ID[supplementId] : null;
  return {
    supplement_id: supplementId, title, reason, next_step: nextStep,
    evidence_level: supp ? supp.evidence_level : null,
    food_alternatives: supp ? supp.food_alternatives : [],
    test_first: Boolean(supp && supp.test_first),
  };
}

export function educationalGuidance({
  goal = null, dietaryPreference = null, ageYears = null,
  healthConsiderations = '', mobilityConsiderations = '',
  isPregnantOrBreastfeeding = false, hasMedicalCondition = false,
  takesMedication = false, proteinTargetG = null,
  averageProteinIntakeG = null, foodBudgetInrPerDay = null,
} = {}) {
  const groups = profileGroups({
    goal, dietaryPreference, ageYears, healthConsiderations,
    mobilityConsiderations, isPregnantOrBreastfeeding, hasMedicalCondition,
    takesMedication,
  });
  const diet = dietaryPreference || 'vegetarian';
  const caution = groups.caution_group;
  const warnings = [];
  const foodFirst = [];
  const discuss = [];
  const unnecessary = [];
  const avoid = [];

  if (caution) {
    warnings.push({
      code: 'caution_group', severity: 'important',
      message: `Because your profile mentions ${groups.caution_reasons.join(', ')}, supplement decisions belong with a clinician or pharmacist who knows your history. Performance-supplement suggestions are suppressed here.`,
    });
  }
  if (groups.minor) {
    warnings.push({
      code: 'under_18', severity: 'important',
      message: 'Under 18: food, sleep and coaching come first. Supplements are not suggested here; any use should be discussed with a clinician and a parent/guardian.',
    });
  }
  if (groups.pregnant_or_breastfeeding) {
    warnings.push({
      code: 'pregnancy', severity: 'important',
      message: 'Pregnancy/breastfeeding: use only supplements your clinician advises (folate and clinician-guided iron/vitamin D are medical decisions). Herbal, stimulant and performance products are in the avoid list.',
    });
  }

  const proteinGap = proteinTargetG && averageProteinIntakeG !== null
    && averageProteinIntakeG !== undefined
    ? Math.round((proteinTargetG - averageProteinIntakeG) * 10) / 10 : null;
  const proteinId = diet === 'vegan' ? 'plant_protein' : 'whey_protein';
  if (proteinGap !== null && proteinGap >= 15) {
    foodFirst.push(guidanceItem(proteinId, 'Close the protein gap with food first',
      `Logged intake averages about ${averageProteinIntakeG} g/day against a target near ${proteinTargetG} g/day (gap about ${proteinGap} g/day). Adding a protein anchor to each meal usually closes much of this.`,
      'Use the Phase 3 meal planner/log for two weeks, then re-check the gap before considering any powder.'));
    if (!groups.minor && !groups.pregnant_or_breastfeeding && !groups.kidney_mentioned) {
      discuss.push(guidanceItem(proteinId, 'Protein powder as a convenience option',
        'If food-first changes still leave a consistent gap, a protein powder is a convenient food-like top-up. It is optional, and budget matters: soya chunks, dal, milk/curd and eggs are usually cheaper per gram of protein.',
        'Compare cost per gram of protein with food options; if you choose a powder, prefer clearly labelled, third-party tested products.'));
    }
  } else if (proteinGap !== null && proteinGap <= 5) {
    unnecessary.push(guidanceItem(proteinId, 'Protein powder',
      'Logged protein intake is already close to target, so a powder is usually unnecessary spending.',
      'Keep the food pattern that is working; re-check if training or appetite changes.'));
  } else {
    foodFirst.push(guidanceItem(proteinId, 'Protein from meals first',
      'No reliable logged protein average was provided, so no gap is assumed. A protein anchor at each meal (dal, soy, dairy, eggs or meat/fish) is the foundation either way.',
      'Log food for a week in Phase 3 to see your real average against target.'));
  }
  if (groups.kidney_mentioned) {
    avoid.push(guidanceItem(proteinId,
      'High-protein supplements without clinician input',
      'Kidney issues were mentioned; total protein targets and supplements need clinician guidance.',
      'Discuss protein targets with your clinician/dietitian.'));
  }

  if (diet === 'vegan') {
    discuss.push(guidanceItem('vitamin_b12',
      'Vitamin B12: testing and a reliable source',
      'Vegan diets have no reliable natural B12 source, and deficiency can harm blood and nerves. This is about preventing/correcting deficiency, not performance.',
      'Discuss B12 testing and a reliable fortified-food or supplement source with a clinician.'));
    foodFirst.push(guidanceItem('calcium',
      'Calcium and vitamin D from food and sunlight',
      'Without dairy, calcium needs planning (ragi, sesame, fortified plant milks) and vitamin D depends on sunlight and blood level.',
      'Review a typical week of eating; ask a clinician about vitamin D testing if sunlight is limited.'));
    discuss.push(guidanceItem('omega_3', 'Omega-3 without fish',
      'Flax/chia/walnuts provide plant omega-3; algae oil is the vegan EPA/DHA source. Benefits for general fitness are uncertain, so this is a discussion topic, not a must.',
      'Weigh cost and evidence with a clinician/dietitian.'));
  } else if (diet === 'vegetarian' || diet === 'eggetarian') {
    discuss.push(guidanceItem('vitamin_b12',
      'Vitamin B12 if dairy/egg intake is low',
      'Many vegetarians run low on B12, especially with little dairy/egg or with metformin/acid-suppressing medication.',
      'Ask a clinician about testing if intake is low or symptoms such as tingling or unusual fatigue appear.'));
    foodFirst.push(guidanceItem('iron', 'Iron-rich meals with vitamin C',
      'Plant iron absorbs less well; pairing dal/chana/leafy greens/ragi with amla, lemon or guava helps. Iron supplements are test-first only.',
      'If fatigue, heavy periods or hair loss are present, ask a clinician about ferritin/haemoglobin testing.'));
  } else {
    foodFirst.push(guidanceItem('omega_3', 'Oily fish before fish-oil capsules',
      'Sardines/mackerel a couple of times a week cover omega-3 needs for most people who eat fish.',
      'Capsules are usually unnecessary when oily fish is regular.'));
  }

  discuss.push(guidanceItem('vitamin_d', 'Vitamin D: test before supplementing',
    'Deficiency is common with indoor work and limited sunlight, but extra vitamin D does not boost performance when levels are already sufficient, and excess is harmful.',
    'Ask a clinician about a 25-OH vitamin D test if sunlight is limited or bone/muscle symptoms exist; dosing follows the result.'));
  avoid.push(guidanceItem('iron', 'Iron supplements without blood tests',
    'Iron helps only when deficiency is confirmed; without deficiency it does not improve performance and excess accumulates. Low iron also has causes that need finding.',
    'Get ferritin/haemoglobin tested and discuss causes and treatment with a clinician.'));

  const performanceIds = ['creatine_monohydrate', 'caffeine', 'beta_alanine',
    'citrulline', 'ashwagandha'];
  if (caution) {
    performanceIds.forEach((suppId) => {
      avoid.push(guidanceItem(suppId,
        `${SUPPLEMENTS_BY_ID[suppId].name}: not suggested here`,
        `Performance/herbal supplements are suppressed for your profile group (${groups.caution_reasons.join(', ')}). Risks and interactions need individual assessment.`,
        'Discuss with a clinician/pharmacist before considering anything in this category.'));
    });
    avoid.push(guidanceItem('melatonin', 'Melatonin: clinician discussion only',
      'Sleep hormones need individual assessment in your profile group, and local prescription rules may apply.',
      'Discuss sleep problems and options with a clinician.'));
  } else {
    if (goal === 'gain_muscle' || goal === 'strength') {
      discuss.push(guidanceItem('creatine_monohydrate',
        'Creatine: the best-studied option',
        'For progressive resistance training, creatine monohydrate has strong evidence for small strength/lean-mass benefits and is inexpensive. It is still optional.',
        'Read the library entry, including kidney/medication cautions and creatinine-test context, before deciding.'));
    } else {
      unnecessary.push(guidanceItem('creatine_monohydrate', 'Creatine',
        'Benefits are clearest with progressive resistance training for strength/muscle; for general fitness goals it is optional and often unnecessary.',
        'Prioritise training consistency, protein and sleep first.'));
    }
    if (groups.anxiety_or_sleep_mentioned || groups.bp_or_heart_mentioned) {
      avoid.push(guidanceItem('caffeine', 'High-dose caffeine / pre-workout',
        'Anxiety, sleep, blood-pressure or heart concerns were mentioned; stimulants can worsen all of them.',
        'Keep total caffeine modest and earlier in the day, and discuss symptoms with a clinician.'));
    } else {
      discuss.push(guidanceItem('caffeine', 'Caffeine timing (coffee counts)',
        'Caffeine has strong evidence for small performance benefits, but sleep loss wipes out gains. Total intake from coffee, tea, cola, energy drinks and pre-workout all counts together.',
        'If you already drink coffee, timing it before hard sessions is the food-first version; avoid late-day doses.'));
    }
    unnecessary.push(guidanceItem('beta_alanine', 'Beta-alanine',
      'Useful mainly for 1-4 minute maximal efforts; usually unnecessary for general training.',
      'Revisit only if you compete in those events.'));
    unnecessary.push(guidanceItem('citrulline', "Citrulline / 'pump' products",
      'Evidence is limited and effects are small/inconsistent.',
      'Spend on food, sleep and training first.'));
    avoid.push(guidanceItem('ashwagandha', 'Ashwagandha: caution, not a staple',
      'Evidence is limited, long-term safety is unclear, and liver injury has been reported. It interacts with thyroid, sedative and other medicines.',
      'Discuss with a clinician/pharmacist first, or skip it; address sleep/stress causes directly.'));
    avoid.push(guidanceItem('melatonin', 'Melatonin for general sleep',
      'Best evidence is for jet lag/sleep timing, not general insomnia, and local prescription rules may apply.',
      'Fix sleep routine first; discuss persistent insomnia or jet-lag use with a clinician.'));
  }

  unnecessary.push(guidanceItem('multivitamin', 'Multivitamin',
    'With a varied diet, multivitamins do not meaningfully improve energy or performance, and megadose formulas can cause harm.',
    'Test and treat specific nutrients (B12, D, iron) instead of guessing.'));
  unnecessary.push(guidanceItem('collagen', 'Collagen for muscle',
    'Collagen is an incomplete protein and poor value for muscle goals; skin/joint evidence is limited.',
    'Meet total protein with complete sources first.'));
  unnecessary.push(guidanceItem('probiotics', "Probiotics for general 'gut health'",
    'Benefits are strain- and condition-specific; general use in healthy people is unproven.',
    'Curd/fermented foods and fibre are the food-first route; discuss IBS/antibiotic situations with a professional.'));
  unnecessary.push(guidanceItem('zinc', "Zinc / magnesium 'just in case'",
    'Extra zinc or magnesium does not boost testosterone, sleep or performance when intake is adequate, and chronic excess zinc causes copper deficiency.',
    'Cover needs with nuts, seeds, pulses and whole grains; review diet if intake is narrow.'));
  foodFirst.push(guidanceItem('fibre_psyllium',
    'Fibre from food (psyllium if needed)',
    'Pulses, vegetables, fruits and whole grains support gut, cholesterol and glucose health. Psyllium (isabgol) is an option to discuss if constipation persists.',
    'Increase fibre gradually with enough water.'));
  foodFirst.push(guidanceItem('electrolytes',
    'Water and meals for most sessions',
    'Electrolyte drinks help mainly in long, hot, sweaty sessions; water plus a salted meal covers typical training.',
    'Consider electrolytes for long/hot endurance work; check sodium content and medical cautions.'));
  avoid.push({
    supplement_id: null,
    title: 'Steroids, SARMs, dangerous fat burners and similar products',
    reason: 'These are banned substances, prescription medicines or adulterated products — never recommended. Risks include heart, liver, hormone and fertility harm, and positive doping tests.',
    next_step: 'See the high-risk section of the library for why each category is dangerous and what to do instead.',
    evidence_level: null, food_alternatives: [], test_first: false,
  });

  if (foodBudgetInrPerDay !== null && foodBudgetInrPerDay !== undefined
      && foodBudgetInrPerDay !== '' && Number(foodBudgetInrPerDay) <= 250) {
    warnings.push({
      code: 'tight_budget', severity: 'info',
      message: 'With a tight food budget, supplements are poor value compared with soya chunks, dal, milk/curd, eggs, peanuts, ragi and seasonal produce. Food spending comes first.',
    });
  }

  const result = {
    groups,
    protein_gap_g_per_day: proteinGap,
    performance_suggestions_suppressed: caution,
    warnings,
    food_first: foodFirst,
    may_be_worth_discussing: discuss,
    usually_unnecessary: unnecessary,
    avoid_or_seek_professional_advice: avoid,
    disclaimer: SUPPLEMENT_SAFETY_NOTE,
    note: SUPPLEMENT_SOURCE_NOTE,
  };
  const text = JSON.stringify(result).toLowerCase();
  BANNED_PRESCRIPTIVE_PHRASES.forEach((phrase) => {
    if (text.includes(phrase)) {
      throw new Error(`Prescriptive phrase leaked into guidance: ${phrase}`);
    }
  });
  return result;
}

export function entryIngredientTags(entry) {
  const tags = new Set();
  const supp = entry.supplement_id ? SUPPLEMENTS_BY_ID[entry.supplement_id] : null;
  if (supp) supp.ingredient_tags.forEach((tag) => tags.add(tag));
  const name = String(entry.name || '').toLowerCase();
  Object.entries(INGREDIENT_KEYWORDS).forEach(([tag, keywords]) => {
    if (keywords.some((keyword) => name.includes(keyword))) tags.add(tag);
  });
  return tags;
}

export function safetyCheckStack(entries, profile = {}) {
  const groups = profileGroups(profile);
  const active = entries.filter((entry) => entry.active !== false);
  const flags = [];
  const flag = (code, severity, title, message, entryIds) => {
    flags.push({ code, severity, title, message, entry_ids: entryIds });
  };

  active.forEach((entry) => {
    const name = String(entry.name || '');
    const lowered = name.toLowerCase();
    const entryId = String(entry.id || '');
    const matched = Object.entries(HIGH_RISK_KEYWORDS).find(([keyword]) => (
      new RegExp(`\\b${keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(lowered)));
    if (matched) {
      flag('high_risk_product', 'high', `High-risk product logged: ${name}`,
        `This matches ${matched[1]}. FitTrack AI never recommends such products: risks include heart, liver, hormone and fertility harm, adulteration and positive doping tests. Discuss stopping safely with a clinician; seek urgent care for concerning symptoms.`,
        [entryId]);
    }
    if (lowered.includes('proprietary blend') || lowered.includes('test booster')) {
      flag('proprietary_blend', 'caution', `Hidden-ingredient product: ${name}`,
        'Proprietary blends hide ingredient amounts and have repeatedly been found adulterated. Prefer fully labelled, third-party tested products, or skip the category.',
        [entryId]);
    }
    const symptoms = `${entry.side_effects || ''} ${entry.notes || ''}`.toLowerCase();
    if (symptoms.trim() && contains(symptoms, URGENT_SYMPTOM_TERMS)) {
      flag('urgent_symptoms', 'high', `Concerning symptoms noted with ${name}`,
        'Symptoms you logged can indicate a serious reaction. Seek medical care promptly and tell the clinician exactly what you have been taking.',
        [entryId]);
    } else if (String(entry.side_effects || '').trim()) {
      flag('side_effects_logged', 'caution', `Side effects logged with ${name}`,
        'You recorded side effects. Consider discussing whether to continue with a clinician/pharmacist, especially if they persist or worsen.',
        [entryId]);
    }
  });

  const tagEntries = {};
  active.forEach((entry) => {
    entryIngredientTags(entry).forEach((tag) => {
      tagEntries[tag] = tagEntries[tag] || [];
      tagEntries[tag].push(entry);
    });
  });
  Object.keys(tagEntries).sort().forEach((tag) => {
    const tagged = tagEntries[tag];
    if (tagged.length < 2) return;
    const names = tagged.map((entry) => entry.name).join(', ');
    const message = tag === 'caffeine'
      ? `Caffeine appears in multiple logged items (${names}). Total caffeine from coffee, tea, cola, energy drinks and pre-workout adds up and commonly harms sleep and raises anxiety/blood pressure. Add up all sources before hard sessions.`
      : `${tag.replaceAll('_', ' ')} appears in multiple logged items (${names}). Duplication can push total intake above safe or useful levels; check labels and discuss totals with a pharmacist.`;
    flag(`duplicate_${tag}`, 'caution',
      `Duplicate ${tag.replaceAll('_', ' ')} sources`, message,
      tagged.map((entry) => String(entry.id || '')));
  });

  active.forEach((entry) => {
    const supp = entry.supplement_id ? SUPPLEMENTS_BY_ID[entry.supplement_id] : null;
    const tags = entryIngredientTags(entry);
    const cautionItem = Boolean(supp && supp.caution_level === 'caution')
      || ['iron', 'ashwagandha', 'melatonin', 'caffeine'].some((t) => tags.has(t));
    if ((cautionItem || groups.caution_group)
        && !entry.discussed_with_professional) {
      const reason = groups.caution_group
        ? `your profile group (${groups.caution_reasons.join(', ')})`
        : 'this is a caution-category supplement';
      flag('professional_discussion_missing', 'caution',
        `Professional discussion not recorded: ${entry.name}`,
        `Because of ${reason}, discuss this with a clinician or pharmacist and record that discussion here. This flag does not diagnose an interaction; it prompts the check.`,
        [String(entry.id || '')]);
    }
    const amount = entry.dose_amount;
    const unit = String(entry.dose_unit || '').toLowerCase();
    const nameLower = String(entry.name || '').toLowerCase();
    if (amount !== null && amount !== undefined && amount !== '') {
      const value = Number(amount);
      if (tags.has('caffeine') && unit === 'mg' && value > 400) {
        flag('caffeine_dose_high', 'high', 'Logged caffeine dose is very high',
          'A single logged dose above about 400 mg exceeds commonly cited general adult daily guidance before counting coffee/tea. Discuss total intake with a clinician/pharmacist.',
          [String(entry.id || '')]);
      }
      if (tags.has('melatonin') && unit === 'mg' && value > 10) {
        flag('melatonin_dose_high', 'caution', 'Logged melatonin dose is high',
          'Studied doses are usually far lower and more can worsen grogginess. Discuss with a clinician.',
          [String(entry.id || '')]);
      }
      if (tags.has('vitamin_d') && (unit === 'iu' || unit === 'i.u.') && value > 4000) {
        flag('vitamin_d_dose_high', 'caution', 'Logged vitamin D dose is high',
          'High-dose vitamin D without blood testing risks high blood calcium and kidney harm. Discuss testing and dose with a clinician.',
          [String(entry.id || '')]);
      }
      if (nameLower.includes('zinc') && unit === 'mg' && value > 40) {
        flag('zinc_dose_high', 'caution', 'Logged zinc dose is high',
          'Chronic zinc above commonly cited upper limits causes copper deficiency. Discuss total intake with a clinician/pharmacist.',
          [String(entry.id || '')]);
      }
    }
  });

  const order = { high: 0, caution: 1, info: 2 };
  flags.sort((a, b) => (order[a.severity] ?? 3) - (order[b.severity] ?? 3));
  return {
    entry_count: active.length,
    groups,
    flags,
    high_flag_count: flags.filter((f) => f.severity === 'high').length,
    caution_flag_count: flags.filter((f) => f.severity === 'caution').length,
    note: `Safety flags prompt a clinician/pharmacist check; they do not diagnose interactions or replace medical advice. ${SUPPLEMENT_SAFETY_NOTE}`,
  };
}

// --- stack storage + adherence (demo mode; Supabase sync lives in panel) ---
export const supplementStorageKey = (userId) => (
  `fittrack-supplement-stack-v1:${userId || 'demo'}`);

export function loadStack(userId) {
  try {
    const parsed = JSON.parse(localStorage.getItem(supplementStorageKey(userId)) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStack(userId, entries) {
  localStorage.setItem(supplementStorageKey(userId), JSON.stringify(entries));
}

export const newStackId = () => (
  `supp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);

export function adherenceLast7Days(entry, referenceDate = new Date()) {
  const taken = new Set(entry.taken_dates || []);
  let count = 0;
  for (let offset = 0; offset < 7; offset += 1) {
    const day = new Date(referenceDate.getTime() - offset * 86400000)
      .toISOString().slice(0, 10);
    if (taken.has(day)) count += 1;
  }
  return { days_taken: count, days_in_window: 7,
    percent: Math.round((count / 7) * 100) };
}
