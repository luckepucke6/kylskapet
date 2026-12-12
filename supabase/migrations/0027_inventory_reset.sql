-- Snabbskanning: nollställ lagret (med kopia i 30 dagar och ångra) och en rad per exemplar i add_scanned_items_v2.
-- Körs manuellt, en fil, aldrig db push:
--   npx supabase@latest db query --remote --yes -f supabase/migrations/0027_inventory_reset.sql --agent no
-- Additiv och idempotent. Allt är security invoker, så RLS gäller.

-- 1) Kopia av lagret vid nollställning. Bara den senaste per hushåll.
create table if not exists public.inventory_resets (
  household_id uuid primary key references public.households(id) on delete cascade,
  items jsonb not null check (jsonb_typeof(items) = 'array'),
  item_count int not null check (item_count >= 0),
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);

alter table public.inventory_resets enable row level security;
revoke all on public.inventory_resets from anon;
grant select, insert, update, delete on public.inventory_resets to authenticated;

drop policy if exists inventory_resets_all on public.inventory_resets;
create policy inventory_resets_all on public.inventory_resets
  for all to authenticated
  using (public.is_member(household_id))
  with check (public.is_member(household_id));

-- 2) Nollställ lagret. Fyller på products från varor med streckkod, sparar en kopia och tar bort varorna.
create or replace function public.reset_inventory(
  p_household_id uuid, p_expected_count int, p_confirm text
) returns int
language plpgsql security invoker set search_path = '' as $$
declare
  v_count int;
  v_deleted int;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_confirm is distinct from 'NOLLSTÄLL' then
    raise exception 'confirmation text missing' using errcode = '22023';
  end if;
  if p_household_id is null or not public.is_member(p_household_id) then
    raise exception 'household access denied' using errcode = '42501';
  end if;

  -- Samma lås som skanning och sparning använder för hushållets varor.
  perform 1 from public.items where household_id = p_household_id for update;
  select count(*) into v_count from public.items where household_id = p_household_id;
  if v_count is distinct from p_expected_count then
    raise exception 'Lagret ändrades, försök igen' using errcode = '40001';
  end if;

  delete from public.inventory_resets where created_at < now() - interval '30 days';

  if v_count = 0 then
    return 0;
  end if;

  -- Varor med streckkod blir produkter, så att de känns igen vid nästa skanning (plats och kategori).
  insert into public.products (
    household_id, barcode, name, category, image_url, default_place_id, default_location,
    source, nutrition_status
  )
  select distinct on (i.barcode)
    i.household_id, i.barcode, left(btrim(i.name), 100), i.category,
    case when char_length(i.image_url) <= 2000 then i.image_url end,
    i.place_id,
    case when pl.kind = 'custom' then null else pl.kind end,
    'manual', 'incomplete'
  from public.items i
  join public.places pl on pl.id = i.place_id and pl.household_id = i.household_id
  where i.household_id = p_household_id
    and i.barcode ~ '^\d{8,14}$'
    and char_length(btrim(i.name)) >= 1
  order by i.barcode, i.created_at, i.id
  on conflict (household_id, barcode) do nothing;

  -- Befintliga produkter utan plats får platsen från varan.
  update public.products p
    set default_place_id = s.place_id
  from (
    select distinct on (i.barcode) i.barcode, i.place_id
    from public.items i
    where i.household_id = p_household_id and i.barcode ~ '^\d{8,14}$'
    order by i.barcode, i.created_at, i.id
  ) s
  where p.household_id = p_household_id and p.barcode = s.barcode and p.default_place_id is null;

  -- Kopian byggs av exakt de rader som tas bort, så en vara som läggs till under tiden aldrig försvinner utan kopia.
  with d as (
    delete from public.items where household_id = p_household_id returning *
  ), ins as (
    insert into public.inventory_resets (household_id, items, item_count, created_by, created_at)
      select p_household_id, jsonb_agg(to_jsonb(d)), count(*)::int, auth.uid(), now() from d
      having count(*) > 0
    on conflict (household_id) do update
      set items = excluded.items, item_count = excluded.item_count,
          created_by = excluded.created_by, created_at = excluded.created_at
    returning item_count
  )
  select item_count into v_deleted from ins;
  if v_deleted is distinct from v_count then
    raise exception 'Lagret ändrades, försök igen' using errcode = '40001';
  end if;
  return v_count;
end $$;

-- 3) Ångra senaste nollställning. Hoppar över rader vars plats saknas eller vars id redan finns.
create or replace function public.restore_inventory_reset(p_household_id uuid, p_created_at timestamptz default null) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  v_reset public.inventory_resets;
  v_restored int;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_household_id is null or not public.is_member(p_household_id) then
    raise exception 'household access denied' using errcode = '42501';
  end if;

  select * into v_reset from public.inventory_resets where household_id = p_household_id for update;
  if not found then
    raise exception 'Det finns ingen nollställning att ångra' using errcode = 'P0002';
  end if;
  if p_created_at is not null and v_reset.created_at is distinct from p_created_at then
    raise exception 'Kopian har ersatts av en nyare nollställning' using errcode = '40001';
  end if;
  if v_reset.created_at < now() - interval '30 days' then
    raise exception 'Kopian är äldre än 30 dagar' using errcode = 'P0002';
  end if;

  insert into public.items
  select r.*
  from jsonb_array_elements(v_reset.items) e(value),
       lateral jsonb_populate_record(null::public.items, e.value) r
  where r.household_id = p_household_id
    and exists (select 1 from public.places pl where pl.id = r.place_id and pl.household_id = p_household_id)
  on conflict do nothing;
  get diagnostics v_restored = row_count;

  delete from public.inventory_resets where household_id = p_household_id;
  return jsonb_build_object('restored', v_restored, 'skipped', v_reset.item_count - v_restored);
end $$;

revoke all on function public.reset_inventory(uuid, int, text) from public, anon;
revoke all on function public.restore_inventory_reset(uuid, timestamptz) from public, anon;
grant execute on function public.reset_inventory(uuid, int, text) to authenticated;
grant execute on function public.restore_inventory_reset(uuid, timestamptz) to authenticated;

-- 4) add_scanned_items_v2: samma (plats, streckkod) får nu förekomma flera gånger i ett anrop (en rad per exemplar).
-- Posterna körs i tur och ordning: antalsrader med samma plats, kod och datum slås ihop, nivårader blir var sin vara.
-- Enda ändringen mot 0026 är att kontrollen "each place and barcode may only appear once" är borttagen.
create or replace function public.add_scanned_items_v2(scanned_items jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  scanned jsonb;
  v_item public.items;
  v_item_id uuid;
  v_household_id uuid;
  v_request_id uuid;
  v_place_id uuid;
  v_place_kind public.place_kind;
  v_barcode text;
  v_name text;
  v_category_text text;
  v_category public.item_cat;
  v_image_url text;
  v_qty_type text;
  v_count numeric;
  v_level numeric;
  v_amount numeric;
  v_unit text;
  v_expires_on date;
  v_scans numeric;
  v_total_scans numeric := 0;
  v_scan_index integer;
  v_inserted_rows integer;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if scanned_items is null or jsonb_typeof(scanned_items) <> 'array' then
    raise exception 'scanned_items must be a jsonb array' using errcode = '22023';
  end if;
  if jsonb_array_length(scanned_items) = 0 then
    return;
  end if;
  if jsonb_array_length(scanned_items) > 200 then
    raise exception 'scanned_items cannot contain more than 200 rows' using errcode = '22023';
  end if;
  if jsonb_typeof(scanned_items->0) <> 'object' then
    raise exception 'each scanned item must be an object' using errcode = '22023';
  end if;

  v_household_id := (scanned_items->0->>'household_id')::uuid;
  v_request_id := (scanned_items->0->>'request_id')::uuid;
  if v_request_id is null or not public.is_member(v_household_id) then
    raise exception 'household access denied' using errcode = '42501';
  end if;

  -- Primärnyckeln gör omförsök säkra. Kollas före valideringen, så att ett omförsök av en
  -- redan sparad batch inte avvisas om t.ex. en plats tagits bort sedan dess. Ett fel längre
  -- ned rullar tillbaka raden.
  insert into public.scan_batches (household_id, request_id)
    values (v_household_id, v_request_id)
    on conflict (household_id, request_id) do nothing;
  get diagnostics v_inserted_rows = row_count;
  if v_inserted_rows = 0 then
    return;
  end if;

  -- Validera allt innan något skrivs.
  for scanned in select value from jsonb_array_elements(scanned_items) loop
    if jsonb_typeof(scanned) <> 'object' then
      raise exception 'each scanned item must be an object' using errcode = '22023';
    end if;
    if (scanned->>'household_id')::uuid is distinct from v_household_id
       or (scanned->>'request_id')::uuid is distinct from v_request_id then
      raise exception 'all items must share the same household and request id' using errcode = '22023';
    end if;

    v_place_id := (scanned->>'place_id')::uuid;
    v_barcode := scanned->>'barcode';
    v_name := btrim(scanned->>'name');
    v_category_text := coalesce(nullif(scanned->>'category', ''), 'other');
    v_qty_type := coalesce(nullif(scanned->>'qty_type', ''), 'count');
    v_scans := (scanned->>'scans')::numeric;
    v_count := (scanned->>'count')::numeric;
    v_level := (scanned->>'level')::numeric;
    v_amount := (scanned->>'amount')::numeric;
    v_unit := scanned->>'unit';
    v_expires_on := nullif(scanned->>'expires_on', '')::date;

    if v_barcode is null or v_barcode !~ '^\d{8,14}$'
       or v_name is null or char_length(v_name) < 1 or char_length(v_name) > 100
       or v_category_text not in ('dairy','meat','produce','dry','spice','frozen','bread','drink','other')
       or v_scans is null or v_scans <> trunc(v_scans) or v_scans < 1 or v_scans > 1000
       or v_qty_type not in ('count','level','weight')
       or (v_qty_type = 'count' and (v_count is null or v_count <> trunc(v_count) or v_count < 1 or v_count > 1000))
       or (v_qty_type = 'level' and (v_level is null or v_level <> trunc(v_level) or v_level < 0 or v_level > 4))
       or (v_qty_type = 'weight' and (v_amount is null or v_amount <= 0 or v_amount > 100000 or v_unit is null or v_unit not in ('g','ml')))
       or (v_expires_on is not null and (v_expires_on < current_date - 365 or v_expires_on > current_date + 3650)) then
      raise exception 'invalid scanned item' using errcode = '22023';
    end if;
    v_total_scans := v_total_scans + v_scans;
    if v_total_scans > 1000 then
      raise exception 'scans cannot exceed 1000 in total' using errcode = '22023';
    end if;

    perform 1 from public.places
      where public.places.id = v_place_id and public.places.household_id = v_household_id;
    if not found then
      raise exception 'place not found or access denied' using errcode = '42501';
    end if;
  end loop;

  -- Ta alla lås i samma ordning innan något lager ändras.
  for scanned in
    select value from jsonb_array_elements(scanned_items)
    order by (value->>'place_id')::uuid, value->>'barcode'
  loop
    perform pg_advisory_xact_lock(hashtext(
      v_household_id::text || ':' || (scanned->>'place_id') || ':' || (scanned->>'barcode')));
  end loop;

  for scanned in select value from jsonb_array_elements(scanned_items) loop
    v_place_id := (scanned->>'place_id')::uuid;
    v_barcode := scanned->>'barcode';
    v_name := btrim(scanned->>'name');
    v_category := coalesce(nullif(scanned->>'category', ''), 'other')::public.item_cat;
    v_image_url := nullif(scanned->>'image_url', '');
    v_qty_type := coalesce(nullif(scanned->>'qty_type', ''), 'count');
    v_scans := (scanned->>'scans')::numeric;
    v_count := (scanned->>'count')::numeric;
    v_level := (scanned->>'level')::numeric;
    v_amount := (scanned->>'amount')::numeric;
    v_unit := scanned->>'unit';
    v_expires_on := nullif(scanned->>'expires_on', '')::date;
    v_item_id := null;

    -- Antalsvaror med samma plats, streckkod och bäst före räknas upp på befintlig rad.
    if v_qty_type = 'count' then
      select i.* into v_item
        from public.items i
        where i.household_id = v_household_id
          and i.barcode = v_barcode
          and i.place_id = v_place_id
          and i.qty_type = 'count'
          and i.expires_on is not distinct from v_expires_on
        order by i.created_at, i.id
        limit 1
        for update;
      if found then
        update public.items
          set count = coalesce(v_item.count, 0) + v_count,
              category = v_category
          where id = v_item.id
          returning id into v_item_id;
      end if;
    end if;

    if v_item_id is null then
      insert into public.items (
        household_id, place_id, name, category, qty_type, level, count, amount, unit, expires_on, barcode, image_url
      ) values (
        v_household_id, v_place_id, v_name, v_category, v_qty_type::public.qty_type,
        case when v_qty_type = 'level' then v_level::smallint end,
        case when v_qty_type = 'count' then v_count end,
        case when v_qty_type = 'weight' then v_amount end,
        case when v_qty_type = 'weight' then v_unit end,
        v_expires_on, v_barcode, v_image_url
      ) returning id into v_item_id;
    end if;

    for v_scan_index in 1..v_scans::integer loop
      insert into public.scan_events (household_id, barcode, mode, status, item_id, device)
        values (v_household_id, v_barcode, 'in', 'matched', v_item_id, 'batch:' || v_request_id::text);
    end loop;
  end loop;

  -- Kom ihåg plats och kategori till nästa skanning (bara om produkten redan finns).
  -- Egen loop sorterad på streckkod, så att samtidiga batchar låser produktrader i samma ordning.
  for scanned in
    select value from jsonb_array_elements(scanned_items)
    order by value->>'barcode', (value->>'place_id')::uuid
  loop
    v_place_id := (scanned->>'place_id')::uuid;
    v_barcode := scanned->>'barcode';
    v_category := coalesce(nullif(scanned->>'category', ''), 'other')::public.item_cat;
    select p.kind into v_place_kind from public.places p where p.id = v_place_id;
    update public.products
      set default_place_id = v_place_id,
          default_location = case when v_place_kind = 'custom' then default_location else v_place_kind end,
          category = v_category
      where household_id = v_household_id and barcode = v_barcode;
  end loop;
end $$;

revoke all on function public.add_scanned_items_v2(jsonb) from public, anon;
grant execute on function public.add_scanned_items_v2(jsonb) to authenticated;
