-- Ren SQL-test av datumspärren i apply_usage (migration 0031). Allt rullas tillbaka i slutet.
-- Kör med psql -v ON_ERROR_STOP=1 "$DB_URL" -f supabase/tests/apply_usage_guard.sql.
begin;

insert into auth.users (id, instance_id, aud, role, email)
values ('00000000-0000-0000-0000-0000000031a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','guard-a@test.local'),
       ('00000000-0000-0000-0000-0000000031b1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','guard-b@test.local');

create temp table t (k text primary key, v uuid);
grant all on t to authenticated;

set local role authenticated;
set local plpgsql.check_asserts = on;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000031b1","role":"authenticated"}', true);
insert into t select 'hB', public.create_household('Spärr B');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000031a1","role":"authenticated"}', true);
insert into t select 'hA', public.create_household('Spärr A');
insert into t select 'pA', p.id from public.places p
  where p.household_id = (select v from t where k = 'hA') and p.kind = 'pantry';

do $$
declare
  hA uuid := (select v from t where k = 'hA');
  pA uuid := (select v from t where k = 'pA');
  fridge_id uuid := (select id from public.places where household_id = hA and kind = 'fridge');
  today date := (clock_timestamp() at time zone 'Europe/Stockholm')::date;
  expired_id uuid;
  other_id uuid;
  bb_id uuid;
  today_id uuid;
  tomorrow_id uuid;
  chicken_id uuid;
begin
  insert into public.items (household_id, place_id, name, qty_type, count, expires_on, date_kind)
    values (hA, pA, 'Passerad use_by', 'count', 5, today - 1, 'use_by') returning id into expired_id;
  insert into public.items (household_id, place_id, name, qty_type, count)
    values (hA, pA, 'Annan vara', 'count', 5) returning id into other_id;
  insert into public.items (household_id, place_id, name, qty_type, count, expires_on, date_kind)
    values (hA, pA, 'Passerad bäst före', 'count', 5, today - 30, 'best_before') returning id into bb_id;
  insert into public.items (household_id, place_id, name, qty_type, count, expires_on, date_kind)
    values (hA, pA, 'Use_by idag', 'count', 5, today, 'use_by') returning id into today_id;
  insert into public.items (household_id, place_id, name, qty_type, count, expires_on, date_kind)
    values (hA, pA, 'Use_by imorgon', 'count', 5, today + 1, 'use_by') returning id into tomorrow_id;
  insert into public.items (household_id, place_id, name, category, qty_type, count, expires_on, date_kind)
    values (hA, fridge_id, 'Kycklingfilé', 'meat', 'count', 5, today + 1, null) returning id into chicken_id;

  -- 1. Passerad use_by avvisas och hela avdraget rullas tillbaka (även andra varan i samma anrop).
  begin
    perform public.apply_usage(jsonb_build_array(
      jsonb_build_object('item_id', other_id, 'count', 1),
      jsonb_build_object('item_id', expired_id, 'count', 1)
    ));
    assert false, 'Passerad sista förbrukningsdag accepterades';
  exception when invalid_parameter_value then null;
  end;
  assert (select count from public.items where id = expired_id) = 5, 'Den passerade varan ändrades';
  assert (select count from public.items where id = other_id) = 5, 'Delavdrag blev kvar efter avvisad batch';

  -- 2. Passerad bäst före dras av som vanligt.
  perform public.apply_usage(jsonb_build_array(jsonb_build_object('item_id', bb_id, 'count', 2)));
  assert (select count from public.items where id = bb_id) = 3, 'Passerad bäst före skulle dras av';

  -- 3. Use_by idag och imorgon dras av.
  perform public.apply_usage(jsonb_build_array(
    jsonb_build_object('item_id', today_id, 'count', 1),
    jsonb_build_object('item_id', tomorrow_id, 'count', 1)
  ));
  assert (select count from public.items where id = today_id) = 4, 'Use_by idag skulle dras av';
  assert (select count from public.items where id = tomorrow_id) = 4, 'Use_by imorgon skulle dras av';

  -- 4. Rå kyckling i kyl med okänd märkning stoppar hela avdraget även med ett framtida datum.
  begin
    perform public.apply_usage(jsonb_build_array(
      jsonb_build_object('item_id', other_id, 'count', 1),
      jsonb_build_object('item_id', chicken_id, 'count', 1)
    ));
    assert false, 'Rå kyckling i kyl med okänd märkning accepterades';
  exception when invalid_parameter_value then null;
  end;
  assert (select count from public.items where id = chicken_id) = 5, 'Kycklingen ändrades';
  assert (select count from public.items where id = other_id) = 5, 'Delavdrag blev kvar efter avvisad kyckling';

  insert into t values ('bb', bb_id);
end $$;

-- 5. Användare i fel hushåll avvisas och ingenting dras av.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000031b1","role":"authenticated"}', true);
do $$
declare
  bb_id uuid := (select v from t where k = 'bb');
begin
  begin
    perform public.apply_usage(jsonb_build_array(jsonb_build_object('item_id', bb_id, 'count', 1)));
    assert false, 'Användare utanför hushållet kunde dra av lager';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Kontroll som ägaren: B:s försök ändrade inget.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000031a1","role":"authenticated"}', true);
do $$
begin
  assert (select count from public.items where id = (select v from t where k = 'bb')) = 3,
    'Lagret ändrades av en användare utanför hushållet';
end $$;

rollback;
select 'apply_usage_guard.sql OK' as result;
