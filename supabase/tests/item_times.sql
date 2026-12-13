-- Rena SQL-test av varutider efter migration 0032. Allt rullas tillbaka i slutet.
begin;

insert into auth.users (id, instance_id, aud, role, email)
values ('00000000-0000-0000-0000-0000000032a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','times-a@test.local'),
       ('00000000-0000-0000-0000-0000000032b1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','times-b@test.local');

create temp table t (k text primary key, v uuid);
grant all on t to authenticated;

set local role authenticated;
set local plpgsql.check_asserts = on;
set local time zone 'UTC';

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000032b1","role":"authenticated"}', true);
insert into t select 'hB', public.create_household('Tider B');
insert into t select 'pB', p.id from public.places p
  where p.household_id = (select v from t where k = 'hB') and p.kind = 'pantry';

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000032a1","role":"authenticated"}', true);
insert into t select 'hA', public.create_household('Tider A');
insert into t select 'pA', p.id from public.places p
  where p.household_id = (select v from t where k = 'hA') and p.kind = 'fridge';
insert into t select 'fA', p.id from public.places p
  where p.household_id = (select v from t where k = 'hA') and p.kind = 'freezer';

do $$
declare
  hA uuid := (select v from t where k = 'hA');
  pA uuid := (select v from t where k = 'pA');
  fA uuid := (select v from t where k = 'fA');
  pB uuid := (select v from t where k = 'pB');
  old_id uuid;
  meal_id uuid;
  summer_id uuid;
  cooked timestamptz := '2024-10-27 02:50:00+02';
  chilled timestamptz := '2024-10-27 02:10:00+01';
  summer_cooked timestamptz := '2024-06-10 22:30:00+00';
  meal_input jsonb;
  restored jsonb;
begin
  insert into public.items (household_id, place_id, name, qty_type, count)
    values (hA, pA, 'Äldre vara', 'count', 1) returning id into old_id;
  assert exists (select 1 from public.items where id = old_id
                 and cooked_at is null and chilled_at is null and reminder_on is null),
    'Utelämnade tider ska bli null';

  -- När sommartiden slutar kan ett senare klockslag ha ett lägre lokalt timtal.
  insert into public.items (household_id, place_id, name, qty_type, count, cooked_at, chilled_at, reminder_on)
    values (hA, pA, 'Matlåda', 'count', 1, cooked, chilled, '2024-10-27') returning id into meal_id;
  insert into public.items (household_id, place_id, name, qty_type, count, cooked_at, chilled_at, reminder_on)
    values (hA, pA, 'Sommarrest', 'count', 1, summer_cooked, null, '2024-06-11') returning id into summer_id;

  begin
    insert into public.items (household_id, place_id, name, qty_type, count, cooked_at)
      values (hA, pA, 'Framtida mat', 'count', 1, clock_timestamp() + interval '1 minute');
    assert false, 'Direkt insert med framtida tillagningstid accepterades';
  exception when invalid_parameter_value then null;
  end;

  begin
    update public.items set chilled_at = cooked - interval '1 second' where id = meal_id;
    assert false, 'Direkt update med kyltid före tillagning accepterades';
  exception when invalid_parameter_value then null;
  end;

  begin
    update public.items set reminder_on = '2024-06-10' where id = summer_id;
    assert false, 'Påminnelse enligt UTC-dagen accepterades trots att svensk dag var senare';
  exception when invalid_parameter_value then null;
  end;

  update public.items set place_id = fA where id = meal_id;
  assert exists (select 1 from public.items where id = meal_id and place_id = fA
                 and cooked_at = cooked and chilled_at = chilled and reminder_on = '2024-10-27'),
    'Flytt inom hushållet ska bevara tiderna';

  begin
    update public.items set place_id = pB where id = meal_id;
    assert false, 'Direkt flytt till ett annat hushåll accepterades';
  exception when foreign_key_violation then null;
  end;

  meal_input := jsonb_build_object(
    'place_id', fA, 'name', 'Matlåda', 'category', 'other', 'qty_type', 'count', 'count', 1,
    'expires_on', null, 'date_kind', null
  );
  perform public.update_item_with_date_kind(old_id, meal_input);
  assert exists (select 1 from public.items where id = old_id and place_id = fA
                 and cooked_at is null and chilled_at is null and reminder_on is null),
    'Äldre redigering ska inte skapa tider';

  perform public.update_item_with_date_kind(meal_id, meal_input);
  assert exists (select 1 from public.items where id = meal_id
                 and cooked_at = cooked and chilled_at = chilled and reminder_on = '2024-10-27'),
    'Äldre RPC-anrop ska bevara tiderna';

  begin
    perform public.update_item_with_date_kind(meal_id, meal_input || jsonb_build_object('cooked_at', chilled + interval '1 second'));
    assert false, 'RPC:n accepterade ändrad tillagningstid efter sparad kyltid';
  exception when invalid_parameter_value then null;
  end;

  begin
    perform public.update_item_with_date_kind(meal_id, meal_input || jsonb_build_object('place_id', pB));
    assert false, 'RPC:n accepterade en flytt till ett annat hushåll';
  exception when foreign_key_violation then null;
  end;

  perform public.update_item_with_date_kind(meal_id, meal_input || '{"chilled_at":null,"reminder_on":"2024-10-28"}'::jsonb);
  assert exists (select 1 from public.items where id = meal_id
                 and cooked_at = cooked and chilled_at is null and reminder_on = '2024-10-28'),
    'RPC:n ska kunna rensa en tid och ändra påminnelsedagen';

  perform public.update_item_with_date_kind(meal_id, meal_input || jsonb_build_object('chilled_at', chilled));
  perform public.reset_inventory(hA, 3, 'NOLLSTÄLL');

  -- Simulera en kopia från före 0032 genom att ta bort nycklarna för den äldre varan.
  update public.inventory_resets r
    set items = (
      select jsonb_agg(case when value->>'id' = old_id::text
                            then value - array['cooked_at','chilled_at','reminder_on']
                            else value end)
      from jsonb_array_elements(r.items)
    )
    where r.household_id = hA;

  restored := public.restore_inventory_reset(hA);
  assert restored = '{"restored":3,"skipped":0}'::jsonb, 'Kopian återställdes inte helt';
  assert exists (select 1 from public.items where id = old_id
                 and cooked_at is null and chilled_at is null and reminder_on is null),
    'Nycklar som saknas i gamla kopior ska bli null';
  assert exists (select 1 from public.items where id = meal_id and place_id = fA
                 and cooked_at = cooked and chilled_at = chilled and reminder_on = '2024-10-28'),
    'En ny kopia ska bevara både tidpunkterna och påminnelsedagen';
  assert exists (select 1 from public.items where id = summer_id and cooked_at = summer_cooked
                 and chilled_at is null and reminder_on = '2024-06-11'),
    'En ny kopia ska bevara okänd kyltid';
  insert into t values ('mealA', meal_id);
end $$;

do $$
declare
  hA uuid := (select v from t where k = 'hA');
  pA uuid := (select v from t where k = 'pA');
  pB uuid := (select v from t where k = 'pB');
  scanned jsonb := jsonb_build_object(
    'household_id', hA, 'request_id', gen_random_uuid(), 'place_id', pA, 'barcode', '00320001',
    'name', 'Skannad vara', 'category', 'other', 'count', 1, 'scans', 1
  );
  with_times jsonb := '{"cooked_at":"2024-06-10T22:30:00Z","chilled_at":"2024-06-10T22:45:00Z","reminder_on":"2024-06-11"}';
  later_cooked jsonb := with_times || '{"cooked_at":"2024-06-11T00:35:00+02:00"}'::jsonb;
  batch jsonb := jsonb_build_array(scanned || with_times, scanned || later_cooked, scanned, scanned);
  rejected_id uuid := gen_random_uuid();
  rejected jsonb := scanned || jsonb_build_object('request_id', rejected_id, 'barcode', '00320002');
begin
  perform public.add_scanned_items_v2(batch);
  perform public.add_scanned_items_v2(batch);
  assert (select count(*) from public.items where household_id = hA and barcode = '00320001') = 3,
    'Olika tillagningstider och skanningar utan tider ska ge separata rader';
  assert exists (select 1 from public.items where household_id = hA and barcode = '00320001' and count = 1
                 and cooked_at = '2024-06-10T22:30:00Z' and chilled_at = '2024-06-10T22:45:00Z'
                 and reminder_on = '2024-06-11'),
    'Den första portionen ska behålla sitt antal och sina tider vid omförsök';
  assert exists (select 1 from public.items where household_id = hA and barcode = '00320001' and count = 1
                 and cooked_at = '2024-06-10T22:35:00Z' and chilled_at = '2024-06-10T22:45:00Z'
                 and reminder_on = '2024-06-11'),
    'Den andra portionen ska ligga på en egen rad med sin tillagningstid';
  assert exists (select 1 from public.items where household_id = hA and barcode = '00320001' and count = 2
                 and cooked_at is null and chilled_at is null and reminder_on is null),
    'Skanningar utan tider ska summeras på en egen rad';
  assert exists (select 1 from public.items where household_id = hA and place_id = pA
                 and name = 'Sommarrest' and barcode is null and count = 1),
    'Matrester utan kod ska ligga kvar på sin egen rad';

  begin
    perform public.add_scanned_items_v2(jsonb_build_array(
      rejected, rejected || with_times || '{"reminder_on":"2024-06-10"}'::jsonb
    ));
    assert false, 'RPC:n accepterade en batch med ogiltig påminnelsedag';
  exception when invalid_parameter_value then null;
  end;
  assert not exists (select 1 from public.items where household_id = hA and barcode = '00320002'),
    'Den avvisade batchen ska rullas tillbaka';
  assert not exists (select 1 from public.scan_batches where household_id = hA and request_id = rejected_id),
    'Den avvisade batchen ska kunna försökas igen med samma nyckel';

  begin
    perform public.add_scanned_items_v2(jsonb_build_array(rejected || with_times || jsonb_build_object('place_id', pB)));
    assert false, 'Skannings-RPC:n accepterade en plats i ett annat hushåll';
  exception when insufficient_privilege then null;
  end;

  perform public.add_scanned_items_v2(jsonb_build_array(rejected));
  assert exists (select 1 from public.items where household_id = hA and barcode = '00320002'
                 and cooked_at is null and chilled_at is null and reminder_on is null),
    'En äldre skanning ska ge null för de nya fälten';

  perform public.add_scanned_items_v2(jsonb_build_array(
    rejected || with_times || jsonb_build_object('request_id', gen_random_uuid())
  ));
  assert exists (select 1 from public.items where household_id = hA and barcode = '00320002' and count = 1
                 and cooked_at = '2024-06-10T22:30:00Z' and chilled_at = '2024-06-10T22:45:00Z'
                 and reminder_on = '2024-06-11'),
    'Tider som anges vid en senare skanning ska sparas på en egen rad';
  assert exists (select 1 from public.items where household_id = hA and barcode = '00320002' and count = 1
                 and cooked_at is null and chilled_at is null and reminder_on is null),
    'En senare skanning med tider ska lämna den tidigare raden orörd';
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000032b1","role":"authenticated"}', true);

do $$
declare
  hA uuid := (select v from t where k = 'hA');
  pA uuid := (select v from t where k = 'pA');
  meal_id uuid := (select v from t where k = 'mealA');
begin
  update public.items set cooked_at = null where id = meal_id;
  assert not found, 'RLS ska dölja varor som hör till andra hushåll';

  begin
    insert into public.items (household_id, place_id, name, qty_type, count, cooked_at)
      values (hA, pA, 'Obehörig vara', 'count', 1, '2024-06-10T22:30:00Z');
    assert false, 'Direkt insert till ett annat hushåll accepterades';
  exception when insufficient_privilege then null;
  end;

  begin
    perform public.update_item_with_date_kind(meal_id, jsonb_build_object(
      'place_id', pA, 'name', 'Obehörig ändring', 'category', 'other', 'qty_type', 'count',
      'count', 1, 'expires_on', null, 'date_kind', null, 'cooked_at', null
    ));
    assert false, 'RPC:n accepterade uppdatering i ett annat hushåll';
  exception when insufficient_privilege then null;
  end;
end $$;

rollback;
select 'item_times.sql OK' as result;
