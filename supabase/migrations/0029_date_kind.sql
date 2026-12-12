-- Valfri datummärkning för varor. Befintliga varor får okänd märkning.
alter table public.items
  add column if not exists date_kind text;

do $$
begin
  if not exists (
    select 1 from pg_catalog.pg_constraint
    where conrelid = 'public.items'::regclass and conname = 'items_date_kind_check'
  ) then
    alter table public.items
      add constraint items_date_kind_check check (date_kind in ('best_before','use_by'));
  end if;
end $$;

create or replace function public.items_check_date_kind() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    -- Rensa den tidigare märkningen om datumet ändras utan att märkningen ändras.
    if new.expires_on is distinct from old.expires_on
       and new.date_kind is not distinct from old.date_kind then
      new.date_kind := null;
    end if;
  end if;

  if new.expires_on is null and new.date_kind is not null then
    raise exception 'date_kind requires expires_on' using errcode = '23514';
  end if;
  return new;
end $$;

drop trigger if exists items_check_date_kind on public.items;
create trigger items_check_date_kind
  before insert or update on public.items
  for each row execute function public.items_check_date_kind();

-- Samma kontrakt som i 0028 med ett valfritt date_kind per rad.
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
  v_date_kind text;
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
    v_date_kind := nullif(scanned->>'date_kind', '');

    if v_barcode is null or v_barcode !~ '^\d{8,14}$'
       or v_name is null or char_length(v_name) < 1 or char_length(v_name) > 100
       or v_category_text not in ('dairy','meat','produce','dry','spice','frozen','bread','drink','other')
       or v_scans is null or v_scans <> trunc(v_scans) or v_scans < 1 or v_scans > 1000
       or v_qty_type not in ('count','level','weight')
       or (v_qty_type = 'count' and (v_count is null or v_count <> trunc(v_count) or v_count < 1 or v_count > 1000))
       or (v_qty_type = 'level' and (v_level is null or v_level <> trunc(v_level) or v_level < 0 or v_level > 4))
       or (v_qty_type = 'weight' and (v_amount is null or v_amount <= 0 or v_amount > 100000 or v_unit is null or v_unit not in ('g','ml')))
       or (v_date_kind is not null and (v_expires_on is null or v_date_kind not in ('best_before','use_by')))
       or (v_expires_on is not null and (v_expires_on < current_date - 3650 or v_expires_on > current_date + 3650)) then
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
    v_date_kind := nullif(scanned->>'date_kind', '');
    v_item_id := null;

    -- Antalsvaror med samma plats, streckkod, datum och datummärkning räknas upp på befintlig rad.
    if v_qty_type = 'count' then
      select i.* into v_item
        from public.items i
        where i.household_id = v_household_id
          and i.barcode = v_barcode
          and i.place_id = v_place_id
          and i.qty_type = 'count'
          and i.expires_on is not distinct from v_expires_on
          and i.date_kind is not distinct from v_date_kind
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
        household_id, place_id, name, category, qty_type, level, count, amount, unit, expires_on, date_kind, barcode, image_url
      ) values (
        v_household_id, v_place_id, v_name, v_category, v_qty_type::public.qty_type,
        case when v_qty_type = 'level' then v_level::smallint end,
        case when v_qty_type = 'count' then v_count end,
        case when v_qty_type = 'weight' then v_amount end,
        case when v_qty_type = 'weight' then v_unit end,
        v_expires_on, v_date_kind, v_barcode, v_image_url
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

-- V1 saknar datummärkning och kan bara räkna upp omärkta rader.
create or replace function public.add_scanned_items(scanned_items jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  scanned jsonb;
  merged_scanned_items jsonb;
  v_item public.items;
  v_item_id uuid;
  v_household_id uuid;
  v_place_id uuid;
  v_barcode text;
  v_name text;
  v_category_text text;
  v_category public.item_cat;
  v_image_url text;
  v_quantity numeric;
  v_total_quantity numeric := 0;
  v_scan_index integer;
  v_request_id uuid;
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

  -- The primary key makes retries safe even if a member deletes scan event history.
  insert into public.scan_batches (household_id, request_id)
    values (v_household_id, v_request_id)
    on conflict (household_id, request_id) do nothing;
  get diagnostics v_inserted_rows = row_count;
  if v_inserted_rows = 0 then
    return;
  end if;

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
    v_image_url := nullif(scanned->>'image_url', '');
    v_quantity := (scanned->>'count')::numeric;

    if scanned->>'date_kind' is not null then
      raise exception 'date_kind requires add_scanned_items_v2' using errcode = '22023';
    end if;

    if v_barcode is null or v_barcode !~ '^\d{8,14}$'
       or v_name is null or char_length(v_name) < 1 or char_length(v_name) > 100
       or v_category_text not in ('dairy','meat','produce','dry','spice','frozen','bread','drink','other')
       or v_quantity is null or v_quantity <> trunc(v_quantity) or v_quantity < 1 or v_quantity > 1000 then
      raise exception 'invalid scanned item' using errcode = '22023';
    end if;
    v_total_quantity := v_total_quantity + v_quantity;
    if v_total_quantity > 1000 then
      raise exception 'scanned_items count cannot exceed 1000 in total' using errcode = '22023';
    end if;
    v_category := v_category_text::public.item_cat;

    if not public.is_member(v_household_id) then
      raise exception 'household access denied' using errcode = '42501';
    end if;
    perform 1 from public.places
      where public.places.id = v_place_id and public.places.household_id = v_household_id;
    if not found then
      raise exception 'place not found or access denied' using errcode = '42501';
    end if;
  end loop;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'place_id', merged.place_id,
        'barcode', merged.barcode,
        'name', merged.name,
        'category', merged.category,
        'image_url', merged.image_url,
        'count', merged.count
      ) order by merged.place_id, merged.barcode
    ),
    '[]'::jsonb
  )
  into merged_scanned_items
  from (
    select
      (value->>'place_id')::uuid as place_id,
      value->>'barcode' as barcode,
      min(btrim(value->>'name')) as name,
      min(coalesce(nullif(value->>'category', ''), 'other')) as category,
      min(nullif(value->>'image_url', '')) as image_url,
      sum((value->>'count')::numeric) as count
    from jsonb_array_elements(scanned_items) as input(value)
    group by (value->>'place_id')::uuid, value->>'barcode'
  ) as merged;

  -- Acquire every item lock in the same order before changing any inventory rows.
  for scanned in
    select value
    from jsonb_array_elements(merged_scanned_items)
    order by (value->>'place_id')::uuid, value->>'barcode'
  loop
    v_place_id := (scanned->>'place_id')::uuid;
    v_barcode := scanned->>'barcode';
    perform pg_advisory_xact_lock(hashtext(v_household_id::text || ':' || v_place_id::text || ':' || v_barcode));
  end loop;

  for scanned in select value from jsonb_array_elements(merged_scanned_items) loop
    v_place_id := (scanned->>'place_id')::uuid;
    v_barcode := scanned->>'barcode';
    v_name := scanned->>'name';
    v_category := (scanned->>'category')::public.item_cat;
    v_image_url := nullif(scanned->>'image_url', '');
    v_quantity := (scanned->>'count')::numeric;

    select i.* into v_item
      from public.items i
      where i.household_id = v_household_id
        and i.barcode = v_barcode
        and i.place_id = v_place_id
        and i.qty_type = 'count'
        and i.date_kind is null
      order by i.created_at, i.id
      limit 1
      for update;

    if found then
      update public.items
        set count = v_item.count + v_quantity
        where id = v_item.id
        returning id into v_item_id;
    else
      insert into public.items (
        household_id, place_id, name, category, qty_type, count, barcode, image_url
      ) values (
        v_household_id, v_place_id, v_name, v_category, 'count', v_quantity, v_barcode, v_image_url
      ) returning id into v_item_id;
    end if;

    for v_scan_index in 1..v_quantity::integer loop
      insert into public.scan_events (household_id, barcode, mode, status, item_id, device)
        values (v_household_id, v_barcode, 'in', 'matched', v_item_id, 'batch:' || v_request_id::text);
    end loop;
  end loop;
end $$;

revoke all on function public.add_scanned_items(jsonb) from public, anon;
grant execute on function public.add_scanned_items(jsonb) to authenticated;
