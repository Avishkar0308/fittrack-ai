import { useEffect, useMemo, useState } from 'react';
import { Droplets, Dumbbell, Footprints, Moon, Salad, Scale, Zap } from 'lucide-react';
import { calculateFitnessTargets } from '../lib/calculations.js';
import { IMAGES } from '../lib/images.js';

function todayKey(userId) {
  const d = new Date();
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return `fittrack-today-${userId || 'guest'}-${iso}`;
}

function readState(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) || {};
  } catch {
    return {};
  }
}

const WEEK_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export default function TodayHub({ profile, user, onNavigate }) {
  const key = todayKey(user?.id);
  const [state, setState] = useState(() => readState(key));
  const [ringOn, setRingOn] = useState(false);
  const targets = useMemo(() => calculateFitnessTargets(profile || {}), [profile]);
  const kcal = targets.status !== 'missing_data' ? targets.calorie_target_kcal_per_day : null;
  const protein = targets.status !== 'missing_data' ? targets.protein_g_per_day : null;
  // Ring shows how much of the day's plan is "checked in": water + check-in + steps.
  const water = state.water || 0;
  const steps = state.steps || 0;
  const checkinDone = [state.energy, state.sleep].filter(Boolean).length;
  const progress = Math.min(100, Math.round((water / 8) * 40 + (checkinDone / 2) * 30 + Math.min(steps / 8000, 1) * 30));

  useEffect(() => {
    const t = requestAnimationFrame(() => setRingOn(true));
    return () => cancelAnimationFrame(t);
  }, []);

  function update(patch) {
    setState((current) => {
      const next = { ...current, ...patch };
      try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* private mode */ }
      return next;
    });
  }

  const circumference = 2 * Math.PI * 52;
  const today = new Date();
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - (6 - i));
    return d;
  });
  const doneDays = state.doneDays || [];

  return (
    <article className="card today-hub" aria-labelledby="today-heading">
      <div className="today-hero">
        <img src={IMAGES.thali.src} alt={IMAGES.thali.alt} loading="lazy" />
        <div className="today-hero-text">
          <p className="eyebrow">Today</p>
          <h2 id="today-heading">
            {today.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
          </h2>
          <p>
            {kcal
              ? `${kcal.toLocaleString('en-IN')} kcal · ${protein} g protein — dal, roti, sabzi and your plan do the rest.`
              : 'Finish your assessment and today’s targets land here.'}
          </p>
        </div>
      </div>

      <div className="today-grid">
        <div className="today-ring-wrap">
          <svg className="today-ring" viewBox="0 0 128 128" role="img"
            aria-label={`Today's check-in progress ${progress} percent`}>
            <circle className="ring-track" cx="64" cy="64" r="52" />
            <circle
              className="ring-value" cx="64" cy="64" r="52"
              strokeDasharray={circumference}
              strokeDashoffset={ringOn ? circumference * (1 - progress / 100) : circumference}
            />
          </svg>
          <div className="today-ring-center">
            <strong>{progress}%</strong>
            <span>checked in</span>
          </div>
        </div>

        <div className="today-actions">
          <div className="water-row">
            <span className="today-label"><Droplets aria-hidden="true" /> Water — tap a glass</span>
            <div className="water-glasses" role="group" aria-label="Glasses of water today">
              {Array.from({ length: 8 }, (_, i) => (
                <button
                  key={i}
                  type="button"
                  className={i < water ? 'glass filled' : 'glass'}
                  aria-pressed={i < water}
                  aria-label={`Glass ${i + 1} of 8`}
                  onClick={() => update({ water: water === i + 1 ? i : i + 1 })}
                >
                  <Droplets aria-hidden="true" />
                </button>
              ))}
            </div>
            <small>{water}/8 glasses{water >= 8 ? ' — full quota, nice.' : ''}</small>
          </div>

          <div className="checkin-row">
            <span className="today-label"><Zap aria-hidden="true" /> Energy</span>
            <div className="tap-scale" role="group" aria-label="Energy today, 1 to 5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" aria-pressed={state.energy === n}
                  className={state.energy >= n ? 'tap-dot on' : 'tap-dot'}
                  aria-label={`Energy ${n} of 5`}
                  onClick={() => update({ energy: n })}>{n}</button>
              ))}
            </div>
          </div>
          <div className="checkin-row">
            <span className="today-label"><Moon aria-hidden="true" /> Sleep</span>
            <div className="tap-scale" role="group" aria-label="Sleep last night, 1 to 5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" aria-pressed={state.sleep === n}
                  className={state.sleep >= n ? 'tap-dot on' : 'tap-dot'}
                  aria-label={`Sleep ${n} of 5`}
                  onClick={() => update({ sleep: n })}>{n}</button>
              ))}
            </div>
          </div>
          <div className="checkin-row">
            <span className="today-label"><Footprints aria-hidden="true" /> Steps</span>
            <div className="steps-control">
              <button type="button" aria-label="Remove 1000 steps"
                onClick={() => update({ steps: Math.max(0, steps - 1000) })}>−</button>
              <strong>{steps.toLocaleString('en-IN')}</strong>
              <button type="button" aria-label="Add 1000 steps"
                onClick={() => update({ steps: steps + 1000 })}>+</button>
            </div>
          </div>
          {(state.energy || state.sleep) ? (
            <p className="today-feedback" aria-live="polite">
              {state.energy >= 4 ? 'Energy is high — good day to push the workout a little.'
                : state.sleep && state.sleep <= 2 ? 'Rough sleep. Keep today light, walk after meals, early dinner.'
                : 'Logged. Small check-ins like this make your weekly report smarter.'}
            </p>
          ) : null}
        </div>
      </div>

      <div className="week-dots" role="group" aria-label="This week — tap a day you moved">
        {week.map((d, i) => {
          const iso = d.toISOString().slice(0, 10);
          const done = doneDays.includes(iso);
          return (
            <button
              key={iso}
              type="button"
              className={`week-dot${done ? ' done' : ''}${i === 6 ? ' today' : ''}`}
              aria-pressed={done}
              aria-label={`${d.toLocaleDateString('en-IN', { weekday: 'long' })}${done ? ', moved' : ''}`}
              onClick={() => update({
                doneDays: done ? doneDays.filter((x) => x !== iso) : [...doneDays, iso],
              })}
            >
              <span>{WEEK_LABELS[d.getDay()]}</span>
              <strong>{d.getDate()}</strong>
            </button>
          );
        })}
      </div>

      <div className="quick-actions">
        <button type="button" onClick={() => onNavigate('nutrition')}>
          <Salad aria-hidden="true" /> Log food
        </button>
        <button type="button" onClick={() => onNavigate('workouts')}>
          <Dumbbell aria-hidden="true" /> Start workout
        </button>
        <button type="button" onClick={() => onNavigate('progress')}>
          <Scale aria-hidden="true" /> Weigh in
        </button>
      </div>
    </article>
  );
}
