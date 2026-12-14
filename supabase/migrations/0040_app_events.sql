-- Ej körd. Körs manuellt i Supabase SQL-editorn.

create table if not exists public.app_events (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  event text not null check (char_length(event) between 1 and 64),
  source text check (char_length(source) <= 32),
  meta jsonb not null default '{}'::jsonb
    check (jsonb_typeof(meta) = 'object' and octet_length(meta::text) < 2000)
);

create index if not exists app_events_household_created_at_idx
  on public.app_events (household_id, created_at desc);
create index if not exists app_events_household_event_created_at_idx
  on public.app_events (household_id, event, created_at desc);

alter table public.app_events enable row level security;
revoke all on public.app_events from public, anon, authenticated;
grant select, insert on public.app_events to authenticated;

drop policy if exists app_events_select on public.app_events;
create policy app_events_select on public.app_events
  for select to authenticated using (public.is_member(household_id));

drop policy if exists app_events_insert on public.app_events;
create policy app_events_insert on public.app_events
  for insert to authenticated
  with check (public.is_member(household_id) and user_id = auth.uid());

create or replace function public.purge_old_app_events() returns void
language sql security definer set search_path = '' as $$
  delete from public.app_events where created_at < now() - interval '12 months';
$$;
revoke execute on function public.purge_old_app_events() from public, anon, authenticated;

-- Med pg_cron aktiverat kan en behörig administratör schemalägga daglig rensning separat:
-- select cron.schedule('purge-old-app-events', '0 3 * * *', 'select public.purge_old_app_events()');
-- Utan pg_cron, kör select public.purge_old_app_events(); manuellt som administratör.
