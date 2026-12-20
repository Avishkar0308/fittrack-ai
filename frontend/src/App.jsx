import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Apple,
  BrainCircuit,
  Calculator,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Dumbbell,
  Flame,
  HeartPulse,
  Home,
  LockKeyhole,
  LogOut,
  Moon,
  Pill,
  Salad,
  Scale,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Target,
  UserRound,
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from './lib/supabase.js';
import { fetchApiHealth, isApiConfigured } from './lib/api.js';
import { calculateFitnessTargets } from './lib/calculations.js';
import { collectLocalExport, deleteAllLocalData } from './lib/privacy.js';
// Phase 9: every panel is lazy so the initial bundle stays small.
const NutritionPanel = lazy(() => import('./components/NutritionPanel.jsx'));
const WorkoutPanel = lazy(() => import('./components/WorkoutPanel.jsx'));
const TrackingPanel = lazy(() => import('./components/TrackingPanel.jsx')); // Recharts loads on demand
const ProgressPanel = lazy(() => import('./components/ProgressPanel.jsx'));
const SupplementPanel = lazy(() => import('./components/SupplementPanel.jsx'));
const AssistantPanel = lazy(() => import('./components/AssistantPanel.jsx'));

const DEMO_USERS_KEY = 'fittrack-demo-users-v1';
const DEMO_SESSION_KEY = 'fittrack-demo-session-v1';
const DEMO_PROFILES_KEY = 'fittrack-demo-profiles-v1';

const emptyProfile = {
  full_name: '',
  date_of_birth: '',
  age_years: '',
  height_cm: '',
  current_weight_kg: '',
  sex: '',
  goal: 'general_fitness',
  activity_level: 'lightly_active',
  experience: 'beginner',
  workout_location: 'both',
  available_days_per_week: '3',
  dietary_preference: 'vegetarian',
  food_allergies: '',
  food_budget_inr_per_day: '',
  equipment: [],
  waist_cm: '',
  chest_cm: '',
  arm_cm: '',
  thigh_cm: '',
  health_considerations: '',
  mobility_considerations: '',
  experience_mode: 'beginner',
  unit_system: 'metric',
  onboarding_completed_at: null,
};

const equipmentOptions = [
  'Dumbbells',
  'Resistance bands',
  'Pull-up bar',
  'Bench',
  'Kettlebell',
  'Yoga mat',
  'Stationary cycle',
  'Full gym access',
];

const upcomingModules = [
  { icon: Sparkles, title: 'Production deployment', phase: 'Phase 10', text: 'GitHub, Vercel, Render and Supabase production setup.' },
];

function readJson(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

async function hashText(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function profileFromRow(row, goal) {
  if (!row) return { ...emptyProfile };
  const next = { ...emptyProfile };
  Object.keys(emptyProfile).forEach((key) => {
    if (row[key] !== undefined && row[key] !== null) next[key] = row[key];
  });
  next.food_allergies = Array.isArray(row.food_allergies)
    ? row.food_allergies.join(', ')
    : row.food_allergies || '';
  next.equipment = Array.isArray(row.equipment) ? row.equipment : [];
  next.goal = goal || row.goal || emptyProfile.goal;
  ['age_years', 'height_cm', 'current_weight_kg', 'available_days_per_week',
    'food_budget_inr_per_day', 'waist_cm', 'chest_cm', 'arm_cm', 'thigh_cm']
    .forEach((key) => {
      if (next[key] !== null && next[key] !== undefined) next[key] = String(next[key]);
    });
  return next;
}

function nullableNumber(value) {
  if (value === '' || value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function profilePayload(profile, userId) {
  return {
    id: userId,
    full_name: profile.full_name.trim(),
    date_of_birth: profile.date_of_birth || null,
    age_years: nullableNumber(profile.age_years),
    height_cm: nullableNumber(profile.height_cm),
    current_weight_kg: nullableNumber(profile.current_weight_kg),
    sex: profile.sex || null,
    activity_level: profile.activity_level,
    experience: profile.experience,
    workout_location: profile.workout_location,
    available_days_per_week: nullableNumber(profile.available_days_per_week),
    dietary_preference: profile.dietary_preference,
    food_allergies: profile.food_allergies
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
    food_budget_inr_per_day: nullableNumber(profile.food_budget_inr_per_day),
    equipment: profile.equipment,
    waist_cm: nullableNumber(profile.waist_cm),
    chest_cm: nullableNumber(profile.chest_cm),
    arm_cm: nullableNumber(profile.arm_cm),
    thigh_cm: nullableNumber(profile.thigh_cm),
    health_considerations: profile.health_considerations.trim() || null,
    mobility_considerations: profile.mobility_considerations.trim() || null,
    experience_mode: profile.experience_mode,
    unit_system: profile.unit_system,
    onboarding_completed_at: new Date().toISOString(),
  };
}

function completeness(profile) {
  if (!profile) return 0;
  const required = [
    profile.full_name,
    profile.date_of_birth || profile.age_years,
    profile.height_cm,
    profile.current_weight_kg,
    profile.goal,
    profile.activity_level,
    profile.experience,
    profile.workout_location,
    profile.available_days_per_week,
    profile.dietary_preference,
  ];
  const optional = [
    profile.sex,
    profile.food_budget_inr_per_day,
    profile.equipment?.length,
    profile.waist_cm,
    profile.chest_cm,
    profile.arm_cm,
    profile.thigh_cm,
    profile.health_considerations,
    profile.mobility_considerations,
  ];
  const requiredScore = required.filter(Boolean).length / required.length;
  const optionalScore = optional.filter(Boolean).length / optional.length;
  return Math.round(requiredScore * 70 + optionalScore * 30);
}

function label(value) {
  if (!value) return 'Not set';
  return String(value).replaceAll('_', ' ').replace(/\b\w/g, (char) => char.toUpperCase());
}

function Field({ id, labelText, hint, children }) {
  return (
    <div className="field">
      <label htmlFor={id}>{labelText}</label>
      {children}
      {hint ? <small>{hint}</small> : null}
    </div>
  );
}

function TextInput({ id, value, onChange, ...props }) {
  return (
    <input
      id={id}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      {...props}
    />
  );
}

function SelectInput({ id, value, onChange, options }) {
  return (
    <select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
      {options.map(([optionValue, optionLabel]) => (
        <option key={optionValue} value={optionValue}>{optionLabel}</option>
      ))}
    </select>
  );
}


function formatNumber(value) {
  return value === null || value === undefined ? '—' : Number(value).toLocaleString('en-IN');
}

function missingFieldLabel(field) {
  return {
    age_years_or_date_of_birth: 'age or date of birth',
    height_cm: 'height',
    current_weight_kg: 'current weight',
    activity_level: 'activity level',
    goal: 'fitness goal',
  }[field] || label(field);
}

function TargetsPanel({ profile, mode, onCompleteAssessment }) {
  const targets = calculateFitnessTargets(profile || {});

  if (targets.status === 'missing_data') {
    return (
      <article className="card targets-card">
        <div className="card-heading">
          <Calculator aria-hidden="true" />
          <div>
            <h2>Your daily targets</h2>
            <p>
              Add {targets.missing_fields.map(missingFieldLabel).join(', ')} to calculate
              BMI, maintenance calories, a goal calorie target and macros. Missing
              values are never guessed.
            </p>
          </div>
        </div>
        {targets.bmi ? (
          <p className="muted">Current BMI estimate: <strong>{targets.bmi}</strong> ({label(targets.bmi_category)}).</p>
        ) : null}
        <button className="primary-button compact" type="button" onClick={onCompleteAssessment}>
          Complete assessment
        </button>
      </article>
    );
  }

  const weekly = targets.estimated_weekly_weight_change_kg;
  const adjustmentText = targets.calorie_adjustment_kcal_per_day === 0
    ? 'set at estimated maintenance'
    : `${Math.abs(targets.calorie_adjustment_kcal_per_day)} kcal/day ${
      targets.calorie_adjustment_kcal_per_day < 0 ? 'below' : 'above'
    } estimated maintenance`;

  return (
    <article className="card targets-card" aria-labelledby="targets-heading">
      <div className="targets-heading">
        <div>
          <p className="eyebrow"><Calculator aria-hidden="true" /> Phase 8 AI assistant</p>
          <h2 id="targets-heading">Your daily targets</h2>
          <p>
            Estimated from your saved assessment. Your calorie target is {adjustmentText}.
            These are starting estimates, not medical measurements.
          </p>
        </div>
        <span className="step-pill">{label(profile?.goal)}</span>
      </div>

      <div className="target-grid">
        <div className="target-stat accent">
          <Flame aria-hidden="true" />
          <span>Calorie target</span>
          <strong>{formatNumber(targets.calorie_target_kcal_per_day)} kcal</strong>
          <small>Maintenance ≈ {formatNumber(targets.maintenance_calories_kcal_per_day)} kcal/day</small>
        </div>
        <div className="target-stat">
          <Scale aria-hidden="true" />
          <span>BMI estimate</span>
          <strong>{targets.bmi}</strong>
          <small>{label(targets.bmi_category)}</small>
        </div>
        <div className="target-stat">
          <Activity aria-hidden="true" />
          <span>BMR estimate</span>
          <strong>{formatNumber(targets.bmr_kcal_per_day)} kcal</strong>
          <small>
            {targets.bmr_range_kcal_per_day[0] === targets.bmr_range_kcal_per_day[1]
              ? 'Mifflin-St Jeor equation'
              : `Range ${formatNumber(targets.bmr_range_kcal_per_day[0])}–${formatNumber(targets.bmr_range_kcal_per_day[1])} kcal`}
          </small>
        </div>
        <div className="target-stat">
          <Target aria-hidden="true" />
          <span>Protein target</span>
          <strong>{targets.protein_g_per_day} g</strong>
          <small>{targets.carbohydrate_g_per_day} g carbs · {targets.fat_g_per_day} g fat</small>
        </div>
      </div>

      {mode === 'beginner' ? (
        <div className="plain-explanation">
          <h3>What this means</h3>
          <p>
            Your body is estimated to maintain weight at about{' '}
            <strong>{formatNumber(targets.maintenance_calories_kcal_per_day)} kcal/day</strong>.
            For your goal, start near{' '}
            <strong>{formatNumber(targets.calorie_target_kcal_per_day)} kcal/day</strong> and aim for{' '}
            <strong>{targets.protein_g_per_day} g protein</strong>. BMI is only a screening
            estimate and does not separate muscle from fat.
          </p>
        </div>
      ) : (
        <>
          <dl className="detail-grid target-details">
            <div><dt>Age used</dt><dd>{targets.inputs.age_years} years</dd></div>
            <div><dt>Height / weight</dt><dd>{targets.inputs.height_cm} cm · {targets.inputs.current_weight_kg} kg</dd></div>
            <div><dt>Activity multiplier</dt><dd>{targets.inputs.activity_multiplier}× ({label(targets.inputs.activity_level)})</dd></div>
            <div><dt>TDEE / maintenance</dt><dd>{formatNumber(targets.tdee_kcal_per_day)} kcal/day</dd></div>
            <div>
              <dt>Maintenance range</dt>
              <dd>{formatNumber(targets.maintenance_range_kcal_per_day[0])}–{formatNumber(targets.maintenance_range_kcal_per_day[1])} kcal/day</dd>
            </div>
            <div><dt>Calorie adjustment</dt><dd>{targets.calorie_adjustment_kcal_per_day > 0 ? '+' : ''}{targets.calorie_adjustment_kcal_per_day} kcal/day</dd></div>
            <div><dt>Protein basis</dt><dd>{targets.protein_g_per_kg_reference_weight} g/kg reference weight</dd></div>
            <div>
              <dt>Estimated weekly change</dt>
              <dd>{weekly.midpoint > 0 ? '+' : ''}{weekly.midpoint} kg ({weekly.range[0]} to {weekly.range[1]} kg)</dd>
            </div>
            <div><dt>Safety floor</dt><dd>{formatNumber(targets.safety.calorie_floor_kcal_per_day)} kcal/day</dd></div>
          </dl>

          <div className="macro-bars" aria-label="Macro calorie percentages">
            {[
              ['Protein', targets.protein_g_per_day, targets.macro_percentages.protein],
              ['Carbohydrate', targets.carbohydrate_g_per_day, targets.macro_percentages.carbohydrate],
              ['Fat', targets.fat_g_per_day, targets.macro_percentages.fat],
            ].map(([name, grams, percent]) => (
              <div className="macro-row" key={name}>
                <span>{name}</span>
                <div className="progress" aria-hidden="true"><span style={{ width: `${percent}%` }} /></div>
                <strong>{grams} g · {percent}%</strong>
              </div>
            ))}
          </div>
          <p className="muted">{targets.bmi_limitations}</p>
          <p className="muted">{weekly.note}</p>
        </>
      )}

      {targets.warnings.length ? (
        <div className="target-warnings" role="note" aria-label="Calculation safety notes">
          <h3>Safety notes</h3>
          <ul>
            {targets.warnings.map((item) => (
              <li key={item.code}><strong>{label(item.severity)}:</strong> {item.message}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </article>
  );
}

export default function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('fittrack-theme') || 'light');
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [view, setView] = useState('dashboard');
  const [authMode, setAuthMode] = useState('login');
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' });
  const [assessment, setAssessment] = useState({ ...emptyProfile });
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [apiStatus, setApiStatus] = useState('');

  const mode = profile?.experience_mode || assessment.experience_mode || 'beginner';
  const score = useMemo(() => completeness(profile), [profile]);
  const needsAssessment = Boolean(user && !profile?.onboarding_completed_at);

  // Phase 10: show backend reachability only when VITE_API_BASE_URL is
  // configured; the app itself works fully without the API.
  useEffect(() => {
    if (!isApiConfigured) return undefined;
    let cancelled = false;
    fetchApiHealth().then((health) => {
      if (!cancelled) {
        setApiStatus(health ? `API v${health.version} online` : 'API unreachable (app still works locally)');
      }
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('fittrack-theme', theme);
  }, [theme]);

  async function loadSupabaseProfile(authUser) {
    if (!authUser) {
      setUser(null);
      setProfile(null);
      setLoading(false);
      return;
    }
    const [{ data: row, error: profileError }, { data: goalRow }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', authUser.id).maybeSingle(),
      supabase
        .from('fitness_goals')
        .select('goal')
        .eq('user_id', authUser.id)
        .eq('is_active', true)
        .maybeSingle(),
    ]);
    if (profileError) setError(profileError.message);
    const loaded = profileFromRow(row, goalRow?.goal);
    if (!loaded.full_name) loaded.full_name = authUser.user_metadata?.full_name || '';
    setUser({ id: authUser.id, email: authUser.email });
    setProfile(loaded);
    setAssessment(loaded);
    setView(loaded.onboarding_completed_at ? 'dashboard' : 'assessment');
    setLoading(false);
  }

  useEffect(() => {
    let subscription;
    async function initialise() {
      if (isSupabaseConfigured) {
        const { data, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) setError(sessionError.message);
        await loadSupabaseProfile(data.session?.user || null);
        const listener = supabase.auth.onAuthStateChange((_event, session) => {
          loadSupabaseProfile(session?.user || null);
        });
        subscription = listener.data.subscription;
      } else {
        const session = readJson(DEMO_SESSION_KEY, null);
        if (session?.id) {
          const profiles = readJson(DEMO_PROFILES_KEY, {});
          const loaded = profiles[session.id]
            ? profileFromRow(profiles[session.id], profiles[session.id].goal)
            : { ...emptyProfile, full_name: session.name || '' };
          setUser(session);
          setProfile(loaded);
          setAssessment(loaded);
          setView(loaded.onboarding_completed_at ? 'dashboard' : 'assessment');
        }
        setLoading(false);
      }
    }
    initialise();
    return () => subscription?.unsubscribe();
    // Initialisation intentionally runs once; auth changes are handled by listener.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function updateAssessment(key, value) {
    setAssessment((current) => ({ ...current, [key]: value }));
  }

  function toggleEquipment(item) {
    setAssessment((current) => ({
      ...current,
      equipment: current.equipment.includes(item)
        ? current.equipment.filter((entry) => entry !== item)
        : [...current.equipment, item],
    }));
  }

  async function handleAuth(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const email = authForm.email.trim().toLowerCase();
      if (isSupabaseConfigured) {
        if (authMode === 'register') {
          const { data, error: signUpError } = await supabase.auth.signUp({
            email,
            password: authForm.password,
            options: {
              data: { full_name: authForm.name.trim() },
              emailRedirectTo: window.location.origin,
            },
          });
          if (signUpError) throw signUpError;
          if (!data.session) {
            setNotice('Account created. Check your email to confirm it, then sign in.');
            setAuthMode('login');
          }
        } else {
          const { error: signInError } = await supabase.auth.signInWithPassword({
            email,
            password: authForm.password,
          });
          if (signInError) throw signInError;
        }
      } else {
        const users = readJson(DEMO_USERS_KEY, []);
        const passwordHash = await hashText(authForm.password);
        if (authMode === 'register') {
          if (users.some((entry) => entry.email === email)) {
            throw new Error('A local demo account with this email already exists.');
          }
          const demoUser = {
            id: crypto.randomUUID(),
            name: authForm.name.trim(),
            email,
            passwordHash,
          };
          writeJson(DEMO_USERS_KEY, [...users, demoUser]);
          const session = { id: demoUser.id, name: demoUser.name, email };
          writeJson(DEMO_SESSION_KEY, session);
          const loaded = { ...emptyProfile, full_name: demoUser.name };
          setUser(session);
          setProfile(loaded);
          setAssessment(loaded);
          setView('assessment');
        } else {
          const demoUser = users.find(
            (entry) => entry.email === email && entry.passwordHash === passwordHash,
          );
          if (!demoUser) throw new Error('Invalid demo email or password.');
          const session = { id: demoUser.id, name: demoUser.name, email };
          writeJson(DEMO_SESSION_KEY, session);
          const profiles = readJson(DEMO_PROFILES_KEY, {});
          const loaded = profiles[demoUser.id]
            ? profileFromRow(profiles[demoUser.id], profiles[demoUser.id].goal)
            : { ...emptyProfile, full_name: demoUser.name };
          setUser(session);
          setProfile(loaded);
          setAssessment(loaded);
          setView(loaded.onboarding_completed_at ? 'dashboard' : 'assessment');
        }
      }
    } catch (authError) {
      setError(authError.message || 'Authentication failed.');
    } finally {
      setSaving(false);
    }
  }

  async function signOut() {
    setError('');
    if (isSupabaseConfigured) {
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) setError(signOutError.message);
    } else {
      localStorage.removeItem(DEMO_SESSION_KEY);
      setUser(null);
      setProfile(null);
      setView('dashboard');
    }
  }

  function exportLocalData() {
    const payload = collectLocalExport(localStorage);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'fittrack-local-data-export.json';
    link.click();
    URL.revokeObjectURL(url);
    setNotice('Your local FitTrack data export has downloaded.');
  }

  async function deleteLocalData() {
    const confirmed = window.confirm(
      'Delete all FitTrack data stored in this browser? This includes demo '
      + 'accounts, profiles, logs and plans on this device and cannot be undone. '
      + 'Supabase server-side data is not deleted by this action.',
    );
    if (!confirmed) return;
    if (isSupabaseConfigured) await supabase.auth.signOut();
    deleteAllLocalData(localStorage);
    setUser(null);
    setProfile(null);
    setView('dashboard');
    setNotice('All FitTrack data on this device has been deleted.');
  }

  function validateAssessment() {
    if (!assessment.full_name.trim()) return 'Please enter your name.';
    if (!assessment.date_of_birth && !assessment.age_years) {
      return 'Please enter your date of birth or age.';
    }
    const height = Number(assessment.height_cm);
    const weight = Number(assessment.current_weight_kg);
    if (!height || height < 90 || height > 260) return 'Height must be between 90 and 260 cm.';
    if (!weight || weight < 25 || weight > 450) return 'Weight must be between 25 and 450 kg.';
    const days = Number(assessment.available_days_per_week);
    if (!days || days < 1 || days > 7) return 'Workout days must be between 1 and 7.';
    return '';
  }

  async function saveAssessment(event) {
    event.preventDefault();
    const validationError = validateAssessment();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const payload = profilePayload(assessment, user.id);
      if (isSupabaseConfigured) {
        const { error: profileError } = await supabase
          .from('profiles')
          .upsert(payload, { onConflict: 'id' });
        if (profileError) throw profileError;

        const { error: deactivateError } = await supabase
          .from('fitness_goals')
          .update({ is_active: false })
          .eq('user_id', user.id)
          .eq('is_active', true);
        if (deactivateError) throw deactivateError;

        const { error: goalError } = await supabase.from('fitness_goals').insert({
          user_id: user.id,
          goal: assessment.goal,
          is_active: true,
        });
        if (goalError) throw goalError;
      } else {
        const profiles = readJson(DEMO_PROFILES_KEY, {});
        profiles[user.id] = { ...payload, goal: assessment.goal };
        writeJson(DEMO_PROFILES_KEY, profiles);
      }
      const saved = profileFromRow(payload, assessment.goal);
      setProfile(saved);
      setAssessment(saved);
      setNotice('Your fitness profile has been saved.');
      setView('dashboard');
    } catch (saveError) {
      setError(saveError.message || 'Could not save your profile.');
    } finally {
      setSaving(false);
    }
  }

  async function changeMode(nextMode) {
    const nextAssessment = { ...assessment, experience_mode: nextMode };
    setAssessment(nextAssessment);
    if (!user || !profile?.onboarding_completed_at) return;
    const nextProfile = { ...profile, experience_mode: nextMode };
    setProfile(nextProfile);
    if (isSupabaseConfigured) {
      const { error: modeError } = await supabase
        .from('profiles')
        .update({ experience_mode: nextMode })
        .eq('id', user.id);
      if (modeError) setError(modeError.message);
    } else {
      const profiles = readJson(DEMO_PROFILES_KEY, {});
      if (profiles[user.id]) {
        profiles[user.id].experience_mode = nextMode;
        writeJson(DEMO_PROFILES_KEY, profiles);
      }
    }
  }

  if (loading) {
    return (
      <main className="loading-screen" aria-busy="true">
        <Activity aria-hidden="true" />
        <p>Loading FitTrack AI…</p>
      </main>
    );
  }

  return (
    <div className={`app mode-${mode}`}>
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <header className="topbar">
        <button className="brand" type="button" onClick={() => user && setView('dashboard')}>
          <span className="brand-mark"><Activity aria-hidden="true" /></span>
          <span>FitTrack <strong>AI</strong></span>
        </button>
        <div className="topbar-actions">
          <div className="segmented" aria-label="Experience mode">
            <button
              type="button"
              className={mode === 'beginner' ? 'active' : ''}
              onClick={() => changeMode('beginner')}
              aria-pressed={mode === 'beginner'}
            >
              Beginner
            </button>
            <button
              type="button"
              className={mode === 'advanced' ? 'active' : ''}
              onClick={() => changeMode('advanced')}
              aria-pressed={mode === 'advanced'}
            >
              Advanced
            </button>
          </div>
          <button
            className="icon-button"
            type="button"
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
          >
            {theme === 'light' ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
          </button>
          {user ? (
            <button className="icon-button" type="button" onClick={signOut} aria-label="Sign out">
              <LogOut aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </header>

      <div className={`mode-banner ${isSupabaseConfigured ? 'connected' : 'demo'}`} role="status">
        <ShieldCheck aria-hidden="true" />
        {isSupabaseConfigured
          ? 'Supabase mode: authentication and profile data use your configured project with Row Level Security.'
          : 'Local demo mode: Supabase is not configured, so accounts and profiles stay only in this browser.'}
      </div>

      <main id="main-content" className="page">
        {error ? <div className="alert error" role="alert">{error}</div> : null}
        {notice ? <div className="alert success" role="status">{notice}</div> : null}

        {!user ? (
          <section className="auth-layout">
            <div className="hero-copy">
              <p className="eyebrow"><Sparkles aria-hidden="true" /> Phase 8 AI assistant</p>
              <h1>Your fitness plan should start with <span>you</span>.</h1>
              <p>
                Create your profile, complete a guided fitness assessment, and get safe calorie and macro targets with a personalised Indian meal plan, food log and grocery list.
              </p>
              <ul className="check-list">
                <li><CheckCircle2 aria-hidden="true" /> Indian food and budget-aware planning foundation</li>
                <li><CheckCircle2 aria-hidden="true" /> Gym, home and older-adult-friendly pathways</li>
                <li><CheckCircle2 aria-hidden="true" /> Private by design with Supabase Row Level Security</li>
              </ul>
            </div>

            <form className="card auth-card" onSubmit={handleAuth}>
              <div className="card-heading">
                <LockKeyhole aria-hidden="true" />
                <div>
                  <h2>{authMode === 'register' ? 'Create account' : 'Welcome back'}</h2>
                  <p>{authMode === 'register' ? 'Start with your fitness assessment.' : 'Sign in to continue.'}</p>
                </div>
              </div>
              {authMode === 'register' ? (
                <Field id="auth-name" labelText="Full name">
                  <TextInput
                    id="auth-name"
                    autoComplete="name"
                    required
                    value={authForm.name}
                    onChange={(value) => setAuthForm({ ...authForm, name: value })}
                  />
                </Field>
              ) : null}
              <Field id="auth-email" labelText="Email">
                <TextInput
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={authForm.email}
                  onChange={(value) => setAuthForm({ ...authForm, email: value })}
                />
              </Field>
              <Field id="auth-password" labelText="Password" hint="Use at least 8 characters.">
                <TextInput
                  id="auth-password"
                  type="password"
                  autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                  minLength="8"
                  required
                  value={authForm.password}
                  onChange={(value) => setAuthForm({ ...authForm, password: value })}
                />
              </Field>
              <button className="primary-button" type="submit" disabled={saving}>
                {saving ? 'Please wait…' : authMode === 'register' ? 'Create account' : 'Sign in'}
              </button>
              <button
                className="text-button"
                type="button"
                onClick={() => setAuthMode(authMode === 'register' ? 'login' : 'register')}
              >
                {authMode === 'register' ? 'Already have an account? Sign in' : 'New here? Create an account'}
              </button>
            </form>
          </section>
        ) : (
          <>
            <nav className="app-nav" aria-label="FitTrack sections">
              <button type="button" className={view === 'dashboard' ? 'active' : ''} aria-current={view === 'dashboard' ? 'page' : undefined} onClick={() => setView('dashboard')}>
                <Home aria-hidden="true" /> Dashboard
              </button>
              <button type="button" className={view === 'nutrition' ? 'active' : ''} aria-current={view === 'nutrition' ? 'page' : undefined} onClick={() => setView('nutrition')}>
                <Salad aria-hidden="true" /> Nutrition
              </button>
              <button type="button" className={view === 'workouts' ? 'active' : ''} aria-current={view === 'workouts' ? 'page' : undefined} onClick={() => setView('workouts')}>
                <Dumbbell aria-hidden="true" /> Workouts
              </button>
              <button type="button" className={view === 'tracking' ? 'active' : ''} aria-current={view === 'tracking' ? 'page' : undefined} onClick={() => setView('tracking')}>
                <ClipboardList aria-hidden="true" /> Tracking
              </button>
              <button type="button" className={view === 'progress' ? 'active' : ''} aria-current={view === 'progress' ? 'page' : undefined} onClick={() => setView('progress')}>
                <HeartPulse aria-hidden="true" /> Progress
              </button>
              <button type="button" className={view === 'supplements' ? 'active' : ''} aria-current={view === 'supplements' ? 'page' : undefined} onClick={() => setView('supplements')}>
                <Pill aria-hidden="true" /> Supplements
              </button>
              <button type="button" className={view === 'assistant' ? 'active' : ''} aria-current={view === 'assistant' ? 'page' : undefined} onClick={() => setView('assistant')}>
                <BrainCircuit aria-hidden="true" /> Assistant
              </button>
              <button type="button" className={view === 'assessment' ? 'active' : ''} aria-current={view === 'assessment' ? 'page' : undefined} onClick={() => { setAssessment(profile || emptyProfile); setStep(0); setView('assessment'); }}>
                <ClipboardList aria-hidden="true" /> Assessment
              </button>
              <button type="button" className={view === 'profile' ? 'active' : ''} aria-current={view === 'profile' ? 'page' : undefined} onClick={() => { setAssessment(profile || emptyProfile); setView('profile'); }}>
                <UserRound aria-hidden="true" /> Profile
              </button>
            </nav>

            {view === 'dashboard' ? (
              <section>
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">Dashboard</p>
                    <h1>{profile?.full_name ? `Hello, ${profile.full_name.split(' ')[0]}` : 'Your fitness foundation'}</h1>
                    <p>
                      {needsAssessment
                        ? 'Complete your assessment so later phases can personalise safely.'
                        : 'Your profile now powers calorie/macro targets, a personalised Indian meal plan, a weekly workout routine, PR tracking, body progress, food-first supplement guidance and a data-grounded AI assistant.'}
                    </p>
                  </div>
                  <button className="primary-button compact" type="button" onClick={() => { setAssessment(profile || emptyProfile); setStep(0); setView('assessment'); }}>
                    {needsAssessment ? 'Start assessment' : 'Review assessment'}
                  </button>
                </div>

                <div className="summary-grid">
                  <article className="card summary-card accent">
                    <Target aria-hidden="true" />
                    <span>Primary goal</span>
                    <strong>{label(profile?.goal)}</strong>
                    <small>{label(profile?.experience)} · {profile?.available_days_per_week || '—'} days/week</small>
                  </article>
                  <article className="card summary-card">
                    <UserRound aria-hidden="true" />
                    <span>Profile completeness</span>
                    <strong>{score}%</strong>
                    <div className="progress" aria-label={`Profile ${score}% complete`}>
                      <span style={{ width: `${score}%` }} />
                    </div>
                  </article>
                  <article className="card summary-card">
                    <Apple aria-hidden="true" />
                    <span>Nutrition preference</span>
                    <strong>{label(profile?.dietary_preference)}</strong>
                    <small>{profile?.food_budget_inr_per_day ? `₹${profile.food_budget_inr_per_day}/day budget` : 'Budget not set'}</small>
                  </article>
                  <article className="card summary-card">
                    <CalendarDays aria-hidden="true" />
                    <span>Training setup</span>
                    <strong>{label(profile?.workout_location)}</strong>
                    <small>{profile?.equipment?.length ? profile.equipment.join(', ') : 'Bodyweight assumed until equipment is added'}</small>
                  </article>
                </div>

                <TargetsPanel
                  profile={profile}
                  mode={mode}
                  onCompleteAssessment={() => { setAssessment(profile || emptyProfile); setStep(0); setView('assessment'); }}
                />

                <article className="card guidance-card">
                  <h2>Your Indian meal plan is ready</h2>
                  <p>Generate breakfast, lunch, snacks and dinner from your targets, diet, allergies and budget — then swap foods, log meals and build a grocery list.</p>
                  <button className="primary-button compact" type="button" onClick={() => setView('nutrition')}>
                    Open nutrition
                  </button>
                </article>

                <article className="card guidance-card">
                  <h2>Track workouts and personal records</h2>
                  <p>Log sets, reps and load from your plan or a custom session — PRs, streaks, weekly volume and next-session suggestions update from your real history.</p>
                  <button className="primary-button compact" type="button" onClick={() => setView('tracking')}>
                    Open tracking
                  </button>
                </article>

                <article className="card guidance-card">
                  <h2>See progress beyond the scale</h2>
                  <p>Log weekly weigh-ins and measurements, then compare rolling averages, waist trend, strength and nutrition — not single weigh-ins.</p>
                  <button className="primary-button compact" type="button" onClick={() => setView('progress')}>
                    Open progress
                  </button>
                </article>

                <article className="card guidance-card">
                  <h2>Supplements: food first, evidence always</h2>
                  <p>Evidence levels, Indian food alternatives, personalised food-first guidance and a safety-checked log of what you already take — never automatic prescribing.</p>
                  <button className="primary-button compact" type="button" onClick={() => setView('supplements')}>
                    Open supplements
                  </button>
                </article>

                <article className="card guidance-card">
                  <h2>Your weekly AI report is ready</h2>
                  <p>Wins, watch-outs and three prioritised actions from your logged food, training, measurements and recovery — with missing data called out, never guessed.</p>
                  <button className="primary-button compact" type="button" onClick={() => setView('assistant')}>
                    Open assistant
                  </button>
                </article>

                <article className="card guidance-card">
                  <h2>Your weekly workout plan is ready</h2>
                  <p>Generate a routine matched to your goal, experience, schedule and equipment — with warm-ups, swaps, safety guidance and an exercise library.</p>
                  <button className="primary-button compact" type="button" onClick={() => setView('workouts')}>
                    Open workouts
                  </button>
                </article>

                {mode === 'beginner' ? (
                  <article className="card guidance-card">
                    <h2>Your next simple step</h2>
                    <p>
                      {needsAssessment
                        ? 'Answer the guided questions. Optional health and measurement questions can be skipped.'
                        : 'Keep your profile current when your goal, schedule, equipment or dietary needs change.'}
                    </p>
                    <button className="secondary-button" type="button" onClick={() => setView(needsAssessment ? 'assessment' : 'profile')}>
                      {needsAssessment ? 'Continue setup' : 'Edit profile'}
                    </button>
                  </article>
                ) : (
                  <article className="card">
                    <h2>Assessment detail</h2>
                    <dl className="detail-grid">
                      <div><dt>Height</dt><dd>{profile?.height_cm || '—'} cm</dd></div>
                      <div><dt>Weight</dt><dd>{profile?.current_weight_kg || '—'} kg</dd></div>
                      <div><dt>Activity</dt><dd>{label(profile?.activity_level)}</dd></div>
                      <div><dt>Allergies</dt><dd>{profile?.food_allergies || 'None recorded'}</dd></div>
                      <div><dt>Waist</dt><dd>{profile?.waist_cm || '—'} cm</dd></div>
                      <div><dt>Units</dt><dd>{label(profile?.unit_system)}</dd></div>
                    </dl>
                    <p className="muted">Charts will arrive when tracked progress data exists; calculation targets are shown above.</p>
                  </article>
                )}

                <div className="section-heading smaller">
                  <div>
                    <p className="eyebrow">Roadmap</p>
                    <h2>Coming next</h2>
                  </div>
                </div>
                <div className="module-grid">
                  {upcomingModules.map(({ icon: Icon, title, phase, text }) => (
                    <article className="card module-card" key={title}>
                      <div className="module-top"><Icon aria-hidden="true" /><span>{phase}</span></div>
                      <h3>{title}</h3>
                      <p>{text}</p>
                      <small>Planned — not active yet</small>
                    </article>
                  ))}
                </div>
              </section>
            ) : null}

            {view === 'nutrition' ? (
              <Suspense fallback={<p className="muted">Loading nutrition…</p>}>
              <NutritionPanel
                profile={profile}
                mode={mode}
                user={user}
                onCompleteAssessment={() => { setAssessment(profile || emptyProfile); setStep(0); setView('assessment'); }}
              />
              </Suspense>
            ) : null}

            {view === 'workouts' ? (
              <Suspense fallback={<p className="muted">Loading workouts…</p>}>
              <WorkoutPanel
                profile={profile}
                mode={mode}
                user={user}
                onCompleteAssessment={() => { setAssessment(profile || emptyProfile); setStep(0); setView('assessment'); }}
              />
              </Suspense>
            ) : null}

            {view === 'tracking' ? (
              <Suspense fallback={<p className="muted">Loading tracking…</p>}>
              <TrackingPanel
                profile={profile}
                mode={mode}
                user={user}
                onOpenWorkouts={() => setView('workouts')}
              />
              </Suspense>
            ) : null}

            {view === 'progress' ? (
              <Suspense fallback={<p className="muted">Loading progress…</p>}>
              <ProgressPanel
                profile={profile}
                mode={mode}
                user={user}
                onCompleteAssessment={() => { setAssessment(profile || emptyProfile); setStep(0); setView('assessment'); }}
              />
              </Suspense>
            ) : null}

            {view === 'supplements' ? (
              <Suspense fallback={<p className="muted">Loading supplements…</p>}>
              <SupplementPanel
                profile={profile}
                mode={mode}
                user={user}
                onCompleteAssessment={() => { setAssessment(profile || emptyProfile); setStep(0); setView('assessment'); }}
              />
              </Suspense>
            ) : null}

            {view === 'assistant' ? (
              <Suspense fallback={<p className="muted">Loading assistant…</p>}>
              <AssistantPanel
                profile={profile}
                mode={mode}
                user={user}
                onNavigate={setView}
              />
              </Suspense>
            ) : null}

            {view === 'assessment' ? (
              <section className="form-shell">
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">Personal fitness assessment</p>
                    <h1>Tell FitTrack about you</h1>
                    <p>Required fields personalise later phases. Optional fields can be skipped.</p>
                  </div>
                  <span className="step-pill">Step {step + 1} of 4</span>
                </div>
                <div className="progress large" aria-label={`Assessment step ${step + 1} of 4`}>
                  <span style={{ width: `${((step + 1) / 4) * 100}%` }} />
                </div>

                <form className="card assessment-card" onSubmit={saveAssessment}>
                  {step === 0 ? (
                    <fieldset>
                      <legend>About you</legend>
                      <div className="form-grid">
                        <Field id="full-name" labelText="Full name *">
                          <TextInput id="full-name" required autoComplete="name" value={assessment.full_name} onChange={(v) => updateAssessment('full_name', v)} />
                        </Field>
                        <Field id="dob" labelText="Date of birth" hint="Or enter age instead.">
                          <TextInput id="dob" type="date" value={assessment.date_of_birth || ''} onChange={(v) => updateAssessment('date_of_birth', v)} />
                        </Field>
                        <Field id="age" labelText="Age (years)">
                          <TextInput id="age" type="number" min="13" max="110" value={assessment.age_years} onChange={(v) => updateAssessment('age_years', v)} />
                        </Field>
                        <Field id="sex" labelText="Sex for metabolic estimates (optional)">
                          <SelectInput id="sex" value={assessment.sex} onChange={(v) => updateAssessment('sex', v)} options={[
                            ['', 'Prefer not to provide'], ['female', 'Female'], ['male', 'Male'],
                            ['intersex', 'Intersex'], ['prefer_not_to_say', 'Prefer not to say'],
                          ]} />
                        </Field>
                        <Field id="height" labelText="Height (cm) *">
                          <TextInput id="height" type="number" min="90" max="260" step="0.1" required value={assessment.height_cm} onChange={(v) => updateAssessment('height_cm', v)} />
                        </Field>
                        <Field id="weight" labelText="Current weight (kg) *">
                          <TextInput id="weight" type="number" min="25" max="450" step="0.1" required value={assessment.current_weight_kg} onChange={(v) => updateAssessment('current_weight_kg', v)} />
                        </Field>
                      </div>
                    </fieldset>
                  ) : null}

                  {step === 1 ? (
                    <fieldset>
                      <legend>Goal and routine</legend>
                      <div className="form-grid">
                        <Field id="goal" labelText="Fitness goal *">
                          <SelectInput id="goal" value={assessment.goal} onChange={(v) => updateAssessment('goal', v)} options={[
                            ['lose_fat', 'Lose fat'], ['gain_muscle', 'Gain muscle'],
                            ['maintain', 'Maintain weight'], ['general_fitness', 'General fitness'],
                          ]} />
                        </Field>
                        <Field id="activity" labelText="Daily activity level *">
                          <SelectInput id="activity" value={assessment.activity_level} onChange={(v) => updateAssessment('activity_level', v)} options={[
                            ['sedentary', 'Sedentary'], ['lightly_active', 'Lightly active'],
                            ['moderately_active', 'Moderately active'], ['very_active', 'Very active'],
                            ['athlete', 'Athlete / physical job'],
                          ]} />
                        </Field>
                        <Field id="experience" labelText="Fitness experience *">
                          <SelectInput id="experience" value={assessment.experience} onChange={(v) => updateAssessment('experience', v)} options={[
                            ['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced'],
                          ]} />
                        </Field>
                        <Field id="location" labelText="Workout location *">
                          <SelectInput id="location" value={assessment.workout_location} onChange={(v) => updateAssessment('workout_location', v)} options={[
                            ['gym', 'Gym'], ['home', 'Home'], ['both', 'Both'],
                          ]} />
                        </Field>
                        <Field id="days" labelText="Available workout days per week *">
                          <TextInput id="days" type="number" min="1" max="7" required value={assessment.available_days_per_week} onChange={(v) => updateAssessment('available_days_per_week', v)} />
                        </Field>
                        <Field id="mode" labelText="Experience mode">
                          <SelectInput id="mode" value={assessment.experience_mode} onChange={(v) => updateAssessment('experience_mode', v)} options={[
                            ['beginner', 'Beginner — simpler guidance'], ['advanced', 'Advanced — more detail'],
                          ]} />
                        </Field>
                      </div>
                      <div className="field">
                        <span className="field-label">Available equipment (optional)</span>
                        <div className="chip-grid">
                          {equipmentOptions.map((item) => (
                            <label className="chip" key={item}>
                              <input
                                type="checkbox"
                                checked={assessment.equipment.includes(item)}
                                onChange={() => toggleEquipment(item)}
                              />
                              {item}
                            </label>
                          ))}
                        </div>
                      </div>
                    </fieldset>
                  ) : null}

                  {step === 2 ? (
                    <fieldset>
                      <legend>Food preferences</legend>
                      <div className="form-grid">
                        <Field id="diet" labelText="Dietary preference *">
                          <SelectInput id="diet" value={assessment.dietary_preference} onChange={(v) => updateAssessment('dietary_preference', v)} options={[
                            ['vegetarian', 'Vegetarian'], ['eggetarian', 'Eggetarian'],
                            ['non_vegetarian', 'Non-vegetarian'], ['vegan', 'Vegan'],
                          ]} />
                        </Field>
                        <Field id="budget" labelText="Food budget (₹ per day, optional)">
                          <TextInput id="budget" type="number" min="0" max="100000" value={assessment.food_budget_inr_per_day} onChange={(v) => updateAssessment('food_budget_inr_per_day', v)} />
                        </Field>
                        <Field id="allergies" labelText="Food allergies (optional)" hint="Separate multiple allergies with commas.">
                          <TextInput id="allergies" placeholder="Peanut, shellfish" value={assessment.food_allergies} onChange={(v) => updateAssessment('food_allergies', v)} />
                        </Field>
                        <Field id="units" labelText="Preferred units">
                          <SelectInput id="units" value={assessment.unit_system} onChange={(v) => updateAssessment('unit_system', v)} options={[
                            ['metric', 'Metric (kg, cm)'], ['imperial', 'Imperial (lb, in)'],
                          ]} />
                        </Field>
                      </div>
                      <p className="muted">These preferences personalise the Phase 3 Indian meal planner, substitutions and grocery list.</p>
                    </fieldset>
                  ) : null}

                  {step === 3 ? (
                    <fieldset>
                      <legend>Optional measurements and considerations</legend>
                      <p className="muted">Skip anything you do not know or do not wish to share.</p>
                      <div className="form-grid">
                        {[
                          ['waist_cm', 'Waist (cm)'],
                          ['chest_cm', 'Chest (cm)'],
                          ['arm_cm', 'Arm (cm)'],
                          ['thigh_cm', 'Thigh (cm)'],
                        ].map(([key, text]) => (
                          <Field id={key} labelText={text} key={key}>
                            <TextInput id={key} type="number" min="0" step="0.1" value={assessment[key]} onChange={(v) => updateAssessment(key, v)} />
                          </Field>
                        ))}
                        <Field id="health" labelText="Health considerations (optional)" hint="This is not a medical diagnosis or clearance.">
                          <textarea id="health" rows="4" value={assessment.health_considerations} onChange={(e) => updateAssessment('health_considerations', e.target.value)} />
                        </Field>
                        <Field id="mobility" labelText="Mobility considerations (optional)">
                          <textarea id="mobility" rows="4" value={assessment.mobility_considerations} onChange={(e) => updateAssessment('mobility_considerations', e.target.value)} />
                        </Field>
                      </div>
                    </fieldset>
                  ) : null}

                  <div className="form-actions">
                    <button className="secondary-button" type="button" disabled={step === 0} onClick={() => setStep(step - 1)}>
                      <ChevronLeft aria-hidden="true" /> Back
                    </button>
                    {step < 3 ? (
                      <button className="primary-button compact" type="button" onClick={() => setStep(step + 1)}>
                        Continue <ChevronRight aria-hidden="true" />
                      </button>
                    ) : (
                      <button className="primary-button compact" type="submit" disabled={saving}>
                        {saving ? 'Saving…' : 'Save assessment'}
                      </button>
                    )}
                  </div>
                </form>
              </section>
            ) : null}

            {view === 'profile' ? (
              <section className="form-shell">
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">Account settings</p>
                    <h1>Your profile</h1>
                    <p>Signed in as {user.email}. Update the information used for personalisation.</p>
                  </div>
                  <Settings aria-hidden="true" className="heading-icon" />
                </div>
                <form className="card assessment-card" onSubmit={saveAssessment}>
                  <div className="form-grid">
                    <Field id="profile-name" labelText="Full name *">
                      <TextInput id="profile-name" required value={assessment.full_name} onChange={(v) => updateAssessment('full_name', v)} />
                    </Field>
                    <Field id="profile-age" labelText="Age (years)">
                      <TextInput id="profile-age" type="number" min="13" max="110" value={assessment.age_years} onChange={(v) => updateAssessment('age_years', v)} />
                    </Field>
                    <Field id="profile-height" labelText="Height (cm) *">
                      <TextInput id="profile-height" type="number" min="90" max="260" step="0.1" required value={assessment.height_cm} onChange={(v) => updateAssessment('height_cm', v)} />
                    </Field>
                    <Field id="profile-weight" labelText="Current weight (kg) *">
                      <TextInput id="profile-weight" type="number" min="25" max="450" step="0.1" required value={assessment.current_weight_kg} onChange={(v) => updateAssessment('current_weight_kg', v)} />
                    </Field>
                    <Field id="profile-goal" labelText="Fitness goal *">
                      <SelectInput id="profile-goal" value={assessment.goal} onChange={(v) => updateAssessment('goal', v)} options={[
                        ['lose_fat', 'Lose fat'], ['gain_muscle', 'Gain muscle'],
                        ['maintain', 'Maintain weight'], ['general_fitness', 'General fitness'],
                      ]} />
                    </Field>
                    <Field id="profile-diet" labelText="Dietary preference *">
                      <SelectInput id="profile-diet" value={assessment.dietary_preference} onChange={(v) => updateAssessment('dietary_preference', v)} options={[
                        ['vegetarian', 'Vegetarian'], ['eggetarian', 'Eggetarian'],
                        ['non_vegetarian', 'Non-vegetarian'], ['vegan', 'Vegan'],
                      ]} />
                    </Field>
                    <Field id="profile-days" labelText="Workout days per week *">
                      <TextInput id="profile-days" type="number" min="1" max="7" required value={assessment.available_days_per_week} onChange={(v) => updateAssessment('available_days_per_week', v)} />
                    </Field>
                    <Field id="profile-location" labelText="Workout location *">
                      <SelectInput id="profile-location" value={assessment.workout_location} onChange={(v) => updateAssessment('workout_location', v)} options={[
                        ['gym', 'Gym'], ['home', 'Home'], ['both', 'Both'],
                      ]} />
                    </Field>
                  </div>
                  <p className="muted">Use the Assessment tab to edit allergies, equipment, measurements and health or mobility considerations.</p>
                  <div className="form-actions end">
                    <button className="primary-button compact" type="submit" disabled={saving}>
                      {saving ? 'Saving…' : 'Save profile'}
                    </button>
                  </div>
                </form>
                <TargetsPanel
                  profile={profile}
                  mode={mode}
                  onCompleteAssessment={() => { setAssessment(profile || emptyProfile); setStep(0); setView('assessment'); }}
                />
                <article className="card" aria-labelledby="privacy-heading">
                  <h2 id="privacy-heading">Your data on this device</h2>
                  <p className="muted">
                    Export downloads the FitTrack data stored in this browser as JSON
                    (demo password hashes are never included). Deleting removes all
                    FitTrack data from this browser, including demo accounts, and signs
                    you out here. It does not delete a Supabase account or server-side
                    rows — see the privacy documentation in the repository.
                  </p>
                  <div className="form-actions">
                    <button className="secondary-button" type="button" onClick={exportLocalData}>
                      Export my local data
                    </button>
                    <button className="danger-button" type="button" onClick={deleteLocalData}>
                      Delete my local data
                    </button>
                  </div>
                </article>
              </section>
            ) : null}
          </>
        )}
      </main>

      <footer>
        <span>FitTrack AI · v1.0.0{apiStatus ? ` · ${apiStatus}` : ''}</span>
        <span>Health information is educational and does not replace medical advice.</span>
      </footer>
    </div>
  );
}
