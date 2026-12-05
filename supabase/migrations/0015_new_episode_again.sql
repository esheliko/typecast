-- Re-applies 0008 (New episode badge columns). The migration script's first-run baseline saw 0009's schema and recorded
-- 0001..0009 as applied, but 0008 had never been run on this database, so these columns were missing. Safe to re-run.
alter table public.library_items add column if not exists new_episode_at timestamptz;
alter table public.library_items add column if not exists new_episode_s integer;
alter table public.library_items add column if not exists new_episode_e integer;
alter table public.library_items add column if not exists new_season boolean not null default false;
