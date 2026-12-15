-- SQL-test av varuminnet efter migration 0038. Allt rullas tillbaka i slutet.
-- Kör lokalt med psql -v ON_ERROR_STOP=1 "$DB_URL" -f supabase/tests/item_memory.sql.
begin;

insert into auth.users (id, instance_id, aud, role, email)
values ('00000000-0000-0000-0000-0000000036a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','memory-a@test.local'),
       ('00000000-0000-0000-0000-0000000036b1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','memory-b@test.local');

create temp table t (k text primary key, v uuid);
grant all on t to authenticated;

set local role authenticated;
set local plpgsql.check_asserts = on;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000036a1","role":"authenticated"}', true);
insert into t select 'hA', public.create_household('Minne A');
insert into t select 'pA', p.id from public.places p
  where p.household_id = (select v from t where k = 'hA') and p.kind = 'pantry';

do $$
declare
  hA uuid := (select v from t where k = 'hA');
  pA uuid := (select v from t where k = 'pA');
  fridge_id uuid := (select id from public.places where household_id = hA and kind = 'fridge');
  milk_id uuid;
  new_milk_id uuid;
begin
  assert public.item_memory_norm(E'\t Havre \t\n Mjölk  \n') = 'havre mjölk',
    'Normaliseringen ska trimma mellanslag och ersätta följder av blanktecken med ett mellanslag';
  assert public.item_memory_norm(E'\t \n') = '',
    'Ett namn med enbart blanktecken ska bli tomt';
  assert public.item_memory_norm(U&'MJO\0308LK') = 'mjölk',
    'Ett separat trema ska ge samma namn som ett sammansatt ö';

  insert into public.items (household_id, place_id, name, category, qty_type, count)
    values (hA, pA, '  Mjölk ', 'dairy', 'count', 1)
    returning id into milk_id;
  assert exists (select 1 from public.item_memory where household_id = hA and name_norm = 'mjölk'
                 and category = 'dairy' and place_id = pA and qty_type = 'count' and updated_at = now()
                 and not is_staple),
    'När en vara läggs till ska minnet fyllas med det normaliserade namnet';

  update public.item_memory set is_staple = true where household_id = hA and name_norm = 'mjölk';
  assert found, 'En medlem ska kunna markera hushållets basvara';

  update public.items
    set name = 'mjölk', category = 'drink', place_id = fridge_id, qty_type = 'level', level = 2
    where id = milk_id;
  assert exists (select 1 from public.item_memory where household_id = hA and name_norm = 'mjölk'
                 and category = 'drink' and place_id = fridge_id and qty_type = 'level' and is_staple),
    'Uppdateringen ska ändra den befintliga minnesraden';

  -- En vanlig inläggning uppdaterar minnesfälten och bevarar flaggan.
  insert into public.items (household_id, place_id, name, category, qty_type, level)
    values (hA, fridge_id, 'MJÖLK', 'drink', 'level', 3)
    returning id into new_milk_id;
  assert exists (select 1 from public.item_memory where household_id = hA and name_norm = 'mjölk'
                 and is_staple),
    'När en vara läggs in igen ska flaggan finnas kvar';
  delete from public.items where id = new_milk_id;

  insert into public.items (household_id, place_id, name, category, qty_type, count)
    values (hA, pA, 'MJÖLK', 'other', 'count', 1),
           (hA, pA, U&'MJO\0308LK', 'other', 'count', 1);
  assert exists (select 1 from public.item_memory where household_id = hA and name_norm = 'mjölk'
                 and category = 'drink' and place_id = fridge_id and qty_type = 'level'),
    'En vara med kategorin other ska inte skriva över ett mer specifikt minne';

  insert into public.items (household_id, place_id, name, qty_type, count)
    values (hA, pA, E'\t \n', 'count', 1);
  update public.items set name = '   ' where id = milk_id;
  assert (select count(*) from public.item_memory where household_id = hA) = 1,
    'Tomma namn ska hoppas över och namnvarianter ska dela en minnesrad';

  delete from public.items where id = milk_id;
  assert exists (select 1 from public.item_memory where household_id = hA and name_norm = 'mjölk'
                 and category = 'drink' and place_id = fridge_id and qty_type = 'level'),
    'Minnet ska finnas kvar när varan tas bort';

  delete from public.places where id = fridge_id;
  assert exists (select 1 from public.item_memory where household_id = hA and name_norm = 'mjölk'
                 and category = 'drink' and place_id is null and qty_type = 'level'),
    'Den borttagna platsen ska nollas i minnet';

  begin
    insert into public.item_memory (household_id, name_norm) values (hA, 'direkt');
    assert false, 'En medlem kunde lägga till en rad direkt i minnet';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.item_memory set category = 'other' where household_id = hA and name_norm = 'mjölk';
    assert false, 'En medlem kunde uppdatera en rad direkt i minnet';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.item_memory where household_id = hA and name_norm = 'mjölk';
    assert false, 'En medlem kunde radera en rad direkt ur minnet';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000036b1","role":"authenticated"}', true);
insert into t select 'hB', public.create_household('Minne B');
do $$
begin
  update public.item_memory set is_staple = false
    where household_id = (select v from t where k = 'hA') and name_norm = 'mjölk';
  assert not found, 'B kunde ta bort flaggan i A:s varuminne';
  assert not exists (select 1 from public.item_memory where household_id = (select v from t where k = 'hA')),
    'B kunde läsa A:s varuminne';
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000036a1","role":"authenticated"}', true);
do $$
declare
  hA uuid := (select v from t where k = 'hA');
begin
  assert exists (select 1 from public.item_memory where household_id = hA and name_norm = 'mjölk' and is_staple),
    'Flaggan ska finnas kvar efter en ändring från ett annat hushåll';
  update public.item_memory set is_staple = false where household_id = hA and name_norm = 'mjölk';
  assert exists (select 1 from public.item_memory where household_id = hA and name_norm = 'mjölk' and not is_staple),
    'En medlem ska kunna ta bort flaggan';
end $$;

-- Lägg till äldre varurader med insert-triggern avstängd och kör migrationens backfill.
reset role;
alter table public.items disable trigger items_write_item_memory;
do $$
declare
  hA uuid := (select v from t where k = 'hA');
  pA uuid := (select v from t where k = 'pA');
begin
  insert into public.items (household_id, place_id, name, category, qty_type, count, created_at, updated_at)
    values (hA, pA, ' Havre ', 'other', 'count', 1, now() - interval '2 days', now() - interval '2 days'),
           (hA, pA, 'HAVRE', 'bread', 'count', 1, now() - interval '4 days', now() - interval '1 day'),
           (hA, pA, 'havre', 'dry', 'count', 1, now() - interval '3 days', now() - interval '1 day'),
           (hA, pA, 'Mjölk', 'other', 'count', 1, now() - interval '5 days', now() - interval '5 days');
  assert not exists (select 1 from public.item_memory where household_id = hA and name_norm = 'havre'),
    'De äldre raderna ska saknas i minnet före backfill';
end $$;

\ir ../migrations/0036_item_memory.sql

do $$
declare
  hA uuid := (select v from t where k = 'hA');
  pA uuid := (select v from t where k = 'pA');
begin
  assert exists (select 1 from public.item_memory where household_id = hA and name_norm = 'havre'
                 and category = 'dry' and place_id = pA and qty_type = 'count' and updated_at = now() - interval '1 day'),
    'Backfill ska välja senaste uppdatering och vid lika tid den senast skapade raden';
  assert exists (select 1 from public.item_memory where household_id = hA and name_norm = 'mjölk'
                 and category = 'drink' and place_id is null and qty_type = 'level'),
    'En omkörning av migrationen ska bevara det sparade minnet';
  assert (select count(*) from public.item_memory where household_id = hA) = 2,
    'Backfill ska hoppa över tomma namn och spara en rad per normaliserat namn';
end $$;

-- Minnet ska behålla tiden från backfill tills en vara faktiskt ändras.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000036a1","role":"authenticated"}', true);
do $$
declare
  hA uuid := (select v from t where k = 'hA');
begin
  update public.items set category = category where household_id = hA and name = 'HAVRE';
  assert found, 'Testet ska uppdatera en äldre varurad utan att ändra kategorin';
  assert exists (select 1 from public.item_memory where household_id = hA and name_norm = 'havre'
                 and category = 'dry' and updated_at = now() - interval '1 day'),
    'En uppdatering med oförändrade minnesfält ska bevara kategori och tid';

  update public.items set category = 'produce' where household_id = hA and name = 'havre';
  assert exists (select 1 from public.item_memory where household_id = hA and name_norm = 'havre'
                 and category = 'produce' and updated_at = now()),
    'När varan uppdateras efter backfill ska minnet få aktuell tid';
end $$;

rollback;
select 'item_memory.sql OK' as result;
