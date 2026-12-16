-- SQL-test: Ångra nollställning ändrar inte varuminnet (migration 0043). Rullas tillbaka i slutet.
-- Kör lokalt efter alla migrationer: psql -v ON_ERROR_STOP=1 "$DB_URL" -f supabase/tests/item_memory_undo.sql
begin;

insert into auth.users (id, instance_id, aud, role, email)
values ('00000000-0000-0000-0000-0000000043a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','undo-a@test.local');

create temp table t (k text primary key, v uuid);
grant all on t to authenticated;

set local role authenticated;
set local plpgsql.check_asserts = on;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000043a1","role":"authenticated"}', true);
insert into t select 'hA', public.create_household('Ångra A');

do $$
declare
  hA uuid := (select v from t where k = 'hA');
  pantry uuid := (select id from public.places where household_id = hA and kind = 'pantry');
  fridge uuid := (select id from public.places where household_id = hA and kind = 'fridge');
  r jsonb;
begin
  -- Mjölk i skafferiet, sedan nollställning.
  insert into public.items (household_id, place_id, name, category, qty_type, count)
    values (hA, pantry, 'Mjölk', 'dairy', 'count', 1);
  perform public.reset_inventory(hA, 1, 'NOLLSTÄLL');

  -- Ny mjölk i kylen ger minnet nya värden.
  insert into public.items (household_id, place_id, name, category, qty_type, count)
    values (hA, fridge, 'Mjölk', 'dairy', 'count', 1);
  assert exists (select 1 from public.item_memory where household_id = hA and name_norm = 'mjölk' and place_id = fridge),
    'Minnet ska peka på kylen efter ny vara';

  -- Ångra: den gamla varan kommer tillbaka men minnet ska vara orört.
  r := public.restore_inventory_reset(hA);
  assert (r->>'restored')::int = 1, 'En vara ska återställas';
  assert exists (select 1 from public.item_memory where household_id = hA and name_norm = 'mjölk' and place_id = fridge),
    'Ångra ska inte skriva över minnet med den gamla platsen';
  assert current_setting('kylskapet.skip_item_memory', true) = '', 'Signalen ska vara återställd';

  -- Vanliga insert efter ångra ska uppdatera minnet igen.
  insert into public.items (household_id, place_id, name, category, qty_type, count)
    values (hA, pantry, 'Mjölk', 'dairy', 'count', 1);
  assert exists (select 1 from public.item_memory where household_id = hA and name_norm = 'mjölk' and place_id = pantry),
    'Triggern ska fungera som vanligt efter ångra';
end $$;

rollback;
select 'item_memory_undo.sql OK' as result;
