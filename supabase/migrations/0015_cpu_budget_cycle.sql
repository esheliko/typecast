-- Server CPU budget, window aligned to Vercel's usage cycle (src/lib/cpu-budget.ts, docs/features/cpu-budget.md).
-- cpu_usage_add now takes the window's first day (p_since, the cycle start); without it the window is a rolling 30 days (was 31).
-- The one-argument call of older deployments still works (p_since defaults to null). Re-runnable.
drop function if exists public.cpu_usage_add(integer);

create or replace function public.cpu_usage_add(p_ms integer, p_since date default null)
returns table (today bigint, month bigint)
language plpgsql
security definer
set search_path = public
as $$
declare
  d date := (now() at time zone 'utc')::date;
  s date := case when p_since is null or p_since > d then d - 29 else p_since end;
begin
  if p_ms > 0 then
    insert into public.cpu_usage as c (day, ms) values (d, least(p_ms, 600000))
    on conflict (day) do update set ms = c.ms + excluded.ms, updated_at = now();
  end if;
  -- Keep a year of history (it is tiny), drop the rest.
  delete from public.cpu_usage where day < d - 400;
  return query select
    coalesce((select c.ms from public.cpu_usage c where c.day = d), 0)::bigint,
    coalesce((select sum(c.ms) from public.cpu_usage c where c.day >= s), 0)::bigint;
end;
$$;

revoke all on function public.cpu_usage_add(integer, date) from public;
revoke all on function public.cpu_usage_add(integer, date) from anon, authenticated;
grant execute on function public.cpu_usage_add(integer, date) to service_role;
