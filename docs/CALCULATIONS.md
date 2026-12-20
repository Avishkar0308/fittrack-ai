# FitTrack AI calculations — Phase 2

Phase 2 estimates BMI, BMR, TDEE/maintenance calories, a goal calorie target,
protein/carbohydrate/fat targets and a rough weekly weight-change range.

These are **starting estimates**, not measurements, diagnoses or medical
advice. Real energy needs vary with body composition, health, medication,
sleep, training, daily movement, food-label accuracy and measurement error.
Review trends over several weeks using rolling averages instead of reacting to
single weigh-ins.

## Required inputs

The engine needs:

- age, or date of birth from which age is derived;
- height in centimetres;
- current weight in kilograms;
- activity level; and
- goal.

Sex is optional. If a required field is missing, the API and frontend return a
`missing_data` state with null targets. Missing values are never treated as
zero and are never guessed. BMI can still be shown when height and weight are
available.

## BMI

```text
BMI = weight_kg / (height_m)^2
```

Adult categories used for display:

| BMI | Category |
| ---: | --- |
| Below 18.5 | Underweight |
| 18.5–24.9 | Healthy weight |
| 25.0–29.9 | Overweight |
| 30.0–34.9 | Obesity class 1 |
| 35.0–39.9 | Obesity class 2 |
| 40.0 or above | Obesity class 3 |

BMI is a screening estimate. It does not distinguish muscle from fat, does not
show where fat is stored, and adult categories do not apply directly to
under-18s, pregnancy, some older adults or very muscular people. For under-18s
FitTrack AI shows the BMI number without an adult category.

## BMR — Mifflin-St Jeor

Basal metabolic rate is estimated with the Mifflin-St Jeor equation:

```text
Male:   BMR = 10 × weight_kg + 6.25 × height_cm − 5 × age_years + 5
Female: BMR = 10 × weight_kg + 6.25 × height_cm − 5 × age_years − 161
```

If sex is missing, intersex or prefer-not-to-say, FitTrack AI does not force a
binary choice. It calculates both constants, returns the range, and uses the
midpoint for downstream estimates with a warning that confidence is lower.

## TDEE and maintenance calories

```text
TDEE = BMR × activity multiplier
```

| Activity level | Multiplier |
| --- | ---: |
| Sedentary | 1.200 |
| Lightly active | 1.375 |
| Moderately active | 1.550 |
| Very active | 1.725 |
| Athlete / physical job | 1.900 |

TDEE is shown as estimated maintenance calories, rounded to the nearest
10 kcal/day. A maintenance range is also returned. The range combines any
sex-constant range with ±10% for equation and activity uncertainty.

## Goal calorie target and safety caps

| Goal | Standard adjustment | Conservative adjustment |
| --- | ---: | ---: |
| Lose fat | Deficit capped at 20% of TDEE and 500 kcal/day | Deficit capped at 10% and 300 kcal/day |
| Gain muscle | Surplus capped at 10% of TDEE and 300 kcal/day | Surplus capped at 5% and 200 kcal/day |
| Maintain | No adjustment | No adjustment |
| General fitness | No adjustment | No adjustment |

Conservative mode is used for older adults (65+), under-18s, underweight
users, pregnancy/breastfeeding flags, medical considerations and mobility
considerations.

Additional guardrails:

- No deficit is applied for under-18s, underweight users or
  pregnancy/breastfeeding.
- No muscle-gain surplus is applied for under-18s or
  pregnancy/breastfeeding; maintenance is shown instead.
- Daily calorie floors are 1,200 kcal for female, 1,500 kcal for male and
  1,400 kcal when sex is not provided. If estimated maintenance is below the
  floor, the target is raised to the floor rather than applying a deficit.
- Very low BMI (below 16) triggers an important warning to seek prompt
  clinician or registered-dietitian guidance.
- Medical, mobility, older-adult and pregnancy/breastfeeding flags trigger
  conservative targets and professional-guidance warnings. The engine does
  not diagnose why a flag exists.

Health and mobility text is checked for a small set of explicit terms such as
pregnancy, breastfeeding, diabetes, kidney, heart disease, eating disorder,
medication, wheelchair, arthritis, balance and joint/back/knee pain. This is a
safety prompt, not a medical assessment. Users can also supply explicit boolean
flags through the API.

## Protein, fat and carbohydrate

Protein is set from reference body weight:

| Goal | Protein |
| --- | ---: |
| Lose fat | 1.8 g/kg; 2.0 g/kg for older adults |
| Gain muscle | 1.8 g/kg |
| Maintain / general fitness | 1.4 g/kg; 1.6 g/kg for older adults |

When BMI is above 30, reference weight is adjusted:

```text
reference weight = weight at BMI 25 + 40% × (actual weight − weight at BMI 25)
```

This avoids implausibly high protein targets based only on total body weight.
Protein is also capped at 35% of target calories so the split remains
practical.

Fat starts at 25% of target calories and is kept around at least 20%.
Carbohydrate fills the remaining calories:

```text
protein kcal = protein_g × 4
carbohydrate kcal = carbohydrate_g × 4
fat kcal = fat_g × 9
```

Gram values are rounded, so macro calories may differ from the calorie target
by a few kilocalories.

## Estimated weekly weight change

The rough estimate uses the calorie adjustment only:

```text
midpoint kg/week = daily adjustment × 7 / 7,700
range uses 7,000–8,500 kcal per kg
```

This is intentionally shown as a range. Water, glycogen, sodium, menstrual
cycle, adherence, activity changes and metabolic adaptation can make short-term
scale change very different from fat or muscle change.

## Worked example

Female, age 30, height 172 cm, weight 74.5 kg, moderately active, gain muscle:

- BMI: 25.2
- BMR: 1,509 kcal/day
- Activity multiplier: 1.55
- Maintenance/TDEE: about 2,340 kcal/day
- Surplus: 230 kcal/day, within the 10%/300 kcal caps
- Calorie target: 2,570 kcal/day
- Protein: 134 g/day
- Carbohydrate: 349 g/day
- Fat: 71 g/day

Shared backend/frontend expected values are stored in
`shared/calculation-fixtures.json` and tested by both implementations.

## References and basis

- Mifflin MD et al. “A new predictive equation for resting energy expenditure
  in healthy individuals.” *American Journal of Clinical Nutrition*, 1990.
- World Health Organization adult BMI classification ranges.
- Standard activity multipliers commonly used with BMR equations. They are
  approximations and should be adjusted from observed weight trends.

## Limitations

- No body-composition, waist-to-height, laboratory, medication-dose or
  clinical information is used.
- Pregnancy calorie needs are not estimated because trimester, pre-pregnancy
  BMI, activity and clinical context are required.
- Kidney disease, eating disorders, diabetes medication and other conditions
  can change appropriate protein or calorie targets; professional guidance is
  required.
- Phase 2 calculates targets only. Meal plans begin in Phase 3 and workout
  generation begins in Phase 4.
