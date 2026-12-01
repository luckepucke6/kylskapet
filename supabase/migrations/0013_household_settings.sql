-- Hushållsinställningar: allergier, kost, ogillar och köksredskap (additiv och idempotent).
create table if not exists public.household_settings (
  household_id uuid primary key references public.households(id) on delete cascade,
  allergies text[] not null default '{}',
  diets text[] not null default '{}',
  dislikes text[] not null default '{}',
  tools text[] not null default '{}',
  updated_at timestamptz not null default now()
);

-- Hjälpfunktion: max 30 element, inga null, varje element 1-60 tecken med minst ett icke-blanksteg
create or replace function public.settings_list_ok(arr text[])
returns boolean language sql immutable
set search_path = ''
as $$
  select cardinality(arr) <= 30
    and not exists (
      select 1 from unnest(arr) e
      where e is null
        or char_length(e) not between 1 and 60
        or char_length(btrim(e, E' \t\r\n')) = 0
    );
$$;

-- Härdning (NOT VALID som i 0012), hoppar över om constraint redan finns
do $$
declare c text;
begin
  foreach c in array array['allergies','diets','dislikes','tools'] loop
    if not exists (
      select 1 from pg_constraint
      where conname = 'household_settings_' || c || '_ok'
        and conrelid = 'public.household_settings'::regclass
    ) then
      execute format(
        'alter table public.household_settings add constraint %I check (public.settings_list_ok(%I)) not valid',
        'household_settings_' || c || '_ok', c);
    end if;
  end loop;
end $$;

alter table public.household_settings enable row level security;

-- Inga rättigheter för anonyma användare
revoke all on public.household_settings from anon;

drop policy if exists household_settings_select on public.household_settings;
create policy household_settings_select on public.household_settings
  for select to authenticated using (is_member(household_id));

drop policy if exists household_settings_insert on public.household_settings;
create policy household_settings_insert on public.household_settings
  for insert to authenticated with check (is_member(household_id));

drop policy if exists household_settings_update on public.household_settings;
create policy household_settings_update on public.household_settings
  for update to authenticated using (is_member(household_id)) with check (is_member(household_id));

drop trigger if exists household_settings_set_updated_at on public.household_settings;
create trigger household_settings_set_updated_at
  before update on public.household_settings
  for each row execute function set_updated_at();
