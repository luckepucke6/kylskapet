-- Ren SQL-test av datummärkning efter migration 0030. Allt rullas tillbaka i slutet.
-- Kör med psql -v ON_ERROR_STOP=1 "$DB_URL" -f supabase/tests/date_kind.sql.
-- Samtidighet testas manuellt med två psql-sessioner i godkänd testmiljö.
begin;

insert into auth.users (id, instance_id, aud, role, email)
values ('00000000-0000-0000-0000-0000000029a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','date-a@test.local'),
       ('00000000-0000-0000-0000-0000000029b1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','date-b@test.local');

create temp table t (k text primary key, v uuid);
grant all on t to authenticated;

set local role authenticated;
set local plpgsql.check_asserts = on;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000029b1","role":"authenticated"}', true);
insert into t select 'hB', public.create_household('Datum B');
insert into t select 'pB', p.id from public.places p
  where p.household_id = (select v from t where k = 'hB') and p.kind = 'pantry';

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000029a1","role":"authenticated"}', true);
insert into t select 'hA', public.create_household('Datum A');
insert into t select 'pA', p.id from public.places p
  where p.household_id = (select v from t where k = 'hA') and p.kind = 'pantry';

do $$
declare
  hA uuid := (select v from t where k = 'hA');
  pA uuid := (select v from t where k = 'pA');
  old_id uuid;
  marked_id uuid;
  cleared_id uuid;
  restored jsonb;
  item_input jsonb;
begin
  insert into public.items (household_id, place_id, name, qty_type, count, expires_on)
    values (hA, pA, 'Äldre vara', 'count', 1, current_date)
    returning id into old_id;
  assert exists (select 1 from public.items where id = old_id and date_kind is null),
    'En direkt skrivning utan märkning ska ge null';

  insert into public.items (household_id, place_id, name, qty_type, count, expires_on, date_kind)
    values (hA, pA, 'Märkt vara', 'count', 1, current_date, 'best_before')
    returning id into marked_id;
  insert into public.items (household_id, place_id, name, qty_type, count, expires_on, date_kind)
    values (hA, pA, 'Rensad vara', 'count', 1, current_date, 'use_by')
    returning id into cleared_id;

  update public.items set count = 2 where id = marked_id;
  assert exists (select 1 from public.items where id = marked_id and count = 2 and date_kind = 'best_before'),
    'En äldre antalsuppdatering ska bevara märkningen';

  begin
    insert into public.items (household_id, place_id, name, qty_type, count, date_kind)
      values (hA, pA, 'Utan datum', 'count', 1, 'best_before');
    assert false, 'Direkt insert med märkning utan datum accepterades';
  exception when check_violation then null;
  end;

  begin
    update public.items set date_kind = 'invalid' where id = marked_id;
    assert false, 'Direkt update med ogiltig märkning accepterades';
  exception when check_violation then null;
  end;

  update public.items set expires_on = null where id = cleared_id;
  assert exists (select 1 from public.items where id = cleared_id and expires_on is null and date_kind is null),
    'När en äldre klient rensar datumet ska märkningen rensas';

  begin
    update public.items set date_kind = 'use_by' where id = cleared_id;
    assert false, 'En rad utan datum kunde märkas via direkt update';
  exception when check_violation then null;
  end;

  -- En äldre kopia saknar nyckeln, medan nyare kopior kan innehålla både märkning och null.
  perform public.reset_inventory(hA, 3, 'NOLLSTÄLL');
  update public.inventory_resets r
    set items = (
      select jsonb_agg(case when value->>'id' = old_id::text then value - 'date_kind' else value end)
      from jsonb_array_elements(r.items)
    )
    where r.household_id = hA;

  restored := public.restore_inventory_reset(hA);
  assert restored = '{"restored":3,"skipped":0}'::jsonb, 'Kopian återställdes inte helt';
  assert exists (select 1 from public.items where id = old_id and expires_on = current_date and date_kind is null),
    'Äldre kopior ska behålla datum och få okänd märkning';
  assert exists (select 1 from public.items where id = marked_id and expires_on = current_date and date_kind = 'best_before'),
    'Nyare kopior ska behålla märkningen';
  assert exists (select 1 from public.items where id = cleared_id and expires_on is null and date_kind is null),
    'Kopior ska kunna återställa null för både datum och märkning';

  update public.items set expires_on = current_date + 1, date_kind = 'use_by' where id = marked_id;
  assert exists (select 1 from public.items where id = marked_id and expires_on = current_date + 1 and date_kind = 'use_by'),
    'När både datum och märkning ändras ska den nya märkningen sparas';

  item_input := jsonb_build_object(
    'place_id', pA, 'name', 'Märkt vara', 'category', 'other', 'qty_type', 'count',
    'count', 2, 'expires_on', current_date + 2, 'date_kind', 'use_by'
  );
  perform public.update_item_with_date_kind(marked_id, item_input);
  assert exists (select 1 from public.items where id = marked_id and expires_on = current_date + 2 and date_kind = 'use_by'),
    'RPC:n ska bevara samma märkning vid datumbyte';

  begin
    perform public.update_item_with_date_kind(marked_id, item_input || '{"date_kind":"invalid"}'::jsonb);
    assert false, 'RPC:n accepterade en ogiltig märkning';
  exception when invalid_parameter_value then null;
  end;

  update public.items set expires_on = current_date + 3 where id = marked_id;
  assert exists (select 1 from public.items where id = marked_id and expires_on = current_date + 3 and date_kind is null),
    'När datumet byts utan ny märkning ska den gamla märkningen rensas';
  insert into t values ('markedA', marked_id);
end $$;

do $$
declare
  hA uuid := (select v from t where k = 'hA');
  pA uuid := (select v from t where k = 'pA');
  hB uuid := (select v from t where k = 'hB');
  pB uuid := (select v from t where k = 'pB');
  request_id uuid := gen_random_uuid();
  rejected_id uuid := gen_random_uuid();
  scanned jsonb := jsonb_build_object(
    'household_id', hA, 'request_id', request_id, 'place_id', pA, 'barcode', '00290001',
    'name', 'Datumtest', 'category', 'dry', 'count', 1, 'scans', 1, 'expires_on', current_date - 400
  );
  best_before jsonb := scanned || '{"date_kind":"best_before"}'::jsonb;
  use_by jsonb := scanned || '{"date_kind":"use_by"}'::jsonb;
  rejected jsonb := scanned || jsonb_build_object('request_id', rejected_id, 'barcode', '00290002');
  boundary_scan jsonb := best_before || jsonb_build_object('request_id', gen_random_uuid(), 'barcode', '00290003');
  day_offset integer;
  legacy jsonb;
begin
  insert into public.products (household_id, barcode, name, source, nutrition_status, category)
    values (hA, '00290001', 'Datumtest', 'manual', 'incomplete', 'other'),
           (hA, '00290002', 'Avvisad batch', 'manual', 'incomplete', 'other');

  perform public.add_scanned_items_v2(jsonb_build_array(
    best_before, use_by, scanned, scanned || '{"date_kind":null}'::jsonb, best_before
  ));
  perform public.add_scanned_items_v2(jsonb_build_array(
    best_before, use_by, scanned, scanned || '{"date_kind":null}'::jsonb, best_before
  ));
  assert (select count(*) from public.items where household_id = hA and barcode = '00290001') = 3,
    'Samma datum med olika märkning ska ge tre lagerrader';
  assert (select count from public.items where household_id = hA and barcode = '00290001'
          and expires_on = current_date - 400 and date_kind = 'best_before') = 2,
    'Samma bäst före ska summeras en gång per rad i batchen';
  assert (select count from public.items where household_id = hA and barcode = '00290001'
          and expires_on = current_date - 400 and date_kind = 'use_by') = 1,
    'Sista förbrukningsdag ska hållas isär';
  assert (select count from public.items where household_id = hA and barcode = '00290001'
          and expires_on = current_date - 400 and date_kind is null) = 2,
    'Saknad märkning och JSON-null ska summeras tillsammans';
  assert (select count(*) from public.scan_events where household_id = hA and device = 'batch:' || request_id::text) = 5,
    'Omförsök får inte skapa extra skanningshändelser';
  assert exists (select 1 from public.products where household_id = hA and barcode = '00290001'
                 and default_place_id = pA and default_location = 'pantry' and category = 'dry'),
    'Produktminnet ska uppdateras';

  begin
    perform public.add_scanned_items_v2(jsonb_build_array(
      rejected, rejected || '{"date_kind":"invalid"}'::jsonb
    ));
    assert false, 'Batch med en ogiltig märkning accepterades';
  exception when invalid_parameter_value then null;
  end;
  assert not exists (select 1 from public.items where household_id = hA and barcode = '00290002'),
    'Den giltiga första raden i den avvisade batchen sparades';
  assert not exists (select 1 from public.scan_events where household_id = hA and device = 'batch:' || rejected_id::text),
    'Den avvisade batchen loggade skanningshändelser';
  assert not exists (select 1 from public.scan_batches b where b.household_id = hA and b.request_id = rejected_id),
    'Den avvisade batchen lämnade en nyckel som blockerar omförsök';
  assert exists (select 1 from public.products where household_id = hA and barcode = '00290002'
                 and default_place_id is null and category = 'other'),
    'Den avvisade batchen ändrade produktminnet';

  begin
    perform public.add_scanned_items_v2(jsonb_build_array(rejected || '{"date_kind":""}'::jsonb));
    assert false, 'RPC accepterade tom märkning';
  exception when invalid_parameter_value then null;
  end;

  begin
    perform public.add_scanned_items_v2(jsonb_build_array(
      (rejected - 'expires_on') || '{"date_kind":"use_by"}'::jsonb
    ));
    assert false, 'RPC accepterade märkning utan datum';
  exception when invalid_parameter_value then null;
  end;

  begin
    perform public.add_scanned_items_v2(jsonb_build_array(rejected || jsonb_build_object('place_id', pB)));
    assert false, 'RPC accepterade en plats i ett annat hushåll';
  exception when insufficient_privilege then null;
  end;

  begin
    perform public.add_scanned_items_v2(jsonb_build_array(
      rejected, rejected || jsonb_build_object('household_id', hB, 'place_id', pB)
    ));
    assert false, 'RPC accepterade en batch med blandade hushåll';
  exception when invalid_parameter_value then null;
  end;

  perform public.add_scanned_items_v2(jsonb_build_array(rejected || '{"date_kind":"use_by"}'::jsonb));
  assert (select count from public.items where household_id = hA and barcode = '00290002' and date_kind = 'use_by') = 1,
    'En korrigerad batch ska kunna sparas med samma request_id';

  perform public.add_scanned_items_v2(jsonb_build_array(
    boundary_scan || jsonb_build_object('expires_on', current_date - 3650),
    boundary_scan || jsonb_build_object('expires_on', current_date + 3650)
  ));
  assert exists (select 1 from public.items where household_id = hA and barcode = '00290003'
                 and expires_on = current_date - 3650 and date_kind = 'best_before'),
    'Datum på den nedre gränsen ska sparas';
  assert exists (select 1 from public.items where household_id = hA and barcode = '00290003'
                 and expires_on = current_date + 3650 and date_kind = 'best_before'),
    'Datum på den övre gränsen ska sparas';

  foreach day_offset in array array[-3651, 3651] loop
    begin
      perform public.add_scanned_items_v2(jsonb_build_array(
        boundary_scan || jsonb_build_object('request_id', gen_random_uuid(), 'expires_on', current_date + day_offset)
      ));
      assert false, format('RPC accepterade ett datum med förskjutning %s dagar', day_offset);
    exception when invalid_parameter_value then null;
    end;
  end loop;

  -- V1 har bara omärkta skanningar. En märkt vara med samma kod ska få en egen rad.
  legacy := (rejected - 'expires_on' - 'scans') || jsonb_build_object('request_id', gen_random_uuid());
  begin
    perform public.add_scanned_items(jsonb_build_array(legacy, legacy || '{"date_kind":"use_by"}'::jsonb));
    assert false, 'V1 accepterade en batch som innehöll märkning';
  exception when invalid_parameter_value then null;
  end;

  -- V1 accepterar anrop med datum och sparar varan enligt sitt äldre kontrakt.
  perform public.add_scanned_items(jsonb_build_array(legacy || jsonb_build_object('expires_on', current_date)));
  perform public.add_scanned_items(jsonb_build_array(legacy || jsonb_build_object('request_id', gen_random_uuid())));
  assert (select count from public.items where household_id = hA and barcode = '00290002' and date_kind = 'use_by') = 1,
    'V1 får inte räkna upp en märkt rad';
  assert (select count from public.items where household_id = hA and barcode = '00290002'
          and expires_on is null and date_kind is null) = 2,
    'V1 ska kunna räkna upp en omärkt rad';
end $$;

-- B försöker uppdatera en vara och skanna till A:s hushåll.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000029b1","role":"authenticated"}', true);
do $$
declare
  hA uuid := (select v from t where k = 'hA');
  pA uuid := (select v from t where k = 'pA');
  marked_id uuid := (select v from t where k = 'markedA');
  scanned jsonb := jsonb_build_array(jsonb_build_object(
    'household_id', hA, 'request_id', gen_random_uuid(), 'place_id', pA, 'barcode', '00290004',
    'name', 'Datumtest åtkomst', 'category', 'dry', 'count', 1, 'scans', 1,
    'expires_on', current_date, 'date_kind', 'best_before'
  ));
begin
  begin
    perform public.update_item_with_date_kind(marked_id, jsonb_build_object(
      'place_id', pA, 'name', 'Märkt vara', 'category', 'other', 'qty_type', 'count',
      'count', 2, 'expires_on', current_date + 4, 'date_kind', 'use_by'
    ));
    assert false, 'Varuuppdatering accepterades för en användare utanför hushållet';
  exception when insufficient_privilege then null;
  end;

  begin
    perform public.add_scanned_items_v2(scanned);
    assert false, 'RPC accepterade en användare utanför hushållet';
  exception when insufficient_privilege then null;
  end;

  -- Behåll SQL-rollen så att anropet når funktionens kontroll av auth.uid().
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '{}', true);
  assert auth.uid() is null, 'Testet ska sakna inloggad användare';
  begin
    perform public.add_scanned_items_v2(scanned);
    assert false, 'RPC accepterade en användare utan inloggning';
  exception when invalid_authorization_specification then null;
  end;
end $$;

rollback;
select 'date_kind.sql OK' as result;
