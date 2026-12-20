import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  Camera, HeartPulse, Plus, Ruler, Scale, ShieldCheck, Trash2, TriangleAlert, TrendingUp,
} from 'lucide-react';
import {
  FIELD_RANGES, MEASUREMENT_FIELDS, PROGRESS_SOURCE_NOTE, analyseProgress,
  cmToIn, entryWarnings, inToCm, kgToLb, lbToKg, loadEntries, loadPhotoMeta,
  newId, progressSeries, sampleEntries, saveEntries, savePhotoMeta, sortedEntries,
} from '../lib/progress.js';
import { computePrs, loadSessions, weeklySummary } from '../lib/tracking.js';
import { calculateFitnessTargets } from '../lib/calculations.js';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';

const label = (value) => (!value ? '—'
  : String(value).replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase()));
const readJson = (key, fallback) => {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
  catch { return fallback; }
};
const today = () => new Date().toISOString().slice(0, 10);
const signed = (v, digits = 1) => (v === null || v === undefined ? '—'
  : `${v >= 0 ? '+' : ''}${Number(v).toFixed(digits)}`);
const MEASUREMENT_LABELS = {
  waist_cm: 'Waist', chest_cm: 'Chest', arm_cm: 'Arm',
  thigh_cm: 'Thigh', hip_cm: 'Hip', neck_cm: 'Neck',
};

// Strength/nutrition context from Phases 5 and 3 local data. Absent data
// returns null so the summary can say "missing", never zero.
function buildContext(user, profile) {
  const sessions = loadSessions(user?.id);
  let strength = null;
  if (sessions.length) {
    const cutoff = Date.now() - 28 * 86400000;
    const plannedDays = readJson(`fittrack-workout-plan-v1:${user?.id || 'demo'}`, null)
      ?.plan?.sessions?.length || Number(profile?.available_days_per_week) || null;
    strength = {
      sessions_last_28_days: sessions.filter(
        (s) => new Date(s.started_at).getTime() >= cutoff).length,
      consistency_percent: weeklySummary(sessions, { plannedDaysPerWeek: plannedDays })
        .consistency_last_4_weeks_percent,
      pr_count: computePrs(sessions).reduce((sum, e) => sum + e.records.length, 0),
    };
  }
  const logs = readJson(`fittrack-food-log-v1:${user?.id || 'demo'}`, []);
  let nutrition = null;
  if (Array.isArray(logs) && logs.length) {
    const cutoffDay = new Date(Date.now() - 27 * 86400000).toISOString().slice(0, 10);
    const recent = logs.filter((entry) => entry.logged_date >= cutoffDay);
    const days = new Set(recent.map((entry) => entry.logged_date));
    const targets = calculateFitnessTargets(profile || {});
    nutrition = {
      days_logged_last_28_days: days.size,
      avg_calories_kcal: days.size
        ? Math.round(recent.reduce((sum, e) => sum + (e.calories_kcal || 0), 0) / days.size)
        : null,
      avg_protein_g: days.size
        ? Math.round(recent.reduce((sum, e) => sum + (e.protein_g || 0), 0) / days.size)
        : null,
      protein_target_g: targets.protein_g_per_day ?? null,
    };
  }
  return { strength, nutrition };
}

export default function ProgressPanel({ profile, mode, user, onCompleteAssessment }) {
  const [entries, setEntries] = useState(() => loadEntries(user?.id));
  const [photos, setPhotos] = useState(() => loadPhotoMeta(user?.id));
  const [draft, setDraft] = useState(null);
  const [pendingWarnings, setPendingWarnings] = useState(null);
  const [duplicateChoice, setDuplicateChoice] = useState('update');
  const [weightUnit, setWeightUnit] = useState(profile?.unit_system === 'imperial' ? 'lb' : 'kg');
  const [lengthUnit, setLengthUnit] = useState(profile?.unit_system === 'imperial' ? 'in' : 'cm');
  const [measurementField, setMeasurementField] = useState('waist_cm');
  const [syncNote, setSyncNote] = useState('');
  const [error, setError] = useState('');
  const [photoDraft, setPhotoDraft] = useState({ taken_on: today(), pose: 'front', notes: '' });
  const [compareIds, setCompareIds] = useState([]);
  const [previews, setPreviews] = useState({}); // photoId -> object URL, this session only
  const previewUrls = useRef([]);

  useEffect(() => () => previewUrls.current.forEach((url) => URL.revokeObjectURL(url)), []);

  const context = useMemo(() => buildContext(user, profile), [user, profile]);
  const analysis = useMemo(() => analyseProgress(entries, {
    goal: profile?.goal, heightCm: Number(profile?.height_cm) || null, context,
  }), [entries, profile, context]);
  const series = useMemo(() => progressSeries(entries), [entries]);
  const ordered = useMemo(() => sortedEntries(entries), [entries]);
  const hasSample = entries.some((e) => e.sample);
  const measurementPoints = series.measurements[measurementField]
    .map((p) => ({ ...p, label: p.date.slice(5) }));
  const weightPoints = series.weight_points.map((p) => ({ ...p, label: p.date.slice(5) }));

  function persist(next) {
    setEntries(next);
    saveEntries(user?.id, next);
  }
  function persistPhotos(next) {
    setPhotos(next);
    savePhotoMeta(user?.id, next);
  }

  // --- Supabase best-effort sync (local copy is always kept) ---
  async function syncEntry(entry, deletedId = null) {
    if (!isSupabaseConfigured || !supabase || !user?.id) {
      setSyncNote('Saved on this device (demo/local mode).');
      return;
    }
    try {
      if (deletedId) {
        const { error: delError } = await supabase.from('body_measurements')
          .delete().eq('user_id', user.id).eq('client_id', deletedId);
        if (delError) throw delError;
      }
      if (entry) {
        const { error: upsertError } = await supabase.from('body_measurements').upsert({
          user_id: user.id, client_id: entry.id, measured_on: entry.measured_on,
          weight_kg: entry.weight_kg, waist_cm: entry.waist_cm,
          chest_cm: entry.chest_cm, arm_cm: entry.arm_cm, thigh_cm: entry.thigh_cm,
          hip_cm: entry.hip_cm, neck_cm: entry.neck_cm,
          body_fat_percent: entry.body_fat_percent,
          body_fat_method: entry.body_fat_method,
          resting_heart_rate_bpm: entry.resting_heart_rate_bpm,
          sleep_score: entry.sleep_score, energy_score: entry.energy_score,
          notes: entry.notes,
        }, { onConflict: 'user_id,client_id' });
        if (upsertError) throw upsertError;
      }
      setSyncNote('Saved locally and synced to Supabase body_measurements.');
    } catch {
      setSyncNote('Saved on this device. Supabase sync did not complete (the Phase 6 '
        + 'migration may not be applied yet); your local log is still available.');
    }
  }

  async function syncPhotoMeta(photo, deletedId = null) {
    if (!isSupabaseConfigured || !supabase || !user?.id) return;
    try {
      if (deletedId) {
        await supabase.from('progress_photos')
          .delete().eq('user_id', user.id).eq('client_id', deletedId);
      }
      if (photo) {
        // Metadata only. Image upload to the private progress-photos bucket
        // is designed in docs/PROGRESS.md but not wired up yet, so
        // storage_path stays null and the image never leaves this device.
        await supabase.from('progress_photos').upsert({
          user_id: user.id, client_id: photo.id, taken_on: photo.taken_on,
          pose: photo.pose, notes: photo.notes || null, storage_path: null,
        }, { onConflict: 'user_id,client_id' });
      }
    } catch { /* metadata sync is best-effort; local copy is kept */ }
  }

  // --- entry draft helpers ---
  const displayWeight = (kg) => (kg === null || kg === undefined ? ''
    : String(weightUnit === 'lb' ? kgToLb(kg) : kg));
  const displayLength = (cm) => (cm === null || cm === undefined ? ''
    : String(lengthUnit === 'in' ? cmToIn(cm) : cm));

  function startDraft(partial = {}) {
    setError('');
    setPendingWarnings(null);
    const latest = ordered[ordered.length - 1];
    const base = {
      id: null, measured_on: today(),
      weight: displayWeight(latest?.weight_kg ?? (Number(profile?.current_weight_kg) || null)),
      waist: displayLength(latest?.waist_cm ?? (Number(profile?.waist_cm) || null)),
      chest: displayLength(latest?.chest_cm ?? (Number(profile?.chest_cm) || null)),
      arm: displayLength(latest?.arm_cm ?? (Number(profile?.arm_cm) || null)),
      thigh: displayLength(latest?.thigh_cm ?? (Number(profile?.thigh_cm) || null)),
      hip: displayLength(latest?.hip_cm ?? null),
      neck: displayLength(latest?.neck_cm ?? null),
      body_fat_percent: '', body_fat_method: '', resting_heart_rate_bpm: '',
      sleep_score: '', energy_score: '', notes: '',
    };
    setDraft({ ...base, ...partial });
  }

  function draftFromEntry(entry) {
    startDraft({
      id: entry.id, measured_on: entry.measured_on,
      weight: displayWeight(entry.weight_kg), waist: displayLength(entry.waist_cm),
      chest: displayLength(entry.chest_cm), arm: displayLength(entry.arm_cm),
      thigh: displayLength(entry.thigh_cm), hip: displayLength(entry.hip_cm),
      neck: displayLength(entry.neck_cm),
      body_fat_percent: entry.body_fat_percent ?? '',
      body_fat_method: entry.body_fat_method || '',
      resting_heart_rate_bpm: entry.resting_heart_rate_bpm ?? '',
      sleep_score: entry.sleep_score ?? '', energy_score: entry.energy_score ?? '',
      notes: entry.notes || '',
    });
  }

  function buildEntry() {
    const num = (v) => (v === '' || v === null || v === undefined ? null : Number(v));
    const length = (v) => (num(v) === null ? null
      : lengthUnit === 'in' ? inToCm(num(v)) : num(v));
    return {
      id: draft.id || newId(),
      measured_on: draft.measured_on,
      weight_kg: num(draft.weight) === null ? null
        : weightUnit === 'lb' ? lbToKg(num(draft.weight)) : num(draft.weight),
      waist_cm: length(draft.waist), chest_cm: length(draft.chest),
      arm_cm: length(draft.arm), thigh_cm: length(draft.thigh),
      hip_cm: length(draft.hip), neck_cm: length(draft.neck),
      body_fat_percent: num(draft.body_fat_percent),
      body_fat_method: draft.body_fat_method.trim() || null,
      resting_heart_rate_bpm: num(draft.resting_heart_rate_bpm) === null ? null
        : Math.round(num(draft.resting_heart_rate_bpm)),
      sleep_score: num(draft.sleep_score), energy_score: num(draft.energy_score),
      notes: draft.notes.trim() || null,
    };
  }

  function saveEntry(entry, { replaceDate = false } = {}) {
    let next = entries.filter((e) => e.id !== entry.id);
    if (replaceDate) next = next.filter((e) => e.measured_on !== entry.measured_on);
    next = [...next, entry];
    persist(next);
    setDraft(null);
    setPendingWarnings(null);
    syncEntry(entry);
  }

  function handleSave(event) {
    event.preventDefault();
    const entry = buildEntry();
    const measured = [entry.weight_kg, ...MEASUREMENT_FIELDS.map((f) => entry[f]),
      entry.body_fat_percent, entry.resting_heart_rate_bpm];
    if (measured.every((v) => v === null)) {
      setError('Add at least one measurement (weight, a circumference, body-fat % or resting heart rate).');
      return;
    }
    for (const [field, [min, max]] of Object.entries(FIELD_RANGES)) {
      const value = entry[field];
      if (value !== null && value !== undefined
        && (Number.isNaN(value) || value < min || value > max)) {
        setError(`${label(field)} must be between ${min} and ${max} (canonical units). Check the value and selected units.`);
        return;
      }
    }
    const sameDate = entries.filter(
      (e) => e.measured_on === entry.measured_on && e.id !== entry.id);
    const replaceDate = sameDate.length > 0 && !draft.id && duplicateChoice === 'update';
    if (replaceDate) entry.id = sameDate[sameDate.length - 1].id;
    const warnings = entryWarnings(entry, entries);
    if (warnings.length && !pendingWarnings) {
      setPendingWarnings({ warnings, entry, replaceDate });
      return;
    }
    saveEntry(entry, { replaceDate });
  }

  function deleteEntry(entry) {
    if (!window.confirm(`Delete the ${entry.measured_on} entry? Charts and comparisons will recompute without it.`)) return;
    persist(entries.filter((e) => e.id !== entry.id));
    syncEntry(null, entry.id);
  }

  // --- photo metadata (image bytes stay in this browser session) ---
  function attachPreview(photoId, file) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    previewUrls.current.push(url);
    setPreviews((current) => ({ ...current, [photoId]: url }));
  }

  function addPhoto(event) {
    event.preventDefault();
    const photo = { id: newId('photo'), ...photoDraft, notes: photoDraft.notes.trim() || null };
    persistPhotos([...photos, photo]);
    setPhotoDraft({ taken_on: today(), pose: photoDraft.pose, notes: '' });
    syncPhotoMeta(photo);
  }

  function deletePhoto(photo) {
    if (!window.confirm('Delete this progress-photo record?')) return;
    persistPhotos(photos.filter((p) => p.id !== photo.id));
    setCompareIds(compareIds.filter((id) => id !== photo.id));
    syncPhotoMeta(null, photo.id);
  }

  const duplicateExists = draft && !draft.id
    && entries.some((e) => e.measured_on === draft.measured_on);
  const comparisonRows = [
    ['Last 7 days', analysis.comparisons.last_7_days],
    ['Last 28 days', analysis.comparisons.last_28_days],
    ['Since start', analysis.comparisons.since_start],
  ];
  const comparePhotos = compareIds
    .map((id) => photos.find((p) => p.id === id)).filter(Boolean);

  return (
    <section>
      <div className="section-heading">
        <div>
          <p className="eyebrow"><HeartPulse aria-hidden="true" /> Phase 6 body progress</p>
          <h1>Progress beyond the scale</h1>
          <p>
            Weekly weigh-ins, measurements and rolling averages — interpreted with your
            waist, strength and nutrition trends, never by weight alone.
          </p>
        </div>
        <button className="primary-button compact" type="button" onClick={() => startDraft()}>
          <Plus aria-hidden="true" /> Log measurements
        </button>
      </div>

      {error ? <div className="alert error" role="alert">{error}</div> : null}
      {syncNote ? <p className="muted"><ShieldCheck aria-hidden="true" /> {syncNote}</p> : null}
      {hasSample ? (
        <div className="alert success" role="status">
          Sample entries are loaded for preview.
          <button
            className="secondary-button small" type="button"
            onClick={() => persist(entries.filter((e) => !e.sample))}
          >
            Clear sample data
          </button>
        </div>
      ) : null}

      <div className="summary-grid">
        <article className="card summary-card accent">
          <Scale aria-hidden="true" /><span>Latest weight</span>
          <strong>{analysis.latest?.weight_kg != null ? `${analysis.latest.weight_kg} kg` : '—'}</strong>
          <small>
            {analysis.rolling_averages.weight_7_day
              ? `7-day average ${analysis.rolling_averages.weight_7_day.average} kg `
                + `(${analysis.rolling_averages.weight_7_day.entries_in_window} entr${analysis.rolling_averages.weight_7_day.entries_in_window === 1 ? 'y' : 'ies'})`
              : 'Log a weigh-in to start'}
          </small>
        </article>
        <article className="card summary-card">
          <TrendingUp aria-hidden="true" /><span>28-day change</span>
          <strong>
            {analysis.comparisons.last_28_days.status === 'ok'
              ? `${signed(analysis.comparisons.last_28_days.weight_change_kg)} kg` : '—'}
          </strong>
          <small>
            {analysis.comparisons.last_28_days.status === 'ok'
              ? `${signed(analysis.comparisons.last_28_days.rate_kg_per_week, 2)} kg/week`
              : analysis.comparisons.last_28_days.reason}
          </small>
        </article>
        <article className="card summary-card">
          <Ruler aria-hidden="true" /><span>Waist</span>
          <strong>{analysis.latest?.waist_cm != null ? `${analysis.latest.waist_cm} cm` : '—'}</strong>
          <small>
            {analysis.waist_to_height
              ? `Waist-to-height ${analysis.waist_to_height.ratio} (general reference < 0.5)`
              : 'Add waist + height for waist-to-height ratio'}
          </small>
        </article>
        <article className="card summary-card">
          <HeartPulse aria-hidden="true" /><span>Weight trend</span>
          <strong>
            {analysis.trend.status === 'ok'
              ? `${label(analysis.trend.direction)} ${signed(analysis.trend.slope_kg_per_week, 2)} kg/wk`
              : 'Not yet'}
          </strong>
          <small>
            {analysis.trend.status === 'ok'
              ? `${analysis.trend.points} weigh-ins over ${analysis.trend.span_days} days · ${analysis.trend.confidence} confidence`
              : analysis.trend.reason}
          </small>
        </article>
      </div>

      {!entries.length && !draft ? (
        <article className="card guidance-card">
          <h2>No measurements logged yet</h2>
          <p>
            Log a weekly weigh-in and waist measurement under similar conditions, or load
            clearly-labelled sample data to preview charts and comparisons. Nothing is
            seeded silently.
          </p>
          <div className="button-row">
            <button className="primary-button compact" type="button" onClick={() => startDraft()}>
              Log my first entry
            </button>
            <button
              className="secondary-button" type="button"
              onClick={() => persist([...entries, ...sampleEntries()])}
            >
              Load sample data (preview)
            </button>
          </div>
          {!profile?.height_cm ? (
            <p className="muted">
              Add your height in the assessment for waist-to-height ratio.{' '}
              <button className="text-button" type="button" onClick={onCompleteAssessment}>
                Open assessment
              </button>
            </p>
          ) : null}
        </article>
      ) : null}

      {draft ? (
        <form className="card tracking-form" onSubmit={handleSave}>
          <h2>{draft.id ? 'Edit entry' : 'Log measurements'}</h2>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="progress-date">Date</label>
              <input
                id="progress-date" type="date" required value={draft.measured_on}
                onChange={(e) => setDraft({ ...draft, measured_on: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="progress-weight-unit">Weight unit</label>
              <select id="progress-weight-unit" value={weightUnit} onChange={(e) => setWeightUnit(e.target.value)}>
                <option value="kg">kg</option><option value="lb">lb</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="progress-length-unit">Measurement unit</label>
              <select id="progress-length-unit" value={lengthUnit} onChange={(e) => setLengthUnit(e.target.value)}>
                <option value="cm">cm</option><option value="in">inches</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="progress-weight">Weight ({weightUnit})</label>
              <input
                id="progress-weight" type="number" step="0.1" min="0" value={draft.weight}
                onChange={(e) => setDraft({ ...draft, weight: e.target.value })}
              />
            </div>
            {['waist', 'chest', 'arm', 'thigh', 'hip', 'neck'].map((field) => (
              <div className="field" key={field}>
                <label htmlFor={`progress-${field}`}>{label(field)} ({lengthUnit})</label>
                <input
                  id={`progress-${field}`} type="number" step="0.1" min="0" value={draft[field]}
                  onChange={(e) => setDraft({ ...draft, [field]: e.target.value })}
                />
              </div>
            ))}
            <div className="field">
              <label htmlFor="progress-body-fat">Body fat % (optional)</label>
              <input
                id="progress-body-fat" type="number" step="0.1" min="0" max="75"
                value={draft.body_fat_percent}
                onChange={(e) => setDraft({ ...draft, body_fat_percent: e.target.value })}
              />
              <small>Estimates vary by method — track the trend, same method each time.</small>
            </div>
            <div className="field">
              <label htmlFor="progress-body-fat-method">Body-fat method</label>
              <input
                id="progress-body-fat-method" type="text" placeholder="Smart scale, calipers…"
                value={draft.body_fat_method}
                onChange={(e) => setDraft({ ...draft, body_fat_method: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="progress-rhr">Resting heart rate (bpm, optional)</label>
              <input
                id="progress-rhr" type="number" min="30" max="220"
                value={draft.resting_heart_rate_bpm}
                onChange={(e) => setDraft({ ...draft, resting_heart_rate_bpm: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="progress-sleep">Sleep score (1–10)</label>
              <input
                id="progress-sleep" type="number" min="1" max="10" value={draft.sleep_score}
                onChange={(e) => setDraft({ ...draft, sleep_score: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="progress-energy">Energy score (1–10)</label>
              <input
                id="progress-energy" type="number" min="1" max="10" value={draft.energy_score}
                onChange={(e) => setDraft({ ...draft, energy_score: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="progress-notes">Notes</label>
              <input
                id="progress-notes" type="text" value={draft.notes}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              />
            </div>
          </div>

          {duplicateExists ? (
            <fieldset className="field">
              <legend>An entry already exists for {draft.measured_on}</legend>
              <label className="chip">
                <input
                  type="radio" name="duplicate" checked={duplicateChoice === 'update'}
                  onChange={() => setDuplicateChoice('update')}
                />
                Update that entry (recommended — one entry per day)
              </label>
              <label className="chip">
                <input
                  type="radio" name="duplicate" checked={duplicateChoice === 'add'}
                  onChange={() => setDuplicateChoice('add')}
                />
                Keep both entries for this date
              </label>
            </fieldset>
          ) : null}

          {pendingWarnings ? (
            <div className="alert error" role="alert">
              <TriangleAlert aria-hidden="true" />
              <div>
                <strong>Please double-check before saving:</strong>
                <ul>
                  {pendingWarnings.warnings.map((w) => <li key={w.code + w.field}>{w.message}</li>)}
                </ul>
                <div className="button-row">
                  <button
                    className="primary-button compact" type="button"
                    onClick={() => saveEntry(pendingWarnings.entry,
                      { replaceDate: pendingWarnings.replaceDate })}
                  >
                    Values are correct — save anyway
                  </button>
                  <button
                    className="secondary-button" type="button"
                    onClick={() => setPendingWarnings(null)}
                  >
                    Go back and fix
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          <div className="form-actions">
            <button className="secondary-button" type="button" onClick={() => setDraft(null)}>
              Cancel
            </button>
            <button className="primary-button compact" type="submit">
              {draft.id ? 'Save changes' : 'Save entry'}
            </button>
          </div>
        </form>
      ) : null}

      {entries.length ? (
        <>
          <article className="card">
            <h2>What your progress says</h2>
            <p className="muted">Goal: {label(profile?.goal)} · {PROGRESS_SOURCE_NOTE}</p>
            <ul className="check-list">
              {analysis.insights.map((insight) => (
                <li key={insight.code}>
                  {insight.severity === 'important'
                    ? <TriangleAlert aria-hidden="true" /> : <HeartPulse aria-hidden="true" />}
                  <span>{insight.message}</span>
                </li>
              ))}
            </ul>
            {mode === 'advanced' && analysis.trend.status === 'ok' ? (
              <p className="muted">
                Trend detail: slope {signed(analysis.trend.slope_kg_per_week, 3)} kg/week,
                R² {analysis.trend.r_squared ?? '—'}, residual SD {analysis.trend.residual_sd_kg} kg,
                28-day average {analysis.rolling_averages.weight_28_day?.average ?? '—'} kg.
              </p>
            ) : null}
          </article>

          <article className="card">
            <h2>Comparisons</h2>
            <div className="table-scroll">
              <table className="track-table">
                <thead>
                  <tr>
                    <th>Period</th><th>Weight</th><th>Rate</th><th>Waist</th>
                    <th>Other measurements</th><th>Body fat</th>
                  </tr>
                </thead>
                <tbody>
                  {comparisonRows.map(([name, comparison]) => (
                    <tr key={name}>
                      <td>{name}</td>
                      {comparison.status === 'ok' ? (
                        <>
                          <td>{signed(comparison.weight_change_kg)} kg ({signed(comparison.weight_change_percent)}%)</td>
                          <td>{signed(comparison.rate_kg_per_week, 2)} kg/wk</td>
                          <td>{signed(comparison.measurement_changes_cm.waist_cm)} cm</td>
                          <td>
                            {Object.entries(comparison.measurement_changes_cm)
                              .filter(([field]) => field !== 'waist_cm')
                              .map(([field, delta]) => `${MEASUREMENT_LABELS[field]} ${signed(delta)} cm`)
                              .join(' · ') || '—'}
                          </td>
                          <td>{signed(comparison.body_fat_change_percent_points)} pts</td>
                        </>
                      ) : (
                        <td colSpan="5" className="muted">{comparison.reason}</td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>

          <article className="card">
            <h2>Weight and rolling averages</h2>
            {weightPoints.length > 1 ? (
              <div className="chart-box" role="img" aria-label="Line chart of weight with 7-day and 28-day rolling averages">
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={weightPoints}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="label" />
                    <YAxis domain={['auto', 'auto']} unit=" kg" width={70} />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="weight_kg" name="Weigh-in" dot />
                    <Line type="monotone" dataKey="average_7_day_kg" name="7-day average" strokeWidth={2} />
                    <Line type="monotone" dataKey="average_28_day_kg" name="28-day average" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : <p className="muted">Log at least two weigh-ins to see the chart.</p>}
            <details>
              <summary>Weight data table</summary>
              <div className="table-scroll">
                <table className="track-table">
                  <thead><tr><th>Date</th><th>Weight (kg)</th><th>7-day avg</th><th>28-day avg</th></tr></thead>
                  <tbody>
                    {weightPoints.map((p) => (
                      <tr key={p.date}>
                        <td>{p.date}</td><td>{p.weight_kg}</td>
                        <td>{p.average_7_day_kg}</td><td>{p.average_28_day_kg ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </article>

          <article className="card">
            <h2>Measurement trend</h2>
            <div className="field">
              <label htmlFor="measurement-select">Measurement</label>
              <select
                id="measurement-select" value={measurementField}
                onChange={(e) => setMeasurementField(e.target.value)}
              >
                {MEASUREMENT_FIELDS.map((field) => (
                  <option key={field} value={field}>{MEASUREMENT_LABELS[field]}</option>
                ))}
              </select>
            </div>
            {measurementPoints.length > 1 ? (
              <div className="chart-box" role="img" aria-label={`Line chart of ${MEASUREMENT_LABELS[measurementField]} measurements`}>
                <ResponsiveContainer width="100%" height={240}>
                  <LineChart data={measurementPoints}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="label" />
                    <YAxis domain={['auto', 'auto']} unit=" cm" width={70} />
                    <Tooltip />
                    <Line type="monotone" dataKey="value_cm" name={`${MEASUREMENT_LABELS[measurementField]} (cm)`} strokeWidth={2} dot />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="muted">
                Log {MEASUREMENT_LABELS[measurementField].toLowerCase()} at least twice to see its trend.
              </p>
            )}
            <details>
              <summary>{MEASUREMENT_LABELS[measurementField]} data table</summary>
              <div className="table-scroll">
                <table className="track-table">
                  <thead><tr><th>Date</th><th>{MEASUREMENT_LABELS[measurementField]} (cm)</th></tr></thead>
                  <tbody>
                    {measurementPoints.map((p) => (
                      <tr key={p.date}><td>{p.date}</td><td>{p.value_cm}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </article>

          <article className="card">
            <h2>History</h2>
            <ul className="history-list">
              {[...ordered].reverse().map((entry) => (
                <li key={entry.id}>
                  <div>
                    <strong>{entry.measured_on}</strong>
                    {entry.sample ? ' · Sample' : ''}
                    <span className="muted">
                      {' '}{entry.weight_kg != null ? `${entry.weight_kg} kg` : 'no weight'}
                      {entry.waist_cm != null ? ` · waist ${entry.waist_cm} cm` : ''}
                      {entry.body_fat_percent != null ? ` · body fat ${entry.body_fat_percent}%` : ''}
                      {entry.notes ? ` · ${entry.notes}` : ''}
                    </span>
                  </div>
                  <div className="button-row">
                    <button className="secondary-button small" type="button" onClick={() => draftFromEntry(entry)}>
                      Edit
                    </button>
                    <button className="secondary-button small" type="button" onClick={() => deleteEntry(entry)}>
                      <Trash2 aria-hidden="true" /> Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </article>
        </>
      ) : null}

      <article className="card">
        <h2><Camera aria-hidden="true" /> Progress photos (private)</h2>
        <p className="muted">
          Photo records (date, pose, notes) are saved
          {isSupabaseConfigured ? ' locally and synced as metadata to Supabase' : ' only in this browser'}.
          Images are <strong>never uploaded or stored</strong> in this version: attaching a
          photo shows a preview for this session only, and it disappears on refresh.
          Keep originals in your own gallery. The private Supabase Storage design is
          documented in docs/PROGRESS.md.
        </p>
        <form onSubmit={addPhoto}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="photo-date">Date taken</label>
              <input
                id="photo-date" type="date" required value={photoDraft.taken_on}
                onChange={(e) => setPhotoDraft({ ...photoDraft, taken_on: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="photo-pose">Pose</label>
              <select
                id="photo-pose" value={photoDraft.pose}
                onChange={(e) => setPhotoDraft({ ...photoDraft, pose: e.target.value })}
              >
                <option value="front">Front</option>
                <option value="side">Side</option>
                <option value="back">Back</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="photo-notes">Notes</label>
              <input
                id="photo-notes" type="text" value={photoDraft.notes}
                onChange={(e) => setPhotoDraft({ ...photoDraft, notes: e.target.value })}
              />
            </div>
          </div>
          <button className="secondary-button" type="submit">Add photo record</button>
        </form>

        {photos.length ? (
          <>
            <p className="muted">Tick two records to compare them side by side.</p>
            <ul className="history-list">
              {[...photos].sort((a, b) => a.taken_on.localeCompare(b.taken_on)).map((photo) => (
                <li key={photo.id}>
                  <div>
                    <label className="chip">
                      <input
                        type="checkbox" checked={compareIds.includes(photo.id)}
                        onChange={(e) => setCompareIds(e.target.checked
                          ? [...compareIds.slice(-1), photo.id]
                          : compareIds.filter((id) => id !== photo.id))}
                      />
                      Compare
                    </label>{' '}
                    <strong>{photo.taken_on}</strong> · {label(photo.pose)}
                    {photo.notes ? <span className="muted"> · {photo.notes}</span> : null}
                  </div>
                  <div className="button-row">
                    <label className="secondary-button small">
                      {previews[photo.id] ? 'Replace preview' : 'Attach preview (session only)'}
                      <input
                        type="file" accept="image/*" hidden
                        onChange={(e) => attachPreview(photo.id, e.target.files?.[0])}
                      />
                    </label>
                    <button className="secondary-button small" type="button" onClick={() => deletePhoto(photo)}>
                      <Trash2 aria-hidden="true" /> Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            {comparePhotos.length === 2 ? (
              <div className="photo-compare" aria-label="Side-by-side photo comparison">
                {comparePhotos.map((photo) => (
                  <figure key={photo.id}>
                    {previews[photo.id] ? (
                      <img src={previews[photo.id]} alt={`${label(photo.pose)} progress photo from ${photo.taken_on}`} />
                    ) : (
                      <div className="photo-placeholder">
                        <Camera aria-hidden="true" />
                        <span>No image attached this session</span>
                      </div>
                    )}
                    <figcaption>{photo.taken_on} · {label(photo.pose)}</figcaption>
                  </figure>
                ))}
              </div>
            ) : null}
          </>
        ) : <p className="muted">No photo records yet. Same pose, lighting and distance each month makes comparison fair.</p>}
      </article>
    </section>
  );
}
