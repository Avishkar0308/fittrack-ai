# FitTrack AI assistant (Phase 8)

A data-grounded assistant that works **without any paid AI API key**. The
default engine is local and deterministic (mirrored in
`backend/app/assistant.py` and `frontend/src/lib/assistant.js`), so the
frontend works in demo mode and the backend needs no external service.

## What it does

- **Insights** from authorised, client-supplied data: profile/assessment,
  Phase 2 targets, food logs, workout plan/sessions/PRs, body measurements,
  supplement stack and sleep/energy/recovery scores.
- **Weekly report**: summary, wins, watch-outs, nutrition adherence
  (calories/protein vs target over *logged* days), training
  consistency/volume/new PRs, body trend (rolling averages, waist),
  recovery, supplement flags, **3 prioritised next-week actions**, and a
  missing-data checklist. Copy or download it as markdown.
- **Chat** with suggested questions and free-text intent handling: progress
  summary, why weight is not changing, protein intake, training
  consistency, next workout, plateau, recovery, supplement safety, meal
  ideas within diet/allergy/budget (Phase 3 food database) and exercise
  alternatives (Phase 4 library). Beginner mode is plain language; Advanced
  adds the data basis and uncertainty.

## Grounding rules

- **Missing data is never treated as zero.** Averages use logged days only;
  absent targets, logs or measurements produce explicit "insufficient data"
  answers and checklist items linking to the relevant page.
- Every answer **cites the data used** (e.g. "based on 6 logged days") and
  an **uncertainty** level (low/medium/high) derived from data coverage.
- Numbers are computed from supplied logs — the assistant does not invent
  measurements, and trend claims need at least 3 weigh-ins over 14+ days.

## Safety boundaries

- No medical diagnosis, no supplement prescription or personal doses, no
  dangerous diet or workout advice.
- **Urgent symptoms** (chest pain, breathlessness, fainting, self-harm)
  trigger emergency guidance. **Pain/injury** triggers stop-and-get-assessed
  guidance. **Eating-disorder signals** (purging, extreme restriction) get a
  supportive professional-help redirect. **Steroids/SARMs/dangerous fat
  burners** are refused and redirected to the Phase 7 education section —
  no doses, cycles or sourcing.
- Safety intents are always answered by the local engine, even when an
  external adapter is configured.

## Optional external AI adapter (backend only)

Disabled by default and never required. Configure in `backend/.env`
(see `backend/.env.example`):

```bash
AI_ASSISTANT_ENABLED=true
AI_API_BASE_URL=http://localhost:11434/v1   # e.g. local Ollama
AI_MODEL=llama3.1
AI_API_KEY=                                  # only if the provider needs one
AI_TIMEOUT_SECONDS=20
```

- Any **OpenAI-compatible** `/chat/completions` endpoint works, including a
  free local [Ollama](https://ollama.com) server — the recommended
  no-cost, private option.
- The API key lives **only on the server**; `GET /api/v1/assistant/status`
  reports configuration without exposing it, and the frontend never sees it.
- Only **aggregate metrics** (averages, counts, trends, missing-data labels)
  are sent — never raw logs, names or free-text health notes. User data is
  wrapped as untrusted `<user_data>`; the fixed system prompt forbids
  diagnosis, prescribing and dangerous advice (prompt-injection resistance).
- Responses are validated (length, prescriptive/dangerous phrases); on any
  error, timeout or failed validation the answer **falls back to the local
  engine** and says so via `external_fallback_reason`.
- Privacy: a hosted provider will see the aggregate summary and question.
  Prefer a local endpoint if that matters; the local engine sends nothing.

## Persistence

- Demo mode: conversation history in `localStorage` per user, clearable in
  the UI, capped at the last 100 messages.
- Supabase mode: best-effort upsert to `ai_conversations` (Phase 8 migration
  adds `client_id`, `mode`, `source`, `summary` and reaffirms owner-only
  RLS). The local copy is always kept; sync failures are stated in the UI.
  **Not yet live-tested** against a real Supabase project.

## Limitations

- Intent handling is keyword-based; unusual phrasing falls back to a help
  answer listing supported topics.
- Insights are only as good as the logging behind them — sparse data means
  high uncertainty, by design.
- This is educational fitness guidance, not a clinician, physiotherapist or
  registered dietitian.
