import { useMemo, useState } from 'react';
import {
  Activity, CalendarDays, Clock, Dumbbell, HeartPulse, RefreshCw,
  Save, Search, ShieldCheck, TriangleAlert,
} from 'lucide-react';
import {
  EXERCISES, EXERCISES_BY_ID, EXERCISE_SOURCE_NOTE, extractCautions,
  filterExercises, findExerciseSubstitutions, generateWorkoutPlan,
  progressionRecommendation,
} from '../lib/workouts.js';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';
import { IMAGES } from '../lib/images.js';

const EQUIPMENT_OPTIONS = [
  'Dumbbells', 'Resistance bands', 'Pull-up bar', 'Bench',
  'Kettlebell', 'Yoga mat', 'Stationary cycle', 'Full gym access',
];
const GOALS = [
  ['lose_fat', 'Lose fat'], ['gain_muscle', 'Gain muscle'],
  ['strength', 'Build strength'], ['general_fitness', 'General fitness'],
  ['maintain', 'Maintain'], ['mobility', 'Mobility & balance'],
];
const label = (value) => (!value
  ? 'Not set'
  : String(value).replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase()));
const readJson = (key, fallback) => {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
};

function ageFromProfile(profile) {
  if (profile?.age_years) return Number(profile.age_years);
  if (!profile?.date_of_birth) return null;
  const dob = new Date(profile.date_of_birth);
  if (Number.isNaN(dob.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  if (now < new Date(now.getFullYear(), dob.getMonth(), dob.getDate())) age -= 1;
  return age;
}

function ExerciseDetails({ exercise, mode }) {
  const names = (ids) => ids.map((id) => EXERCISES_BY_ID[id]?.name).filter(Boolean);
  return (
    <details className="exercise-details">
      <summary>Instructions, form cues and alternatives</summary>
      <div className="exercise-detail-grid">
        <div>
          <h4>How to do it</h4>
          <ol>{exercise.instructions.map((step) => <li key={step}>{step}</li>)}</ol>
          <h4>Form cues</h4>
          <ul>{exercise.form_cues.map((cue) => <li key={cue}>{cue}</li>)}</ul>
        </div>
        <div>
          <h4>Common mistakes</h4>
          <ul>{exercise.common_mistakes.map((mistake) => <li key={mistake}>{mistake}</li>)}</ul>
          {mode === 'advanced' ? (
            <>
              <h4>Muscles & cautions</h4>
              <p>
                Primary: {exercise.primary_muscles.map(label).join(', ')}
                {exercise.secondary_muscles.length
                  ? ` · Secondary: ${exercise.secondary_muscles.map(label).join(', ')}` : ''}
              </p>
              <p>
                {exercise.caution_tags.length
                  ? `Use extra care / seek guidance with: ${exercise.caution_tags.map(label).join(', ')}.`
                  : 'No specific caution tags.'}
              </p>
            </>
          ) : null}
          <h4>Alternatives</h4>
          <p>{names(exercise.alternatives).join(' · ') || 'Use Swap for matched alternatives.'}</p>
          {names(exercise.progressions).length ? (
            <p><strong>Progress to:</strong> {names(exercise.progressions).join(' · ')}</p>
          ) : null}
          {names(exercise.regressions).length ? (
            <p><strong>Easier option:</strong> {names(exercise.regressions).join(' · ')}</p>
          ) : null}
          <p className="muted">
            {exercise.demonstration.label}: {exercise.demonstration.demo_cues.join(' ')}
          </p>
        </div>
      </div>
    </details>
  );
}

export default function WorkoutPanel({ profile, mode, user, onCompleteAssessment }) {
  const age = ageFromProfile(profile);
  const cautions = useMemo(
    () => extractCautions(profile?.health_considerations, profile?.mobility_considerations),
    [profile?.health_considerations, profile?.mobility_considerations],
  );
  const planKey = `fittrack-workout-plan-v1:${user?.id || 'demo'}`;
  const [controls, setControls] = useState(() => {
    const saved = readJson(planKey, null);
    return saved?.controls || {
      goal: profile?.goal || 'general_fitness',
      experience: profile?.experience || 'beginner',
      days: Number(profile?.available_days_per_week) || 3,
      location: profile?.workout_location || 'both',
      equipment: Array.isArray(profile?.equipment) ? profile.equipment : [],
      seed: 1,
    };
  });
  const [plan, setPlan] = useState(() => readJson(planKey, null)?.plan || null);
  const [planError, setPlanError] = useState('');
  const [selectedSession, setSelectedSession] = useState(0);
  const [swap, setSwap] = useState(null);
  const [syncNote, setSyncNote] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [libraryEquipment, setLibraryEquipment] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [libraryLocation, setLibraryLocation] = useState('');
  const [impact, setImpact] = useState('');
  const [olderOnly, setOlderOnly] = useState(false);
  const [progressionForm, setProgressionForm] = useState({
    load: '', targetReps: '10', completedReps: '10, 10, 10',
    rpe: '7', recovery: '7', pain: false,
  });
  const [progressionResult, setProgressionResult] = useState(null);

  const equipmentValues = useMemo(
    () => [...new Set(EXERCISES.flatMap((exercise) => exercise.equipment))].sort(),
    [],
  );
  const libraryResults = useMemo(() => filterExercises({
    query, category, equipment: libraryEquipment, difficulty,
    location: libraryLocation, impactLevel: impact,
    olderAdultFriendly: olderOnly ? true : null,
  }), [query, category, libraryEquipment, difficulty, libraryLocation, impact, olderOnly]);

  async function persistPlan(nextPlan, nextControls) {
    localStorage.setItem(planKey, JSON.stringify({ controls: nextControls, plan: nextPlan }));
    if (!isSupabaseConfigured || !supabase || !user?.id) {
      setSyncNote('Saved on this device.');
      return;
    }
    try {
      const row = {
        user_id: user.id,
        name: nextPlan.name,
        goal: nextControls.goal,
        schedule: nextPlan,
        is_active: true,
      };
      const { data: existing, error: readError } = await supabase
        .from('workout_plans')
        .select('id')
        .eq('user_id', user.id)
        .eq('is_active', true)
        .limit(1);
      if (readError) throw readError;
      const { error } = existing?.length
        ? await supabase.from('workout_plans').update(row).eq('id', existing[0].id)
        : await supabase.from('workout_plans').insert(row);
      if (error) throw error;
      setSyncNote('Workout plan saved to your account.');
    } catch {
      setSyncNote('Saved on this device. Cloud sync did not complete; your plan is still available here.');
    }
  }

  function createPlan(nextControls) {
    try {
      const nextPlan = generateWorkoutPlan({
        goal: nextControls.goal,
        experience: nextControls.experience,
        ageYears: age,
        workoutLocation: nextControls.location,
        availableDaysPerWeek: Number(nextControls.days),
        equipment: nextControls.equipment,
        healthConsiderations: profile?.health_considerations || '',
        mobilityConsiderations: profile?.mobility_considerations || '',
        seed: nextControls.seed,
      });
      setPlan(nextPlan);
      setControls(nextControls);
      setSelectedSession(0);
      setSwap(null);
      setPlanError('');
      persistPlan(nextPlan, nextControls);
      return nextPlan;
    } catch (error) {
      setPlanError(error.message || 'Could not generate a workout plan.');
      return null;
    }
  }

  function toggleEquipment(option) {
    setControls((current) => ({
      ...current,
      equipment: current.equipment.includes(option)
        ? current.equipment.filter((item) => item !== option)
        : [...current.equipment, option],
    }));
  }

  function applySwap(alternative) {
    if (!plan || !swap) return;
    const nextPlan = structuredClone(plan);
    const item = nextPlan.sessions[swap.sessionIndex].exercises[swap.exerciseIndex];
    item.exercise = alternative;
    item.notes = 'Swapped by you. Keep the same sets, reps and effort guidance.';
    setPlan(nextPlan);
    setSwap(null);
    persistPlan(nextPlan, controls);
  }

  function checkProgression() {
    try {
      setProgressionResult(progressionRecommendation({
        currentLoadKg: progressionForm.load ? Number(progressionForm.load) : null,
        targetReps: Number(progressionForm.targetReps),
        completedReps: progressionForm.completedReps
          .split(',').map((value) => Number(value.trim())).filter((value) => !Number.isNaN(value)),
        targetSets: 3,
        rpe: Number(progressionForm.rpe),
        recoveryScore: Number(progressionForm.recovery),
        pain: progressionForm.pain,
      }));
    } catch (error) {
      setProgressionResult({ action: 'error', rep_guidance: error.message, rationale: '', warnings: [] });
    }
  }

  const session = plan?.sessions[Math.min(selectedSession, (plan?.sessions.length || 1) - 1)];

  return (
    <section className="workout-stack">
      <figure className="panel-hero">
        <img src={IMAGES.gym.src} alt={IMAGES.gym.alt} loading="lazy" />
        <figcaption>Gym, home or a park bench — your week adapts to what you have.</figcaption>
      </figure>
      <div className="section-heading">
        <div>
          <p className="eyebrow"><Dumbbell aria-hidden="true" /> Workouts</p>
          <h1>Your weekly workout plan</h1>
          <p>
            {mode === 'beginner'
              ? 'A simple weekly routine matched to your goal, schedule and equipment. Start gently and keep good form.'
              : 'Personalised split, volume, rest and RPE guidance matched to your goal, experience, equipment and schedule.'}
          </p>
        </div>
        <button
          className="primary-button compact" type="button"
          onClick={() => createPlan({ ...controls, seed: controls.seed + 1 })}
        >
          <RefreshCw aria-hidden="true" /> {plan ? 'Regenerate variation' : 'Generate my plan'}
        </button>
      </div>

      {!profile?.onboarding_completed_at ? (
        <article className="card guidance-card">
          <h2>Your assessment is not complete yet</h2>
          <p>You can preview a plan with the controls below, but completing your assessment helps FitTrack personalise safely.</p>
          <button className="secondary-button" type="button" onClick={onCompleteAssessment}>
            Complete assessment
          </button>
        </article>
      ) : null}
      {planError ? <p className="alert error" role="alert">{planError}</p> : null}
      {syncNote ? <p className="alert success" role="status"><Save aria-hidden="true" /> {syncNote}</p> : null}

      <article className="card workout-card">
        <h2>Plan controls</h2>
        <div className="workout-controls">
          <label>Goal
            <select value={controls.goal} onChange={(event) => setControls({ ...controls, goal: event.target.value })}>
              {GOALS.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
            </select>
          </label>
          <label>Experience
            <select value={controls.experience} onChange={(event) => setControls({ ...controls, experience: event.target.value })}>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </label>
          <label>Days per week
            <select value={controls.days} onChange={(event) => setControls({ ...controls, days: Number(event.target.value) })}>
              {[1, 2, 3, 4, 5, 6, 7].map((day) => <option key={day} value={day}>{day}</option>)}
            </select>
          </label>
          <label>Location
            <select value={controls.location} onChange={(event) => setControls({ ...controls, location: event.target.value })}>
              <option value="home">Home</option>
              <option value="gym">Gym</option>
              <option value="both">Home or gym</option>
            </select>
          </label>
        </div>
        <fieldset className="equipment-fieldset">
          <legend>Equipment available</legend>
          <div className="chip-grid">
            {EQUIPMENT_OPTIONS.map((option) => (
              <label className="chip" key={option}>
                <input
                  type="checkbox"
                  checked={controls.equipment.includes(option)}
                  onChange={() => toggleEquipment(option)}
                />
                {option}
              </label>
            ))}
          </div>
          <small className="muted">Home with nothing selected means bodyweight and household support only — no gym machines.</small>
        </fieldset>
        <button className="primary-button compact" type="button" onClick={() => createPlan(controls)}>
          Generate plan with these settings
        </button>
      </article>

      {plan ? (
        <>
          <article className="card workout-card">
            <div className="workout-summary">
              <div><span>Split</span><strong>{plan.split}</strong><small>{label(plan.inputs.goal)} · {label(plan.inputs.experience)}</small></div>
              <div><span>Sessions</span><strong>{plan.summary.sessions_per_week}/week</strong><small>Rest: {plan.rest_days.join(', ') || 'Recovery built into the week'}</small></div>
              <div><span>Weekly time</span><strong>~{plan.summary.estimated_weekly_minutes} min</strong><small>Including warm-up and cool-down</small></div>
            </div>
            {mode === 'advanced' ? (
              <div className="volume-grid">
                <div>
                  <h3>Weekly sets by type</h3>
                  <ul>{Object.entries(plan.summary.sets_by_category).map(([key, value]) => (
                    <li key={key}>{label(key)}: {value} sets</li>
                  ))}</ul>
                </div>
                <div>
                  <h3>Muscle coverage (weekly sets)</h3>
                  <ul>{Object.entries(plan.summary.primary_muscle_weekly_sets)
                    .sort((a, b) => b[1] - a[1]).slice(0, 10).map(([key, value]) => (
                      <li key={key}>{label(key)}: {value}</li>
                    ))}</ul>
                </div>
              </div>
            ) : null}
            <div className="week-grid" role="tablist" aria-label="Workout sessions">
              {plan.sessions.map((item, index) => (
                <button
                  key={`${item.day}-${item.name}`} type="button" role="tab"
                  aria-selected={index === selectedSession}
                  className={index === selectedSession ? 'week-day active' : 'week-day'}
                  onClick={() => { setSelectedSession(index); setSwap(null); }}
                >
                  <CalendarDays aria-hidden="true" />
                  <strong>{item.day}</strong>
                  <span>{item.name}</span>
                  <small><Clock aria-hidden="true" /> ~{item.estimated_duration_minutes} min · {item.exercises.length} exercises</small>
                </button>
              ))}
              {plan.rest_days.map((day) => (
                <div className="week-day rest" key={day}>
                  <HeartPulse aria-hidden="true" />
                  <strong>{day}</strong><span>Rest</span><small>Walk, mobility, sleep</small>
                </div>
              ))}
            </div>
          </article>

          {session ? (
            <article className="card workout-card">
              <h2>{session.day}: {session.name}</h2>
              <p className="muted">Estimated duration ~{session.estimated_duration_minutes} minutes.</p>
              <div className="warmup-grid">
                <div><h3>Warm-up</h3><ul>{session.warm_up.map((item) => <li key={item}>{item}</li>)}</ul></div>
                <div><h3>Cool-down</h3><ul>{session.cool_down.map((item) => <li key={item}>{item}</li>)}</ul></div>
              </div>
              <ol className="planned-exercises">
                {session.exercises.map((item, exerciseIndex) => (
                  <li key={`${item.slot}-${item.exercise.id}`}>
                    <div className="planned-exercise-heading">
                      <div>
                        <small>{item.slot} · {label(item.exercise.category)} · {label(item.exercise.difficulty)} · {label(item.exercise.impact_level)} impact</small>
                        <h3>{item.exercise.name}</h3>
                        <p>
                          <strong>
                            {item.sets} sets × {item.reps || `${Math.round((item.duration_seconds || 0) / 60) || item.duration_seconds}${item.duration_seconds >= 120 ? ' min' : ' sec'}`}
                          </strong>
                          {' '}· Rest {item.rest_seconds}s
                          {mode === 'advanced' ? ` · Effort RPE ${item.effort_rpe}` : ''}
                        </p>
                        <p className="muted">{mode === 'beginner' ? item.notes : item.effort_guidance}</p>
                        <p className="muted">Equipment: {item.exercise.equipment.map(label).join(', ')}</p>
                      </div>
                      <button
                        className="secondary-button small" type="button"
                        onClick={() => setSwap(
                          swap?.sessionIndex === selectedSession && swap?.exerciseIndex === exerciseIndex
                            ? null
                            : { sessionIndex: selectedSession, exerciseIndex },
                        )}
                      >
                        Swap
                      </button>
                    </div>
                    {swap?.sessionIndex === selectedSession && swap?.exerciseIndex === exerciseIndex ? (
                      <div className="swap-box">
                        <h4>Alternatives for {item.exercise.name}</h4>
                        {findExerciseSubstitutions({
                          exerciseId: item.exercise.id,
                          location: controls.location,
                          equipment: controls.equipment,
                          experience: controls.experience,
                          cautions: [...cautions],
                          ageYears: age,
                        }).map((alternative) => (
                          <button key={alternative.id} type="button" onClick={() => applySwap(alternative)}>
                            <span>{alternative.name}</span>
                            <small>{label(alternative.difficulty)} · {alternative.equipment.map(label).join(', ')}</small>
                          </button>
                        ))}
                        <button className="text-button" type="button" onClick={() => setSwap(null)}>Cancel swap</button>
                      </div>
                    ) : null}
                    <ExerciseDetails exercise={item.exercise} mode={mode} />
                  </li>
                ))}
              </ol>
            </article>
          ) : null}

          <article className="card workout-card">
            <h2><ShieldCheck aria-hidden="true" /> Safety & progression</h2>
            <ul>{plan.progression_guidance.map((item) => <li key={item}>{item}</li>)}</ul>
            <div className="target-warnings">
              <h3><TriangleAlert aria-hidden="true" /> Please note</h3>
              <ul>{plan.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
            </div>
          </article>
        </>
      ) : (
        <article className="card guidance-card">
          <h2>No workout plan yet</h2>
          <p>Choose your settings above and generate your first weekly plan.</p>
        </article>
      )}

      <article className="card workout-card">
        <h2><Activity aria-hidden="true" /> Should I progress next time?</h2>
        <p className="muted">
          Tell FitTrack how a session felt. This gives guidance only — weights never increase automatically.
        </p>
        <div className="workout-controls">
          <label>Current load (kg, optional)
            <input type="number" min="0" step="0.5" value={progressionForm.load}
              onChange={(event) => setProgressionForm({ ...progressionForm, load: event.target.value })} />
          </label>
          <label>Target reps per set
            <input type="number" min="1" value={progressionForm.targetReps}
              onChange={(event) => setProgressionForm({ ...progressionForm, targetReps: event.target.value })} />
          </label>
          <label>Completed reps (comma separated)
            <input value={progressionForm.completedReps}
              onChange={(event) => setProgressionForm({ ...progressionForm, completedReps: event.target.value })} />
          </label>
          <label>Effort RPE (1-10)
            <input type="number" min="1" max="10" step="0.5" value={progressionForm.rpe}
              onChange={(event) => setProgressionForm({ ...progressionForm, rpe: event.target.value })} />
          </label>
          <label>Recovery score (1-10)
            <input type="number" min="1" max="10" value={progressionForm.recovery}
              onChange={(event) => setProgressionForm({ ...progressionForm, recovery: event.target.value })} />
          </label>
          <label className="chip">
            <input type="checkbox" checked={progressionForm.pain}
              onChange={(event) => setProgressionForm({ ...progressionForm, pain: event.target.checked })} />
            I felt pain
          </label>
        </div>
        <button className="secondary-button" type="button" onClick={checkProgression}>
          Get progression guidance
        </button>
        {progressionResult ? (
          <div className="plain-explanation" role="status">
            <h3>{label(progressionResult.action)}</h3>
            <p>{progressionResult.rep_guidance}</p>
            {progressionResult.suggested_load_kg ? (
              <p>Suggested load to consider: <strong>{progressionResult.suggested_load_kg} kg</strong></p>
            ) : null}
            <p className="muted">{progressionResult.rationale}</p>
            {progressionResult.warnings?.map((warning) => <p key={warning}>{warning}</p>)}
          </div>
        ) : null}
      </article>

      <article className="card workout-card">
        <h2>Exercise library</h2>
        <p className="muted">{EXERCISES.length} exercises. {EXERCISE_SOURCE_NOTE}</p>
        <div className="workout-controls">
          <label className="search-field"><Search aria-hidden="true" /> Search
            <input value={query} onChange={(event) => setQuery(event.target.value)}
              placeholder="e.g. squat, band, chest" />
          </label>
          <label>Type
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">All types</option>
              {['push', 'pull', 'legs', 'core', 'cardio', 'mobility', 'balance'].map((value) => (
                <option key={value} value={value}>{label(value)}</option>
              ))}
            </select>
          </label>
          <label>Equipment
            <select value={libraryEquipment} onChange={(event) => setLibraryEquipment(event.target.value)}>
              <option value="">Any equipment</option>
              {equipmentValues.map((value) => <option key={value} value={value}>{label(value)}</option>)}
            </select>
          </label>
          <label>Difficulty
            <select value={difficulty} onChange={(event) => setDifficulty(event.target.value)}>
              <option value="">Any difficulty</option>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </label>
          <label>Location
            <select value={libraryLocation} onChange={(event) => setLibraryLocation(event.target.value)}>
              <option value="">Home or gym</option>
              <option value="home">Home</option>
              <option value="gym">Gym</option>
            </select>
          </label>
          <label>Impact
            <select value={impact} onChange={(event) => setImpact(event.target.value)}>
              <option value="">Any impact</option>
              <option value="low">Low</option>
              <option value="moderate">Moderate</option>
              <option value="high">High</option>
            </select>
          </label>
          <label className="chip">
            <input type="checkbox" checked={olderOnly}
              onChange={(event) => setOlderOnly(event.target.checked)} />
            Older-adult friendly
          </label>
        </div>
        <p role="status">{libraryResults.length} matching exercises{libraryResults.length > 24 ? ' (showing first 24)' : ''}</p>
        <div className="exercise-results">
          {libraryResults.slice(0, 24).map((exercise) => (
            <article className="exercise-result" key={exercise.id}>
              <div>
                <h3>{exercise.name}</h3>
                <span>{label(exercise.category)} · {label(exercise.difficulty)} · {label(exercise.impact_level)} impact</span>
                <small>
                  {exercise.primary_muscles.map(label).join(', ')} · {exercise.equipment.map(label).join(', ')}
                  {' '}· Default {exercise.default_sets} × {exercise.default_reps || `${exercise.default_duration_seconds} sec`}
                </small>
              </div>
              <ExerciseDetails exercise={exercise} mode={mode} />
            </article>
          ))}
        </div>
        {libraryResults.length === 0 ? <p>No exercises match those filters. Try removing a filter.</p> : null}
      </article>
    </section>
  );
}
