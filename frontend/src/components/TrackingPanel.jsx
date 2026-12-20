import { useMemo, useState } from 'react';
import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  CalendarDays, ClipboardList, Copy, Dumbbell, Flame, Plus,
  ShieldCheck, Sparkles, Trash2, TriangleAlert, Trophy,
} from 'lucide-react';
import { EXERCISES, EXERCISES_BY_ID } from '../lib/workouts.js';
import {
  TRACKING_SOURCE_NOTE, computePrs, detectNewPrs, exerciseKey, exerciseSeries,
  kgToLb, lastPerformance, lbToKg, loadSessions, newId, nextSessionRecommendation,
  sampleSessions, saveSessions, sessionSummary, sortedSessions, weeklySummary,
} from '../lib/tracking.js';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';

const label = (value) => (!value ? '—'
  : String(value).replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase()));
const readJson = (key, fallback) => {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
  catch { return fallback; }
};
const nowLocal = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};
const RECORD_LABELS = {
  max_weight: 'Max weight', max_reps_at_weight: 'Max reps at max weight',
  max_reps: 'Max reps (one set)', estimated_1rm: 'Estimated 1RM (Epley)',
  max_volume_set: 'Best set volume', max_session_volume: 'Best session volume',
  longest_duration: 'Longest duration', longest_distance: 'Longest distance',
};
const recordText = (record) => {
  const base = record.unit === 'kg' ? `${record.value} kg`
    : record.unit === 'kg_repetitions' ? `${record.value} kg·reps`
      : record.unit === 'seconds' ? `${Math.round(record.value / 60)} min (${record.value}s)`
        : record.unit === 'km' ? `${record.value} km` : `${record.value} reps`;
  const context = record.record_type === 'max_reps_at_weight' && record.weight_kg
    ? ` @ ${record.weight_kg} kg`
    : record.weight_kg && record.reps ? ` (${record.weight_kg} kg × ${record.reps})` : '';
  return base + context;
};

const emptySet = () => ({
  weight: '', reps: '', duration_seconds: '', distance_km: '', rpe: '',
  completed: true, is_warmup: false, notes: '',
});

export default function TrackingPanel({ profile, mode, user, onOpenWorkouts }) {
  const [sessions, setSessions] = useState(() => loadSessions(user?.id));
  const [draft, setDraft] = useState(null);
  const [unit, setUnit] = useState(profile?.unit_system === 'imperial' ? 'lb' : 'kg');
  const [exerciseQuery, setExerciseQuery] = useState('');
  const [selectedKey, setSelectedKey] = useState('');
  const [celebration, setCelebration] = useState(null);
  const [syncNote, setSyncNote] = useState('');
  const [error, setError] = useState('');
  const [recoveryInput, setRecoveryInput] = useState('');
  const [painInput, setPainInput] = useState(false);

  const plan = readJson(`fittrack-workout-plan-v1:${user?.id || 'demo'}`, null)?.plan || null;
  const plannedDays = plan?.sessions?.length
    || Number(profile?.available_days_per_week) || null;

  const ordered = useMemo(() => sortedSessions(sessions), [sessions]);
  const prs = useMemo(() => computePrs(sessions), [sessions]);
  const weekly = useMemo(
    () => weeklySummary(sessions, { plannedDaysPerWeek: plannedDays, weeks: 8 }),
    [sessions, plannedDays]);
  const exerciseKeys = useMemo(
    () => prs.map((p) => ({ key: p.exercise_key, name: p.exercise_name })), [prs]);
  const activeKey = selectedKey || exerciseKeys[0]?.key || '';
  const series = useMemo(
    () => (activeKey ? exerciseSeries(sessions, activeKey) : { points: [] }),
    [sessions, activeKey]);
  const recommendation = useMemo(() => (activeKey
    ? nextSessionRecommendation(sessions, activeKey, {
      recoveryScore: recoveryInput ? Number(recoveryInput) : null, pain: painInput,
    }) : null), [sessions, activeKey, recoveryInput, painInput]);
  const currentWeek = weekly.weeks[weekly.weeks.length - 1];
  const hasSample = sessions.some((s) => s.sample);

  function persist(next) {
    setSessions(next);
    saveSessions(user?.id, next);
  }

  // --- Supabase best-effort sync (local copy is always kept) ---
  async function syncToSupabase(nextSessions, changed, deletedId = null) {
    if (!isSupabaseConfigured || !supabase || !user?.id) {
      setSyncNote('Saved on this device (demo/local mode).');
      return;
    }
    try {
      if (deletedId) {
        const { error: delError } = await supabase.from('workout_sessions')
          .delete().eq('user_id', user.id).eq('client_id', deletedId);
        if (delError) throw delError;
      }
      if (changed) {
        const slugs = [...new Set(changed.exercises.map((e) => e.exercise_id).filter(Boolean))];
        let idBySlug = {};
        if (slugs.length) {
          const { data, error: exError } = await supabase.from('exercises')
            .select('id, slug').in('slug', slugs);
          if (exError) throw exError;
          idBySlug = Object.fromEntries((data || []).map((row) => [row.slug, row.id]));
        }
        const maxRpe = Math.max(0, ...changed.exercises.flatMap(
          (e) => e.sets.map((s) => s.rpe || 0)));
        const { data: sessionRow, error: sessionError } = await supabase
          .from('workout_sessions')
          .upsert({
            user_id: user.id, client_id: changed.id, title: changed.title,
            started_at: changed.started_at,
            duration_minutes: changed.duration_minutes,
            notes: changed.notes || null, pain: Boolean(changed.pain),
            recovery_score: changed.recovery_score, energy_score: changed.energy_score,
            sleep_score: changed.sleep_score,
            perceived_difficulty: maxRpe ? Math.round(maxRpe) : null,
          }, { onConflict: 'user_id,client_id' })
          .select('id').single();
        if (sessionError) throw sessionError;
        const { error: clearError } = await supabase.from('exercise_sets')
          .delete().eq('workout_session_id', sessionRow.id);
        if (clearError) throw clearError;
        const setRows = changed.exercises.flatMap((entry) => entry.sets.map((set, i) => ({
          user_id: user.id, workout_session_id: sessionRow.id,
          exercise_id: idBySlug[entry.exercise_id] || null,
          exercise_name: entry.exercise_name, set_number: i + 1,
          weight_kg: set.weight_kg, repetitions: set.reps,
          duration_seconds: set.duration_seconds, distance_km: set.distance_km,
          perceived_difficulty: set.rpe ? Math.round(set.rpe) : null,
          is_warmup: Boolean(set.is_warmup), completed: set.completed !== false,
          notes: set.notes || null,
        })));
        if (setRows.length) {
          const { error: setsError } = await supabase.from('exercise_sets').insert(setRows);
          if (setsError) throw setsError;
        }
      }
      // PRs are derived data: replace the user's rows with a fresh recompute.
      const { error: prClear } = await supabase.from('personal_records')
        .delete().eq('user_id', user.id);
      if (prClear) throw prClear;
      const prRows = computePrs(nextSessions).flatMap((entry) => entry.records.map((r) => ({
        user_id: user.id, exercise_name: entry.exercise_name,
        record_type: r.record_type, value: r.value, unit: r.unit,
        achieved_at: r.achieved_at,
      })));
      if (prRows.length) {
        const { error: prError } = await supabase.from('personal_records').insert(prRows);
        if (prError) throw prError;
      }
      setSyncNote('Saved locally and synced to Supabase (sessions, sets and PRs).');
    } catch {
      setSyncNote('Saved on this device. Supabase sync did not complete (the Phase 5 '
        + 'migration may not be applied yet); your local log is still available.');
    }
  }

  // --- draft helpers ---
  const displayWeight = (kg) => (kg === null || kg === undefined ? ''
    : String(unit === 'lb' ? kgToLb(kg) : kg));
  const setToDraft = (set) => ({
    weight: displayWeight(set.weight_kg), reps: set.reps ?? '',
    duration_seconds: set.duration_seconds ?? '', distance_km: set.distance_km ?? '',
    rpe: set.rpe ?? '', completed: set.completed !== false,
    is_warmup: Boolean(set.is_warmup), notes: set.notes || '',
  });

  function startDraft(partial = {}) {
    setError('');
    setCelebration(null);
    setDraft({
      id: null, title: '', started_at: nowLocal(), duration_minutes: '', notes: '',
      pain: false, recovery_score: '', energy_score: '', sleep_score: '',
      exercises: [], ...partial,
    });
  }

  function draftFromSession(session, { duplicate = false } = {}) {
    startDraft({
      id: duplicate ? null : session.id,
      title: duplicate ? `${session.title} (copy)` : session.title,
      started_at: duplicate ? nowLocal() : session.started_at.slice(0, 16),
      duration_minutes: session.duration_minutes ?? '', notes: session.notes || '',
      pain: Boolean(session.pain), recovery_score: session.recovery_score ?? '',
      energy_score: session.energy_score ?? '', sleep_score: session.sleep_score ?? '',
      exercises: session.exercises.map((entry) => ({
        exercise_id: entry.exercise_id || null, exercise_name: entry.exercise_name,
        sets: entry.sets.map(setToDraft),
      })),
    });
  }

  function draftFromPlanSession(planSession) {
    startDraft({
      title: planSession.name, planned_day: planSession.day,
      duration_minutes: planSession.estimated_duration_minutes || '',
      exercises: planSession.exercises.map((item) => {
        const last = lastPerformance(sessions, item.exercise.id);
        const targetReps = parseInt(item.reps, 10) || '';
        return {
          exercise_id: item.exercise.id, exercise_name: item.exercise.name,
          sets: last
            ? last.sets.map(setToDraft)
            : Array.from({ length: item.sets || 3 }, () => ({
              ...emptySet(), reps: targetReps,
              duration_seconds: item.duration_seconds || '',
            })),
        };
      }),
    });
  }

  function addExerciseToDraft() {
    const query = exerciseQuery.trim();
    if (!query) return;
    const match = EXERCISES.find((e) => e.name.toLowerCase() === query.toLowerCase())
      || EXERCISES.find((e) => e.name.toLowerCase().includes(query.toLowerCase()));
    const entry = match
      ? { exercise_id: match.id, exercise_name: match.name }
      : { exercise_id: null, exercise_name: query };
    const last = lastPerformance(sessions, exerciseKey(entry));
    setDraft((current) => ({
      ...current,
      exercises: [...current.exercises, {
        ...entry,
        sets: last ? last.sets.map(setToDraft)
          : Array.from({ length: match?.default_sets || 3 }, () => ({
            ...emptySet(),
            reps: parseInt(match?.default_reps, 10) || '',
            duration_seconds: match?.default_duration_seconds || '',
          })),
      }],
    }));
    setExerciseQuery('');
  }

  function updateDraftSet(exIndex, setIndex, field, value) {
    setDraft((current) => ({
      ...current,
      exercises: current.exercises.map((entry, i) => (i !== exIndex ? entry : {
        ...entry,
        sets: entry.sets.map((set, j) => (j !== setIndex ? set : { ...set, [field]: value })),
      })),
    }));
  }

  function saveDraft(event) {
    event.preventDefault();
    const num = (v) => (v === '' || v === null || v === undefined ? null : Number(v));
    const exercises = draft.exercises
      .map((entry) => ({
        exercise_id: entry.exercise_id, exercise_name: entry.exercise_name,
        sets: entry.sets
          .map((set) => ({
            weight_kg: num(set.weight) === null ? null
              : unit === 'lb' ? lbToKg(num(set.weight)) : num(set.weight),
            reps: num(set.reps) === null ? null : Math.round(num(set.reps)),
            duration_seconds: num(set.duration_seconds) === null ? null
              : Math.round(num(set.duration_seconds)),
            distance_km: num(set.distance_km),
            rpe: num(set.rpe), completed: set.completed, is_warmup: set.is_warmup,
            notes: set.notes || null,
          }))
          .filter((set) => set.weight_kg || set.reps || set.duration_seconds || set.distance_km),
      }))
      .filter((entry) => entry.sets.length);
    if (!draft.title.trim() || !draft.started_at || !exercises.length) {
      setError('Give the session a title and date, and log at least one set with weight/reps, duration or distance.');
      return;
    }
    const session = {
      id: draft.id || newId(), title: draft.title.trim(),
      started_at: new Date(draft.started_at).toISOString(),
      duration_minutes: num(draft.duration_minutes) === null ? null
        : Math.round(num(draft.duration_minutes)),
      notes: draft.notes || null, pain: draft.pain,
      recovery_score: num(draft.recovery_score), energy_score: num(draft.energy_score),
      sleep_score: num(draft.sleep_score), planned_day: draft.planned_day || null,
      exercises,
    };
    const history = sessions.filter((s) => s.id !== session.id);
    const result = detectNewPrs(history, session);
    const next = [...history, session];
    persist(next);
    setDraft(null);
    setCelebration(result);
    if (exercises[0]) setSelectedKey(exerciseKey(exercises[0]));
    syncToSupabase(next, session);
  }

  function deleteSession(session) {
    if (!window.confirm(`Delete "${session.title}"? PRs and charts will recompute without it.`)) return;
    const next = sessions.filter((s) => s.id !== session.id);
    persist(next);
    setCelebration(null);
    syncToSupabase(next, null, session.id);
  }

  function useRecommendation() {
    if (!recommendation || recommendation.action === 'stop_and_seek_guidance') return;
    const name = recommendation.exercise_name || label(activeKey);
    startDraft({
      title: `${name} session`,
      exercises: [{
        exercise_id: EXERCISES_BY_ID[activeKey] ? activeKey : null,
        exercise_name: name,
        sets: Array.from({ length: recommendation.suggested_sets || 3 }, () => ({
          ...emptySet(),
          weight: displayWeight(recommendation.suggested_load_kg),
          reps: recommendation.suggested_reps || '',
        })),
      }],
    });
  }

  const chartPoints = series.points.map((p) => ({
    ...p, label: p.date.slice(5),
  }));

  return (
    <section>
      <div className="section-heading">
        <div>
          <p className="eyebrow"><ClipboardList aria-hidden="true" /> Phase 5 workout tracking</p>
          <h1>Log it. Beat it. Repeat.</h1>
          <p>
            Record sets, reps and load, see personal records recomputed from your real
            history, and get next-session suggestions you confirm — never automatic increases.
          </p>
        </div>
        <button className="primary-button compact" type="button" onClick={() => startDraft()}>
          <Plus aria-hidden="true" /> Log workout
        </button>
      </div>

      {error ? <div className="alert error" role="alert">{error}</div> : null}
      {celebration && (celebration.new_prs.length || celebration.baselines.length) ? (
        <div className="alert success pr-celebration" role="status">
          <Trophy aria-hidden="true" />
          <div>
            {celebration.new_prs.length ? (
              <>
                <strong>New personal record{celebration.new_prs.length > 1 ? 's' : ''}! 🎉</strong>
                <ul>
                  {celebration.new_prs.map((r) => (
                    <li key={`${r.exercise_key}-${r.record_type}`}>
                      {r.exercise_name} — {RECORD_LABELS[r.record_type]}: {recordText(r)}
                      {r.previous_value !== null ? ` (was ${r.previous_value})` : ''}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <>
                <strong>Baseline logged 💪</strong>
                <p>
                  First log for {[...new Set(celebration.baselines.map((r) => r.exercise_name))].join(', ')}.
                  Beat these numbers next time to set a PR.
                </p>
              </>
            )}
          </div>
        </div>
      ) : null}
      {syncNote ? <p className="muted"><ShieldCheck aria-hidden="true" /> {syncNote}</p> : null}

      <div className="summary-grid">
        <article className="card summary-card accent">
          <Flame aria-hidden="true" /><span>Weekly streak</span>
          <strong>{weekly.current_week_streak} week{weekly.current_week_streak === 1 ? '' : 's'}</strong>
          <small>Longest: {weekly.longest_week_streak} · {weekly.total_sessions} sessions logged</small>
        </article>
        <article className="card summary-card">
          <CalendarDays aria-hidden="true" /><span>This week</span>
          <strong>{currentWeek?.sessions || 0}{plannedDays ? ` / ${plannedDays}` : ''} sessions</strong>
          <small>
            {currentWeek?.adherence_percent !== null && currentWeek?.adherence_percent !== undefined
              ? `${currentWeek.adherence_percent}% of planned days`
              : 'Set planned days in your assessment'}
          </small>
        </article>
        <article className="card summary-card">
          <Dumbbell aria-hidden="true" /><span>This week volume</span>
          <strong>{Math.round(currentWeek?.total_volume_kg || 0).toLocaleString()} kg</strong>
          <small>{currentWeek?.working_sets || 0} working sets · {currentWeek?.duration_minutes || 0} min</small>
        </article>
        <article className="card summary-card">
          <Trophy aria-hidden="true" /><span>Consistency (4 weeks)</span>
          <strong>{weekly.consistency_last_4_weeks_percent !== null
            ? `${weekly.consistency_last_4_weeks_percent}%` : '—'}</strong>
          <small>{plannedDays ? `Against ${plannedDays} planned days/week` : 'Needs planned days'}</small>
        </article>
      </div>

      {!sessions.length && !draft ? (
        <article className="card guidance-card">
          <h2>No workouts logged yet</h2>
          <p>
            Start from your Phase 4 plan, log a custom session, or load clearly-labelled
            sample data to preview PRs and charts. Nothing is seeded silently.
          </p>
          <div className="button-row">
            <button className="primary-button compact" type="button" onClick={() => startDraft()}>
              Log my first workout
            </button>
            <button
              className="secondary-button" type="button"
              onClick={() => { const next = [...sessions, ...sampleSessions()]; persist(next); }}
            >
              Load sample data (preview)
            </button>
          </div>
        </article>
      ) : null}
      {hasSample ? (
        <p className="muted">
          Sample sessions are included and labelled “Sample”.
          {' '}
          <button
            className="text-button" type="button"
            onClick={() => persist(sessions.filter((s) => !s.sample))}
          >
            Clear sample data
          </button>
        </p>
      ) : null}

      {plan?.sessions?.length && !draft ? (
        <article className="card">
          <h2>Start from your plan</h2>
          <p className="muted">Sets prefill from your last performance of each exercise where available.</p>
          <div className="button-row">
            {plan.sessions.map((planSession) => (
              <button
                key={`${planSession.day}-${planSession.name}`} className="secondary-button"
                type="button" onClick={() => draftFromPlanSession(planSession)}
              >
                {planSession.day}: {planSession.name}
              </button>
            ))}
          </div>
        </article>
      ) : !draft && sessions.length ? (
        <p className="muted">
          No saved workout plan found.
          {' '}
          <button className="text-button" type="button" onClick={onOpenWorkouts}>
            Generate one in Workouts
          </button>
          {' '}or log a custom session.
        </p>
      ) : null}

      {draft ? (
        <form className="card tracking-form" onSubmit={saveDraft}>
          <h2>{draft.id ? 'Edit session' : 'Log session'}</h2>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="track-title">Title *</label>
              <input id="track-title" required value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="track-when">Date & time *</label>
              <input id="track-when" type="datetime-local" required value={draft.started_at}
                onChange={(e) => setDraft({ ...draft, started_at: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="track-duration">Duration (minutes)</label>
              <input id="track-duration" type="number" min="0" max="1440" value={draft.duration_minutes}
                onChange={(e) => setDraft({ ...draft, duration_minutes: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="track-unit">Weight unit</label>
              <select id="track-unit" value={unit} onChange={(e) => setUnit(e.target.value)}>
                <option value="kg">Kilograms (kg)</option>
                <option value="lb">Pounds (lb) — stored as kg</option>
              </select>
            </div>
            {[
              ['recovery_score', 'Recovery (1–10)'], ['energy_score', 'Energy (1–10)'],
              ['sleep_score', 'Sleep readiness (1–10)'],
            ].map(([field, text]) => (
              <div className="field" key={field}>
                <label htmlFor={`track-${field}`}>{text}</label>
                <input id={`track-${field}`} type="number" min="1" max="10" value={draft[field]}
                  onChange={(e) => setDraft({ ...draft, [field]: e.target.value })} />
              </div>
            ))}
            <label className="chip">
              <input type="checkbox" checked={draft.pain}
                onChange={(e) => setDraft({ ...draft, pain: e.target.checked })} />
              Pain during this session
            </label>
          </div>
          {draft.pain ? (
            <p className="alert error" role="alert">
              <TriangleAlert aria-hidden="true" /> Pain stops progression. Stop the movement
              that hurts and seek qualified medical/physiotherapy guidance if it persists.
            </p>
          ) : null}

          <div className="field">
            <label htmlFor="track-exercise">Add exercise (library or custom name)</label>
            <div className="button-row">
              <input id="track-exercise" list="exercise-names" value={exerciseQuery}
                placeholder="e.g. Barbell back squat"
                onChange={(e) => setExerciseQuery(e.target.value)} />
              <datalist id="exercise-names">
                {EXERCISES.map((e) => <option key={e.id} value={e.name} />)}
              </datalist>
              <button className="secondary-button" type="button" onClick={addExerciseToDraft}>
                <Plus aria-hidden="true" /> Add
              </button>
            </div>
          </div>

          {draft.exercises.map((entry, exIndex) => (
            <fieldset className="track-exercise" key={`${entry.exercise_name}-${exIndex}`}>
              <legend>{entry.exercise_name}</legend>
              <div className="table-scroll">
                <table className="track-table">
                  <thead>
                    <tr>
                      <th>Set</th><th>Weight ({unit})</th><th>Reps</th><th>Duration (sec)</th>
                      <th>Distance (km)</th><th>RPE</th><th>Done</th><th>Warm-up</th><th aria-label="Remove" />
                    </tr>
                  </thead>
                  <tbody>
                    {entry.sets.map((set, setIndex) => (
                      <tr key={setIndex}>
                        <td>{setIndex + 1}</td>
                        {['weight', 'reps', 'duration_seconds', 'distance_km', 'rpe'].map((field) => (
                          <td key={field}>
                            <input
                              type="number" min="0" step="any" value={set[field]}
                              aria-label={`${entry.exercise_name} set ${setIndex + 1} ${field}`}
                              onChange={(e) => updateDraftSet(exIndex, setIndex, field, e.target.value)}
                            />
                          </td>
                        ))}
                        <td>
                          <input type="checkbox" checked={set.completed}
                            aria-label={`Set ${setIndex + 1} completed`}
                            onChange={(e) => updateDraftSet(exIndex, setIndex, 'completed', e.target.checked)} />
                        </td>
                        <td>
                          <input type="checkbox" checked={set.is_warmup}
                            aria-label={`Set ${setIndex + 1} warm-up`}
                            onChange={(e) => updateDraftSet(exIndex, setIndex, 'is_warmup', e.target.checked)} />
                        </td>
                        <td>
                          <button className="text-button" type="button"
                            aria-label={`Remove set ${setIndex + 1}`}
                            onClick={() => setDraft((current) => ({
                              ...current,
                              exercises: current.exercises.map((item, i) => (i !== exIndex ? item
                                : { ...item, sets: item.sets.filter((_, j) => j !== setIndex) })),
                            }))}>
                            <Trash2 aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="button-row">
                <button className="secondary-button" type="button"
                  onClick={() => setDraft((current) => ({
                    ...current,
                    exercises: current.exercises.map((item, i) => (i !== exIndex ? item
                      : { ...item, sets: [...item.sets, { ...(item.sets[item.sets.length - 1] || emptySet()) }] })),
                  }))}>
                  <Plus aria-hidden="true" /> Add set
                </button>
                <button className="text-button" type="button"
                  onClick={() => setDraft((current) => ({
                    ...current,
                    exercises: current.exercises.filter((_, i) => i !== exIndex),
                  }))}>
                  Remove exercise
                </button>
              </div>
            </fieldset>
          ))}

          <div className="field">
            <label htmlFor="track-notes">Notes</label>
            <textarea id="track-notes" rows="2" value={draft.notes}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
          </div>
          <div className="form-actions end">
            <button className="secondary-button" type="button" onClick={() => setDraft(null)}>Cancel</button>
            <button className="primary-button compact" type="submit">Save session</button>
          </div>
        </form>
      ) : null}

      {sessions.length ? (
        <>
          <article className="card">
            <h2><Trophy aria-hidden="true" /> Personal records</h2>
            <p className="muted">{TRACKING_SOURCE_NOTE} Warm-up and incomplete sets never count. Ties keep the earliest date.</p>
            <div className="pr-grid">
              {prs.map((entry) => (
                <div className="pr-card" key={entry.exercise_key}>
                  <h3>{entry.exercise_name}</h3>
                  <small>{entry.sessions_logged} session{entry.sessions_logged === 1 ? '' : 's'}
                    {entry.is_baseline_only ? ' · baseline only' : ''}</small>
                  <ul>
                    {entry.records.map((record) => (
                      <li key={record.record_type}>
                        <span>{RECORD_LABELS[record.record_type]}</span>
                        <strong>{recordText(record)}</strong>
                        <small>{record.achieved_at.slice(0, 10)}{record.is_baseline ? ' · baseline' : ''}</small>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </article>

          <article className="card">
            <h2>Strength progression</h2>
            <div className="field">
              <label htmlFor="series-exercise">Exercise</label>
              <select id="series-exercise" value={activeKey}
                onChange={(e) => setSelectedKey(e.target.value)}>
                {exerciseKeys.map(({ key, name }) => (
                  <option key={key} value={key}>{name}</option>
                ))}
              </select>
            </div>
            {chartPoints.length ? (
              <>
                <div className="chart-box" role="img"
                  aria-label={`Estimated 1RM and best weight over time for ${series.exercise_name || ''}`}>
                  <ResponsiveContainer width="100%" height={260}>
                    <LineChart data={chartPoints}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="label" />
                      <YAxis unit=" kg" />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="best_estimated_1rm_kg" name="Est. 1RM (kg)" connectNulls />
                      <Line type="monotone" dataKey="best_weight_kg" name="Best weight (kg)" connectNulls />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <div className="chart-box" role="img" aria-label="Session volume over time">
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={chartPoints}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="label" />
                      <YAxis unit=" kg" />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="volume_kg" name="Volume (kg·reps)" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <details>
                  <summary>Data table (accessible summary)</summary>
                  <div className="table-scroll">
                    <table className="track-table">
                      <thead><tr>
                        <th>Date</th><th>Best weight</th><th>Best reps</th><th>Est. 1RM</th>
                        <th>Volume</th><th>Sets</th>
                      </tr></thead>
                      <tbody>
                        {series.points.map((p) => (
                          <tr key={p.session_id}>
                            <td>{p.date}</td><td>{p.best_weight_kg ?? '—'}</td>
                            <td>{p.best_reps ?? '—'}</td><td>{p.best_estimated_1rm_kg ?? '—'}</td>
                            <td>{p.volume_kg}</td><td>{p.working_sets}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </>
            ) : <p className="muted">Log this exercise to see its progression.</p>}

            {recommendation ? (
              <div className="recommendation">
                <h3><Sparkles aria-hidden="true" /> Next-session suggestion</h3>
                <p><strong>{label(recommendation.action)}</strong>
                  {recommendation.suggested_load_kg
                    ? ` — ${recommendation.suggested_sets} × ${recommendation.suggested_reps} @ ${recommendation.suggested_load_kg} kg`
                    : ` — ${recommendation.suggested_sets} × ${recommendation.suggested_reps}`}
                </p>
                <p>{recommendation.rep_guidance}</p>
                <p className="muted">{recommendation.rationale}</p>
                {(recommendation.warnings || []).map((w) => (
                  <p className="muted" key={w}><TriangleAlert aria-hidden="true" /> {w}</p>
                ))}
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="rec-recovery">Recovery today (1–10, optional)</label>
                    <input id="rec-recovery" type="number" min="1" max="10" value={recoveryInput}
                      onChange={(e) => setRecoveryInput(e.target.value)} />
                  </div>
                  <label className="chip">
                    <input type="checkbox" checked={painInput}
                      onChange={(e) => setPainInput(e.target.checked)} />
                    Pain with this exercise
                  </label>
                </div>
                <button className="secondary-button" type="button" onClick={useRecommendation}
                  disabled={recommendation.action === 'stop_and_seek_guidance'}>
                  Use suggestion in a new log (you confirm)
                </button>
              </div>
            ) : null}
          </article>

          <article className="card">
            <h2>Weekly training</h2>
            <div className="chart-box" role="img" aria-label="Sessions and volume per week">
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={weekly.weeks.map((w) => ({ ...w, label: w.week_start.slice(5) }))}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="label" />
                  <YAxis yAxisId="left" />
                  <YAxis yAxisId="right" orientation="right" unit=" kg" />
                  <Tooltip />
                  <Legend />
                  <Bar yAxisId="left" dataKey="sessions" name="Sessions" />
                  <Bar yAxisId="right" dataKey="total_volume_kg" name="Volume (kg·reps)" />
                </BarChart>
              </ResponsiveContainer>
            </div>
            {mode === 'advanced' && currentWeek
              && Object.keys(currentWeek.muscle_group_volume_kg).length ? (
                <>
                  <h3>This week by muscle group</h3>
                  <ul className="muscle-list">
                    {Object.entries(currentWeek.muscle_group_volume_kg)
                      .sort((a, b) => b[1] - a[1])
                      .map(([muscle, volume]) => (
                        <li key={muscle}><span>{label(muscle)}</span><strong>{Math.round(volume).toLocaleString()} kg</strong></li>
                      ))}
                  </ul>
                  <p className="muted">Set volume is split evenly across an exercise’s primary muscles, so totals are not double-counted.</p>
                </>
              ) : null}
            <details>
              <summary>Weekly data table</summary>
              <div className="table-scroll">
                <table className="track-table">
                  <thead><tr>
                    <th>Week of</th><th>Sessions</th><th>Adherence</th><th>Volume</th><th>Minutes</th>
                  </tr></thead>
                  <tbody>
                    {weekly.weeks.map((w) => (
                      <tr key={w.week_start}>
                        <td>{w.week_start}</td><td>{w.sessions}</td>
                        <td>{w.adherence_percent === null ? '—' : `${w.adherence_percent}%`}</td>
                        <td>{Math.round(w.total_volume_kg).toLocaleString()} kg</td>
                        <td>{w.duration_minutes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </article>

          <article className="card">
            <h2>History</h2>
            <ul className="history-list">
              {[...ordered].reverse().map((session) => {
                const summary = sessionSummary(session);
                return (
                  <li key={session.id}>
                    <div>
                      <strong>{session.title}</strong>
                      <small>
                        {session.started_at.slice(0, 10)} · {summary.exercise_count} exercises ·{' '}
                        {summary.working_sets} working sets ·{' '}
                        {Math.round(summary.total_volume_kg).toLocaleString()} kg volume
                        {session.duration_minutes ? ` · ${session.duration_minutes} min` : ''}
                        {session.pain ? ' · pain flagged' : ''}
                      </small>
                      <small>
                        {session.exercises.map((e) => e.exercise_name).join(' · ')}
                      </small>
                    </div>
                    <div className="button-row">
                      <button className="secondary-button" type="button"
                        onClick={() => draftFromSession(session)}>Edit</button>
                      <button className="secondary-button" type="button"
                        onClick={() => draftFromSession(session, { duplicate: true })}>
                        <Copy aria-hidden="true" /> Duplicate
                      </button>
                      <button className="text-button" type="button"
                        onClick={() => deleteSession(session)}>
                        <Trash2 aria-hidden="true" /> Delete
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </article>
        </>
      ) : null}
    </section>
  );
}
