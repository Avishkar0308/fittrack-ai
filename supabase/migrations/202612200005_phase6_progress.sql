-- FitTrack AI Phase 6: body progress (weekly weigh-ins/measurements,
-- rolling averages, comparisons, progress-photo metadata).
-- Extends the Phase 1 body_measurements / progress_photos tables.
-- Idempotent; safe to re-run. Owner-only RLS from Phase 1 is reaffirmed.
-- NOT yet executed against a live Supabase project.

-- Client-generated entry id so local/demo logs can upsert idempotently.
alter table public.body_measurements
  add column if not exists client_id text
    check (client_id is null or char_length(client_id) between 1 and 80);

-- Phase 6 measurement fields (canonical units: kg, cm).
alter table public.body_measurements
  add column if not exists hip_cm numeric(6,2)
    check (hip_cm between 30 and 300);
alter table public.body_measurements
  add column if not exists neck_cm numeric(6,2)
    check (neck_cm between 15 and 100);
alter table public.body_measurements
  add column if not exists body_fat_percent numeric(5,2)
    check (body_fat_percent between 2 and 75);
alter table public.body_measurements
  add column if not exists body_fat_method text
    check (body_fat_method is null or char_length(body_fat_method) <= 80);
alter table public.body_measurements
  add column if not exists resting_heart_rate_bpm smallint
    check (resting_heart_rate_bpm between 30 and 220);
-- 1-10 scores, consistent with Phase 5 readiness scores. The Phase 1
-- sleep_quality / energy_level (1-5) columns are left untouched.
alter table public.body_measurements
  add column if not exists sleep_score smallint
    check (sleep_score between 1 and 10);
alter table public.body_measurements
  add column if not exists energy_score smallint
    check (energy_score between 1 and 10);

-- Phase 1 enforced one row per user per day. Phase 6 lets the user choose
-- "update that entry" or "keep both" for a duplicate date, so uniqueness
-- moves to the client-generated id.
alter table public.body_measurements
  drop constraint if exists body_measurements_user_id_measured_on_key;

create unique index if not exists body_measurements_user_client_idx
  on public.body_measurements(user_id, client_id)
  where client_id is not null;
create index if not exists body_measurements_user_measured_idx
  on public.body_measurements(user_id, measured_on desc);

-- Progress-photo metadata. Images are NOT uploaded by the current frontend
-- (session-only local preview), so storage_path must be nullable for
-- metadata-only rows. When upload is wired up, the path convention is
--   {user_id}/{photo_client_id}.{ext}
-- inside the private 'progress-photos' bucket below.
alter table public.progress_photos
  add column if not exists client_id text
    check (client_id is null or char_length(client_id) between 1 and 80);
alter table public.progress_photos
  alter column storage_path drop not null;

create unique index if not exists progress_photos_user_client_idx
  on public.progress_photos(user_id, client_id)
  where client_id is not null;
create index if not exists progress_photos_user_taken_idx
  on public.progress_photos(user_id, taken_on desc);

-- Private storage bucket + owner-only object policies. Guarded so this
-- migration also runs on plain PostgreSQL (no storage schema) in tests.
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public)
    values ('progress-photos', 'progress-photos', false)
    on conflict (id) do nothing;
  end if;

  if to_regclass('storage.objects') is not null then
    if not exists (
      select 1 from pg_policies
      where schemaname = 'storage' and tablename = 'objects'
        and policyname = 'progress_photos_owner_select'
    ) then
      execute $policy$
        create policy progress_photos_owner_select on storage.objects
          for select to authenticated
          using (
            bucket_id = 'progress-photos'
            and (storage.foldername(name))[1] = auth.uid()::text
          )
      $policy$;
    end if;
    if not exists (
      select 1 from pg_policies
      where schemaname = 'storage' and tablename = 'objects'
        and policyname = 'progress_photos_owner_insert'
    ) then
      execute $policy$
        create policy progress_photos_owner_insert on storage.objects
          for insert to authenticated
          with check (
            bucket_id = 'progress-photos'
            and (storage.foldername(name))[1] = auth.uid()::text
          )
      $policy$;
    end if;
    if not exists (
      select 1 from pg_policies
      where schemaname = 'storage' and tablename = 'objects'
        and policyname = 'progress_photos_owner_update'
    ) then
      execute $policy$
        create policy progress_photos_owner_update on storage.objects
          for update to authenticated
          using (
            bucket_id = 'progress-photos'
            and (storage.foldername(name))[1] = auth.uid()::text
          )
          with check (
            bucket_id = 'progress-photos'
            and (storage.foldername(name))[1] = auth.uid()::text
          )
      $policy$;
    end if;
    if not exists (
      select 1 from pg_policies
      where schemaname = 'storage' and tablename = 'objects'
        and policyname = 'progress_photos_owner_delete'
    ) then
      execute $policy$
        create policy progress_photos_owner_delete on storage.objects
          for delete to authenticated
          using (
            bucket_id = 'progress-photos'
            and (storage.foldername(name))[1] = auth.uid()::text
          )
      $policy$;
    end if;
  end if;
end $$;

-- Row Level Security stays enabled; Phase 1 already created owner-only
-- select/insert/update/delete policies (user_id = auth.uid()) for
-- body_measurements and progress_photos.
alter table public.body_measurements enable row level security;
alter table public.progress_photos enable row level security;
