"""Phase 7 supplement education centre.

Educational only. This module never prescribes: guidance is organised into
food-first actions, topics that may be worth discussing with a clinician,
pharmacist or dietitian, things that are usually unnecessary, and things to
avoid or only consider with professional advice. Performance-supplement
suggestions are suppressed for under-18s, older adults, pregnancy/
breastfeeding, medical conditions and medication use. Iron, vitamin D and
B12 are test-first nutrients.

Data comes from shared/supplements.json (also used by the frontend and the
Supabase seed). Mirrored by frontend/src/lib/supplements.js.
"""
from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any, Iterable

from .data import shared_data_path

SUPPLEMENTS_PATH = shared_data_path("supplements.json")
_DATA = json.loads(SUPPLEMENTS_PATH.read_text(encoding="utf-8"))
SUPPLEMENTS: list[dict[str, Any]] = _DATA["supplements"]
HIGH_RISK: list[dict[str, Any]] = _DATA["high_risk"]
SUPPLEMENT_SOURCE_NOTE = _DATA["source_note"]
SUPPLEMENT_SAFETY_NOTE = _DATA["safety_note"]
HIGH_RISK_INTRO = _DATA["high_risk_intro"]
SUPPLEMENTS_BY_ID = {item["id"]: item for item in SUPPLEMENTS}

EVIDENCE_LEVELS = {"strong", "moderate", "limited", "mixed"}
CATEGORIES = {item["category"] for item in SUPPLEMENTS}
COST_TIERS = {"low", "medium", "high"}
DIETARY_PREFERENCES = {"vegetarian", "eggetarian", "non_vegetarian", "vegan"}

# Phrases that must never appear in personalised guidance output.
BANNED_PRESCRIPTIVE_PHRASES = [
    "you should take", "you must take", "we recommend", "i recommend",
    "recommended dose for you", "start taking", "prescribed for you",
    "take this supplement", "you need to take",
]

PREGNANCY_TERMS = ["pregnant", "pregnancy", "breastfeeding", "breast feeding",
                   "lactating", "lactation"]
MEDICATION_TERMS = ["medication", "medicine", "medicines", "tablet", "tablets",
                    "insulin", "metformin", "warfarin", "antidepressant",
                    "blood thinner", "bp medicine", "thyroid medicine",
                    "levothyroxine", "inhaler", "prescribed"]
MEDICAL_TERMS = ["diabetes", "hypertension", "blood pressure", "heart",
                 "kidney", "liver", "thyroid", "asthma", "epilepsy",
                 "cancer", "pcos", "arthritis", "osteoporosis", "anaemia",
                 "anemia", "depression", "anxiety", "condition", "disease",
                 "surgery", "doctor"]
KIDNEY_TERMS = ["kidney", "renal", "dialysis"]
ANXIETY_SLEEP_TERMS = ["anxiety", "panic", "insomnia", "sleep problem",
                       "poor sleep", "palpitation"]
BP_HEART_TERMS = ["blood pressure", "hypertension", "heart", "palpitation",
                  "arrhythmia"]

# Stack safety: keyword -> ingredient tags for duplicate detection.
INGREDIENT_KEYWORDS: dict[str, list[str]] = {
    "caffeine": ["caffeine", "coffee", "pre-workout", "pre workout",
                 "energy drink", "green tea extract", "guarana", "cola"],
    "creatine": ["creatine", "pre-workout", "pre workout"],
    "beta_alanine": ["beta alanine", "beta-alanine", "pre-workout", "pre workout"],
    "citrulline": ["citrulline", "pre-workout", "pre workout"],
    "protein": ["protein powder", "whey", "plant protein", "collagen",
                "mass gainer"],
    "vitamin_d": ["vitamin d", "d3", "cholecalciferol", "multivitamin"],
    "vitamin_b12": ["b12", "cobalamin", "multivitamin"],
    "iron": ["iron", "ferrous", "multivitamin"],
    "zinc": ["zinc", "multivitamin"],
    "magnesium": ["magnesium", "multivitamin", "sleep blend"],
    "calcium": ["calcium", "multivitamin", "antacid"],
    "omega_3": ["omega", "fish oil", "algae oil"],
    "melatonin": ["melatonin", "sleep blend"],
    "ashwagandha": ["ashwagandha", "withania", "ksm"],
    "fibre": ["psyllium", "isabgol", "fibre", "fiber"],
    "electrolytes": ["electrolyte", "ors", "sports drink"],
    "probiotics": ["probiotic", "lactobacillus", "bifidobacterium"],
}

HIGH_RISK_KEYWORDS: dict[str, str] = {
    "testosterone": "anabolic steroids / hormones",
    "trenbolone": "anabolic steroids", "tren": "anabolic steroids",
    "dianabol": "anabolic steroids", "anavar": "anabolic steroids",
    "winstrol": "anabolic steroids", "deca": "anabolic steroids",
    "sustanon": "anabolic steroids", "steroid": "anabolic steroids",
    "sarm": "SARMs", "ostarine": "SARMs", "ligandrol": "SARMs",
    "rad-140": "SARMs", "rad140": "SARMs", "mk-677": "grey-market peptides",
    "mk677": "grey-market peptides", "prohormone": "prohormones",
    "clenbuterol": "dangerous fat burners", "clen": "dangerous fat burners",
    "dnp": "dangerous fat burners", "ephedrine": "dangerous stimulants",
    "sibutramine": "withdrawn weight-loss drug",
    "growth hormone": "prescription hormones", "hgh": "prescription hormones",
    "furosemide": "diuretics", "lasix": "diuretics",
    "test booster": "proprietary test boosters",
    "fat burner": "fat-burner blends",
}

URGENT_SYMPTOM_TERMS = ["chest pain", "faint", "fainted", "jaundice",
                        "yellow eyes", "dark urine", "difficulty breathing",
                        "breathless", "swelling of lips", "swollen lips",
                        "severe palpitation", "vomiting blood", "seizure"]


def _contains(text: str, terms: Iterable[str]) -> bool:
    return any(term in text for term in terms)


def filter_supplements(query: str | None = None, category: str | None = None,
                       evidence_level: str | None = None,
                       dietary_preference: str | None = None,
                       cost_tier: str | None = None,
                       max_caution: str | None = None) -> list[dict[str, Any]]:
    """Search/filter the educational library (never the high-risk list)."""
    q = (query or "").strip().lower()
    results = []
    for item in SUPPLEMENTS:
        if q:
            haystack = " ".join([item["id"].replace("_", " "), item["name"],
                                 item["category"].replace("_", " "),
                                 " ".join(item["aliases"])]).lower()
            if q not in haystack:
                continue
        if category and item["category"] != category:
            continue
        if evidence_level and item["evidence_level"] != evidence_level:
            continue
        if cost_tier and item["cost_tier"] != cost_tier:
            continue
        if max_caution == "standard" and item["caution_level"] != "standard":
            continue
        if dietary_preference == "vegan" and item["vegan"] != "yes":
            continue
        if dietary_preference in {"vegetarian", "eggetarian"} \
                and item["vegetarian"] not in {"yes"}:
            continue
        results.append(item)
    return sorted(results, key=lambda s: (s["category"], s["name"]))


def profile_groups(goal: str | None = None,
                   dietary_preference: str | None = None,
                   age_years: float | None = None,
                   health_considerations: str | None = None,
                   mobility_considerations: str | None = None,
                   is_pregnant_or_breastfeeding: bool = False,
                   has_medical_condition: bool = False,
                   takes_medication: bool = False) -> dict[str, Any]:
    text = f"{health_considerations or ''} {mobility_considerations or ''}".lower()
    minor = age_years is not None and age_years < 18
    older = age_years is not None and age_years >= 60
    pregnant = bool(is_pregnant_or_breastfeeding) or _contains(text, PREGNANCY_TERMS)
    medication = bool(takes_medication) or _contains(text, MEDICATION_TERMS)
    medical = bool(has_medical_condition) or _contains(text, MEDICAL_TERMS)
    caution_group = bool(minor or older or pregnant or medical or medication)
    reasons = []
    if minor:
        reasons.append("under 18")
    if older:
        reasons.append("older adult")
    if pregnant:
        reasons.append("pregnant or breastfeeding")
    if medical:
        reasons.append("medical condition mentioned")
    if medication:
        reasons.append("medication mentioned")
    return {
        "minor": minor, "older_adult": older, "pregnant_or_breastfeeding": pregnant,
        "medical_condition": medical, "takes_medication": medication,
        "caution_group": caution_group, "caution_reasons": reasons,
        "kidney_mentioned": _contains(text, KIDNEY_TERMS),
        "anxiety_or_sleep_mentioned": _contains(text, ANXIETY_SLEEP_TERMS),
        "bp_or_heart_mentioned": _contains(text, BP_HEART_TERMS),
        "goal": goal, "dietary_preference": dietary_preference,
        "age_years": age_years,
    }


def _item(supplement_id: str | None, title: str, reason: str,
          next_step: str) -> dict[str, Any]:
    supp = SUPPLEMENTS_BY_ID.get(supplement_id or "")
    return {
        "supplement_id": supplement_id,
        "title": title,
        "reason": reason,
        "next_step": next_step,
        "evidence_level": supp["evidence_level"] if supp else None,
        "food_alternatives": supp["food_alternatives"] if supp else [],
        "test_first": bool(supp and supp["test_first"]),
    }


def educational_guidance(goal: str | None = None,
                         dietary_preference: str | None = None,
                         age_years: float | None = None,
                         health_considerations: str | None = None,
                         mobility_considerations: str | None = None,
                         is_pregnant_or_breastfeeding: bool = False,
                         has_medical_condition: bool = False,
                         takes_medication: bool = False,
                         protein_target_g: float | None = None,
                         average_protein_intake_g: float | None = None,
                         food_budget_inr_per_day: float | None = None,
                         ) -> dict[str, Any]:
    """Personalised educational guidance. Never a prescription."""
    groups = profile_groups(goal, dietary_preference, age_years,
                            health_considerations, mobility_considerations,
                            is_pregnant_or_breastfeeding, has_medical_condition,
                            takes_medication)
    diet = dietary_preference or "vegetarian"
    caution = groups["caution_group"]
    suppress_performance = caution  # older/medical/medication/pregnancy/minor
    warnings: list[dict[str, str]] = []
    food_first: list[dict[str, Any]] = []
    discuss: list[dict[str, Any]] = []
    unnecessary: list[dict[str, Any]] = []
    avoid: list[dict[str, Any]] = []

    if caution:
        warnings.append({
            "code": "caution_group", "severity": "important",
            "message": ("Because your profile mentions "
                        + ", ".join(groups["caution_reasons"])
                        + ", supplement decisions belong with a clinician or "
                          "pharmacist who knows your history. Performance-"
                          "supplement suggestions are suppressed here."),
        })
    if groups["minor"]:
        warnings.append({
            "code": "under_18", "severity": "important",
            "message": ("Under 18: food, sleep and coaching come first. "
                        "Supplements are not suggested here; any use should "
                        "be discussed with a clinician and a parent/guardian."),
        })
    if groups["pregnant_or_breastfeeding"]:
        warnings.append({
            "code": "pregnancy", "severity": "important",
            "message": ("Pregnancy/breastfeeding: use only supplements your "
                        "clinician advises (folate and clinician-guided iron/"
                        "vitamin D are medical decisions). Herbal, stimulant "
                        "and performance products are in the avoid list."),
        })

    # --- protein: food first, powder only as a convenience discussion ---
    protein_gap = None
    if protein_target_g and average_protein_intake_g is not None:
        protein_gap = round(protein_target_g - average_protein_intake_g, 1)
    protein_id = "plant_protein" if diet == "vegan" else "whey_protein"
    if protein_gap is not None and protein_gap >= 15:
        food_first.append(_item(
            protein_id, "Close the protein gap with food first",
            f"Logged intake averages about {average_protein_intake_g:g} g/day "
            f"against a target near {protein_target_g:g} g/day "
            f"(gap about {protein_gap:g} g/day). Adding a protein anchor to "
            "each meal usually closes much of this.",
            "Use the Phase 3 meal planner/log for two weeks, then re-check "
            "the gap before considering any powder."))
        if not groups["minor"] and not groups["pregnant_or_breastfeeding"] \
                and not groups["kidney_mentioned"]:
            discuss.append(_item(
                protein_id, "Protein powder as a convenience option",
                "If food-first changes still leave a consistent gap, a "
                "protein powder is a convenient food-like top-up. It is "
                "optional, and budget matters: soya chunks, dal, milk/curd "
                "and eggs are usually cheaper per gram of protein.",
                "Compare cost per gram of protein with food options; if you "
                "choose a powder, prefer clearly labelled, third-party "
                "tested products."))
    elif protein_gap is not None and protein_gap <= 5:
        unnecessary.append(_item(
            protein_id, "Protein powder",
            "Logged protein intake is already close to target, so a powder "
            "is usually unnecessary spending.",
            "Keep the food pattern that is working; re-check if training "
            "or appetite changes."))
    else:
        food_first.append(_item(
            protein_id, "Protein from meals first",
            "No reliable logged protein average was provided, so no gap is "
            "assumed. A protein anchor at each meal (dal, soy, dairy, eggs "
            "or meat/fish) is the foundation either way.",
            "Log food for a week in Phase 3 to see your real average "
            "against target."))
    if groups["kidney_mentioned"]:
        avoid.append(_item(
            protein_id, "High-protein supplements without clinician input",
            "Kidney issues were mentioned; total protein targets and "
            "supplements need clinician guidance.",
            "Discuss protein targets with your clinician/dietitian."))

    # --- diet-pattern nutrients (test-first where relevant) ---
    if diet == "vegan":
        discuss.append(_item(
            "vitamin_b12", "Vitamin B12: testing and a reliable source",
            "Vegan diets have no reliable natural B12 source, and deficiency "
            "can harm blood and nerves. This is about preventing/correcting "
            "deficiency, not performance.",
            "Discuss B12 testing and a reliable fortified-food or "
            "supplement source with a clinician."))
        food_first.append(_item(
            "calcium", "Calcium and vitamin D from food and sunlight",
            "Without dairy, calcium needs planning (ragi, sesame, fortified "
            "plant milks) and vitamin D depends on sunlight and blood level.",
            "Review a typical week of eating; ask a clinician about "
            "vitamin D testing if sunlight is limited."))
        discuss.append(_item(
            "omega_3", "Omega-3 without fish",
            "Flax/chia/walnuts provide plant omega-3; algae oil is the "
            "vegan EPA/DHA source. Benefits for general fitness are "
            "uncertain, so this is a discussion topic, not a must.",
            "Weigh cost and evidence with a clinician/dietitian."))
    elif diet in {"vegetarian", "eggetarian"}:
        discuss.append(_item(
            "vitamin_b12", "Vitamin B12 if dairy/egg intake is low",
            "Many vegetarians run low on B12, especially with little dairy/"
            "egg or with metformin/acid-suppressing medication.",
            "Ask a clinician about testing if intake is low or symptoms "
            "such as tingling or unusual fatigue appear."))
        food_first.append(_item(
            "iron", "Iron-rich meals with vitamin C",
            "Plant iron absorbs less well; pairing dal/chana/leafy greens/"
            "ragi with amla, lemon or guava helps. Iron supplements are "
            "test-first only.",
            "If fatigue, heavy periods or hair loss are present, ask a "
            "clinician about ferritin/haemoglobin testing."))
    else:
        food_first.append(_item(
            "omega_3", "Oily fish before fish-oil capsules",
            "Sardines/mackerel a couple of times a week cover omega-3 "
            "needs for most people who eat fish.",
            "Capsules are usually unnecessary when oily fish is regular."))

    # Vitamin D / iron: always test-first framing.
    discuss.append(_item(
        "vitamin_d", "Vitamin D: test before supplementing",
        "Deficiency is common with indoor work and limited sunlight, but "
        "extra vitamin D does not boost performance when levels are "
        "already sufficient, and excess is harmful.",
        "Ask a clinician about a 25-OH vitamin D test if sunlight is "
        "limited or bone/muscle symptoms exist; dosing follows the result."))
    avoid.append(_item(
        "iron", "Iron supplements without blood tests",
        "Iron helps only when deficiency is confirmed; without deficiency "
        "it does not improve performance and excess accumulates. Low iron "
        "also has causes that need finding.",
        "Get ferritin/haemoglobin tested and discuss causes and treatment "
        "with a clinician."))

    # --- performance supplements (suppressed for caution groups) ---
    performance_ids = ["creatine_monohydrate", "caffeine", "beta_alanine",
                       "citrulline", "ashwagandha"]
    if suppress_performance:
        for supp_id in performance_ids:
            avoid.append(_item(
                supp_id, f"{SUPPLEMENTS_BY_ID[supp_id]['name']}: not suggested here",
                "Performance/herbal supplements are suppressed for your "
                "profile group (" + ", ".join(groups["caution_reasons"])
                + "). Risks and interactions need individual assessment.",
                "Discuss with a clinician/pharmacist before considering "
                "anything in this category."))
        avoid.append(_item(
            "melatonin", "Melatonin: clinician discussion only",
            "Sleep hormones need individual assessment in your profile "
            "group, and local prescription rules may apply.",
            "Discuss sleep problems and options with a clinician."))
    else:
        if goal in {"gain_muscle", "strength"}:
            discuss.append(_item(
                "creatine_monohydrate", "Creatine: the best-studied option",
                "For progressive resistance training, creatine monohydrate "
                "has strong evidence for small strength/lean-mass benefits "
                "and is inexpensive. It is still optional.",
                "Read the library entry, including kidney/medication "
                "cautions and creatinine-test context, before deciding."))
        else:
            unnecessary.append(_item(
                "creatine_monohydrate", "Creatine",
                "Benefits are clearest with progressive resistance training "
                "for strength/muscle; for general fitness goals it is "
                "optional and often unnecessary.",
                "Prioritise training consistency, protein and sleep first."))
        if groups["anxiety_or_sleep_mentioned"] or groups["bp_or_heart_mentioned"]:
            avoid.append(_item(
                "caffeine", "High-dose caffeine / pre-workout",
                "Anxiety, sleep, blood-pressure or heart concerns were "
                "mentioned; stimulants can worsen all of them.",
                "Keep total caffeine modest and earlier in the day, and "
                "discuss symptoms with a clinician."))
        else:
            discuss.append(_item(
                "caffeine", "Caffeine timing (coffee counts)",
                "Caffeine has strong evidence for small performance "
                "benefits, but sleep loss wipes out gains. Total intake "
                "from coffee, tea, cola, energy drinks and pre-workout "
                "all counts together.",
                "If you already drink coffee, timing it before hard "
                "sessions is the food-first version; avoid late-day doses."))
        unnecessary.append(_item(
            "beta_alanine", "Beta-alanine",
            "Useful mainly for 1-4 minute maximal efforts; usually "
            "unnecessary for general training.",
            "Revisit only if you compete in those events."))
        unnecessary.append(_item(
            "citrulline", "Citrulline / 'pump' products",
            "Evidence is limited and effects are small/inconsistent.",
            "Spend on food, sleep and training first."))
        avoid.append(_item(
            "ashwagandha", "Ashwagandha: caution, not a staple",
            "Evidence is limited, long-term safety is unclear, and liver "
            "injury has been reported. It interacts with thyroid, sedative "
            "and other medicines.",
            "Discuss with a clinician/pharmacist first, or skip it; "
            "address sleep/stress causes directly."))
        avoid.append(_item(
            "melatonin", "Melatonin for general sleep",
            "Best evidence is for jet lag/sleep timing, not general "
            "insomnia, and local prescription rules may apply.",
            "Fix sleep routine first; discuss persistent insomnia or "
            "jet-lag use with a clinician."))

    # --- usually unnecessary for most people ---
    unnecessary.append(_item(
        "multivitamin", "Multivitamin",
        "With a varied diet, multivitamins do not meaningfully improve "
        "energy or performance, and megadose formulas can cause harm.",
        "Test and treat specific nutrients (B12, D, iron) instead of "
        "guessing."))
    unnecessary.append(_item(
        "collagen", "Collagen for muscle",
        "Collagen is an incomplete protein and poor value for muscle "
        "goals; skin/joint evidence is limited.",
        "Meet total protein with complete sources first."))
    unnecessary.append(_item(
        "probiotics", "Probiotics for general 'gut health'",
        "Benefits are strain- and condition-specific; general use in "
        "healthy people is unproven.",
        "Curd/fermented foods and fibre are the food-first route; "
        "discuss IBS/antibiotic situations with a professional."))
    unnecessary.append(_item(
        "zinc", "Zinc / magnesium 'just in case'",
        "Extra zinc or magnesium does not boost testosterone, sleep or "
        "performance when intake is adequate, and chronic excess zinc "
        "causes copper deficiency.",
        "Cover needs with nuts, seeds, pulses and whole grains; review "
        "diet if intake is narrow."))
    food_first.append(_item(
        "fibre_psyllium", "Fibre from food (psyllium if needed)",
        "Pulses, vegetables, fruits and whole grains support gut, "
        "cholesterol and glucose health. Psyllium (isabgol) is an option "
        "to discuss if constipation persists.",
        "Increase fibre gradually with enough water."))
    food_first.append(_item(
        "electrolytes", "Water and meals for most sessions",
        "Electrolyte drinks help mainly in long, hot, sweaty sessions; "
        "water plus a salted meal covers typical training.",
        "Consider electrolytes for long/hot endurance work; check "
        "sodium content and medical cautions."))

    # --- high-risk: always avoid ---
    avoid.append({
        "supplement_id": None,
        "title": "Steroids, SARMs, dangerous fat burners and similar products",
        "reason": ("These are banned substances, prescription medicines or "
                   "adulterated products — never recommended. Risks include "
                   "heart, liver, hormone and fertility harm, and positive "
                   "doping tests."),
        "next_step": "See the high-risk section of the library for why "
                     "each category is dangerous and what to do instead.",
        "evidence_level": None, "food_alternatives": [], "test_first": False,
    })

    if food_budget_inr_per_day is not None and food_budget_inr_per_day <= 250:
        warnings.append({
            "code": "tight_budget", "severity": "info",
            "message": ("With a tight food budget, supplements are poor "
                        "value compared with soya chunks, dal, milk/curd, "
                        "eggs, peanuts, ragi and seasonal produce. Food "
                        "spending comes first."),
        })

    result = {
        "groups": groups,
        "protein_gap_g_per_day": protein_gap,
        "performance_suggestions_suppressed": suppress_performance,
        "warnings": warnings,
        "food_first": food_first,
        "may_be_worth_discussing": discuss,
        "usually_unnecessary": unnecessary,
        "avoid_or_seek_professional_advice": avoid,
        "disclaimer": SUPPLEMENT_SAFETY_NOTE,
        "note": SUPPLEMENT_SOURCE_NOTE,
    }
    _assert_no_prescriptive_language(result)
    return result


def _assert_no_prescriptive_language(payload: Any) -> None:
    text = json.dumps(payload).lower()
    for phrase in BANNED_PRESCRIPTIVE_PHRASES:
        if phrase in text:
            raise ValueError(f"Prescriptive phrase leaked into guidance: {phrase}")


def _entry_tags(entry: dict[str, Any]) -> set[str]:
    tags: set[str] = set()
    supp_id = entry.get("supplement_id")
    if supp_id and supp_id in SUPPLEMENTS_BY_ID:
        tags.update(SUPPLEMENTS_BY_ID[supp_id]["ingredient_tags"])
    name = str(entry.get("name") or "").lower()
    for tag, keywords in INGREDIENT_KEYWORDS.items():
        if any(keyword in name for keyword in keywords):
            tags.add(tag)
    return tags


def safety_check_stack(entries: list[dict[str, Any]],
                       goal: str | None = None,
                       dietary_preference: str | None = None,
                       age_years: float | None = None,
                       health_considerations: str | None = None,
                       mobility_considerations: str | None = None,
                       is_pregnant_or_breastfeeding: bool = False,
                       has_medical_condition: bool = False,
                       takes_medication: bool = False) -> dict[str, Any]:
    """Flag risks in a user-logged stack. Flags prompt professional advice;
    they never diagnose an interaction."""
    groups = profile_groups(goal, dietary_preference, age_years,
                            health_considerations, mobility_considerations,
                            is_pregnant_or_breastfeeding, has_medical_condition,
                            takes_medication)
    active = [e for e in entries if e.get("active", True)]
    flags: list[dict[str, Any]] = []

    def flag(code: str, severity: str, title: str, message: str,
             entry_ids: list[str]) -> None:
        flags.append({"code": code, "severity": severity, "title": title,
                      "message": message, "entry_ids": entry_ids})

    # High-risk keywords + proprietary blends + urgent symptoms.
    for entry in active:
        name = str(entry.get("name") or "")
        lowered = name.lower()
        entry_id = str(entry.get("id") or "")
        for keyword, label in HIGH_RISK_KEYWORDS.items():
            if re.search(rf"\b{re.escape(keyword)}\b", lowered):
                flag("high_risk_product", "high",
                     f"High-risk product logged: {name}",
                     f"This matches {label}. FitTrack AI never recommends "
                     "such products: risks include heart, liver, hormone "
                     "and fertility harm, adulteration and positive doping "
                     "tests. Discuss stopping safely with a clinician; "
                     "seek urgent care for concerning symptoms.",
                     [entry_id])
                break
        if "proprietary blend" in lowered or "test booster" in lowered:
            flag("proprietary_blend", "caution",
                 f"Hidden-ingredient product: {name}",
                 "Proprietary blends hide ingredient amounts and have "
                 "repeatedly been found adulterated. Prefer fully labelled, "
                 "third-party tested products, or skip the category.",
                 [entry_id])
        symptoms = f"{entry.get('side_effects') or ''} {entry.get('notes') or ''}".lower()
        if symptoms.strip() and _contains(symptoms, URGENT_SYMPTOM_TERMS):
            flag("urgent_symptoms", "high",
                 f"Concerning symptoms noted with {name}",
                 "Symptoms you logged can indicate a serious reaction. "
                 "Seek medical care promptly and tell the clinician exactly "
                 "what you have been taking.",
                 [entry_id])
        elif str(entry.get("side_effects") or "").strip():
            flag("side_effects_logged", "caution",
                 f"Side effects logged with {name}",
                 "You recorded side effects. Consider discussing whether "
                 "to continue with a clinician/pharmacist, especially if "
                 "they persist or worsen.",
                 [entry_id])

    # Duplicate ingredients across the stack.
    tag_entries: dict[str, list[dict[str, Any]]] = {}
    for entry in active:
        for tag in _entry_tags(entry):
            tag_entries.setdefault(tag, []).append(entry)
    for tag, tagged in sorted(tag_entries.items()):
        if len(tagged) < 2:
            continue
        names = ", ".join(str(e.get("name")) for e in tagged)
        if tag == "caffeine":
            message = ("Caffeine appears in multiple logged items "
                       f"({names}). Total caffeine from coffee, tea, cola, "
                       "energy drinks and pre-workout adds up and commonly "
                       "harms sleep and raises anxiety/blood pressure. "
                       "Add up all sources before hard sessions.")
        else:
            message = (f"{tag.replace('_', ' ').title()} appears in multiple "
                       f"logged items ({names}). Duplication can push total "
                       "intake above safe or useful levels; check labels "
                       "and discuss totals with a pharmacist.")
        flag(f"duplicate_{tag}", "caution",
             f"Duplicate {tag.replace('_', ' ')} sources", message,
             [str(e.get("id") or "") for e in tagged])

    # Caution supplements / caution groups without professional discussion.
    for entry in active:
        supp = SUPPLEMENTS_BY_ID.get(entry.get("supplement_id") or "")
        tags = _entry_tags(entry)
        caution_item = bool(supp and supp["caution_level"] == "caution") \
            or bool(tags & {"iron", "ashwagandha", "melatonin", "caffeine"})
        if (caution_item or groups["caution_group"]) \
                and not entry.get("discussed_with_professional"):
            reason = ("your profile group ("
                      + ", ".join(groups["caution_reasons"]) + ")"
                      if groups["caution_group"]
                      else "this is a caution-category supplement")
            flag("professional_discussion_missing", "caution",
                 f"Professional discussion not recorded: {entry.get('name')}",
                 f"Because of {reason}, discuss this with a clinician or "
                 "pharmacist and record that discussion here. This flag "
                 "does not diagnose an interaction; it prompts the check.",
                 [str(entry.get("id") or "")])
        # Simple dose sanity checks (general information thresholds).
        amount = entry.get("dose_amount")
        unit = str(entry.get("dose_unit") or "").lower()
        name_l = str(entry.get("name") or "").lower()
        if amount is not None:
            if "caffeine" in tags and unit == "mg" and amount > 400:
                flag("caffeine_dose_high", "high",
                     "Logged caffeine dose is very high",
                     "A single logged dose above about 400 mg exceeds "
                     "commonly cited general adult daily guidance before "
                     "counting coffee/tea. Discuss total intake with a "
                     "clinician/pharmacist.",
                     [str(entry.get("id") or "")])
            if "melatonin" in tags and unit == "mg" and amount > 10:
                flag("melatonin_dose_high", "caution",
                     "Logged melatonin dose is high",
                     "Studied doses are usually far lower and more can "
                     "worsen grogginess. Discuss with a clinician.",
                     [str(entry.get("id") or "")])
            if "vitamin_d" in tags and unit in {"iu", "i.u."} and amount > 4000:
                flag("vitamin_d_dose_high", "caution",
                     "Logged vitamin D dose is high",
                     "High-dose vitamin D without blood testing risks high "
                     "blood calcium and kidney harm. Discuss testing and "
                     "dose with a clinician.",
                     [str(entry.get("id") or "")])
            if "zinc" in name_l and unit == "mg" and amount > 40:
                flag("zinc_dose_high", "caution",
                     "Logged zinc dose is high",
                     "Chronic zinc above commonly cited upper limits "
                     "causes copper deficiency. Discuss total intake with "
                     "a clinician/pharmacist.",
                     [str(entry.get("id") or "")])

    severity_order = {"high": 0, "caution": 1, "info": 2}
    flags.sort(key=lambda f: severity_order.get(f["severity"], 3))
    return {
        "entry_count": len(active),
        "groups": groups,
        "flags": flags,
        "high_flag_count": sum(1 for f in flags if f["severity"] == "high"),
        "caution_flag_count": sum(1 for f in flags if f["severity"] == "caution"),
        "note": ("Safety flags prompt a clinician/pharmacist check; they do "
                 "not diagnose interactions or replace medical advice. "
                 + SUPPLEMENT_SAFETY_NOTE),
    }
