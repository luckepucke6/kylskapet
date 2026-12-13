-- SQL-test av de valfria lagerkontrollerna i apply_usage (migration 0033). Allt rullas tillbaka i slutet.
-- Kör med psql -v ON_ERROR_STOP=1 "$DB_URL" -f supabase/tests/apply_usage_strict.sql.
begin;

insert into auth.users (id, instance_id, aud, role, email)
values ('00000000-0000-0000-0000-0000000033a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','strict-a@test.local');

set local role authenticated;
set local plpgsql.check_asserts = on;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000033a1","role":"authenticated"}', true);

do $$
declare
  household_id_a uuid := public.create_household('Lagerkontroll');
  pantry_id uuid := (select id from public.places where household_id = household_id_a and kind = 'pantry');
  count_id uuid;
  amount_id uuid;
  level_id uuid;
  count_updated_at timestamptz;
begin
  insert into public.items (household_id, place_id, name, qty_type, count)
    values (household_id_a, pantry_id, 'Ägg', 'count', 5) returning id, updated_at into count_id, count_updated_at;
  insert into public.items (household_id, place_id, name, qty_type, amount, unit)
    values (household_id_a, pantry_id, 'Mjöl', 'weight', 0.3, 'g') returning id into amount_id;
  insert into public.items (household_id, place_id, name, qty_type, level)
    values (household_id_a, pantry_id, 'Olja', 'level', 2) returning id into level_id;

  -- 1. En inaktuell tidsstämpel stoppar hela avdraget.
  begin
    perform public.apply_usage(jsonb_build_array(
      jsonb_build_object('item_id', level_id, 'steps', 1),
      jsonb_build_object('item_id', count_id, 'count', 1, 'expected_updated_at', count_updated_at - interval '1 second')
    ));
    assert false, 'En inaktuell tidsstämpel accepterades';
  exception when serialization_failure then null;
  end;
  assert (select count from public.items where id = count_id) = 5, 'Varan med inaktuell tidsstämpel ändrades';
  assert (select level from public.items where id = level_id) = 2, 'Delavdrag blev kvar efter avvisad tidsstämpel';

  -- 2. Den andra posten för samma vara ser lagret efter det första avdraget.
  begin
    perform public.apply_usage(jsonb_build_array(
      jsonb_build_object('item_id', count_id, 'count', 3, 'strict', true),
      jsonb_build_object('item_id', count_id, 'count', 3, 'strict', true)
    ));
    assert false, 'Två avdrag som tillsammans överstiger lagret accepterades';
  exception when numeric_value_out_of_range then null;
  end;
  assert (select count from public.items where id = count_id) = 5, 'Delavdrag blev kvar när antalet inte räckte';

  -- 3. Även små överskridanden av mängden och för många nivåsteg stoppas.
  begin
    perform public.apply_usage(jsonb_build_array(jsonb_build_object(
      'item_id', amount_id, 'amount', 0.3000000000000000001, 'strict', true
    )));
    assert false, 'Ett överskridande av mängden accepterades';
  exception when numeric_value_out_of_range then null;
  end;
  assert (select amount from public.items where id = amount_id) = 0.3, 'Mängden ändrades trots otillräckligt lager';

  begin
    perform public.apply_usage(jsonb_build_array(jsonb_build_object('item_id', level_id, 'steps', 3, 'strict', true)));
    assert false, 'För många nivåsteg accepterades';
  exception when numeric_value_out_of_range then null;
  end;
  assert (select level from public.items where id = level_id) = 2, 'Nivån ändrades trots otillräckligt lager';

  -- 4. En matchande tidsstämpel och avdrag inom lagret godkänns.
  perform public.apply_usage(jsonb_build_array(
    jsonb_build_object('item_id', count_id, 'count', 2, 'expected_updated_at', count_updated_at, 'strict', true),
    jsonb_build_object('item_id', amount_id, 'amount', 0.3, 'strict', true),
    jsonb_build_object('item_id', level_id, 'steps', 2, 'strict', true)
  ));
  assert (select count from public.items where id = count_id) = 3, 'Antalet drogs inte av';
  assert (select amount from public.items where id = amount_id) = 0, 'Den exakta mängden drogs inte av';
  assert (select level from public.items where id = level_id) = 0, 'Nivåstegen drogs inte av';

  -- 5. Utan de nya fälten begränsas avdraget till noll som tidigare.
  perform public.apply_usage(jsonb_build_array(jsonb_build_object('item_id', count_id, 'count', 10)));
  assert (select count from public.items where id = count_id) = 0, 'Avdraget begränsades inte till noll';
end $$;

rollback;
select 'apply_usage_strict.sql OK' as result;
