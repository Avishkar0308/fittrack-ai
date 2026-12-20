"""Phase 7 supplement education tests (educational only, never prescribing)."""
import json

from fastapi.testclient import TestClient

from app.main import app
from app.supplements import (
    BANNED_PRESCRIPTIVE_PHRASES,
    HIGH_RISK,
    SUPPLEMENTS,
    educational_guidance,
    filter_supplements,
    safety_check_stack,
)

client = TestClient(app)

REQUIRED_FIELDS = {
    "id", "name", "aliases", "category", "purpose_type", "evidence_level",
    "caution_level", "performance_supplement", "test_first", "what_it_is",
    "evidence_summary", "studied_dose_range", "timing", "food_alternatives",
    "discuss_if", "avoid_or_seek_advice", "side_effects",
    "interaction_prompts", "vegetarian", "vegan", "cost_tier",
    "quality_guidance", "sport_note", "ingredient_tags",
}
EXPECTED_IDS = {
    "whey_protein", "plant_protein", "creatine_monohydrate", "caffeine",
    "electrolytes", "omega_3", "vitamin_d", "vitamin_b12", "iron",
    "magnesium", "zinc", "calcium", "fibre_psyllium", "beta_alanine",
    "citrulline", "collagen", "probiotics", "multivitamin", "ashwagandha",
    "melatonin",
}
PERFORMANCE_IDS = {"creatine_monohydrate", "caffeine", "beta_alanine",
                   "citrulline", "ashwagandha"}


def discuss_ids(result):
    return {item["supplement_id"] for item in result["may_be_worth_discussing"]}


def avoid_ids(result):
    return {item["supplement_id"]
            for item in result["avoid_or_seek_professional_advice"]}


def assert_no_prescriptive_language(result):
    text = json.dumps(result).lower()
    for phrase in BANNED_PRESCRIPTIVE_PHRASES:
        assert phrase not in text, phrase


def test_database_integrity():
    assert {item["id"] for item in SUPPLEMENTS} == EXPECTED_IDS
    assert len(SUPPLEMENTS) == 20
    for item in SUPPLEMENTS:
        assert REQUIRED_FIELDS <= set(item), item["id"]
        assert item["evidence_level"] in {"strong", "moderate", "limited", "mixed"}
        assert item["caution_level"] in {"standard", "caution"}
        assert item["cost_tier"] in {"low", "medium", "high"}
        assert item["vegetarian"] in {"yes", "no", "depends"}
        assert item["vegan"] in {"yes", "no", "depends"}
        assert item["food_alternatives"] and item["side_effects"]
        assert item["avoid_or_seek_advice"] and item["interaction_prompts"]
        assert "general information" in item["studied_dose_range"].lower() \
            or "no personal dose" in item["studied_dose_range"].lower() \
            or "no general dose" in item["studied_dose_range"].lower()
    test_first = {i["id"] for i in SUPPLEMENTS if i["test_first"]}
    assert {"iron", "vitamin_d", "vitamin_b12"} <= test_first
    caution = {i["id"] for i in SUPPLEMENTS if i["caution_level"] == "caution"}
    assert {"caffeine", "vitamin_d", "iron", "ashwagandha", "melatonin"} <= caution


def test_high_risk_section_has_no_use_instructions():
    assert len(HIGH_RISK) >= 5
    blob = json.dumps(HIGH_RISK).lower()
    for term in ["steroid", "sarm", "fat burner"]:
        assert term in blob
    for banned_instruction in ["mg per day", "cycle length", "post cycle",
                               "inject", "dosage"]:
        assert banned_instruction not in blob


def test_filters():
    assert {i["id"] for i in filter_supplements(query="creatine")} == \
        {"creatine_monohydrate"}
    vegan = filter_supplements(dietary_preference="vegan")
    assert vegan and all(i["vegan"] == "yes" for i in vegan)
    assert "whey_protein" not in {i["id"] for i in vegan}
    strong = filter_supplements(evidence_level="strong")
    assert {"creatine_monohydrate", "caffeine"} <= {i["id"] for i in strong}
    assert all(i["evidence_level"] == "strong" for i in strong)
    protein = filter_supplements(category="protein")
    assert {i["id"] for i in protein} == \
        {"whey_protein", "plant_protein", "collagen"}
    standard = filter_supplements(max_caution="standard")
    assert all(i["caution_level"] == "standard" for i in standard)
    assert filter_supplements(query="nonexistent-xyz") == []


def test_vegan_protein_gap_guidance():
    result = educational_guidance(
        goal="gain_muscle", dietary_preference="vegan", age_years=28,
        protein_target_g=140, average_protein_intake_g=85)
    assert result["protein_gap_g_per_day"] == 55
    assert result["performance_suggestions_suppressed"] is False
    assert "plant_protein" in discuss_ids(result)
    assert "vitamin_b12" in discuss_ids(result)
    assert "vitamin_d" in discuss_ids(result)
    assert "creatine_monohydrate" in discuss_ids(result)
    assert "iron" in avoid_ids(result)  # test-first, never self-prescribe
    assert result["food_first"]
    assert_no_prescriptive_language(result)


def test_protein_target_met_makes_powder_unnecessary():
    result = educational_guidance(
        goal="maintain", dietary_preference="vegetarian", age_years=35,
        protein_target_g=110, average_protein_intake_g=112)
    unnecessary = {i["supplement_id"] for i in result["usually_unnecessary"]}
    assert "whey_protein" in unnecessary
    assert "whey_protein" not in discuss_ids(result)


def test_missing_protein_data_is_not_assumed_zero():
    result = educational_guidance(goal="general_fitness", age_years=30)
    assert result["protein_gap_g_per_day"] is None
    assert_no_prescriptive_language(result)


def test_caution_groups_suppress_performance_suggestions():
    scenarios = [
        dict(age_years=68),                                  # older adult
        dict(age_years=30, has_medical_condition=True),      # medical
        dict(age_years=30, takes_medication=True),           # medication
        dict(age_years=30, health_considerations="on metformin tablets"),
        dict(age_years=16),                                  # under 18
        dict(age_years=29, is_pregnant_or_breastfeeding=True),
        dict(age_years=29, health_considerations="pregnant, first trimester"),
    ]
    for kwargs in scenarios:
        result = educational_guidance(
            goal="gain_muscle", dietary_preference="vegetarian",
            protein_target_g=140, average_protein_intake_g=80, **kwargs)
        assert result["performance_suggestions_suppressed"] is True, kwargs
        assert not (PERFORMANCE_IDS & discuss_ids(result)), kwargs
        assert PERFORMANCE_IDS <= avoid_ids(result), kwargs
        assert any(w["severity"] == "important" for w in result["warnings"])
        assert_no_prescriptive_language(result)


def test_pregnancy_and_minor_get_no_protein_powder_suggestion():
    for kwargs in [dict(age_years=29, is_pregnant_or_breastfeeding=True),
                   dict(age_years=15)]:
        result = educational_guidance(
            goal="gain_muscle", dietary_preference="vegan",
            protein_target_g=140, average_protein_intake_g=70, **kwargs)
        assert "plant_protein" not in discuss_ids(result)


def test_caffeine_avoided_with_anxiety_or_bp_mentions():
    result = educational_guidance(
        goal="strength", age_years=30,
        health_considerations="anxiety and poor sleep")
    assert "caffeine" in avoid_ids(result)
    assert "caffeine" not in discuss_ids(result)


def test_safety_check_high_risk_and_duplicate_caffeine():
    result = safety_check_stack([
        {"id": "1", "name": "Pre-workout"},
        {"id": "2", "name": "Coffee"},
        {"id": "3", "name": "Ostarine"},
        {"id": "4", "name": "Energy drink"},
    ])
    codes = {flag["code"] for flag in result["flags"]}
    assert "high_risk_product" in codes
    assert "duplicate_caffeine" in codes
    assert result["high_flag_count"] >= 1
    high = [f for f in result["flags"] if f["severity"] == "high"]
    assert high[0]["code"] == "high_risk_product"


def test_safety_check_duplicate_multivitamin_nutrients():
    result = safety_check_stack([
        {"id": "1", "name": "Multivitamin", "supplement_id": "multivitamin",
         "discussed_with_professional": True},
        {"id": "2", "name": "Vitamin D3", "supplement_id": "vitamin_d",
         "discussed_with_professional": True},
        {"id": "3", "name": "Iron tablets", "supplement_id": "iron",
         "discussed_with_professional": True},
    ])
    codes = {flag["code"] for flag in result["flags"]}
    assert "duplicate_vitamin_d" in codes
    assert "duplicate_iron" in codes


def test_safety_check_caution_group_missing_discussion():
    result = safety_check_stack(
        [{"id": "1", "name": "Ashwagandha", "supplement_id": "ashwagandha"}],
        age_years=70)
    codes = {flag["code"] for flag in result["flags"]}
    assert "professional_discussion_missing" in codes
    discussed = safety_check_stack(
        [{"id": "1", "name": "Ashwagandha", "supplement_id": "ashwagandha",
          "discussed_with_professional": True}], age_years=70)
    assert "professional_discussion_missing" not in \
        {flag["code"] for flag in discussed["flags"]}


def test_safety_check_dose_and_symptoms():
    result = safety_check_stack([
        {"id": "1", "name": "Caffeine tablets", "supplement_id": "caffeine",
         "dose_amount": 600, "dose_unit": "mg",
         "discussed_with_professional": True},
        {"id": "2", "name": "Herbal blend", "side_effects": "jaundice and dark urine"},
    ])
    codes = {flag["code"] for flag in result["flags"]}
    assert "caffeine_dose_high" in codes
    assert "urgent_symptoms" in codes


def test_safety_check_clean_stack_and_inactive_ignored():
    result = safety_check_stack([
        {"id": "1", "name": "Creatine monohydrate",
         "supplement_id": "creatine_monohydrate"},
        {"id": "2", "name": "Ostarine", "active": False},
    ], age_years=30)
    assert result["entry_count"] == 1
    assert result["flags"] == []


def test_api_endpoints():
    response = client.get("/api/v1/supplements")
    assert response.status_code == 200
    body = response.json()
    assert body["count"] == 20
    assert len(body["high_risk"]) >= 5
    assert "never prescribes" in body["safety_note"]

    response = client.get("/api/v1/supplements",
                          params={"dietary_preference": "vegan",
                                  "evidence_level": "strong"})
    assert response.status_code == 200
    assert all(s["vegan"] == "yes" for s in response.json()["supplements"])

    response = client.post("/api/v1/supplements/guidance", json={
        "goal": "gain_muscle", "dietary_preference": "vegan", "age_years": 28,
        "protein_target_g": 140, "average_protein_intake_g": 85})
    assert response.status_code == 200
    assert response.json()["protein_gap_g_per_day"] == 55

    response = client.post("/api/v1/supplements/safety-check", json={
        "age_years": 65,
        "entries": [{"id": "1", "name": "Coffee"},
                    {"id": "2", "name": "Pre-workout"}]})
    assert response.status_code == 200
    codes = {f["code"] for f in response.json()["flags"]}
    assert "duplicate_caffeine" in codes
    assert "professional_discussion_missing" in codes


def test_api_validation_errors():
    assert client.get("/api/v1/supplements",
                      params={"evidence_level": "proven"}).status_code == 422
    assert client.post("/api/v1/supplements/guidance",
                       json={"age_years": 2}).status_code == 422
    assert client.post("/api/v1/supplements/guidance",
                       json={"unknown_field": 1}).status_code == 422
    assert client.post("/api/v1/supplements/safety-check",
                       json={"entries": [{"id": "1"}]}).status_code == 422
