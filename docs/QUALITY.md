# Quality, accessibility and testing — Phase 9

## How to run everything

```bash
# Backend (149 tests at Phase 9)
cd backend && .venv/bin/python -m pytest -q

# Frontend (62 tests at Phase 9) and production build
cd frontend && npm test && npm run build
```

CI (`.github/workflows/ci.yml`) runs backend tests, frontend tests, the
production build and a secret scan on every push and pull request.

## Coverage areas

| Area | Where | What is checked |
| --- | --- | --- |
| Calculations | `backend/tests/test_calculations.py`, `test_quality.py`, shared fixtures | BMI/BMR/TDEE, age boundaries (under-18 no deficit, 18 capped, 60+ conservative), calorie floors per sex, macro calories ≈ target for every goal, missing data never zero |
| Nutrition | `test_nutrition.py` | Diet/allergy/budget constraints, plan totals within ±8% kcal / ≥90% protein, substitutions, grocery aggregation |
| Workouts | `test_workouts.py` | Home no-equipment constraint, splits by days, older-adult conservative mode, substitutions, progression incl. pain stop |
| Tracking | `test_tracking.py` | PR detection, ties, edit/delete recompute, estimated 1RM cap, weekly adherence/streaks |
| Progress | `test_progress.py` | Rolling averages, sparse-data honesty, weekly/monthly comparisons, rapid-change flags |
| Supplements | `test_supplements.py` | Guidance buckets, caution-group suppression, duplicate/high-risk flags, no prescriptive language |
| Assistant | `test_assistant.py` | Weekly report full/sparse, missing ≠ zero, safety redirects, external adapter disabled/mock/fallback |
| Security | `test_quality.py` | Security headers, 413 body cap, rate limit, validation errors never echo input, CORS wildcard not reflected, chat length cap |
| Privacy | `frontend/src/lib/privacy.test.mjs` | Export excludes demo password hashes; delete removes only FitTrack keys |
| Accessibility | `frontend/src/lib/accessibility.test.mjs` | Alt text, skip link/landmarks/live regions, focus style, reduced motion, 44px tap targets, overflow regression |

Frontend and backend engines are mirrored and tested against shared
fixtures/data so the two cannot silently diverge.

## Accessibility statement

FitTrack AI aims for WCAG 2.2 AA for its core flows:

- Skip link, single `main` landmark, labelled navigation with
  `aria-current`, one `h1` per view, logical heading order.
- All form controls have labels; errors use `role="alert"`, status
  updates use `role="status"` / `aria-live="polite"`.
- Visible `:focus-visible` outline; full keyboard operation of nav,
  forms and panels; `prefers-reduced-motion` disables animation.
- Interactive targets are at least 44×44px; base font is 16px and
  Beginner mode enlarges text and controls for older adults.
- Colour contrast was measured for text/muted/accent/warning/error/
  success pairs in both themes; all pass AA (≥4.5:1, most ≥7:1).
- Charts have `role="img"` summaries plus accessible data tables.
- Layouts were checked in headless Chromium at 390×844 and 1440×900:
  no horizontal page overflow on any view (the Supplements guidance
  overflow found in Phase 9 is fixed and regression-tested).

Known gaps: no screen-reader pass with real assistive technology yet,
chart data tables are the text alternative (no sonification), and
demonstration media for exercises is still planned.

## Performance notes

- Every panel (Nutrition, Workouts, Tracking, Progress, Supplements,
  Assistant) is lazy-loaded; Recharts loads only with Tracking/Progress.
- Phase 9 lazy-loading Nutrition + Workouts cut the initial bundle from
  ~482 kB (gzip ~120 kB) to ~290 kB (gzip ~90 kB). The Recharts chunk
  (~428 kB, gzip ~120 kB) remains the largest single chunk and is only
  fetched when a chart view opens.
- No images ship in the bundle; icons are inline SVG (Lucide).
