# Supplement education centre (Phase 7)

FitTrack AI's supplement centre is **educational only**. It never prescribes
supplements, never says "you should take X", and never recommends steroids,
SARMs, prohormones, dangerous fat burners or extreme weight-loss products.
Food, sleep, training and total diet come first; supplements are, at most,
a small optional extra for some adults.

## What is included

- **Shared database** (`shared/supplements.json`, 20 supplements) used by the
  backend, the frontend and the generated Supabase seed, so all three agree.
  Each entry covers: what it is, a plain-language evidence level
  (strong / moderate / limited / mixed) with summary, the dose range studies
  commonly use (general information, not a personal prescription), timing,
  Indian food-first alternatives, who may consider discussing it, who should
  avoid it or seek medical advice, side effects, medication/condition
  interaction prompts, vegetarian/vegan suitability, cost tier,
  quality/third-party-testing guidance and a sport/anti-doping note.
- **High-risk / avoid section**: anabolic steroids, SARMs/prohormones and
  grey-market peptides, dangerous fat burners (for example DNP, clenbuterol,
  ephedrine stacks, sibutramine), extreme weight-loss products
  (diuretic/laxative abuse, unregulated appetite suppressants), growth
  hormone/insulin misuse, and proprietary-blend "test boosters". These are
  explained only so users can recognise and avoid them. There are **no
  instructions for use**.
- **Personalised guidance buckets** from goal, dietary preference, age,
  health/mobility notes, pregnancy/breastfeeding and medication flags,
  protein target vs logged intake (Phase 3 food log) and food budget:
  1. *Food first* — meals, sleep and training actions.
  2. *May be worth discussing* — optional topics for a clinician,
     pharmacist or dietitian. Not a prescription.
  3. *Usually unnecessary* — common spending with little evidence.
  4. *Avoid / seek professional advice* — risks or interactions need
     individual assessment, or the product should simply be avoided.
- **Stack logging**: products you already take (name, dose amount/unit and
  description, timing, frequency, start date, notes, perceived effects, side
  effects, whether discussed with a professional), edit/delete, daily
  check-in and 7-day adherence. Demo mode stores the stack in `localStorage`;
  with Supabase configured it syncs best-effort to `supplement_logs` under
  owner-only RLS (local copy always kept; sync failures are stated in the UI).
- **Safety checker** over the logged stack: high-risk keyword matches,
  duplicate ingredients across products (for example caffeine in coffee +
  pre-workout + energy drink; vitamin D/iron/zinc in a multivitamin plus
  single-nutrient products), caution-category items or caution-group users
  without a recorded professional discussion, a few general dose sanity
  thresholds, proprietary blends, logged side effects and urgent-symptom
  prompts. Flags prompt a clinician/pharmacist check; they **do not diagnose
  interactions**.

## Safety boundaries

- **Performance-supplement suggestions are suppressed** for under-18s, older
  adults (60+), pregnancy/breastfeeding, medical conditions and medication
  use (detected from explicit flags and health-note keywords). Those users
  get food-first guidance plus clinician/pharmacist warnings.
- **Test-first nutrients**: iron, vitamin D and vitamin B12 guidance always
  emphasises blood testing and clinician input. Correcting a diagnosed
  deficiency is different from performance enhancement: extra iron/D/B12
  does not help people who are not deficient, and excess iron/vitamin D
  causes real harm.
- **Caffeine** guidance counts all sources (coffee, chai, cola, energy
  drinks, pre-workout) and warns about anxiety, sleep, blood pressure/heart
  issues, pregnancy and medication.
- **Creatine** is presented with the evidence as it stands: strong support
  for small strength/lean-mass benefits with resistance training, kidney/
  medication caution, and the creatinine blood-test context — without
  repeating kidney-damage or hair-loss myths, and without suggesting it to
  caution groups.
- **Ashwagandha and melatonin** are caution items: limited/mixed evidence,
  liver-injury reports (ashwagandha), pregnancy/thyroid/sedative cautions,
  and local prescription rules that may apply to melatonin.
- Guidance output is machine-checked against a banned prescriptive-phrase
  list ("you should take", "we recommend", "start taking", …) in both the
  backend and frontend implementations, with tests asserting the same.

## Evidence approach

Evidence levels are plain-language judgements about the general research
base, not guarantees for an individual:

- **Strong**: consistent evidence of benefit for the stated purpose
  (for example creatine for strength training, caffeine for performance,
  B12/iron for correcting confirmed deficiency).
- **Moderate**: some supportive evidence, smaller or context-dependent
  effects (for example beta-alanine for 1–4 minute efforts, psyllium for
  constipation/cholesterol).
- **Limited**: small, short or inconsistent studies (for example collagen,
  citrulline, zinc/magnesium beyond correcting low intake).
- **Mixed**: benefits only for specific strains/conditions or conflicting
  results (for example probiotics).

Studied dose ranges describe what research commonly uses. They are general
information to discuss with a professional, never a personal dose.

## Quality, contamination and anti-doping

Supplements are regulated far less strictly than medicines. Products may be
under/over-dosed, contaminated or deliberately adulterated — a leading cause
of adverse events and positive doping tests. Practical risk reduction:

- Prefer fully labelled products that state exact amounts per serving;
  avoid "proprietary blends" that hide doses.
- For tested athletes, prefer third-party certified products
  (for example Informed Sport / NSF Certified for Sport) and check the
  current WADA prohibited list; strict liability applies even for
  contaminated products.
- Be sceptical of dramatic claims, before/after marketing and products
  promising steroid-like results, rapid fat loss or testosterone boosts.
- Herbal and "natural" does not mean safe: ashwagandha liver injury and
  adulterated herbal blends are documented examples.

## When to seek care

Stop and seek medical advice promptly for symptoms such as chest pain,
fainting, palpitations, difficulty breathing, swelling of lips/tongue,
jaundice (yellow eyes/skin), dark urine, severe abdominal pain or vomiting.
Tell the clinician exactly what you have been taking, including doses and
product names/photos of labels. Also discuss supplements before surgery,
when starting new medication, and whenever you are pregnant, breastfeeding,
under 18, an older adult, or managing a medical condition.

## Persistence and database

- Migration `supabase/migrations/202612200006_phase7_supplements.sql` is
  generated from `shared/supplements.json` by
  `scripts/generate_supplement_seed.py`: it extends the Phase 1
  `supplements` reference table (slug, category, evidence/caution levels,
  dose-range text, dietary suitability, cost tier, aliases, ingredient tags,
  full `detail` JSONB), seeds all 20 supplements idempotently, extends
  `supplement_logs` (client id, slug, dose, timing, frequency, start date,
  effects/side effects, professional-discussion flag, active flag, taken
  dates) and reaffirms authenticated-read-only RLS for reference data and
  owner-only RLS for user logs.
- The migration and Supabase sync are **not yet live-tested**; they need the
  owner's Supabase project with migrations applied in order.
- Demo-mode stacks are browser-only and are lost if browser data is cleared.
