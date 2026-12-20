import { useMemo, useState } from 'react';
import {
  BrainCircuit, ClipboardCopy, Download, Send, ShieldCheck, Trash2,
  TriangleAlert,
} from 'lucide-react';
import { calculateFitnessTargets } from '../lib/calculations.js';
import {
  ASSISTANT_SOURCE_NOTE, SUGGESTED_QUESTIONS, buildInsights,
  clearConversation, loadConversation, localChat, saveConversation,
  weeklyReport,
} from '../lib/assistant.js';
import { loadSessions } from '../lib/tracking.js';
import { loadEntries } from '../lib/progress.js';
import { loadStack } from '../lib/supplements.js';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';

const readJson = (key, fallback) => {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
  catch { return fallback; }
};

function ageFromProfile(profile) {
  if (profile?.age_years) return Number(profile.age_years);
  if (!profile?.date_of_birth) return null;
  const dob = new Date(profile.date_of_birth);
  if (Number.isNaN(dob.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  if (now.getMonth() < dob.getMonth()
      || (now.getMonth() === dob.getMonth() && now.getDate() < dob.getDate())) age -= 1;
  return age;
}

// Assemble only the user's own logged data from this device. Missing
// sources stay empty arrays/null and are reported as missing, never zero.
export function gatherAssistantContext(profile, user) {
  const userId = user?.id || 'demo';
  const targets = calculateFitnessTargets(profile || {});
  const allergies = Array.isArray(profile?.food_allergies)
    ? profile.food_allergies
    : String(profile?.food_allergies || '').split(',').map((i) => i.trim()).filter(Boolean);
  return {
    profile: {
      goal: profile?.goal || null,
      dietary_preference: profile?.dietary_preference || null,
      food_allergies: allergies,
      food_budget_inr_per_day: profile?.food_budget_inr_per_day
        ? Number(profile.food_budget_inr_per_day) : null,
      available_days_per_week: profile?.available_days_per_week
        ? Number(profile.available_days_per_week) : null,
      workout_location: profile?.workout_location || null,
      equipment: Array.isArray(profile?.equipment) ? profile.equipment : [],
      experience: profile?.experience || null,
      age_years: ageFromProfile(profile),
      height_cm: profile?.height_cm ? Number(profile.height_cm) : null,
      current_weight_kg: profile?.current_weight_kg
        ? Number(profile.current_weight_kg) : null,
      health_considerations: profile?.health_considerations || null,
      mobility_considerations: profile?.mobility_considerations || null,
    },
    targets: targets.status === 'missing_data' ? { status: 'missing_data' } : {
      status: targets.status,
      calorie_target_kcal_per_day: targets.calorie_target_kcal_per_day,
      protein_g_per_day: targets.protein_g_per_day,
    },
    food_logs: readJson(`fittrack-food-log-v1:${userId}`, []),
    workout_plan: readJson(`fittrack-workout-plan-v1:${userId}`, null)?.plan || null,
    workout_sessions: loadSessions(userId),
    body_entries: loadEntries(userId),
    supplement_stack: loadStack(userId),
    reference_date: new Date().toLocaleDateString('en-CA'),
  };
}

export default function AssistantPanel({ profile, mode, user, onNavigate }) {
  const context = useMemo(() => gatherAssistantContext(profile, user), [profile, user]);
  const report = useMemo(() => weeklyReport(context, mode), [context, mode]);
  const insights = useMemo(() => buildInsights(context).insights, [context]);
  const [messages, setMessages] = useState(() => loadConversation(user?.id));
  const [draft, setDraft] = useState('');
  const [copyNote, setCopyNote] = useState('');
  const [syncNote, setSyncNote] = useState(
    isSupabaseConfigured
      ? 'Conversation is saved on this device and synced best-effort to Supabase ai_conversations.'
      : 'Local demo mode: conversation stays in this browser. The assistant runs locally — no API key, no data leaves your device.');

  async function syncConversation(nextMessages) {
    if (!isSupabaseConfigured || !supabase || !user?.id) return;
    try {
      const { error } = await supabase.from('ai_conversations').upsert({
        user_id: user.id,
        client_id: `assistant-${user.id}`,
        title: 'FitTrack assistant',
        messages: nextMessages,
        mode,
        source: 'local',
      }, { onConflict: 'user_id,client_id' });
      if (error) throw error;
      setSyncNote('Conversation saved locally and synced to Supabase ai_conversations under Row Level Security.');
    } catch {
      setSyncNote('Conversation saved on this device. Supabase sync did not complete; your local history is still available.');
    }
  }

  function ask(question) {
    const text = String(question || '').trim();
    if (!text) return;
    const reply = localChat(text, context, mode);
    const next = [
      ...messages,
      { role: 'user', content: text, at: new Date().toISOString() },
      {
        role: 'assistant', content: reply.answer, intent: reply.intent,
        severity: reply.severity, source: reply.source,
        uncertainty: reply.uncertainty, at: new Date().toISOString(),
      },
    ].slice(-100);
    setMessages(next);
    saveConversation(user?.id, next);
    setDraft('');
    syncConversation(next);
  }

  function clearHistory() {
    setMessages([]);
    clearConversation(user?.id);
    syncConversation([]);
  }

  async function copyReport() {
    try {
      await navigator.clipboard.writeText(report.markdown);
      setCopyNote('Weekly report copied as markdown.');
    } catch {
      setCopyNote('Copy was blocked by the browser — use Download instead.');
    }
  }

  function downloadReport() {
    const blob = new Blob([report.markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `fittrack-weekly-report-${report.week_ending}.md`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="nutrition-stack">
      <article className="card nutrition-card">
        <div className="card-heading">
          <BrainCircuit aria-hidden="true" />
          <div>
            <h1>AI assistant — grounded in your data</h1>
            <p>{ASSISTANT_SOURCE_NOTE}</p>
            <p className="muted">{syncNote}</p>
          </div>
        </div>
        <p>
          <ShieldCheck aria-hidden="true" /> Data used:{' '}
          {report.data_used.length ? report.data_used.join('; ') : 'none supplied yet'}
          {' '}· Uncertainty: <strong>{report.uncertainty}</strong>
        </p>
        {report.missing_data.length ? (
          <div className="target-warnings">
            <h3>Missing data checklist</h3>
            <ul>
              {report.missing_data.map((item) => (
                <li key={item.key}>
                  <strong>{item.label}:</strong> {item.action}{' '}
                  {onNavigate ? (
                    <button
                      type="button" className="text-button"
                      onClick={() => onNavigate(item.page)}
                    >
                      Open
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </article>

      <article className="card nutrition-card">
        <div className="card-heading">
          <BrainCircuit aria-hidden="true" />
          <div>
            <h2>Weekly report — week ending {report.week_ending}</h2>
            <p>{report.summary}</p>
          </div>
        </div>
        <h3>Wins</h3>
        <ul>{report.wins.map((item) => <li key={item}>{item}</li>)}</ul>
        <h3>Watch-outs</h3>
        {report.watch_outs.length
          ? <ul>{report.watch_outs.map((item) => <li key={item}>{item}</li>)}</ul>
          : <p className="muted">Nothing flagged from the data supplied.</p>}
        <dl className="detail-grid">
          <div>
            <dt>Nutrition</dt>
            <dd>
              {report.nutrition.days_logged} day(s) logged
              {report.nutrition.avg_protein_g !== null
                ? ` · ${report.nutrition.avg_protein_g.toFixed(0)} g protein/day` : ''}
            </dd>
          </div>
          <div>
            <dt>Training</dt>
            <dd>
              {report.training.sessions} session(s)
              {report.training.consistency_percent !== null
                ? ` · ${report.training.consistency_percent.toFixed(0)}% of plan` : ''}
            </dd>
          </div>
          <div>
            <dt>Body trend</dt>
            <dd>
              {report.body.trend_kg_per_week !== null
                ? `${report.body.trend_kg_per_week >= 0 ? '+' : ''}${report.body.trend_kg_per_week.toFixed(2)} kg/week`
                : 'Insufficient data'}
            </dd>
          </div>
          <div>
            <dt>Recovery</dt>
            <dd>
              Sleep {report.recovery.sleep_avg ?? '—'}/10 · Recovery{' '}
              {report.recovery.recovery_avg ?? '—'}/10
            </dd>
          </div>
        </dl>
        <h3>Next week's 3 actions</h3>
        <ol>{report.next_week_actions.map((item) => <li key={item}>{item}</li>)}</ol>
        {mode === 'advanced' ? (
          <details>
            <summary>Insights with data basis</summary>
            <ul>
              {insights.map((insight) => (
                <li key={`${insight.id}-${insight.title}`}>
                  <strong>{insight.title}:</strong> {insight.detail}{' '}
                  <span className="muted">({insight.data_basis})</span>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
        <div className="form-actions">
          <button type="button" className="secondary-button" onClick={copyReport}>
            <ClipboardCopy aria-hidden="true" /> Copy report
          </button>
          <button type="button" className="secondary-button" onClick={downloadReport}>
            <Download aria-hidden="true" /> Download markdown
          </button>
        </div>
        {copyNote ? <p role="status">{copyNote}</p> : null}
      </article>

      <article className="card nutrition-card">
        <div className="card-heading">
          <BrainCircuit aria-hidden="true" />
          <div>
            <h2>Ask your assistant</h2>
            <p>
              Answers use your logged data and say when data is missing.
              Pain, urgent symptoms and high-risk products get safety guidance,
              never instructions.
            </p>
          </div>
        </div>
        <div className="chip-grid" aria-label="Suggested questions">
          {SUGGESTED_QUESTIONS.map((question) => (
            <button
              key={question} type="button" className="secondary-button small"
              onClick={() => ask(question)}
            >
              {question}
            </button>
          ))}
        </div>
        <div aria-live="polite">
          {messages.length ? messages.map((message, index) => (
            <div
              key={`${message.at}-${index}`}
              className={message.severity === 'urgent' || message.severity === 'alert'
                ? 'alert error' : 'swap-box'}
            >
              <strong>
                {message.role === 'user' ? 'You' : 'Assistant'}
                {message.severity === 'urgent' ? (
                  <> <TriangleAlert aria-hidden="true" /> urgent</>
                ) : null}
              </strong>
              {String(message.content).split('\n').map((line) => (
                <p key={line}>{line}</p>
              ))}
              {message.role === 'assistant' && mode === 'advanced' ? (
                <small className="muted">
                  Intent: {message.intent} · Source: {message.source} ·
                  Uncertainty: {message.uncertainty}
                </small>
              ) : null}
            </div>
          )) : (
            <p className="muted">No conversation yet — tap a suggested question or type your own.</p>
          )}
        </div>
        <form
          className="form-actions"
          onSubmit={(event) => { event.preventDefault(); ask(draft); }}
        >
          <label className="search-field">
            Your question
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="e.g. Am I eating enough protein?"
              maxLength={2000}
            />
          </label>
          <button type="submit" className="primary-button compact" disabled={!draft.trim()}>
            <Send aria-hidden="true" /> Ask
          </button>
          {messages.length ? (
            <button type="button" className="secondary-button" onClick={clearHistory}>
              <Trash2 aria-hidden="true" /> Clear history
            </button>
          ) : null}
        </form>
      </article>
    </section>
  );
}
