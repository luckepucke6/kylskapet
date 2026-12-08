-- Veckoplanering: måltider per dag och hushåll (additiv och idempotent).

-- Unik (id, household_id) på saved_recipes så att sammansatt FK kan peka dit
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'saved_recipes_id_household_key'
      and conrelid = 'public.saved_recipes'::regclass
  ) then
    alter table public.saved_recipes
      add constraint saved_recipes_id_household_key unique (id, household_id);
  end if;
end $$;

create table if not exists public.meal_plan_entries (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  day date not null,
  meal text not null check (meal in ('breakfast','lunch','dinner','lunchbox','snack','dessert')),
  -- Titel: 1-200 tecken och inte bara blanksteg
  title text not null check (
    char_length(title) between 1 and 200
    and char_length(btrim(title, E' \t\r\n')) > 0
  ),
  saved_recipe_id uuid null,
  note text null check (note is null or char_length(note) <= 1000),
  -- Saknade varor från AI-recept
  missing text[] not null default '{}',
  position int not null default 0,
  created_by uuid default auth.uid(),
  created_at timestamptz default now(),
  -- Receptet måste tillhöra samma hushåll. Vid borttagning nollas bara saved_recipe_id (PG15+)
  constraint meal_plan_entries_saved_recipe_fk
    foreign key (saved_recipe_id, household_id)
    references public.saved_recipes (id, household_id)
    on delete set null (saved_recipe_id)
);

-- Hjälpfunktion: max 30 element, inga null, varje element 1-200 tecken
create or replace function public.meal_missing_ok(arr text[])
returns boolean language sql immutable
set search_path = ''
as $$
  select cardinality(arr) <= 30
    and not exists (
      select 1 from unnest(arr) e
      where e is null
         or char_length(e) not between 1 and 200
         or char_length(btrim(e, E' \t\r\n')) = 0
    );
$$;

-- Constraint läggs till bara om den saknas
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'meal_plan_entries_missing_ok'
      and conrelid = 'public.meal_plan_entries'::regclass
  ) then
    alter table public.meal_plan_entries
      add constraint meal_plan_entries_missing_ok check (public.meal_missing_ok(missing));
  end if;
end $$;

create index if not exists meal_plan_entries_household_day_idx
  on public.meal_plan_entries (household_id, day);

alter table public.meal_plan_entries enable row level security;

-- Inga rättigheter för anonyma användare, full åtkomst (styrd av RLS) för inloggade
revoke all on public.meal_plan_entries from anon;
grant select, insert, update, delete on public.meal_plan_entries to authenticated;

-- Bara hushållets medlemmar (is_member, som saved_recipes och household_settings)
drop policy if exists meal_plan_entries_select on public.meal_plan_entries;
create policy meal_plan_entries_select on public.meal_plan_entries
  for select to authenticated using (is_member(household_id));

drop policy if exists meal_plan_entries_insert on public.meal_plan_entries;
create policy meal_plan_entries_insert on public.meal_plan_entries
  for insert to authenticated with check (is_member(household_id));

drop policy if exists meal_plan_entries_update on public.meal_plan_entries;
create policy meal_plan_entries_update on public.meal_plan_entries
  for update to authenticated using (is_member(household_id)) with check (is_member(household_id));

drop policy if exists meal_plan_entries_delete on public.meal_plan_entries;
create policy meal_plan_entries_delete on public.meal_plan_entries
  for delete to authenticated using (is_member(household_id));
