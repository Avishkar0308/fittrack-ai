import { useMemo, useState } from 'react';
import {
  AlertOctagon, BookOpen, CheckCircle2, Pill, Plus, Search, ShieldCheck,
  Sparkles, Trash2, TriangleAlert,
} from 'lucide-react';
import {
  HIGH_RISK, HIGH_RISK_INTRO, SUPPLEMENTS, SUPPLEMENT_SAFETY_NOTE,
  SUPPLEMENT_SOURCE_NOTE, adherenceLast7Days, educationalGuidance,
  filterSupplements, loadStack, newStackId, safetyCheckStack, saveStack,
} from '../lib/supplements.js';
import { calculateFitnessTargets } from '../lib/calculations.js';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';

const label = (value) => (!value ? '—'
  : String(value).replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase()));
const readJson = (key, fallback) => {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
  catch { return fallback; }
};
const today = () => new Date().toISOString().slice(0, 10);

function ageFromProfile(profile) {
  if (profile?.age_years) return Number(profile.age_years);
  if (profile?.date_of_birth) {
    const dob = new Date(profile.date_of_birth);
    const now = new Date();
    let age = now.getFullYear() - dob.getFullYear();
    if (now.getMonth() < dob.getMonth()
        || (now.getMonth() === dob.getMonth() && now.getDate() < dob.getDate())) {
      age -= 1;
    }
    return age;
  }
  return null;
}

// Average logged protein over the last 14 days (Phase 3 food log).
// Returns null when there is no data — missing is never treated as zero.
function averageProteinIntake(user) {
  const logs = readJson(`fittrack-food-log-v1:${user?.id || 'demo'}`, []);
  if (!Array.isArray(logs) || !logs.length) return null;
  const cutoff = new Date(Date.now() - 13 * 86400000).toISOString().slice(0, 10);
  const recent = logs.filter((entry) => entry.logged_date >= cutoff);
  const days = new Set(recent.map((entry) => entry.logged_date));
  if (!days.size) return null;
  return Math.round(
    recent.reduce((sum, entry) => sum + (entry.protein_g || 0), 0) / days.size);
}

const BUCKETS = [
  ['food_first', 'Food first', 'Start here — meals, sleep and training beat capsules.'],
  ['may_be_worth_discussing', 'May be worth discussing',
    'Optional topics to weigh with a clinician, pharmacist or dietitian. Not a prescription.'],
  ['usually_unnecessary', 'Usually unnecessary',
    'Common spending with little evidence of benefit for most people.'],
  ['avoid_or_seek_professional_advice', 'Avoid / seek professional advice',
    'Risks or interactions need individual assessment, or the product should simply be avoided.'],
];

const emptyDraft = () => ({
  id: null, supplement_id: '', name: '', dose_amount: '', dose_unit: 'mg',
  dose_text: '', timing: '', frequency: 'Daily', start_date: today(),
  notes: '', perceived_effects: '', side_effects: '',
  discussed_with_professional: false, active: true, taken_dates: [],
});

export default function SupplementPanel({ profile, mode, user, onCompleteAssessment }) {
  const advanced = mode === 'advanced';
  const [stack, setStack] = useState(() => loadStack(user?.id));
  const [draft, setDraft] = useState(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [evidence, setEvidence] = useState('');
  const [costTier, setCostTier] = useState('');
  const [dietFilter, setDietFilter] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [syncNote, setSyncNote] = useState('');
  const [error, setError] = useState('');
  const [takesMedication, setTakesMedication] = useState(false);
  const [pregnant, setPregnant] = useState(false);

  const categories = useMemo(
    () => [...new Set(SUPPLEMENTS.map((item) => item.category))].sort(), []);
  const results = useMemo(() => filterSupplements({
    query, category, evidenceLevel: evidence, costTier,
    dietaryPreference: dietFilter,
  }), [query, category, evidence, costTier, dietFilter]);

  const guidanceProfile = useMemo(() => ({
    goal: profile?.goal || null,
    dietaryPreference: profile?.dietary_preference || null,
    ageYears: ageFromProfile(profile),
    healthConsiderations: profile?.health_considerations || '',
    mobilityConsiderations: profile?.mobility_considerations || '',
    isPregnantOrBreastfeeding: pregnant,
    takesMedication,
  }), [profile, pregnant, takesMedication]);

  const guidance = useMemo(() => {
    const targets = calculateFitnessTargets(profile || {});
    return educationalGuidance({
      ...guidanceProfile,
      proteinTargetG: targets.protein_g_per_day ?? null,
      averageProteinIntakeG: averageProteinIntake(user),
      foodBudgetInrPerDay: profile?.food_budget_inr_per_day
        ? Number(profile.food_budget_inr_per_day) : null,
    });
  }, [guidanceProfile, profile, user]);

  const safety = useMemo(
    () => safetyCheckStack(stack, guidanceProfile), [stack, guidanceProfile]);

  function persist(next) {
    setStack(next);
    saveStack(user?.id, next);
  }

  // --- Supabase best-effort sync (local copy is always kept) ---
  async function syncEntry(entry, deletedId = null) {
    if (!isSupabaseConfigured || !supabase || !user?.id) {
      setSyncNote('Saved on this device (demo/local mode).');
      return;
    }
    try {
      if (deletedId) {
        const { error: delError } = await supabase.from('supplement_logs')
          .delete().eq('user_id', user.id).eq('client_id', deletedId);
        if (delError) throw delError;
      }
      if (entry) {
        let supplementId = null;
        if (entry.supplement_id) {
          const { data } = await supabase.from('supplements')
            .select('id').eq('slug', entry.supplement_id).maybeSingle();
          supplementId = data?.id || null;
        }
        const { error: upsertError } = await supabase.from('supplement_logs')
          .upsert({
            user_id: user.id, client_id: entry.id,
            supplement_id: supplementId,
            supplement_slug: entry.supplement_id || null,
            supplement_name: entry.name,
            dose_description: entry.dose_text || null,
            dose_amount: entry.dose_amount === '' || entry.dose_amount === null
              ? null : Number(entry.dose_amount),
            dose_unit: entry.dose_unit || null,
            timing: entry.timing || null,
            frequency: entry.frequency || null,
            start_date: entry.start_date || null,
            taken_at: entry.start_date
              ? new Date(entry.start_date).toISOString() : new Date().toISOString(),
            notes: entry.notes || null,
            perceived_effects: entry.perceived_effects || null,
            side_effects: entry.side_effects || null,
            discussed_with_professional: Boolean(entry.discussed_with_professional),
            active: entry.active !== false,
            taken_dates: entry.taken_dates || [],
          }, { onConflict: 'user_id,client_id' });
        if (upsertError) throw upsertError;
      }
      setSyncNote('Saved locally and synced to Supabase supplement_logs.');
    } catch {
      setSyncNote('Saved on this device. Supabase sync did not complete '
        + '(the Phase 7 migration may not be applied yet).');
    }
  }

  function saveDraft(event) {
    event.preventDefault();
    if (!draft.name.trim()) {
      setError('Give the product a name exactly as it appears on the label.');
      return;
    }
    setError('');
    const entry = {
      ...draft,
      id: draft.id || newStackId(),
      name: draft.name.trim(),
      supplement_id: draft.supplement_id || null,
      dose_amount: draft.dose_amount === '' ? null : Number(draft.dose_amount),
    };
    const next = draft.id
      ? stack.map((item) => (item.id === entry.id ? entry : item))
      : [...stack, entry];
    persist(next);
    setDraft(null);
    syncEntry(entry);
  }

  function removeEntry(entry) {
    persist(stack.filter((item) => item.id !== entry.id));
    syncEntry(null, entry.id);
  }

  function toggleTakenToday(entry) {
    const day = today();
    const taken = new Set(entry.taken_dates || []);
    if (taken.has(day)) taken.delete(day); else taken.add(day);
    const next = stack.map((item) => (item.id === entry.id
      ? { ...item, taken_dates: [...taken].sort() } : item));
    persist(next);
    syncEntry(next.find((item) => item.id === entry.id));
  }

  function startFromLibrary(item) {
    setDraft({
      ...emptyDraft(), supplement_id: item.id, name: item.name,
      timing: item.timing,
    });
  }

  return (
    <section>
      <div className="section-heading">
        <div>
          <p className="eyebrow">Phase 7 · Supplement education centre</p>
          <h1>Food first. Evidence always.</h1>
          <p>
            What supplements can and cannot do, what to eat instead, and what
            to avoid. FitTrack never prescribes supplements — decisions
            belong with you and, where caution applies, a clinician or
            pharmacist.
          </p>
        </div>
        <span className="step-pill"><Pill aria-hidden="true" /> Educational only</span>
      </div>

      <article className="card guidance-card" role="note">
        <h2><ShieldCheck aria-hidden="true" /> Safety framing</h2>
        <p>{SUPPLEMENT_SAFETY_NOTE}</p>
        <p className="muted">{SUPPLEMENT_SOURCE_NOTE}</p>
        {syncNote ? <p className="muted"><ShieldCheck aria-hidden="true" /> {syncNote}</p> : null}
      </article>

      <article className="card">
        <div className="card-heading">
          <div>
            <p className="eyebrow">Personalised guidance</p>
            <h2>Your food-first buckets</h2>
            <p className="muted">
              Based on your goal, diet, age, health notes, protein target vs
              logged intake and budget. Missing data is shown as missing,
              never assumed.
              {guidance.protein_gap_g_per_day !== null
                ? ` Protein gap: about ${guidance.protein_gap_g_per_day} g/day.`
                : ' Log food in Nutrition to reveal your real protein gap.'}
            </p>
          </div>
          <Sparkles aria-hidden="true" className="heading-icon" />
        </div>
        <div className="chip-grid" role="group" aria-label="Extra safety context">
          <label className="chip">
            <input type="checkbox" checked={takesMedication}
              onChange={(e) => setTakesMedication(e.target.checked)} />
            I take regular medication
          </label>
          <label className="chip">
            <input type="checkbox" checked={pregnant}
              onChange={(e) => setPregnant(e.target.checked)} />
            Pregnant or breastfeeding
          </label>
        </div>
        {guidance.warnings.map((warning) => (
          <p className={`alert ${warning.severity === 'important' ? 'error' : ''}`}
            key={warning.code} role="alert">
            <TriangleAlert aria-hidden="true" /> {warning.message}
          </p>
        ))}
        {!profile?.goal ? (
          <p className="muted">
            Complete your assessment for guidance matched to your goal and diet.{' '}
            <button type="button" className="text-button" onClick={onCompleteAssessment}>
              Open assessment
            </button>
          </p>
        ) : null}
        {BUCKETS.map(([key, title, blurb]) => (
          <div key={key}>
            <h3>{title}</h3>
            <p className="muted">{blurb}</p>
            <ul className="check-list bucket-list">
              {guidance[key].map((item) => (
                <li key={`${key}-${item.supplement_id || item.title}`}>
                  <strong>{item.title}</strong>
                  {item.evidence_level
                    ? <span className="step-pill">Evidence: {label(item.evidence_level)}</span>
                    : null}
                  {item.test_first
                    ? <span className="step-pill">Test first</span> : null}
                  <br />{item.reason}
                  <br /><span className="muted">Next step: {item.next_step}</span>
                  {advanced && item.food_alternatives.length ? (
                    <><br /><span className="muted">
                      Food alternatives: {item.food_alternatives.join(' · ')}
                    </span></>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </article>

      <article className="card">
        <div className="card-heading">
          <div>
            <p className="eyebrow">Evidence library</p>
            <h2>{results.length} supplements explained</h2>
            <p className="muted">
              {advanced
                ? 'Advanced view: studied dose ranges (general information), interactions, quality and sport notes.'
                : 'Beginner view: plain-language evidence, food alternatives and cautions.'}
            </p>
          </div>
          <BookOpen aria-hidden="true" className="heading-icon" />
        </div>
        <div className="form-grid">
          <label className="field">
            <span><Search aria-hidden="true" /> Search</span>
            <input value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder="creatine, B12, sleep…" />
          </label>
          <label className="field"><span>Category</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">All categories</option>
              {categories.map((item) => (
                <option key={item} value={item}>{label(item)}</option>))}
            </select>
          </label>
          <label className="field"><span>Evidence level</span>
            <select value={evidence} onChange={(e) => setEvidence(e.target.value)}>
              <option value="">All levels</option>
              {['strong', 'moderate', 'limited', 'mixed'].map((item) => (
                <option key={item} value={item}>{label(item)}</option>))}
            </select>
          </label>
          <label className="field"><span>Cost tier</span>
            <select value={costTier} onChange={(e) => setCostTier(e.target.value)}>
              <option value="">Any cost</option>
              {['low', 'medium', 'high'].map((item) => (
                <option key={item} value={item}>{label(item)}</option>))}
            </select>
          </label>
          <label className="field"><span>Diet suitability</span>
            <select value={dietFilter} onChange={(e) => setDietFilter(e.target.value)}>
              <option value="">Any diet</option>
              <option value="vegetarian">Vegetarian-suitable</option>
              <option value="vegan">Vegan-suitable</option>
            </select>
          </label>
        </div>
        {results.length === 0
          ? <p className="muted">No supplements match those filters.</p> : null}
        <ul className="food-list">
          {results.map((item) => (
            <li key={item.id} className="food-result">
              <div>
                <strong>{item.name}</strong>{' '}
                <span className="step-pill">Evidence: {label(item.evidence_level)}</span>
                {item.caution_level === 'caution'
                  ? <span className="step-pill">Caution</span> : null}
                {item.test_first ? <span className="step-pill">Test first</span> : null}
                <br /><span className="muted">
                  {label(item.category)} · {label(item.purpose_type)} · cost {label(item.cost_tier)}
                  {' '}· vegetarian {item.vegetarian} · vegan {item.vegan}
                </span>
                <p>{item.what_it_is}</p>
                <p>{item.evidence_summary}</p>
                {expandedId === item.id ? (
                  <div>
                    <p><strong>Food alternatives:</strong> {item.food_alternatives.join(' · ')}</p>
                    <p><strong>Who may discuss it:</strong> {item.discuss_if.join(' · ')}</p>
                    <p><strong>Avoid / seek advice:</strong> {item.avoid_or_seek_advice.join(' · ')}</p>
                    <p><strong>Side effects:</strong> {item.side_effects.join(' · ')}</p>
                    {advanced ? (
                      <>
                        <p><strong>Studied dose range (general information, not a prescription):</strong> {item.studied_dose_range}</p>
                        <p><strong>Timing:</strong> {item.timing}</p>
                        <p><strong>Interaction prompts:</strong> {item.interaction_prompts.join(' · ')}</p>
                        <p><strong>Quality:</strong> {item.quality_guidance}</p>
                        <p><strong>Sport note:</strong> {item.sport_note}</p>
                      </>
                    ) : null}
                  </div>
                ) : null}
              </div>
              <div className="button-row">
                <button type="button" className="secondary-button"
                  onClick={() => setExpandedId(expandedId === item.id ? null : item.id)}>
                  {expandedId === item.id ? 'Hide detail' : 'Detail'}
                </button>
                <button type="button" className="secondary-button"
                  onClick={() => startFromLibrary(item)}>
                  <Plus aria-hidden="true" /> Log that I take this
                </button>
              </div>
            </li>
          ))}
        </ul>
      </article>

      <article className="card">
        <div className="card-heading">
          <div>
            <p className="eyebrow">My stack</p>
            <h2>What you already take</h2>
            <p className="muted">
              Logging is for safety checking and adherence, not endorsement.
              Flags prompt a clinician/pharmacist check; they do not
              diagnose interactions.
            </p>
          </div>
          <button type="button" className="primary-button compact"
            onClick={() => setDraft(emptyDraft())}>
            <Plus aria-hidden="true" /> Add product
          </button>
        </div>

        {safety.flags.map((flagItem, index) => (
          <p className={`alert ${flagItem.severity === 'high' ? 'error' : ''}`}
            key={`${flagItem.code}-${index}`} role="alert">
            {flagItem.severity === 'high'
              ? <AlertOctagon aria-hidden="true" />
              : <TriangleAlert aria-hidden="true" />}
            {' '}<strong>{flagItem.title}.</strong> {flagItem.message}
          </p>
        ))}
        {stack.length > 0 && safety.flags.length === 0 ? (
          <p className="alert success">
            <CheckCircle2 aria-hidden="true" /> No duplicate, high-risk or
            caution flags in your current stack. That is not a guarantee of
            safety — keep labels and professional advice in the loop.
          </p>
        ) : null}

        {draft ? (
          <form className="tracking-form" onSubmit={saveDraft}>
            <h3>{draft.id ? 'Edit product' : 'Add product you already take'}</h3>
            {error ? <p className="alert error" role="alert">{error}</p> : null}
            <div className="form-grid">
              <label className="field"><span>Library match (optional)</span>
                <select value={draft.supplement_id}
                  onChange={(e) => {
                    const supp = SUPPLEMENTS.find((s) => s.id === e.target.value);
                    setDraft({ ...draft, supplement_id: e.target.value,
                      name: draft.name || (supp ? supp.name : '') });
                  }}>
                  <option value="">Custom / not in library</option>
                  {SUPPLEMENTS.map((item) => (
                    <option key={item.id} value={item.id}>{item.name}</option>))}
                </select>
              </label>
              <label className="field"><span>Product name (as labelled)</span>
                <input required value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  placeholder="e.g. Coffee, Whey protein, Multivitamin" />
              </label>
              <label className="field"><span>Dose amount</span>
                <input type="number" min="0" step="any" value={draft.dose_amount}
                  onChange={(e) => setDraft({ ...draft, dose_amount: e.target.value })} />
              </label>
              <label className="field"><span>Dose unit</span>
                <select value={draft.dose_unit}
                  onChange={(e) => setDraft({ ...draft, dose_unit: e.target.value })}>
                  {['mg', 'g', 'mcg', 'IU', 'scoop', 'tablet', 'capsule', 'cup']
                    .map((unit) => <option key={unit} value={unit}>{unit}</option>)}
                </select>
              </label>
              <label className="field"><span>Dose description</span>
                <input value={draft.dose_text}
                  onChange={(e) => setDraft({ ...draft, dose_text: e.target.value })}
                  placeholder="e.g. 1 scoop with breakfast" />
              </label>
              <label className="field"><span>Timing</span>
                <input value={draft.timing}
                  onChange={(e) => setDraft({ ...draft, timing: e.target.value })}
                  placeholder="e.g. Morning, pre-workout, evening" />
              </label>
              <label className="field"><span>Frequency</span>
                <input value={draft.frequency}
                  onChange={(e) => setDraft({ ...draft, frequency: e.target.value })}
                  placeholder="e.g. Daily, training days" />
              </label>
              <label className="field"><span>Start date</span>
                <input type="date" value={draft.start_date}
                  onChange={(e) => setDraft({ ...draft, start_date: e.target.value })} />
              </label>
              <label className="field"><span>Perceived effects</span>
                <input value={draft.perceived_effects}
                  onChange={(e) => setDraft({ ...draft, perceived_effects: e.target.value })} />
              </label>
              <label className="field"><span>Side effects</span>
                <input value={draft.side_effects}
                  onChange={(e) => setDraft({ ...draft, side_effects: e.target.value })}
                  placeholder="Be specific — this drives safety flags" />
              </label>
              <label className="field"><span>Notes</span>
                <input value={draft.notes}
                  onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
              </label>
            </div>
            <div className="chip-grid">
              <label className="chip">
                <input type="checkbox" checked={draft.discussed_with_professional}
                  onChange={(e) => setDraft({
                    ...draft, discussed_with_professional: e.target.checked })} />
                Discussed with clinician/pharmacist
              </label>
              <label className="chip">
                <input type="checkbox" checked={draft.active}
                  onChange={(e) => setDraft({ ...draft, active: e.target.checked })} />
                Currently taking
              </label>
            </div>
            <div className="form-actions">
              <button type="submit" className="primary-button compact">Save product</button>
              <button type="button" className="secondary-button"
                onClick={() => setDraft(null)}>Cancel</button>
            </div>
          </form>
        ) : null}

        {stack.length === 0 && !draft ? (
          <p className="muted">
            Nothing logged yet — and that is a perfectly good stack for most
            people. Add only products you already take (coffee counts for
            caffeine checking).
          </p>
        ) : (
          <ul className="history-list">
            {stack.map((entry) => {
              const adherence = adherenceLast7Days(entry);
              const takenToday = (entry.taken_dates || []).includes(today());
              return (
                <li key={entry.id}>
                  <div>
                    <strong>{entry.name}</strong>
                    {entry.active === false
                      ? <span className="step-pill">Stopped</span> : null}
                    <br /><span className="muted">
                      {[entry.dose_text
                        || (entry.dose_amount ? `${entry.dose_amount} ${entry.dose_unit || ''}` : ''),
                        entry.timing, entry.frequency,
                        entry.start_date ? `since ${entry.start_date}` : '',
                        entry.discussed_with_professional
                          ? 'discussed with professional' : 'not discussed yet']
                        .filter(Boolean).join(' · ')}
                    </span>
                    {entry.perceived_effects
                      ? <><br /><span className="muted">Effects: {entry.perceived_effects}</span></>
                      : null}
                    {entry.side_effects
                      ? <><br /><span className="muted">Side effects: {entry.side_effects}</span></>
                      : null}
                    <br /><span className="muted">
                      Adherence last 7 days: {adherence.days_taken}/7 ({adherence.percent}%)
                    </span>
                  </div>
                  <div className="button-row">
                    <button type="button"
                      className={takenToday ? 'primary-button compact' : 'secondary-button'}
                      onClick={() => toggleTakenToday(entry)}
                      aria-pressed={takenToday}>
                      {takenToday ? 'Taken today ✓' : 'Mark taken today'}
                    </button>
                    <button type="button" className="secondary-button"
                      onClick={() => setDraft({
                        ...emptyDraft(), ...entry,
                        dose_amount: entry.dose_amount ?? '',
                      })}>
                      Edit
                    </button>
                    <button type="button" className="icon-button"
                      aria-label={`Delete ${entry.name}`}
                      onClick={() => removeEntry(entry)}>
                      <Trash2 aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </article>

      <article className="card">
        <div className="card-heading">
          <div>
            <p className="eyebrow">Avoid / high-risk</p>
            <h2>Never recommended here</h2>
            <p className="muted">{HIGH_RISK_INTRO}</p>
          </div>
          <AlertOctagon aria-hidden="true" className="heading-icon" />
        </div>
        <ul className="check-list bucket-list">
          {HIGH_RISK.map((item) => (
            <li key={item.id}>
              <strong>{item.name}</strong>
              <br />{item.why_dangerous}
              <br /><span className="muted">{item.legal_sport_note}</span>
              <br /><span className="muted">Instead: {item.safer_alternative}</span>
            </li>
          ))}
        </ul>
      </article>
    </section>
  );
}
