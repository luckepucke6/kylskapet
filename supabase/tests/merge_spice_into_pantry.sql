-- Kör bara med psql mot en tillfällig lokal testdatabas med alla migrationer och Supabase-stubbar.
-- Kör med psql -v ON_ERROR_STOP=1 "$DB_URL" -f supabase/tests/merge_spice_into_pantry.sql.
-- Migrationens egna transaktioner committar testdata. Testet städar efter sig vid lyckad körning.
set plpgsql.check_asserts = on;
begin;

create temp table test_households as
select name, ('00000000-0000-0000-0000-0000000037' || suffix)::uuid as id
from (values ('Båda platserna', 'a1'), ('Bara kryddor', 'b1'), ('Dubbla platser', 'c1')) v(name, suffix);

delete from public.items where household_id in (select id from test_households);
delete from public.households where id in (select id from test_households);

insert into public.households (id, name) select id, name from test_households;

-- Återskapa läget före migrationen även när testdatabasen redan har körts med 0037.
alter table public.places drop constraint if exists places_no_spice;

create temp table test_places as
select h.id as household_id, p.place_key, p.name, p.kind::public.place_kind, p.sort_order,
       ('00000000-0000-0000-0000-0000000037' || p.place_key)::uuid as id
from (values
  ('Båda platserna', 'a2', 'Skafferi', 'pantry', 2),
  ('Båda platserna', 'a3', 'Kryddor', 'spice', 3),
  ('Båda platserna', 'a4', 'Kyl', 'fridge', 0),
  ('Bara kryddor', 'b2', 'Kryddhylla', 'spice', 3),
  ('Dubbla platser', 'c2', 'Andra skafferiet', 'pantry', 4),
  ('Dubbla platser', 'c3', 'Skafferi', 'pantry', 2),
  ('Dubbla platser', 'c4', 'Kryddor', 'spice', 3),
  ('Dubbla platser', 'c5', 'Andra kryddhyllan', 'spice', 5)
) p(household, place_key, name, kind, sort_order)
join test_households h on h.name = p.household;

insert into public.places (id, household_id, name, kind, sort_order)
select id, household_id, name, kind, sort_order from test_places;

create temp table test_items as
select p.id as old_place_id, d.id as expected_place_id, p.household_id, i.name, i.quantity,
       '2026-01-01 09:00:00+00'::timestamptz as updated_at
from (values
  ('a3', 'a2', 'Peppar', 2),
  ('a3', 'a2', 'Salt', 4),
  ('b2', 'b2', 'Kanel', 1),
  ('c4', 'c3', 'Kummin', 1),
  ('c5', 'c3', 'Muskot', 2),
  ('c2', 'c2', 'Riset', 3)
) i(old_place, expected_place, name, quantity)
join test_places p on p.place_key = i.old_place
join test_places d on d.place_key = i.expected_place;

insert into public.items (household_id, place_id, name, category, qty_type, count, updated_at)
select household_id, old_place_id, name, 'spice', 'count', quantity, updated_at from test_items;

-- Minnet kan innehålla nyare varuval än den rad som flyttas.
update public.item_memory
  set category = 'dry', qty_type = 'weight', updated_at = '2026-01-01 10:00:00+00'
where household_id = (select id from test_households where name = 'Båda platserna');
update public.item_memory
  set place_id = (select id from test_places where place_key = 'a4')
where household_id = (select id from test_households where name = 'Båda platserna')
  and name_norm = 'salt';

create temp table expected_memory as
select im.household_id, im.name_norm,
       to_jsonb(im) || jsonb_build_object('place_id', coalesce(p.expected_place_id, im.place_id)) as data
from public.item_memory im
join test_households h on h.id = im.household_id
left join test_items p on p.household_id = im.household_id
  and public.item_memory_norm(p.name) = im.name_norm and p.old_place_id = im.place_id;

insert into public.products (
  household_id, barcode, name, default_place_id, default_location, category, source, nutrition_status
)
select p.household_id, v.barcode, v.name, case when v.has_place then p.id end,
       'spice', 'spice', 'manual', 'incomplete'
from (values ('a3', '10000001', 'Peppar', true),
             ('b2', '10000002', 'Kanel', true),
             ('c5', '10000003', 'Muskot', false)) v(place_key, barcode, name, has_place)
join test_places p using (place_key);

-- Lägg ett annat hushålls kryddplats i samma kopia som de giltiga platsreferenserna.
create temp table test_foreign_reset_item as
select to_jsonb(i) || jsonb_build_object('place_id', p.id) as item
from public.items i
join test_places p on p.place_key = 'a3'
where i.household_id = (select id from test_households where name = 'Dubbla platser')
  and i.name = 'Kummin';

insert into public.inventory_resets (household_id, items, item_count, created_by)
select household_id,
       jsonb_agg(to_jsonb(i) order by name) || (select jsonb_build_array(item) from test_foreign_reset_item),
       count(*) + 1,
       '00000000-0000-0000-0000-0000000037f1'
from public.items i
where household_id = (select id from test_households where name = 'Dubbla platser')
group by household_id;

commit;

\ir ../migrations/0037_merge_spice_into_pantry.sql

do $$
begin
  assert not exists (
    select 1 from public.places p join test_households h on h.id = p.household_id
    where p.kind = 'spice'
  ), 'Alla kryddplatser ska ha slagits ihop med ett skafferi';
  assert exists (
    select 1 from public.places where id = (select id from test_places where place_key = 'b2')
      and kind = 'pantry' and name = 'Skafferi'
  ), 'En ensam kryddplats ska bli Skafferi och behålla sitt id';
  assert (
    select count(*) from public.places p
    join test_places t on t.id = p.id and t.kind = 'pantry'
    where p.kind = 'pantry' and p.name = t.name
  ) = 3, 'Befintliga skafferier ska finnas kvar, även när hushållet har flera';
  assert not exists (
    select 1 from test_items t
    where not exists (
      select 1 from public.items i
      where i.household_id = t.household_id and i.name = t.name
        and i.place_id = t.expected_place_id and i.count = t.quantity and i.category = 'spice'
    )
  ), 'Varje vara ska finnas på rätt plats med samma antal och kategori';
  assert not exists (
    select 1 from public.items i
    join test_items t on t.household_id = i.household_id and t.name = i.name
    where i.updated_at is distinct from t.updated_at
  ), 'Flytten ska bevara updated_at för alla varor';
  assert (
    select count(*) from public.items i join test_households h on h.id = i.household_id
  ) = (select count(*) from test_items), 'Det ska finnas lika många varurader som före flytten';

  assert (
    select jsonb_agg(to_jsonb(im) order by im.household_id, im.name_norm)
    from public.item_memory im join test_households h on h.id = im.household_id
  ) is not distinct from (
    select jsonb_agg(m.data order by m.household_id, m.name_norm) from expected_memory m
  ), 'Bara de minnesplatser som pekade på borttagna kryddplatser ska ändras';
  assert (
    select count(*) from public.products p
    join (values ('10000001', 'a2'), ('10000002', 'b2'), ('10000003', null)) v(barcode, place_key)
      on p.barcode = v.barcode
    join test_households h on h.id = p.household_id
    left join test_places t on t.place_key = v.place_key
    where p.default_place_id is not distinct from t.id
      and p.default_location = 'pantry' and p.category = 'spice'
  ) = 3, 'Produktens platsreferens och platstyp ska flyttas, med varukategorin kvar';
  assert (
    select item_count = 4 and (
      select jsonb_agg(i.item->>'place_id' order by i.position)
      from jsonb_array_elements(r.items) with ordinality as i(item, position)
      where i.position <= 3
    ) = (
      select jsonb_agg(t.expected_place_id::text order by t.name)
      from test_items t where t.household_id = r.household_id
    )
    from public.inventory_resets r
    where r.household_id = (select id from test_households where name = 'Dubbla platser')
  ), 'Lagerkopian ska behålla alla varor i samma ordning med fungerande platsreferenser';
  assert (
    select r.items->3 from public.inventory_resets r
    where r.household_id = (select id from test_households where name = 'Dubbla platser')
  ) = (select item from test_foreign_reset_item),
    'En kopierad vara med ett annat hushålls kryddplats ska lämnas orörd';
end $$;

create temp view test_data as
  select 'places' as relation, to_jsonb(p) as data
  from public.places p join test_households h on h.id = p.household_id
  union all
  select 'items', to_jsonb(i)
  from public.items i join test_households h on h.id = i.household_id
  union all
  select 'item_memory', to_jsonb(m)
  from public.item_memory m join test_households h on h.id = m.household_id
  union all
  select 'products', to_jsonb(p)
  from public.products p join test_households h on h.id = p.household_id
  union all
  select 'inventory_resets', to_jsonb(r)
  from public.inventory_resets r join test_households h on h.id = r.household_id;
create temp table first_result as select * from test_data;

\ir ../migrations/0037_merge_spice_into_pantry.sql

do $$
begin
  assert not exists (
    (select * from test_data except all select * from first_result)
    union all
    (select * from first_result except all select * from test_data)
  ), 'En andra körning ska ge exakt samma data';
end $$;

-- Kontrollera att SQL skapar rätt standardplatser och att minnestriggern fungerar igen.
begin;
insert into auth.users (id, instance_id, aud, role, email)
values ('00000000-0000-0000-0000-0000000037f1', '00000000-0000-0000-0000-000000000000',
        'authenticated', 'authenticated', 'merge-spice@test.local');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000037f1","role":"authenticated"}', true);

do $$
declare
  hid uuid := public.create_household('Nytt skafferihushåll');
  pantry_id uuid;
  item_id uuid;
begin
  assert (
    select array_agg(p.kind::text order by p.sort_order) from public.places p where p.household_id = hid
  ) = array['fridge', 'freezer', 'pantry'], 'Nya hushåll ska få Kyl, Frys och Skafferi';
  begin
    insert into public.places (household_id, name, kind, sort_order)
      values (hid, 'Kryddor', 'spice', 3);
    assert false, 'En gammal seedning ska inte kunna lägga till Kryddor';
  exception when check_violation then
    null;
  end;
  select id into pantry_id from public.places where household_id = hid and kind = 'pantry';
  insert into public.items (household_id, place_id, name, category, qty_type, count, updated_at)
    values (hid, pantry_id, 'Kardemumma', 'spice', 'count', 1, '2026-01-01 09:00:00+00') returning id into item_id;
  update public.items set category = 'dry' where id = item_id;
  assert (select updated_at = now() from public.items where id = item_id),
    'En vanlig varuändring ska fortfarande uppdatera updated_at';
  assert exists (
    select 1 from public.item_memory where household_id = hid and name_norm = 'kardemumma' and category = 'dry'
  ), 'En vanlig varuändring ska fortfarande uppdatera minnet';
end $$;
rollback;

begin;
delete from public.items where household_id in (select id from test_households);
delete from public.households where id in (select id from test_households);
commit;
select 'merge_spice_into_pantry.sql OK' as result;
