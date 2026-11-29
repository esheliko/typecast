-- Server CPU budget (src/lib/cpu-budget.ts): every server instance adds the CPU milliseconds it used, at most once a minute,
-- and reads back today's and the last 31 days' totals. The proxy turns extras off in steps as the 31-day total nears the
-- Vercel Hobby "Fluid Active CPU" allowance, so the project is never paused again (2026-11-29).
-- Server-only, service-role key; RLS on with no policies. The app works without it (no budget, nothing is limited). Re-runnable.
create table if not exists public.cpu_usage (
  day date primary key,
  ms bigint not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.cpu_usage enable row level security;

create or replace function public.cpu_usage_add(p_ms integer)
returns table (today bigint, month bigint)
language plpgsql
security definer
set search_path = public
as $$
declare d date := (now() at time zone 'utc')::date;
begin
  if p_ms > 0 then
    insert into public.cpu_usage as c (day, ms) values (d, least(p_ms, 600000))
    on conflict (day) do update set ms = c.ms + excluded.ms, updated_at = now();
  end if;
  -- Keep a year of history (it is tiny), drop the rest.
  delete from public.cpu_usage where day < d - 400;
  return query select
    coalesce((select c.ms from public.cpu_usage c where c.day = d), 0)::bigint,
    coalesce((select sum(c.ms) from public.cpu_usage c where c.day > d - 31), 0)::bigint;
end;
$$;

revoke all on function public.cpu_usage_add(integer) from public;
revoke all on function public.cpu_usage_add(integer) from anon, authenticated;
grant execute on function public.cpu_usage_add(integer) to service_role;
