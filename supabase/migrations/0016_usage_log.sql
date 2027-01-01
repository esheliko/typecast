-- Usage log (docs/features/usage-log.md): what was searched, shown and tapped, slow loads and errors, to find problems in real use.
-- One row per time the app is left. Server-only: written through usage_log_add with the service-role key; RLS on with no policies, so no
-- signed-in user can read or write it. Bounded: 90 days and the newest 5000 rows. Rows go with the account. Re-runnable.
create table if not exists public.usage_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now(),
  visit text not null,
  device text,
  build text,
  events jsonb not null
);
create index if not exists usage_log_user on public.usage_log (user_id);
alter table public.usage_log enable row level security;
revoke all on table public.usage_log from anon, authenticated;

create or replace function public.usage_log_add(p_user uuid, p_visit text, p_device text, p_build text, p_events jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_id bigint;
begin
  if jsonb_typeof(p_events) is distinct from 'array' or pg_column_size(p_events) > 65536 then return; end if;
  insert into public.usage_log (user_id, visit, device, build, events)
  values (p_user, left(p_visit, 20), left(p_device, 200), left(p_build, 40), p_events)
  returning id into v_id;
  delete from public.usage_log where id <= v_id - 5000 or at < now() - interval '90 days';
end;
$$;

revoke all on function public.usage_log_add(uuid, text, text, text, jsonb) from public;
revoke all on function public.usage_log_add(uuid, text, text, text, jsonb) from anon, authenticated;
grant execute on function public.usage_log_add(uuid, text, text, text, jsonb) to service_role;
