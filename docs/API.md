# FitTrack AI API — Phase 1

Base URL locally: `http://localhost:8000`

Interactive OpenAPI documentation is available at `/docs` while the backend is running.

## Endpoints

### `GET /health`

Returns service status, version and implemented phase.

### `GET /api/v1/meta`

Returns implemented Phase 1 capabilities and explicitly lists later-phase modules as upcoming.

### `POST /api/v1/assessment/validate`

Validates and normalises a fitness assessment. It does **not** calculate BMI, BMR, TDEE, calories or macros; those belong to Phase 2.

Example:

```json
{
  "full_name": "Test User",
  "age_years": 30,
  "height_cm": 172,
  "current_weight_kg": 74.5,
  "sex": "female",
  "goal": "gain_muscle",
  "activity_level": "moderately_active",
  "experience": "beginner",
  "workout_location": "both",
  "available_days_per_week": 4,
  "dietary_preference": "vegetarian",
  "food_allergies": ["Peanut"],
  "food_budget_inr_per_day": 350,
  "equipment": ["Dumbbells", "Resistance bands"],
  "measurements": {"waist_cm": 82},
  "experience_mode": "beginner",
  "unit_system": "metric"
}
```

Response includes:

- `valid`
- `completeness_percent`
- `readiness`
- `missing_optional_fields`
- `warnings`
- normalised `assessment`

Invalid ranges, unknown fields, missing age/date of birth, and inconsistent age/date-of-birth combinations return HTTP `422`.

## Authentication boundary

Phase 1 profile persistence is performed by the frontend directly against Supabase. Supabase Auth identifies the user and PostgreSQL Row Level Security restricts each user to their own rows.

The FastAPI service does not accept or store passwords and does not expose a service-role key. Authenticated backend endpoints that need user data should be added in a later phase with proper Supabase JWT verification.
