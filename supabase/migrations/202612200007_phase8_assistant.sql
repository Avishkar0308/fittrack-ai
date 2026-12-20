-- FitTrack AI Phase 8: AI assistant conversations.
-- Extends the Phase 1 ai_conversations table so the frontend can upsert one
-- conversation per user (client_id) with mode/source metadata. The local
-- assistant needs no API key; an optional external AI adapter is configured
-- only through backend environment variables and never stores keys here.
-- Idempotent; safe to re-run. NOT yet executed against a live Supabase
-- project.

alter table public.ai_conversations
  add column if not exists client_id text,
  add column if not exists mode text
    check (mode is null or mode in ('beginner', 'advanced')),
  add column if not exists source text
    check (source is null or source in ('local', 'local_safety', 'external')),
  add column if not exists summary text
    check (summary is null or char_length(summary) <= 2000);

-- One synced conversation per (user, client_id); partial so legacy rows
-- without a client_id are unaffected.
create unique index if not exists ai_conversations_user_client_unique_idx
  on public.ai_conversations(user_id, client_id)
  where client_id is not null;

create index if not exists ai_conversations_user_updated_idx
  on public.ai_conversations(user_id, updated_at desc);

-- Reaffirm owner-only Row Level Security (Phase 1 policies). Conversations
-- may contain health context, so they must never be readable by others.
alter table public.ai_conversations enable row level security;

drop policy if exists "ai_conversations_select_own" on public.ai_conversations;
create policy "ai_conversations_select_own"
  on public.ai_conversations for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "ai_conversations_insert_own" on public.ai_conversations;
create policy "ai_conversations_insert_own"
  on public.ai_conversations for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "ai_conversations_update_own" on public.ai_conversations;
create policy "ai_conversations_update_own"
  on public.ai_conversations for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "ai_conversations_delete_own" on public.ai_conversations;
create policy "ai_conversations_delete_own"
  on public.ai_conversations for delete
  to authenticated
  using (user_id = auth.uid());
