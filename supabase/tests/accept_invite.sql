-- SQL-test: accept_invite får aldrig radera ett hushåll med innehåll (migration 0044). Rullas tillbaka i slutet.
-- Kör lokalt efter alla migrationer: psql -v ON_ERROR_STOP=1 "$DB_URL" -f supabase/tests/accept_invite.sql
begin;

-- Tre testanvändare: A bjuder in, B går med, C är extra medlem hos B
insert into auth.users (id, instance_id, aud, role, email)
values ('00000000-0000-0000-0000-0000000044a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','invite-a@test.local'),
       ('00000000-0000-0000-0000-0000000044b1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','invite-b@test.local'),
       ('00000000-0000-0000-0000-0000000044c1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','invite-c@test.local');

create temp table t (k text primary key, v uuid);
create temp table codes (code text);
grant all on t, codes to authenticated;

set local role authenticated;
set local plpgsql.check_asserts = on;

-- A skapar hushåll och kod
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000044a1","role":"authenticated"}', true);
insert into t select 'hA', public.create_household('Inbjudan A');
insert into codes select public.create_invite();

-- B skapar ett eget hushåll
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000044b1","role":"authenticated"}', true);
insert into t select 'hB', public.create_household('Inbjudan B');

-- Varje sorts innehåll spärrar ensamt
do $$
declare
  hB uuid := (select v from t where k = 'hB');
  invite text := (select code from codes);
  pantry uuid := (select id from public.places where household_id = hB and kind = 'pantry');
  sort text;
  n int;
  -- Dagens datum i svensk tid, samma som funktionen jämför med
  idag date := (clock_timestamp() at time zone 'Europe/Stockholm')::date;
begin
  foreach sort in array array['recept', 'måltid', 'måltid imorgon', 'vara', 'inköpsrad', 'basvara'] loop
    case sort
      when 'recept' then
        insert into public.saved_recipes (household_id, title) values (hB, 'Soppa');
      when 'måltid' then
        insert into public.meal_plan_entries (household_id, day, meal, title)
          values (hB, idag, 'dinner', 'Soppa');
      when 'måltid imorgon' then
        insert into public.meal_plan_entries (household_id, day, meal, title)
          values (hB, idag + 1, 'dinner', 'Soppa');
      when 'vara' then
        insert into public.items (household_id, place_id, name, qty_type, count)
          values (hB, pantry, 'Ris', 'count', 1);
      when 'inköpsrad' then
        insert into public.shopping_items (household_id, name) values (hB, 'Bröd');
      when 'basvara' then
        insert into public.staples (household_id, name) values (hB, 'Salt');
    end case;

    begin
      perform public.accept_invite(invite);
      assert false, format('Koden godtogs trots %s', sort);
    exception when sqlstate 'P0003' then null;
    end;

    assert exists (select 1 from public.households where id = hB),
      format('Hushållet raderades trots %s', sort);
    select (select count(*) from public.saved_recipes where household_id = hB)
         + (select count(*) from public.meal_plan_entries where household_id = hB)
         + (select count(*) from public.items where household_id = hB)
         + (select count(*) from public.shopping_items where household_id = hB)
         + (select count(*) from public.staples where household_id = hB)
      into n;
    assert n = 1, format('Raden försvann: %s', sort);

    -- Töm före nästa sort
    delete from public.saved_recipes where household_id = hB;
    delete from public.meal_plan_entries where household_id = hB;
    delete from public.items where household_id = hB;
    delete from public.shopping_items where household_id = hB;
    delete from public.staples where household_id = hB;
  end loop;
end $$;

-- Fler än en medlem spärrar: C läggs till utan RLS
reset role;
insert into public.household_members (household_id, user_id, role)
  select v, '00000000-0000-0000-0000-0000000044c1', 'member' from t where k = 'hB';

set local role authenticated;
do $$
declare
  hB uuid := (select v from t where k = 'hB');
begin
  begin
    perform public.accept_invite((select code from codes));
    assert false, 'Koden godtogs trots fler medlemmar';
  exception when sqlstate 'P0003' then null;
  end;
  assert exists (select 1 from public.households where id = hB),
    'Hushållet raderades trots fler medlemmar';
end $$;

-- Ta bort C igen, så att hushållet är tomt
reset role;
delete from public.household_members where user_id = '00000000-0000-0000-0000-0000000044c1';

set local role authenticated;
do $$
declare
  hB uuid := (select v from t where k = 'hB');
  invite text := (select code from codes);
  idag date := (clock_timestamp() at time zone 'Europe/Stockholm')::date;
begin
  -- Gårdagens måltid och kopian från Nollställ ska inte spärra
  insert into public.meal_plan_entries (household_id, day, meal, title)
    values (hB, idag - 1, 'dinner', 'Soppa');
  insert into public.inventory_resets (household_id, items, item_count) values (hB, '[]'::jsonb, 0);
  assert public.accept_invite(invite) = (select v from t where k = 'hA'),
    'Tomt hushåll ska få gå med i A';
end $$;

-- B ser varken det raderade hushållet eller inbjudningarna: kontrollera utan RLS
reset role;

do $$
declare
  hA uuid := (select v from t where k = 'hA');
  hB uuid := (select v from t where k = 'hB');
  uB uuid := '00000000-0000-0000-0000-0000000044b1';
begin
  assert not exists (select 1 from public.households where id = hB), 'Det gamla hushållet ska vara borta';
  assert not exists (select 1 from public.inventory_resets where household_id = hB), 'Kopian ska följa med hushållet';
  assert not exists (select 1 from public.meal_plan_entries where household_id = hB),
    'Gårdagens måltid ska följa med hushållet';
  assert exists (select 1 from public.household_members where household_id = hA and user_id = uB),
    'B ska vara medlem i A';
  assert (select count(*) from public.household_members where user_id = uB) = 1,
    'B ska bara ha ett medlemskap';
  assert (select used_at is not null from public.household_invites where code = (select code from codes)),
    'Koden ska vara förbrukad';
end $$;

-- En förbrukad kod kan inte användas igen
set local role authenticated;
do $$
begin
  begin
    perform public.accept_invite((select code from codes));
    assert false, 'Förbrukad kod godtogs';
  exception when sqlstate 'P0002' then null;
  end;
end $$;

rollback;
select 'accept_invite.sql OK' as result;
