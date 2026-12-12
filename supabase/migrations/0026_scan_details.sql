-- Skanna flera: detaljer per rad (plats, kategori, mängdtyp, bäst före) och minnet av senaste plats/kategori.
-- Körs manuellt i SQL Editor (aldrig db push). Additiv: add_scanned_items (0024) finns kvar.

alter table public.products
  add column if not exists default_place_id uuid references public.places(id) on delete set null;

-- FK:n kontrollerar inte hushållet: platsen måste höra till produktens hushåll.
create or replace function public.products_check_default_place() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.default_place_id is not null and not exists (
    select 1 from public.places p
    where p.id = new.default_place_id and p.household_id = new.household_id
  ) then
    raise exception 'default place must belong to the same household' using errcode = '23503';
  end if;
  return new;
end $$;

drop trigger if exists products_check_default_place on public.products;
create trigger products_check_default_place
  before insert or update of default_place_id, household_id on public.products
  for each row execute function public.products_check_default_place();

-- En rad per (plats, streckkod). Fält per rad:
--   household_id, request_id (samma i alla rader), place_id, barcode, name, category, image_url,
--   scans (antal skanningar, 1–1000, ger lika många scan_events),
--   qty_type ('count'|'level'|'weight') + count (1–1000) | level (0–4) | amount (>0) och unit ('g'|'ml'),
--   expires_on ('YYYY-MM-DD' eller null).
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

  if (select count(*) from jsonb_array_elements(scanned_items))
     <> (select count(distinct ((value->>'place_id') || ':' || (value->>'barcode'))) from jsonb_array_elements(scanned_items)) then
    raise exception 'each place and barcode may only appear once' using errcode = '22023';
  end if;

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
