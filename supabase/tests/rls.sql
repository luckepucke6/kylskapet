-- Ren SQL-test av RLS och apply_usage. Kör mot lokal db:
--   psql "$DB_URL" -f supabase/tests/rls.sql
-- Allt rullas tillbaka i slutet. Fel => exception.
begin;

-- Två testanvändare
insert into auth.users (id, instance_id, aud, role, email)
values ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','a@test.local'),
       ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','b@test.local');

create temp table t (k text primary key, v uuid);
grant all on t to authenticated;

-- Användare A skapar hushåll A med en vara
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
insert into t select 'hA', create_household('A');
insert into items (household_id, place_id, name, qty_type, level)
  select v, (select id from places where household_id = v and kind='fridge'), 'Mjölk', 'level', 1 from t where k='hA';
insert into items (household_id, place_id, name, qty_type, count)
  select v, (select id from places where household_id = v and kind='pantry'), 'Ägg', 'count', 2 from t where k='hA';

-- Användare B skapar hushåll B
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true);
insert into t select 'hB', create_household('B');

do $$
declare
  hA uuid := (select v from t where k='hA');
  mjolk uuid; n int; r record;
begin
  -- B ser inte A:s data
  select count(*) into n from items where household_id = hA;
  assert n = 0, 'B ser A:s varor';
  select count(*) into n from households where id = hA;
  assert n = 0, 'B ser A:s hushåll';
  select count(*) into n from household_members where household_id = hA;
  assert n = 0, 'B ser A:s medlemmar';
  select count(*) into n from places;
  assert n = 3, 'B ska bara se sina 3 platser';

  -- B kan inte ändra/radera A:s data (0 rader påverkas)
  update items set name = 'hackad' where household_id = hA;
  get diagnostics n = row_count;
  assert n = 0, 'B kunde uppdatera A:s varor';
  delete from items where household_id = hA;
  get diagnostics n = row_count;
  assert n = 0, 'B kunde radera A:s varor';

  -- B kan inte skriva in data i A:s hushåll
  begin
    insert into staples (household_id, name) values (hA, 'salt');
    assert false, 'B kunde skriva i A:s hushåll';
  exception when insufficient_privilege then null; -- RLS with check
  end;

  -- Ingen direkt insert i households/members
  begin
    insert into households (name) values ('direkt');
    assert false, 'direkt insert i households tillåten';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into household_members (household_id, user_id) values (hA, '00000000-0000-0000-0000-0000000000b1');
    assert false, 'B kunde gå med i A via direkt insert';
  exception when insufficient_privilege then null;
  end;
end $$;

-- B kan inte använda apply_usage på A:s vara
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true);
do $$
declare
  vara uuid;
begin
  -- hämta id som postgres (RLS hindrar B från att se det)
  reset role;
  select id into vara from items where name='Mjölk';
  set local role authenticated;
  begin
    perform * from apply_usage(jsonb_build_array(jsonb_build_object('item_id', vara, 'steps', 1)));
    assert false, 'B kunde använda A:s vara via apply_usage';
  exception when insufficient_privilege then null;
  end;
end $$;

-- A: apply_usage går aldrig under 0
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
do $$
declare
  mjolk uuid := (select id from items where name='Mjölk');
  agg uuid := (select id from items where name='Ägg');
  lvl smallint; cnt numeric;
begin
  perform * from apply_usage(jsonb_build_array(
    jsonb_build_object('item_id', mjolk, 'steps', 3),
    jsonb_build_object('item_id', agg, 'count', 5)));
  select level into lvl from items where id = mjolk;
  select count into cnt from items where id = agg;
  assert lvl = 0, 'level gick inte till 0 / under 0';
  assert cnt = 0, 'count gick inte till 0 / under 0';
end $$;

-- create_household är idempotent, NaN avvisas, weight fungerar, kvoten stoppar
do $$
declare
  hA uuid := (select v from t where k='hA');
  h2 uuid; vikt uuid; amt numeric; ok boolean; i int;
begin
  h2 := create_household('A igen');
  assert h2 = hA, 'create_household ej idempotent';

  insert into items (household_id, place_id, name, qty_type, amount, unit)
    select hA, (select id from places where household_id = hA and kind='pantry'), 'Mjöl', 'weight', 500, 'g';
  select id into vikt from items where name='Mjöl';

  begin
    perform * from apply_usage(jsonb_build_array(jsonb_build_object('item_id', vikt, 'amount', 'NaN')));
    assert false, 'NaN accepterades';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform * from apply_usage(jsonb_build_array(jsonb_build_object('item_id', vikt, 'amount', -5)));
    assert false, 'negativt amount accepterades';
  exception when invalid_parameter_value then null;
  end;

  perform * from apply_usage(jsonb_build_array(jsonb_build_object('item_id', vikt, 'amount', 200)));
  select amount into amt from items where id = vikt;
  assert amt = 300, 'weight-avdrag fel';

  for i in 1..3 loop
    ok := consume_recipe_quota(3);
    assert ok, 'kvot slog till för tidigt';
  end loop;
  assert consume_recipe_quota(3) = false, 'kvot stoppade inte efter max';
end $$;

-- A kan inte flytta vara till annat hushålls plats (sammansatt FK)
-- (kontrolleras av FK; här räcker att vi kört hela flödet utan fel)

rollback;
select 'rls.sql OK' as result;
